-- FEAT-CON-001. A plan is an instruction for an already dedicated vehicle.
-- It never creates a share, assignment, shipment, permission or GPS obligation.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create table loadgistic_tracking.fleet_shifts (
 id uuid primary key default gen_random_uuid(),
 batch_id uuid not null,
 agreement_id uuid not null references loadgistic_tracking.vehicle_agreements(id),
 planner uuid not null,
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 operation text not null check(operation in ('LOCAL','TERMINAL','GENERAL')),
 point text not null check(length(point) between 2 and 100),
 priority text not null check(priority in ('NORMAL','URGENT')),
 target smallint check(target is null or (operation='LOCAL' and target between 1 and 50)),
 note text not null check(length(note)<=200),
 revision integer not null default 1 check(revision>0),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 cancelled_at timestamptz,
 cancelled_by uuid,
 check((cancelled_at is null)=(cancelled_by is null)),
 check(ends_at>starts_at and ends_at<=starts_at+interval '24 hours')
);
create table loadgistic_tracking.fleet_shift_replies (
 shift_id uuid not null references loadgistic_tracking.fleet_shifts(id),
 revision integer not null,
 driver_id uuid not null,
 driver_period uuid not null,
 status text not null check(status in ('READY','ISSUE')),
 reply text not null check(length(reply)<=140 and (status<>'ISSUE' or length(reply)>=2)),
 replied_at timestamptz not null default clock_timestamp(),
 primary key(shift_id,revision)
);
alter table loadgistic_tracking.fleet_shifts enable row level security;
alter table loadgistic_tracking.fleet_shift_replies enable row level security;
revoke all on loadgistic_tracking.fleet_shifts,loadgistic_tracking.fleet_shift_replies from public,anon,authenticated,service_role;
create index fleet_shifts_by_agreement on loadgistic_tracking.fleet_shifts(agreement_id,ends_at);
create index dedicated_team_roster on loadgistic_tracking.vehicle_agreements(workspace_id,expires_at)
 where accepted_at is not null and closed_at is null;

-- An answer belongs to an uninterrupted assignment, not just the driver's
-- account. End the old revision even if the same driver later returns.
create function loadgistic_tracking.reset_shift_replies() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not old.active or (tg_op='UPDATE' and new.active and new.vehicle_id=old.vehicle_id
    and new.driver_user_id=old.driver_user_id) then return null;end if;
 update loadgistic_tracking.fleet_shifts s set revision=s.revision+1,updated_at=clock_timestamp()
 from loadgistic_tracking.vehicle_agreements a
 where a.vehicle_id=old.vehicle_id and a.accepted_at is not null and a.closed_at is null
   and a.expires_at>statement_timestamp() and s.agreement_id=a.id
   and s.ends_at>statement_timestamp() and s.cancelled_at is null;
 return null;
end $$;
revoke all on function loadgistic_tracking.reset_shift_replies() from public,anon,authenticated,service_role;
create trigger reset_shift_replies after delete or update of active,driver_user_id,vehicle_id
 on public.driver_vehicle_assignments for each row execute function loadgistic_tracking.reset_shift_replies();

-- Both the alert and the board use the same authorization boundaries.
create function loadgistic_tracking.fleet_shift_access(actor uuid,workspace uuid,vehicle uuid)
returns boolean language sql stable set search_path='' as $$
 select actor is not null and case
  when workspace is not null and vehicle is null then
   public.business_workspace_permission(actor,workspace,'CAPACITY') and loadgistic_tracking.can_dispatch(actor,workspace)
  when vehicle is not null and workspace is null then
   public.fleet_actor_can_use_vehicle(actor,vehicle) and
     (public.fleet_actor_can_use_vehicle(actor,vehicle,true) or public.capacity_active_driver_id(vehicle)=actor)
  else false end
$$;

-- The reservation references a specific share and partner. Reconnecting,
-- changing drivers, withdrawing authority or losing verification takes effect
-- on the next read and again on every command after the row locks are taken.
create function loadgistic_tracking.fleet_shift_roster(actor uuid,workspace uuid,vehicle uuid,stamp timestamptz,selected uuid[])
returns table(agreement_id uuid,vehicle_id uuid,driver_id uuid,driver_period uuid,number text,
 transporter text,team text,accepted_at timestamptz,expires_at timestamptz)
language sql stable set search_path='' as $$
 select a.id,v.id,d.driver_user_id,coalesce(d.dispatch_period,d.id),v.platform_number,
   coalesce(nullif(btrim(o.name),''),nullif(btrim(p.business_name),''),o.handle,p.handle),w.name,
   a.accepted_at,a.expires_at
 from loadgistic_tracking.vehicle_agreements a
 join public.business_workspaces w on w.id=a.workspace_id
 join public.vehicles v on v.id=a.vehicle_id and v.active
 join public.driver_vehicle_assignments d on d.vehicle_id=v.id and d.active
 join public.profiles driver on driver.id=d.driver_user_id and driver.active
 left join public.organizations o on o.id=v.organization_id
 left join public.provider_profiles p on p.id=v.provider_profile_id
 where loadgistic_tracking.fleet_shift_access(actor,workspace,vehicle)
   and (a.workspace_id=workspace or a.vehicle_id=vehicle)
   and (selected is null or a.id=any(selected))
   and a.accepted_at is not null and a.closed_at is null and a.expires_at>stamp
   and d.driver_user_id=public.capacity_active_driver_id(v.id)
   and public.business_network_active(a.workspace_id)
   and a.connection_id=loadgistic_identity.vehicle_partner_connection(a.workspace_id,v.id)
   and a.grant_id=loadgistic_identity.dispatch_vehicle_grant(a.workspace_id,v.id)
   and loadgistic_tracking.dispatch_available(v.id,a.workspace_id)
   and not loadgistic_tracking.vehicle_on_tracking_hold(v.id)
   and (not loadgistic_identity.hides_examples(actor)
     or case when workspace is not null then not public.capacity_example_account(v.organization_id,v.provider_profile_id)
      else not loadgistic_identity.is_example_subject('BUSINESS',w.id) end)
 order by a.expires_at,a.id limit 1000
$$;
revoke all on function loadgistic_tracking.fleet_shift_access(uuid,uuid,uuid),
 loadgistic_tracking.fleet_shift_roster(uuid,uuid,uuid,timestamptz,uuid[]) from public,anon,authenticated,service_role;

create function public.manage_fleet_shifts(actor_user_id uuid,target_workspace_id uuid,target_vehicle_id uuid,command jsonb)
returns jsonb language plpgsql security definer set search_path='' set timezone='UTC' set jit=off as $$
declare
 act text:=command->>'action'; office boolean:=target_workspace_id is not null;
 selected uuid[]; shift_key uuid; expected integer; batch uuid:=gen_random_uuid();
 start_time timestamptz; end_time timestamptz; goal smallint; stamp timestamptz;
 clean_line constant text:='[[:cntrl:]\u2028\u2029\u202a-\u202e\u2066-\u2069]';
 iso constant text:='^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\.[0-9]+)?)?(Z|[+-][0-9]{2}:[0-5][0-9])$';
 carrier record; locked integer; seen integer:=0; result jsonb;
begin
 if loadgistic_tracking.fleet_shift_access(actor_user_id,target_workspace_id,target_vehicle_id) is not true
 then raise exception 'BUSINESS_FORBIDDEN';end if;
 if jsonb_typeof(command) is distinct from 'object' or act is null or act not in ('LIST','PLAN','CANCEL','REPLY')
 then raise exception 'INVALID_BUSINESS_INPUT';end if;
 if (act in ('PLAN','CANCEL') and not office) or (act='REPLY' and
    (office or public.capacity_active_driver_id(target_vehicle_id) is distinct from actor_user_id))
 then raise exception 'BUSINESS_FORBIDDEN';end if;
 if act='LIST' then
  if command-'action'<>'{}' then raise exception 'INVALID_BUSINESS_INPUT';end if;
 elsif act='PLAN' then
  if jsonb_typeof(command->'agreementIds') is distinct from 'array'
  then raise exception 'INVALID_BUSINESS_INPUT';end if;
  if command-'{action,agreementIds,startsAt,endsAt,operation,point,priority,target,note}'::text[]<>'{}'
    or jsonb_array_length(command->'agreementIds') not between 1 and 50
    or coalesce(command->>'operation','') not in ('LOCAL','GENERAL','TERMINAL')
    or coalesce(command->>'priority','') not in ('NORMAL','URGENT')
    or jsonb_typeof(command->'point') is distinct from 'string' or (command->>'point')~clean_line
    or length(btrim(command->>'point')) not between 2 and 100
    or jsonb_typeof(command->'note') is distinct from 'string' or (command->>'note')~clean_line or length(command->>'note')>200
    or (command->'target' is distinct from 'null'::jsonb and (command->>'operation'<>'LOCAL'
        or jsonb_typeof(command->'target') is distinct from 'number' or command->>'target' !~ '^([1-9]|[1-4][0-9]|50)$'))
    or coalesce(command->>'startsAt','') !~ iso or coalesce(command->>'endsAt','') !~ iso
  then raise exception 'INVALID_BUSINESS_INPUT';end if;
  select array_agg(distinct value::uuid) into selected from jsonb_array_elements_text(command->'agreementIds');
  if array_position(selected,null) is not null or cardinality(selected)<>jsonb_array_length(command->'agreementIds')
  then raise exception 'INVALID_BUSINESS_INPUT';end if;
  goal:=(command->>'target')::smallint;
  start_time:=date_trunc('milliseconds',(command->>'startsAt')::timestamptz);
  end_time:=date_trunc('milliseconds',(command->>'endsAt')::timestamptz);
  if end_time<=start_time or end_time>start_time+interval '24 hours' then raise exception 'INVALID_BUSINESS_INPUT';end if;
 else
  if jsonb_typeof(command->'revision') is distinct from 'number' or command->>'revision' !~ '^[1-9][0-9]{0,9}$'
    or jsonb_typeof(command->'shiftId') is distinct from 'string'
    or (act='CANCEL' and command-'{action,shiftId,revision}'::text[]<>'{}')
    or (act='REPLY' and (command-'{action,shiftId,revision,status,reply}'::text[]<>'{}'
     or coalesce(command->>'status','') not in ('READY','ISSUE')
     or jsonb_typeof(command->'reply') is distinct from 'string' or (command->>'reply')~clean_line
     or length(command->>'reply')>140 or (command->>'status'='ISSUE' and length(btrim(command->>'reply'))<2)))
  then raise exception 'INVALID_BUSINESS_INPUT';end if;
  expected:=(command->>'revision')::integer;
  shift_key:=(command->>'shiftId')::uuid;
  select array[s.agreement_id] into selected from loadgistic_tracking.fleet_shifts s
   where s.id=shift_key and s.revision=expected and s.cancelled_at is null;
  if selected is null then raise exception 'FLEET_SHIFT_CONFLICT';end if;
 end if;

 if act<>'LIST' then
  if office then
   perform from public.business_workspace_members m where m.workspace_id=target_workspace_id
    and m.user_id=actor_user_id and m.active for share;
   perform from loadgistic_tracking.dispatch_delegations d where d.workspace_id=target_workspace_id
    and d.user_id=actor_user_id for share;
  end if;
  -- Serialize planning on the original reservations in a stable order.
  -- Lock the current assignment as well, before checking replies or overlap.
  perform from loadgistic_tracking.vehicle_agreements a
   join public.driver_vehicle_assignments d on d.vehicle_id=a.vehicle_id and d.active
   where a.id=any(selected) and a.accepted_at is not null and a.closed_at is null
    and (case when office then a.workspace_id=target_workspace_id else a.vehicle_id=target_vehicle_id end)
   order by a.id for share of d for update of a;
  get diagnostics locked=row_count;
  if locked<>cardinality(selected) then raise exception 'FLEET_SHIFT_CONFLICT';end if;
  if loadgistic_tracking.fleet_shift_access(actor_user_id,target_workspace_id,target_vehicle_id) is not true
   then raise exception 'BUSINESS_FORBIDDEN';end if;
  stamp:=clock_timestamp();
  if act='PLAN' and (start_time<stamp-interval '5 minutes' or end_time<=stamp)
   then raise exception 'FLEET_SHIFT_CONFLICT';end if;
  for carrier in select * from loadgistic_tracking.fleet_shift_roster(
    actor_user_id,target_workspace_id,target_vehicle_id,stamp,selected) loop
   seen:=seen+1;
   if act='PLAN' then
    -- Only one accepted reservation can cover a vehicle. Expired or released
    -- agreements never block a replacement. Adjacent shifts may share a boundary.
    if end_time>carrier.expires_at or end_time<=carrier.accepted_at or
      (select count(*) filter(where s.ends_at>stamp)>=30
        or coalesce(bool_or(s.starts_at<end_time and s.ends_at>start_time),false)
       from loadgistic_tracking.fleet_shifts s where s.agreement_id=carrier.agreement_id
        and s.cancelled_at is null and s.ends_at>least(start_time,stamp))
     then raise exception 'FLEET_SHIFT_CONFLICT';end if;
    insert into loadgistic_tracking.fleet_shifts(batch_id,agreement_id,planner,starts_at,ends_at,operation,point,priority,target,note)
    values(batch,carrier.agreement_id,actor_user_id,greatest(start_time,carrier.accepted_at),end_time,
      command->>'operation',btrim(command->>'point'),command->>'priority',goal,btrim(command->>'note'));
   else
    if act='REPLY' and carrier.driver_id<>actor_user_id then raise exception 'BUSINESS_FORBIDDEN';end if;
    update loadgistic_tracking.fleet_shifts s set revision=s.revision+1,updated_at=stamp,
      cancelled_at=case when act='CANCEL' then stamp end,cancelled_by=case when act='CANCEL' then actor_user_id end
     where s.id=shift_key and s.agreement_id=carrier.agreement_id and s.cancelled_at is null and s.ends_at>stamp
      and s.revision=expected;
    if not found then raise exception 'FLEET_SHIFT_CONFLICT';end if;
    if act='REPLY' then
     insert into loadgistic_tracking.fleet_shift_replies(shift_id,revision,driver_id,driver_period,status,reply)
     values(shift_key,expected+1,actor_user_id,carrier.driver_period,command->>'status',btrim(command->>'reply'));
    end if;
   end if;
  end loop;
  if seen<>cardinality(selected) then raise exception 'FLEET_SHIFT_CONFLICT';end if;
 end if;

 stamp:=clock_timestamp();
 with roster as materialized (
  select * from loadgistic_tracking.fleet_shift_roster(actor_user_id,target_workspace_id,target_vehicle_id,stamp,null)
 )
 select jsonb_build_object('workspaceId',target_workspace_id,'vehicleId',target_vehicle_id,'canPlan',office,
  'vehicles',case when office then coalesce((select jsonb_agg(jsonb_build_object(
   'vehicleId',r.vehicle_id,'number',r.number,'transporter',r.transporter,'agreementId',r.agreement_id,
   'until',date_trunc('milliseconds',r.expires_at)) order by r.number,r.vehicle_id) from roster r),'[]') else '[]'::jsonb end,
  'shifts',coalesce((select jsonb_agg(jsonb_build_object(
   'id',s.id,'batchId',s.batch_id,'vehicleId',r.vehicle_id,'number',r.number,'team',r.team,
   'startsAt',date_trunc('milliseconds',s.starts_at),'endsAt',date_trunc('milliseconds',s.ends_at),
   'operation',s.operation,'point',s.point,'priority',s.priority,'target',s.target,'note',s.note,
   'status',coalesce(answer.status,'SENT'),'reply',coalesce(answer.reply,''),'revision',s.revision,
   'canReply',not office and actor_user_id=r.driver_id) order by s.starts_at,r.number,s.id)
   from roster r join loadgistic_tracking.fleet_shifts s on s.agreement_id=r.agreement_id
   left join loadgistic_tracking.fleet_shift_replies answer on answer.shift_id=s.id and answer.revision=s.revision
    and answer.driver_period=r.driver_period and answer.driver_id=r.driver_id
   where s.ends_at>stamp and s.cancelled_at is null),'[]'))
 into result;
 return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format
 or numeric_value_out_of_range or invalid_time_zone_displacement_value then raise exception 'INVALID_BUSINESS_INPUT';
end $$;

-- A poll without a candidate should do no directory or document work.
create function public.fleet_shift_alert(actor_user_id uuid,target_workspace_id uuid,target_vehicle_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' set timezone='UTC' set jit=off as $$
declare
 office boolean:=target_workspace_id is not null; stamp timestamptz:=statement_timestamp();
 candidates uuid[]; result jsonb;
begin
 if actor_user_id is null or office=(target_vehicle_id is not null) then return null;end if;
 select array_agg(distinct a.id) into candidates
 from loadgistic_tracking.vehicle_agreements a
 join loadgistic_tracking.fleet_shifts s on s.agreement_id=a.id
 left join loadgistic_tracking.fleet_shift_replies answer on answer.shift_id=s.id and answer.revision=s.revision
 where a.accepted_at is not null and a.closed_at is null and a.expires_at>stamp
  and (a.workspace_id=target_workspace_id or a.vehicle_id=target_vehicle_id)
  and s.cancelled_at is null and s.ends_at>stamp
  and (case when office then answer.status='ISSUE' else answer.status is null end);
 if candidates is null then return null;end if;
 select jsonb_build_object('id',s.id,'updatedAt',date_trunc('milliseconds',s.updated_at)) into result
 from loadgistic_tracking.fleet_shift_roster(actor_user_id,target_workspace_id,target_vehicle_id,stamp,candidates) r
 join loadgistic_tracking.fleet_shifts s on s.agreement_id=r.agreement_id
 left join loadgistic_tracking.fleet_shift_replies answer on answer.shift_id=s.id and answer.revision=s.revision
   and answer.driver_period=r.driver_period and answer.driver_id=r.driver_id
 where s.ends_at>stamp and s.cancelled_at is null
   and (case when office then answer.status='ISSUE' else actor_user_id=r.driver_id and answer.status is null end)
 order by s.starts_at,r.number,s.id limit 1;
 return result;
end $$;

revoke all on function public.manage_fleet_shifts(uuid,uuid,uuid,jsonb),public.fleet_shift_alert(uuid,uuid,uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.manage_fleet_shifts(uuid,uuid,uuid,jsonb),public.fleet_shift_alert(uuid,uuid,uuid) to service_role;

notify pgrst,'reload schema';
commit;
