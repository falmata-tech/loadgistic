-- FEAT-CON-001. Catch a deadline crossed and recovered between scheduled
-- checks. The worker only evaluates accepted, currently in-hours agreements.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- The minimum allowed interval exceeds the lookback. Two bounded index
-- probes find the fixes bracketing a potential missed deadline, even on
-- devices which report every few seconds. A fix on the deadline is on time.
create function loadgistic_tracking.recovered_agreement_gaps(run_at timestamptz,slots integer)
returns integer language plpgsql set search_path=pg_catalog,pg_temp as $$
declare cutoff timestamptz;added integer;
begin
 if slots<1 then return 0;end if;
 select greatest(started_at,run_at-interval '10 minutes') into strict cutoff from loadgistic_tracking.trip_monitor_start;
 with missed as (
  select a.id,a.vehicle_id,a.workspace_id,a.gps_assignment_id,w.shift_start,w.shift_end,
    gap.started,gap.deadline,resumed.observed_at
  from loadgistic_tracking.vehicle_agreements a
  cross join lateral loadgistic_tracking.gps_shift(a,run_at) w
  join public.telematics_device_assignments device on device.id=a.gps_assignment_id and device.vehicle_id=a.vehicle_id
  join public.telematics_devices d on d.id=device.device_id
  cross join lateral (select make_interval(mins=>a.reporting_window_minutes) span) terms
  left join lateral (
   select p.observed_at from public.telematics_positions p
   where p.assignment_id=a.gps_assignment_id and p.vehicle_id=a.vehicle_id and p.device_id=device.device_id
    and p.gateway_id=d.gateway_id and p.valid and p.synthetic_transport='PROTOCOL' and p.demo_epoch is null
    and p.observed_at>=greatest(w.shift_start,device.assigned_at) and p.observed_at<=run_at-terms.span
    and p.received_at between w.shift_start and run_at
   order by p.observed_at desc limit 1
  ) prior on true
  cross join lateral (select greatest(w.shift_start,prior.observed_at) started,
    greatest(w.shift_start,prior.observed_at)+terms.span deadline) gap
  join lateral (
   select p.observed_at from public.telematics_positions p
   where p.assignment_id=a.gps_assignment_id and p.vehicle_id=a.vehicle_id and p.device_id=device.device_id
    and p.gateway_id=d.gateway_id and p.valid and p.synthetic_transport='PROTOCOL' and p.demo_epoch is null
    and p.observed_at>=greatest(w.shift_start,device.assigned_at) and p.observed_at>run_at-terms.span and p.observed_at<=run_at
    and p.received_at between w.shift_start and run_at
   order by p.observed_at limit 1
  ) resumed on true
  where a.closed_at is null and a.accepted_at is not null and a.reporting_window_minutes is not null and a.expires_at>run_at
   and a.gps_assignment_id=loadgistic_tracking.real_gps_assignment(a.vehicle_id)
   and gap.deadline>=cutoff and resumed.observed_at>gap.deadline
   and not exists(select from loadgistic_tracking.agreement_gps_cases c
    where c.agreement_id=a.id and (c.gap_started_at=gap.started
     or (c.gap_started_at<resumed.observed_at and coalesce(c.recovered_at,c.tracking_ended_at,run_at)>=gap.deadline)))
  order by gap.deadline,a.id limit slots for update of a skip locked
 )
 insert into loadgistic_tracking.agreement_gps_cases(agreement_id,vehicle_id,workspace_id,gps_assignment_id,
  shift_start,shift_end,gap_started_at,deadline_at,opened_at,recovered_at)
 select id,vehicle_id,workspace_id,gps_assignment_id,shift_start,shift_end,started,deadline,run_at,observed_at from missed
 on conflict (agreement_id,gap_started_at) do nothing;
 get diagnostics added=row_count;
 return added;
end $$;

-- Reuse the live sweep's parameters, advisory lock and total budget. A busy
-- sweep must never spawn a second review or report a recovery.
alter function public.evaluate_agreement_continuity(timestamptz,integer) set schema loadgistic_tracking;
create function public.evaluate_agreement_continuity(run_at timestamptz,requested_limit integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare result jsonb;opened integer;recovered integer;recent integer;
begin
 result:=loadgistic_tracking.evaluate_agreement_continuity(run_at,requested_limit);
 if (result->>'busy')::boolean then return result;end if;
 opened:=(result->>'opened')::int;
 recovered:=(result->>'recovered')::int;
 recent:=loadgistic_tracking.recovered_agreement_gaps(run_at,requested_limit-greatest(opened,recovered));
 return result||jsonb_build_object('opened',opened+recent,'recovered',recovered+recent);
end $$;
revoke all on function public.evaluate_agreement_continuity(timestamptz,integer),
 loadgistic_tracking.evaluate_agreement_continuity(timestamptz,integer),
 loadgistic_tracking.recovered_agreement_gaps(timestamptz,integer) from public,anon,authenticated,service_role;

-- The same partner role gate applies to review cues and offers. Only the
-- status reaches this roster. The agreement displays the private reference.
create or replace function public.workspace_partner_agreements_page(actor_user_id uuid,requested_workspace_id uuid,
 required_membership_revision bigint,requested_page integer,accepted_only boolean)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare listing jsonb;
begin
 if accepted_only is not false then raise exception 'DIRECTORY_INVALID_INPUT';end if;
 listing:=public.workspace_account_connection_page(actor_user_id,requested_workspace_id,required_membership_revision,requested_page,false);
 return jsonb_set(listing,'{items}',coalesce((
   select jsonb_agg(case when offer.label is null then entry else entry||jsonb_build_object('agreementStatus',offer.label) end order by ordinal)
   from jsonb_array_elements(listing->'items') with ordinality rows(entry,ordinal)
   left join lateral (
    select case when latest.review_state<>'RESOLVED' then 'REVIEW' when a.accepted_at is not null then 'ACTIVE'
     when a.from_team=(requested_workspace_id is not null) then 'OUTGOING' else 'INCOMING' end label
    from loadgistic_tracking.vehicle_agreements a
    left join lateral (select c.review_state from loadgistic_tracking.agreement_gps_cases c
       where c.agreement_id=a.id order by c.opened_at desc limit 1) latest on true
    where a.connection_id=(entry->>'id')::uuid
      and entry->>'canManage'='true' and entry->>'status'='ACCEPTED' and entry#>>'{account,kind}'<>'UNAVAILABLE'
      and a.closed_at is null and a.expires_at>statement_timestamp()
    order by case when latest.review_state<>'RESOLVED' then 0
     when a.accepted_at is null and a.from_team<>(requested_workspace_id is not null) then 1
     when a.accepted_at is null then 2 else 3 end limit 1
   ) offer on true
  ),'[]'::jsonb));
end $$;
notify pgrst,'reload schema';
commit;
