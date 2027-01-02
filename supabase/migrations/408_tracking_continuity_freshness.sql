-- FEAT-TRK-001 / NR-102. Preserve separate consent per shipment. Record
-- recently recovered gaps without summoning a driver for a current outage.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- The original function remains the sole state-transition and audit writer.
-- Only the evidence-aware entry point can invoke it on behalf of the service.
revoke all on function public.review_tracking_continuity_case(uuid,uuid,text,text,text)
 from public,anon,authenticated,service_role;
create function public.review_tracking_continuity_case(
 actor_user_id uuid,case_id uuid,expected_state text,decision text,reason text,
 expected_recovered_at timestamptz,expected_tracking_ended_at timestamptz
) returns text language plpgsql security definer set search_path='' as $$
declare c public.tracking_continuity_cases%rowtype;
begin
 if public.managed_actor_has_permission(actor_user_id,'TRUST') is not true then raise exception 'FORBIDDEN';end if;
 select * into c from public.tracking_continuity_cases where id=case_id for update;
 if not found or c.review_state is distinct from expected_state or c.recovered_at is distinct from expected_recovered_at
  or c.tracking_ended_at is distinct from expected_tracking_ended_at then raise exception 'TRACKING_CONTINUITY_CASE_CHANGED';end if;

 -- A fresh fix or trip closure can precede the next sweep. Require its recorded
 -- evidence before applying a hold. Restoring access must remain available.
 if decision='HOLD' and c.recovered_at is null and c.tracking_ended_at is null and (
  exists(select from public.provider_shipments p where p.id=c.shipment_id
   and (p.operational_status in('COMPLETED','CANCELLED') or p.tracking_gps_assignment_id is distinct from c.gps_assignment_id))
  or exists(select from public.tracking_continuity_terms t join public.telematics_positions g
    on g.assignment_id=c.gps_assignment_id and g.vehicle_id=c.vehicle_id
    where t.session_id=c.session_id and t.revision=c.terms_revision
     and g.valid and g.synthetic_transport='PROTOCOL' and g.demo_epoch is null and g.observed_at>c.gap_started_at
     and g.observed_at>statement_timestamp()-make_interval(mins=>t.reporting_window_minutes)
     and g.observed_at<=statement_timestamp())
 ) then raise exception 'TRACKING_CONTINUITY_CASE_CHANGED';end if;
 return public.review_tracking_continuity_case(actor_user_id,case_id,expected_state,decision,reason);
end $$;
revoke all on function public.review_tracking_continuity_case(uuid,uuid,text,text,text,timestamptz,timestamptz)
 from public,anon,authenticated;
grant execute on function public.review_tracking_continuity_case(uuid,uuid,text,text,text,timestamptz,timestamptz)
 to service_role;

-- This cutoff is initialized once in the installing database. Delayed workers
-- must never create retroactive incidents preceding the rollout.
create table loadgistic_tracking.trip_monitor_start (
 singleton boolean primary key default true check(singleton),
 started_at timestamptz not null default clock_timestamp()
);
alter table loadgistic_tracking.trip_monitor_start enable row level security;
revoke all on loadgistic_tracking.trip_monitor_start from public,anon,authenticated,service_role;
insert into loadgistic_tracking.trip_monitor_start default values;

-- At most one 30+ minute gap can end in the last ten minutes. Split the
-- timeline at (sweep time - the agreed window). The latest usable observation
-- before that split and the first after it are indexed probes, independent
-- of trip length and device frequency. An on-time fix bridges the interval.
create function loadgistic_tracking.recovered_trip_gaps(run_at timestamptz,slots integer)
returns integer language plpgsql set search_path='' as $$
declare cutoff timestamptz;added integer;
begin
 if slots<1 then return 0;end if;
 select greatest(started_at,run_at-interval '10 minutes') into strict cutoff from loadgistic_tracking.trip_monitor_start;
 with missed as (
  select s.id session_id,t.revision,p.id shipment_id,p.assigned_vehicle_id,p.tracking_gps_assignment_id,
    gap.started,gap.deadline,prior.observed_at last_seen,resumed.observed_at resumed_at
  from public.tracking_continuity_terms t
  join public.tracking_sessions s on s.id=t.session_id
  join public.provider_shipments p on p.id=s.shipment_id
  join public.telematics_device_assignments gps on gps.id=p.tracking_gps_assignment_id and gps.vehicle_id=p.assigned_vehicle_id
  join public.telematics_devices device on device.id=gps.device_id and not device.synthetic
  join lateral (
   select e.created_at from public.provider_shipment_events e
    where e.shipment_id=p.id and e.event_type='STATUS' and e.status='IN_TRANSIT' and e.created_at<=run_at
    order by e.created_at limit 1
  ) pickup on true
  cross join lateral (select greatest(pickup.created_at,t.accepted_at,p.tracking_source_started_at,p.location_reset_at) origin,
    make_interval(mins=>t.reporting_window_minutes) duration) terms
  left join lateral (
   select g.observed_at from public.telematics_positions g
    where g.assignment_id=p.tracking_gps_assignment_id and g.vehicle_id=p.assigned_vehicle_id
     and g.valid and g.synthetic_transport='PROTOCOL' and g.demo_epoch is null
     and g.observed_at>=terms.origin and g.observed_at<=run_at-terms.duration
    order by g.observed_at desc limit 1
  ) prior on true
  cross join lateral (select greatest(terms.origin,prior.observed_at) started,
    greatest(terms.origin,prior.observed_at)+terms.duration deadline) gap
  join lateral (
   select g.observed_at from public.telematics_positions g
    where g.assignment_id=p.tracking_gps_assignment_id and g.vehicle_id=p.assigned_vehicle_id
     and g.valid and g.synthetic_transport='PROTOCOL' and g.demo_epoch is null
     and g.observed_at>run_at-terms.duration and g.observed_at<=run_at
    order by g.observed_at limit 1
  ) resumed on true
  where t.state='ACCEPTED' and t.accepted_at<=run_at and s.state='CONNECTED'
   and s.provider_location_consent and not s.awaiting_partner and p.tracking_mode='LOCATION_AND_STATUS'
   and p.tracking_location_source='GPS' and p.operational_status in('IN_TRANSIT','UNLOADING','ISSUE')
   and gap.deadline>=cutoff and resumed.observed_at>gap.deadline
   and not exists(select from public.tracking_continuity_cases c where c.session_id=s.id and c.terms_revision=t.revision
    and c.gps_assignment_id=p.tracking_gps_assignment_id and (c.gap_started_at=gap.started
      or c.gap_started_at<resumed.observed_at and coalesce(c.recovered_at,c.tracking_ended_at,run_at)>=gap.deadline))
  order by gap.deadline,s.id limit slots for update of s,p skip locked
 )
 insert into public.tracking_continuity_cases(session_id,terms_revision,shipment_id,vehicle_id,gps_assignment_id,
   gap_started_at,deadline_at,opened_at,last_usable_fix_at,recovered_at)
 select session_id,revision,shipment_id,assigned_vehicle_id,tracking_gps_assignment_id,
   started,deadline,run_at,last_seen,resumed_at from missed
 on conflict(session_id,terms_revision,gps_assignment_id,gap_started_at) do nothing;
 get diagnostics added=row_count;
 return added;
end $$;
revoke all on function loadgistic_tracking.recovered_trip_gaps(timestamptz,integer) from public,anon,authenticated,service_role;

-- Preserve the monitored entry point, database clock, advisory lock,
-- authorized worker and existing terminal/recovery/live deadline ordering.
do $migration$
declare definition text:=pg_get_functiondef('public.evaluate_tracking_continuity(timestamptz,integer)'::regprocedure);
 anchor text:='get diagnostics opened = row_count;';
begin
 if length(definition)-length(replace(definition,anchor,''))<>length(anchor)
   or strpos(definition,'pg_try_advisory_xact_lock(8030307)')=0 or strpos(definition,'recovered_trip_gaps')<>0
 then raise exception 'TRIP_CONTINUITY_SWEEP_CHANGED';end if;
 execute replace(definition,anchor,$new$get diagnostics opened = row_count;
  declare recent integer;
  begin
    recent:=loadgistic_tracking.recovered_trip_gaps(run_at,requested_limit-greatest(opened,changed));
    opened:=opened+recent;
    changed:=changed+recent;
  end;$new$);
end $migration$;
notify pgrst,'reload schema';
commit;
