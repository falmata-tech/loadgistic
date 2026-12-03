-- FEAT-CAP-001 / FEAT-ADM-001. Account-private saved parameters and bounded staff reads.
create table public.broker_saved_lanes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.business_workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check(length(trim(name)) between 1 and 64),
  private_market boolean not null,
  filters jsonb not null check(jsonb_typeof(filters)='object' and octet_length(filters::text)<=4096),
  updated_at timestamptz not null default clock_timestamp()
);
create unique index broker_saved_lanes_name on public.broker_saved_lanes(workspace_id,user_id,lower(name));
alter table public.broker_saved_lanes enable row level security;
revoke all on public.broker_saved_lanes from public,anon,authenticated,service_role;

create function public.broker_lane_command(actor_user_id uuid,target_workspace_id uuid,command jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare action text:=command->>'action'; lane_name text:=trim(command->>'name'); lane_filters jsonb:=command->'filters';
begin
  if not exists(select 1 from public.business_workspaces w where w.id=target_workspace_id and w.kind='BROKER')
    or not public.business_workspace_permission(actor_user_id,target_workspace_id,'CAPACITY') then raise exception 'BUSINESS_FORBIDDEN';end if;
  if action in('SAVE','REMOVE') then
    perform 1 from public.business_workspace_members m where m.workspace_id=target_workspace_id and m.user_id=actor_user_id for update;
    if not found or not public.business_workspace_permission(actor_user_id,target_workspace_id,'CAPACITY') then raise exception 'BUSINESS_FORBIDDEN';end if;
    if action='REMOVE' then delete from public.broker_saved_lanes where id=(command->>'id')::uuid
      and workspace_id=target_workspace_id and user_id=actor_user_id;
    else
      if lane_name is null or length(lane_name) not between 1 and 64 or jsonb_typeof(lane_filters) is distinct from 'object'
        or lane_filters='{}'::jsonb or octet_length(lane_filters::text)>4096
        or jsonb_typeof(command->'privateMarket') is distinct from 'boolean'
        or exists(select 1 from jsonb_each(lane_filters) x where jsonb_typeof(x.value)<>'string' or x.key not in(
          'origin','originPlaceRef','originRadiusKm','destination','destinationPlaceRef','destinationRadiusKm','directionMode',
          'currentArea','currentAreaPlaceRef','currentAreaRadiusKm','vehicleCategory','provider'))
      then raise exception 'INVALID_BUSINESS_INPUT';end if;
      if (select count(*) from public.broker_saved_lanes where workspace_id=target_workspace_id and user_id=actor_user_id)>=20
        and not exists(select 1 from public.broker_saved_lanes where workspace_id=target_workspace_id and user_id=actor_user_id and lower(name)=lower(lane_name))
      then raise exception 'SAVED_LANE_LIMIT';end if;
      insert into public.broker_saved_lanes(workspace_id,user_id,name,private_market,filters)
      values(target_workspace_id,actor_user_id,lane_name,(command->>'privateMarket')::boolean,lane_filters)
      on conflict(workspace_id,user_id,lower(name)) do update set private_market=excluded.private_market,
        filters=excluded.filters,name=excluded.name,updated_at=clock_timestamp();
    end if;
  elsif action is distinct from 'LIST' then raise exception 'INVALID_BUSINESS_INPUT';end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'privateMarket',private_market,'filters',filters) order by name,id)
    from public.broker_saved_lanes where workspace_id=target_workspace_id and user_id=actor_user_id),'[]'::jsonb);
end;
$$;

create function public.staff_work_exceptions(actor_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare trust_allowed boolean:=public.managed_actor_has_permission(actor_user_id,'TRUST');
 support_allowed boolean:=public.managed_actor_has_permission(actor_user_id,'SUPPORT');
 operations_allowed boolean:=public.managed_actor_has_permission(actor_user_id,'OPERATIONS');
 administrator boolean:=exists(select 1 from public.profiles p where p.id=actor_user_id and p.active and p.role='ADMIN');
begin
 if not (administrator or trust_allowed or support_allowed or operations_allowed) then raise exception 'FORBIDDEN';end if;
 return coalesce((select jsonb_agg(to_jsonb(item) order by item.due_at,item.id) from (
   (select v.id,'DOCUMENT'::text kind,v.document_name label,v.status::text status,v.submitted_at+interval '2 days' due_at,null::uuid related_id
    from public.verification_requests v where trust_allowed and v.status='PENDING' and v.submitted_at<now()-interval '2 days'
    order by due_at,id limit 10)
   union all
   (select c.id,'SUPPORT','Waiting for assignment',c.status::text,coalesce(c.last_message_at,c.created_at),null::uuid
    from public.support_conversations c where support_allowed and c.status='WAITING' and c.assigned_agent_user_id is null
    order by coalesce(c.last_message_at,c.created_at),c.id limit 10)
   union all
   (select e.id,'DELIVERY',s.code,e.status::text,e.updated_at,s.id
    from public.email_deliveries e join public.provider_shipments s on s.id=e.shipment_id
    where operations_allowed and e.status='FAILED' and e.delivery_kind='TRACKING_ACCESS'
    order by e.updated_at,e.id limit 10)
   union all
   (select r.id,'PRIVACY','Account deletion request',r.status::text,r.review_due_at,r.subject_user_id
    from public.account_deletion_requests r where administrator and r.status<>'COMPLETED'
      and (r.review_due_at<=now() or r.status in('HELD','ERASING'))
    order by r.review_due_at,r.id limit 10)
 ) item),'[]'::jsonb);
end;
$$;

create function public.staff_broker_work(actor_user_id uuid,target_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if not public.managed_actor_has_permission(actor_user_id,'CUSTOMERS') or
   not public.managed_actor_has_permission(actor_user_id,'OPERATIONS') then raise exception 'FORBIDDEN';end if;
 return coalesce((select jsonb_agg(to_jsonb(item) order by item.updated_at desc,item.id) from (
  select t.id,t.reference,t.state,t.updated_at,w.id as workspace_id,w.name as workspace_name,
   s.id as shipment_id,s.code as shipment_code,coalesce(o.name,p.business_name) as transporter
  from public.business_workspace_members m
  join public.business_workspaces w on w.id=m.workspace_id and w.active and w.kind in('BROKER','SHIPPER')
  join public.tracking_sessions t on t.workspace_id=w.id
  left join public.provider_shipments s on s.id=t.shipment_id
  left join public.organizations o on o.id=s.provider_organization_id
  left join public.provider_profiles p on p.id=s.provider_profile_id
  where m.user_id=target_user_id and m.active
   and public.business_workspace_permission(target_user_id,w.id,'TRACKING')
  order by t.updated_at desc,t.id limit 12
 ) item),'[]'::jsonb);
end;
$$;

revoke all on function public.broker_lane_command(uuid,uuid,jsonb),public.staff_work_exceptions(uuid),
 public.staff_broker_work(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.broker_lane_command(uuid,uuid,jsonb),public.staff_work_exceptions(uuid),
 public.staff_broker_work(uuid,uuid) to service_role;
notify pgrst,'reload schema';
