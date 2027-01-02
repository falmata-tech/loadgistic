-- FEAT-TRK-001 / FEAT-CON-001. A dispatcher can check this team's current
-- assignments before offering a vehicle another load. No new sharing rights.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- The onboard index excludes trips that have not reached pickup. The driver
-- index requires a driver, which can change between acceptance and handover.
create index provider_shipments_dispatch_work_idx on public.provider_shipments(assigned_vehicle_id,id)
 where operational_status in('CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','ISSUE');

-- 320 already prevents actual assignment on a hold. Do not offer those
-- vehicles for new requests or disclose the reason to another customer.
create function loadgistic_tracking.vehicle_on_tracking_hold(vehicle uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(select from public.tracking_continuity_cases c
   where c.vehicle_id=vehicle and c.review_state='ON_HOLD')
$$;
revoke all on function loadgistic_tracking.vehicle_on_tracking_hold(uuid) from public,anon,authenticated,service_role;

-- Filter before the search limit, including exact selection. Check again
-- after taking the same vehicle lock used by the reviewer. Never suppress
-- existing shipment reads, updates, cancellation, decline or withdrawal.
do $targets$
declare edit record;definition text;
begin
 for edit in select * from (values
  ('public.tracking_request_targets(uuid,text,uuid)',
   'and loadgistic_tracking.dispatch_available(v.id,workspace)',
   ' and not loadgistic_tracking.vehicle_on_tracking_hold(v.id)'),
  ('loadgistic_identity.bind_dispatch_request()',
   'perform 1 from public.vehicles v where v.id=new.requested_vehicle_id for share;',
   $check$
 if new.state='PENDING_PROVIDER' and loadgistic_tracking.vehicle_on_tracking_hold(new.requested_vehicle_id)
  then raise exception 'TRACKING_SESSION_CHANGED';end if;$check$)
 ) e(signature,anchor,suffix) loop
  definition:=pg_get_functiondef(edit.signature::regprocedure);
  if length(definition)-length(replace(definition,edit.anchor,''))<>length(edit.anchor) then
   raise exception 'DISPATCH_WORK_TARGET_CHANGED: %',edit.signature;
  end if;
  execute replace(definition,edit.anchor,edit.anchor||edit.suffix);
 end loop;
end $targets$;

create function public.dispatch_vehicle_work_page(
 actor_user_id uuid,target_workspace_id uuid,target_vehicle_id uuid,requested_page integer
)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;partner uuid;share_key uuid;current_driver uuid;
begin
 if actor_user_id is null or target_workspace_id is null
   or public.business_network_active(target_workspace_id) is not true
   or public.business_workspace_permission(actor_user_id,target_workspace_id,'CAPACITY') is not true
   or loadgistic_tracking.can_dispatch(actor_user_id,target_workspace_id) is not true
 then raise exception 'BUSINESS_FORBIDDEN';end if;
 if requested_page is null or requested_page not between 1 and 9999
 then raise exception 'INVALID_BUSINESS_INPUT';end if;

 -- Resolve the same live relationship used by dispatch_request_current
 -- once per vehicle, without reading a directory profile for each request.
 -- Group membership is only a filter.
 if target_vehicle_id is null or loadgistic_tracking.vehicle_on_tracking_hold(target_vehicle_id)
    or loadgistic_tracking.dispatch_available(target_vehicle_id,target_workspace_id) is not true
 then raise exception 'NOT_FOUND';end if;
 select loadgistic_identity.vehicle_partner_connection(target_workspace_id,v.id),
        loadgistic_identity.dispatch_vehicle_grant(target_workspace_id,v.id),
        public.capacity_active_driver_id(v.id)
   into partner,share_key,current_driver
   from public.vehicles v where v.id=target_vehicle_id and v.active
    and (not loadgistic_identity.hides_examples(actor_user_id)
      or not public.capacity_example_account(v.organization_id,v.provider_profile_id));
 if partner is null or share_key is null or current_driver is null
 then raise exception 'NOT_FOUND';end if;

 -- Count accepted work on the actual assigned vehicle, even after a
 -- correction. Do not substitute a personal owner grant for team access.
 with authorized as materialized (
  select s.id,s.reference,s.delivery_date,p.operational_status as status,p.origin_place_ref,p.destination_place_ref
   from public.provider_shipments p join public.tracking_sessions s on s.shipment_id=p.id
   where p.assigned_vehicle_id=target_vehicle_id
    and p.operational_status in('CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','ISSUE')
    and s.workspace_id=target_workspace_id and s.state='CONNECTED' and not s.awaiting_partner
    and public.tracking229_can_read(actor_user_id,s) and public.tracking229_source_active(s)
    and (s.origin_kind='BROKER_REQUEST' or public.tracking_business_share_active(p.id,target_workspace_id))
 ), totals as materialized (
  -- A job may close between requests. Clamp the offset against this same
  -- authorized snapshot so the operator never lands on an empty last page.
  select count(*) as active_count,least(requested_page,greatest(1,(count(*)+2)/3)) as page_no
  from authorized
 ), preview as (
  select * from authorized order by (status='ISSUE') desc,delivery_date,id limit 3
   offset (select (page_no-1)*3 from totals)
 )
 select jsonb_build_object(
   'page',t.page_no,'activeCount',t.active_count,
   'pendingCount',(select count(*) from public.tracking_sessions s
     where s.workspace_id=target_workspace_id and s.requested_vehicle_id=target_vehicle_id
      and s.origin_kind='BROKER_REQUEST' and s.state='PENDING_PROVIDER' and s.request_resolution is null
      and public.tracking229_source_active(s) and public.tracking229_can_read(actor_user_id,s)
      and s.requested_connection_id=partner and s.requested_grant_id=share_key and s.requested_driver_id=current_driver),
   -- Only catalog names. A landmark, pin, recipient, proof or load description
   -- must never appear in the selection preview, even on a same-city route.
   'shipments',coalesce((select jsonb_agg(jsonb_build_object(
      'id',a.id,'reference',a.reference,'origin',coalesce(o.name,''),
      'destination',coalesce(d.name,''),'status',a.status)
      order by (a.status='ISSUE') desc,a.delivery_date,a.id)
    from preview a left join public.place_catalog o on o.id=a.origin_place_ref
    left join public.place_catalog d on d.id=a.destination_place_ref),'[]'::jsonb))
 into result from totals t;
 return result;
end $$;

-- Preserve the existing compact response for callers that only show the
-- first three jobs. Both reads repeat exactly the same live eligibility.
create function public.dispatch_vehicle_work(actor_user_id uuid,target_workspace_id uuid,target_vehicle_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select public.dispatch_vehicle_work_page(actor_user_id,target_workspace_id,target_vehicle_id,1)-'page'
$$;
revoke all on function public.dispatch_vehicle_work(uuid,uuid,uuid),
 public.dispatch_vehicle_work_page(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.dispatch_vehicle_work(uuid,uuid,uuid),
 public.dispatch_vehicle_work_page(uuid,uuid,uuid,integer) to service_role;
notify pgrst,'reload schema';
commit;
