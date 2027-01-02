-- FEAT-CON-001. Count authenticated, committed reports from an already
-- sharing phone only while its assigned driver and both partners agree.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- Hardware keeps its existing source and assignment. For PHONE, the authority
-- UUID points to a single grant below, never to the device or driver's account.
alter table loadgistic_tracking.vehicle_agreements add column reporting_source text
 check(reporting_source is null or (reporting_source='PHONE' and reporting_window_minutes is not null));
create table loadgistic_tracking.shift_phone_permissions(
 id uuid primary key default gen_random_uuid(),
 vehicle_id uuid not null,
 driver_id uuid not null,
 assignment_id uuid not null,
 binding_id uuid not null references public.phone_location_bindings(id) on delete cascade,
 binding_revision uuid not null,
 installation_id uuid not null,
 source_stamp timestamptz,
 granted_at timestamptz not null default clock_timestamp(),
 revoked_at timestamptz,
 revision uuid not null default gen_random_uuid()
);
alter table loadgistic_tracking.shift_phone_permissions enable row level security;
revoke all on loadgistic_tracking.shift_phone_permissions from public,anon,authenticated,service_role;
create unique index shift_phone_live on loadgistic_tracking.shift_phone_permissions(vehicle_id) where revoked_at is null;
create index shift_phone_history on loadgistic_tracking.shift_phone_permissions(binding_id,granted_at desc);

-- Registration can precede OS permission. It is never sufficient to opt in.
-- Require a recent genuine native capacity update to turn checks on. After
-- that, do not demand freshness merely to check for a missed report.
create function loadgistic_tracking.shift_phone(target uuid,at_time timestamptz)
returns table(binding_id uuid,binding_revision uuid,installation_id uuid,driver_id uuid,
 assignment_id uuid,source_stamp timestamptz,ready boolean)
language sql stable set search_path=pg_catalog,pg_temp as $$
 select b.id,b.revision,b.installation_id,b.actor_user_id,a.id,s.selected_at,
   exists(select from public.vehicle_driver_locations l
     join public.phone_location_report_receipts r on r.binding_id=l.phone_binding_id and r.observed_at=l.observed_at
     where l.vehicle_id=target and l.driver_user_id=b.actor_user_id and l.phone_binding_id=b.id
      and l.demo_epoch is null and l.observed_at=l.updated_at and r.report_id=b.last_report_id
      and l.observed_at between greatest(at_time-interval '30 minutes',b.created_at,a.assigned_at,s.selected_at) and at_time
      and r.created_at between l.observed_at-interval '30 seconds' and least(l.observed_at+interval '2 minutes',at_time))
 from public.phone_location_bindings b
 join public.driver_vehicle_assignments a on a.vehicle_id=b.vehicle_id and a.driver_user_id=b.actor_user_id and a.active
 join auth.sessions sess on sess.id=b.auth_session_id and sess.user_id=b.actor_user_id
 left join public.telematics_location_sources s on s.vehicle_id=b.vehicle_id
 where b.vehicle_id=target and b.revoked_at is null and b.expires_at>at_time and b.created_at<=at_time
  and (sess.not_after is null or sess.not_after>at_time)
  and coalesce(s.source,'MOBILE')='MOBILE' and public.phone_location_binding_is_current(b.id)
$$;

create function loadgistic_tracking.shift_phone_permission(target uuid,at_time timestamptz)
returns uuid language sql stable set search_path=pg_catalog,pg_temp as $$
 select p.id from loadgistic_tracking.shift_phone_permissions p
 join loadgistic_tracking.shift_phone(target,at_time) b on b.binding_id=p.binding_id and b.driver_id=p.driver_id
  and b.assignment_id=p.assignment_id and b.binding_revision=p.binding_revision
  and b.installation_id=p.installation_id and b.source_stamp is not distinct from p.source_stamp
 where p.vehicle_id=target and p.revoked_at is null and p.granted_at<=at_time
$$;

-- Serialize a decision with driver changes, takeovers and acceptance on the
-- same vehicle. Never expose the binding, account, installation or position.
create function public.agreement_phone_consent(actor_user_id uuid,target_vehicle_id uuid,command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare b record;consent loadgistic_tracking.shift_phone_permissions%rowtype;
 stamp timestamptz;enabled boolean;version uuid;
begin
 if jsonb_typeof(command) is distinct from 'object' or (command<>'{}'::jsonb and
   (command-'{enabled,revision}'::text[]<>'{}'::jsonb or jsonb_typeof(command->'enabled') is distinct from 'boolean'
    or coalesce(command->>'revision','')!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'))
  then raise exception 'DIRECTORY_INVALID_INPUT';end if;
 perform 1 from public.vehicles v where v.id=target_vehicle_id and v.active for update;
 if not found or actor_user_id is null or public.capacity_active_driver_id(target_vehicle_id) is distinct from actor_user_id
  or not public.fleet_actor_can_use_vehicle(actor_user_id,target_vehicle_id) then raise exception 'FORBIDDEN';end if;
 stamp:=clock_timestamp();
 select * into b from loadgistic_tracking.shift_phone(target_vehicle_id,stamp) where driver_id=actor_user_id;
 if not found then
  if command<>'{}'::jsonb then raise exception 'AGREEMENT_GPS_REQUIRED';end if;
  return jsonb_build_object('available',false,'enabled',false,'revision',null);
 end if;
 select * into consent from loadgistic_tracking.shift_phone_permissions p where p.binding_id=b.binding_id
 order by p.granted_at desc limit 1;
 enabled:=loadgistic_tracking.shift_phone_permission(target_vehicle_id,stamp) is not null;
 version:=coalesce(consent.revision,b.binding_revision);
 if command<>'{}'::jsonb then
  if version is distinct from (command->>'revision')::uuid then raise exception 'AGREEMENT_CONFLICT';end if;
  if (command->>'enabled')::boolean<>enabled then
   if not enabled and not b.ready then raise exception 'AGREEMENT_GPS_REQUIRED';end if;
   update loadgistic_tracking.shift_phone_permissions set revoked_at=stamp,revision=gen_random_uuid()
    where vehicle_id=target_vehicle_id and revoked_at is null returning revision into version;
   if not enabled then
    insert into loadgistic_tracking.shift_phone_permissions(vehicle_id,driver_id,assignment_id,binding_id,
      binding_revision,installation_id,source_stamp,granted_at)
     values(target_vehicle_id,actor_user_id,b.assignment_id,b.binding_id,b.binding_revision,b.installation_id,b.source_stamp,stamp)
     returning revision into version;
   end if;
   enabled:=not enabled;
  end if;
 end if;
 return jsonb_build_object('available',b.ready,'enabled',enabled,'revision',version);
end $$;

-- A permission cannot spring back to life after an intervening GPS/manual
-- selection, including when an explicit source is subsequently deleted.
create function loadgistic_tracking.release_shift_phone_source()
returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 if tg_op='UPDATE' and new.source=old.source and new.selected_at=old.selected_at then return null;end if;
 update loadgistic_tracking.shift_phone_permissions set revoked_at=clock_timestamp(),revision=gen_random_uuid()
  where vehicle_id=case when tg_op='DELETE' then old.vehicle_id else new.vehicle_id end and revoked_at is null;
 return null;
end $$;
create trigger release_shift_phone_selection after insert or delete or update of source,selected_at on public.telematics_location_sources
 for each row execute function loadgistic_tracking.release_shift_phone_source();

-- A validated receipt alone can also describe a throttled attempt. Mark an
-- existing receipt only after the underlying foreground fix or shipment
-- event was actually saved, in-hours. No new coordinates or observation
-- history. Ignore simulation, browsers, unbound writes and older fixes.
alter table public.phone_location_report_receipts add column work_shift_fix boolean not null default false;
create index phone_shift_observations on public.phone_location_report_receipts(binding_id,observed_at)
 where work_shift_fix;
create or replace function loadgistic_tracking.gps_shift(a loadgistic_tracking.vehicle_agreements,at_time timestamptz)
returns table(shift_start timestamptz,shift_end timestamptz)
language sql stable set search_path=pg_catalog,pg_temp as $$
 with local_clock as (select at_time at time zone 'Africa/Addis_Ababa' stamp),
 dates as (select stamp::date-(stamp::time<a.shift_start_eat)::int as day from local_clock),
 bounds as (select day,
  greatest((day+a.shift_start_eat) at time zone 'Africa/Addis_Ababa',a.accepted_at) as opened,
  least(((day+(a.shift_end_eat<a.shift_start_eat)::int)+a.shift_end_eat) at time zone 'Africa/Addis_Ababa',a.expires_at) as ended
  from dates)
 select opened,ended from bounds where a.accepted_at is not null and a.closed_at is null
  and a.reporting_window_minutes is not null and at_time>=opened and at_time<ended
  and (a.reporting_source is null or a.gps_assignment_id=loadgistic_tracking.shift_phone_permission(a.vehicle_id,at_time))
  and (a.work_schedule='DAILY' or extract(isodow from day)<=5)
$$;

create function loadgistic_tracking.confirm_shift_phone_report()
returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare vehicle uuid;driver uuid;observed timestamptz;stamp timestamptz:=clock_timestamp();
begin
 if tg_table_name='vehicle_driver_locations' then
  if new.demo_epoch is not null or new.observed_at is distinct from new.updated_at then return null;end if;
  vehicle:=new.vehicle_id;driver:=new.driver_user_id;observed:=new.observed_at;
 else
  if new.location_source is distinct from 'DEVICE_OBSCURED' or new.location_lat is null or new.location_lng is null then return null;end if;
  select s.assigned_vehicle_id into vehicle from public.provider_shipments s
   where s.id=new.shipment_id and s.assigned_driver_user_id=new.created_by
    and s.tracking_mode='LOCATION_AND_STATUS' and s.tracking_location_source='MOBILE';
  driver:=new.created_by;observed:=new.location_observed_at;
 end if;
 if vehicle is null or observed is null then return null;end if;
 update public.phone_location_report_receipts r set work_shift_fix=true
 from loadgistic_tracking.vehicle_agreements a
 join loadgistic_tracking.shift_phone_permissions p on p.id=a.gps_assignment_id
 join public.phone_location_bindings b on b.id=p.binding_id
 cross join lateral loadgistic_tracking.gps_shift(a,stamp) w
 where a.vehicle_id=vehicle and a.reporting_source='PHONE' and a.closed_at is null and a.accepted_at is not null
  and a.expires_at>stamp and p.driver_id=driver and p.binding_id=new.phone_binding_id
  and b.last_observed_at=observed and r.binding_id=b.id and r.report_id=b.last_report_id
  and not r.work_shift_fix and r.observed_at=observed and observed>=w.shift_start and observed<w.shift_end
  and r.created_at between greatest(w.shift_start,observed-interval '30 seconds') and least(stamp,observed+interval '2 minutes');
 return null;
end $$;
create trigger phone_shift_capacity after insert or update of phone_binding_id,observed_at on public.vehicle_driver_locations
 for each row when (new.phone_binding_id is not null and new.observed_at is not null)
 execute function loadgistic_tracking.confirm_shift_phone_report();
create trigger phone_shift_shipment after insert or update of phone_binding_id,location_observed_at on public.provider_shipment_events
 for each row when (new.phone_binding_id is not null and new.location_observed_at is not null)
 execute function loadgistic_tracking.confirm_shift_phone_report();

-- The original hardware predicate remains intact. The phone branch never
-- looks at another assignment, a manual pin or a hardware position.
alter function loadgistic_tracking.last_shift_report(loadgistic_tracking.vehicle_agreements,timestamptz,timestamptz)
 rename to hardware_shift_report;
create function loadgistic_tracking.last_shift_report(a loadgistic_tracking.vehicle_agreements,shift_start timestamptz,at_time timestamptz)
returns timestamptz language sql stable set search_path=pg_catalog,pg_temp as $$
 select case when a.reporting_source is null then loadgistic_tracking.hardware_shift_report(a,shift_start,at_time)
 else (
  select r.observed_at from loadgistic_tracking.shift_phone_permissions p
   join public.phone_location_report_receipts r on r.binding_id=p.binding_id and r.work_shift_fix
   cross join lateral loadgistic_tracking.gps_shift(a,at_time) w
   where p.id=a.gps_assignment_id and r.observed_at between greatest(w.shift_start,shift_start) and at_time
    and r.created_at between greatest(w.shift_start,shift_start,r.observed_at-interval '30 seconds') and least(r.observed_at+interval '2 minutes',at_time)
   order by r.observed_at desc limit 1
 ) end
$$;

-- Close the monitoring interval without erasing an earlier missed deadline
-- or changing the dispatch commitment. No recovery can occur after opt-out.
do $stop$
declare definition text:=pg_get_functiondef('loadgistic_tracking.evaluate_agreement_continuity(timestamptz,integer)'::regprocedure);
 anchor text:='and (a.closed_at is not null or run_at>=c.shift_end)';
begin
 if length(definition)-length(replace(definition,anchor,''))<>length(anchor) then raise exception 'AGREEMENT_SWEEP_CHANGED';end if;
 execute replace(definition,anchor,$replacement$and (a.closed_at is not null or run_at>=c.shift_end or
  (a.reporting_source='PHONE' and a.gps_assignment_id is distinct from loadgistic_tracking.shift_phone_permission(a.vehicle_id,run_at)))$replacement$);
end $stop$;

-- A recovery can occur between two polls. Use the same deadline lookback
-- and the remainder of the same work budget as the hardware worker.
alter function loadgistic_tracking.recovered_agreement_gaps(timestamptz,integer) rename to recovered_hardware_gaps;
create function loadgistic_tracking.recovered_agreement_gaps(run_at timestamptz,slots integer)
returns integer language plpgsql set search_path=pg_catalog,pg_temp as $$
declare cutoff timestamptz;hardware integer;added integer;
begin
 hardware:=loadgistic_tracking.recovered_hardware_gaps(run_at,slots);
 if slots<=hardware then return hardware;end if;
 select greatest(started_at,run_at-interval '10 minutes') into strict cutoff from loadgistic_tracking.trip_monitor_start;
 with missed as (
  select a.id,a.vehicle_id,a.workspace_id,a.gps_assignment_id,w.shift_start,w.shift_end,
    gap.started,gap.deadline,resumed.observed_at
  from loadgistic_tracking.vehicle_agreements a
  join loadgistic_tracking.shift_phone_permissions p on p.id=a.gps_assignment_id
  cross join lateral loadgistic_tracking.gps_shift(a,run_at) w
  cross join lateral (select make_interval(mins=>a.reporting_window_minutes) span) terms
  left join lateral (
   select r.observed_at from public.phone_location_report_receipts r
   where r.binding_id=p.binding_id and r.work_shift_fix and r.observed_at between w.shift_start and run_at-terms.span
    and r.created_at between greatest(w.shift_start,r.observed_at-interval '30 seconds') and least(r.observed_at+interval '2 minutes',run_at)
   order by r.observed_at desc limit 1
  ) prior on true
  cross join lateral (select greatest(w.shift_start,prior.observed_at) started,
    greatest(w.shift_start,prior.observed_at)+terms.span deadline) gap
  join lateral (
   select r.observed_at from public.phone_location_report_receipts r
   where r.binding_id=p.binding_id and r.work_shift_fix and r.observed_at>=w.shift_start
    and r.observed_at>run_at-terms.span and r.observed_at<=run_at
    and r.created_at between greatest(w.shift_start,r.observed_at-interval '30 seconds') and least(r.observed_at+interval '2 minutes',run_at)
   order by r.observed_at limit 1
  ) resumed on true
  where a.reporting_source='PHONE' and a.closed_at is null and a.accepted_at is not null and a.expires_at>run_at
   and gap.deadline>=cutoff and resumed.observed_at>gap.deadline
   and not exists(select from loadgistic_tracking.agreement_gps_cases c
    where c.agreement_id=a.id and (c.gap_started_at=gap.started
     or (c.gap_started_at<resumed.observed_at and coalesce(c.recovered_at,c.tracking_ended_at,run_at)>=gap.deadline)))
  order by gap.deadline,a.id limit (slots-hardware) for update of a skip locked
 )
 insert into loadgistic_tracking.agreement_gps_cases(agreement_id,vehicle_id,workspace_id,gps_assignment_id,
  shift_start,shift_end,gap_started_at,deadline_at,opened_at,recovered_at)
 select id,vehicle_id,workspace_id,gps_assignment_id,shift_start,shift_end,started,deadline,run_at,observed_at from missed
 on conflict(agreement_id,gap_started_at) do nothing;
 get diagnostics added=row_count;
 return hardware+added;
end $$;
create or replace function loadgistic_tracking.agreement_gps_terms(a loadgistic_tracking.vehicle_agreements)
returns jsonb language sql stable set search_path=pg_catalog,pg_temp as $$
 select case when a.reporting_window_minutes is not null then jsonb_build_object(
  'schedule',a.work_schedule,'start',to_char(a.shift_start_eat,'HH24:MI'),'end',to_char(a.shift_end_eat,'HH24:MI'),
  'minutes',a.reporting_window_minutes) ||
   case when a.reporting_source='PHONE' then '{"source":"PHONE"}'::jsonb else '{}'::jsonb end end
$$;

create or replace function public.manage_vehicle_agreements_v2(actor_user_id uuid,requested_workspace_id uuid,required_membership_revision bigint,
 partner_id uuid,requested_page integer,command jsonb,gps_enabled boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare
 gps jsonb:=command->'gps';requested_action text:=command->>'action';result jsonb;
 row_item jsonb;rows jsonb:='[]';offer loadgistic_tracking.vehicle_agreements%rowtype;case_row loadgistic_tracking.agreement_gps_cases%rowtype;
 key_vehicle uuid;assignment uuid;phone_key uuid;stamp timestamptz;gps_status text;shift_begins timestamptz;
begin
 if gps is not null then
  if gps_enabled is not true then raise exception 'AGREEMENT_GPS_DISABLED';end if;
  if requested_action not in ('PROPOSE','ACCEPT') or requested_action is null or jsonb_typeof(gps)<>'object'
    or (gps?'source' and (gps->>'source') is distinct from 'PHONE')
    or gps-'{source,schedule,start,end,minutes}'::text[]<>'{}'::jsonb or not gps?&array['schedule','start','end','minutes']
    or coalesce(gps->>'schedule','') not in ('WEEKDAYS','DAILY') or jsonb_typeof(gps->'minutes')<>'number'
    or gps->>'minutes' not in ('30','60','120')
    or coalesce(gps->>'start','')!~'^([01][0-9]|2[0-3]):[0-5][0-9]$' or coalesce(gps->>'end','')!~'^([01][0-9]|2[0-3]):[0-5][0-9]$'
  then raise exception 'DIRECTORY_INVALID_INPUT';end if;
  if (gps->>'end')::time-(gps->>'start')::time+(case when (gps->>'start')>(gps->>'end') then interval '1 day' else interval '0' end)
    <=make_interval(mins=>(gps->>'minutes')::int)
  then raise exception 'DIRECTORY_INVALID_INPUT';end if;
 end if;
 -- Validate the actor, partner, current grant, role and existing work first.
 -- Any later mismatch rolls this transaction back, including superseded offers.
 result:=loadgistic_tracking.manage_vehicle_agreements(actor_user_id,requested_workspace_id,required_membership_revision,
  partner_id,requested_page,command-'gps');
 if requested_action='ACCEPT' or (requested_action='PROPOSE' and gps is not null) then
  if requested_action='PROPOSE' then
   select * into strict offer from loadgistic_tracking.vehicle_agreements a
    where a.connection_id=partner_id and a.vehicle_id=(command->>'vehicleId')::uuid and a.accepted_at is null
     and a.closed_at is null and a.expires_at>clock_timestamp() for update;
  else
   select * into strict offer from loadgistic_tracking.vehicle_agreements a where a.id=(command->>'agreementId')::uuid for update;
   if loadgistic_tracking.agreement_gps_terms(offer) is distinct from gps then raise exception 'AGREEMENT_CONFLICT';end if;
  end if;
  if gps is not null then
   if gps->>'source'='PHONE' then
    assignment:=loadgistic_tracking.shift_phone_permission(offer.vehicle_id,clock_timestamp());
    perform 1 from loadgistic_tracking.shift_phone_permissions p
     join public.phone_location_bindings b on b.id=p.binding_id and b.revoked_at is null and b.expires_at>clock_timestamp()
     where p.id=assignment and p.revoked_at is null for share of p,b;
    if not found then raise exception 'AGREEMENT_GPS_REQUIRED';end if;
   else
    assignment:=loadgistic_tracking.real_gps_assignment(offer.vehicle_id);
    perform 1 from public.telematics_device_assignments a
    join public.telematics_devices d on d.id=a.device_id and d.active and not d.synthetic
    join public.telematics_gateways g on g.id=d.gateway_id and g.active and not g.synthetic_only
    join public.telematics_location_sources s on s.vehicle_id=a.vehicle_id and s.source='GPS'
    where a.id=assignment and a.ended_at is null for share of a,d,g,s;
    if not found then raise exception 'AGREEMENT_GPS_REQUIRED';end if;
   end if;
   if requested_action='ACCEPT' and offer.gps_assignment_id is distinct from assignment
    then raise exception 'AGREEMENT_GPS_REQUIRED';end if;
   if requested_action='PROPOSE' then
    update loadgistic_tracking.vehicle_agreements set gps_assignment_id=assignment,reporting_source=gps->>'source',work_schedule=gps->>'schedule',
     reporting_window_minutes=(gps->>'minutes')::int,shift_start_eat=(gps->>'start')::time,shift_end_eat=(gps->>'end')::time
     where id=offer.id;
   end if;
  end if;
 end if;

 stamp:=clock_timestamp();
 for row_item in select value from jsonb_array_elements(result->'items') loop
  key_vehicle:=(row_item->>'vehicleId')::uuid;
  assignment:=loadgistic_tracking.real_gps_assignment(key_vehicle);
  phone_key:=loadgistic_tracking.shift_phone_permission(key_vehicle,stamp);
  select * into offer from loadgistic_tracking.vehicle_agreements a where a.id=(row_item#>>'{agreement,id}')::uuid;
  row_item:=row_item||jsonb_build_object('gpsEnabled',gps_enabled is true,'gpsReady',gps_enabled is true and assignment is not null
   and (offer.gps_assignment_id is null or (offer.reporting_source is null and offer.gps_assignment_id=assignment)),
   'phoneReady',gps_enabled is true and phone_key is not null
    and (offer.gps_assignment_id is null or (offer.reporting_source='PHONE' and offer.gps_assignment_id=phone_key)));
  if offer.reporting_window_minutes is not null then
   select * into case_row from loadgistic_tracking.agreement_gps_cases c where c.agreement_id=offer.id order by c.opened_at desc limit 1;
   select w.shift_start into shift_begins from loadgistic_tracking.gps_shift(offer,stamp) w;
   gps_status:=case
    when offer.reporting_source='PHONE' and offer.accepted_at is not null
     and offer.gps_assignment_id is distinct from phone_key then 'STOPPED'
    when case_row.recovered_at is not null and case_row.review_state<>'RESOLVED' then 'RECOVERED'
    when case_row.id is not null and case_row.review_state<>'RESOLVED' then 'REVIEW'
    when shift_begins is not null and loadgistic_tracking.last_shift_report(offer,shift_begins,stamp)>
      stamp-make_interval(mins=>offer.reporting_window_minutes) then 'REPORTING'
    else 'SCHEDULED' end;
   row_item:=jsonb_set(row_item,'{agreement}',row_item->'agreement'||jsonb_strip_nulls(jsonb_build_object(
    'gps',loadgistic_tracking.agreement_gps_terms(offer),'gpsStatus',gps_status,
    'gpsCase',case when case_row.id is not null then jsonb_build_object('id',case_row.id,'deadline',case_row.deadline_at,'state',case_row.review_state,
      'recovered',case_row.recovered_at is not null) end)));
  end if;
  rows:=rows||jsonb_build_array(row_item);
 end loop;
 return jsonb_set(result,'{items}',rows);
end $$;

revoke all on function loadgistic_tracking.shift_phone(uuid,timestamptz),
 loadgistic_tracking.shift_phone_permission(uuid,timestamptz),
 loadgistic_tracking.release_shift_phone_source(),loadgistic_tracking.confirm_shift_phone_report(),
 loadgistic_tracking.gps_shift(loadgistic_tracking.vehicle_agreements,timestamptz),
 loadgistic_tracking.last_shift_report(loadgistic_tracking.vehicle_agreements,timestamptz,timestamptz),
 loadgistic_tracking.hardware_shift_report(loadgistic_tracking.vehicle_agreements,timestamptz,timestamptz),
 loadgistic_tracking.recovered_hardware_gaps(timestamptz,integer),
 loadgistic_tracking.recovered_agreement_gaps(timestamptz,integer),
 loadgistic_tracking.agreement_gps_terms(loadgistic_tracking.vehicle_agreements),
 public.agreement_phone_consent(uuid,uuid,jsonb),
 public.manage_vehicle_agreements_v2(uuid,uuid,bigint,uuid,integer,jsonb,boolean)
 from public,anon,authenticated,service_role;
grant execute on function public.agreement_phone_consent(uuid,uuid,jsonb),
 public.manage_vehicle_agreements_v2(uuid,uuid,bigint,uuid,integer,jsonb,boolean) to service_role;
notify pgrst,'reload schema';
commit;
