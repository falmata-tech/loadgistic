-- FEAT-TRK-001. An accepted agreement defines its own GPS reporting deadline.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

create table public.tracking_continuity_cases (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.tracking_sessions(id) on delete cascade,
  terms_revision bigint not null,
  shipment_id uuid not null references public.provider_shipments(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete restrict,
  gps_assignment_id uuid not null,
  gap_started_at timestamptz not null,
  deadline_at timestamptz not null,
  opened_at timestamptz not null,
  last_usable_fix_at timestamptz,
  recovered_at timestamptz,
  tracking_ended_at timestamptz,
  review_state text not null default 'NEEDS_REVIEW'
    check (review_state in ('NEEDS_REVIEW', 'DISMISSED', 'ON_HOLD', 'RESTORED')),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  review_reason text,
  check (gap_started_at < deadline_at and deadline_at <= opened_at),
  check (last_usable_fix_at is null or last_usable_fix_at <= gap_started_at),
  unique (session_id, terms_revision, gps_assignment_id, gap_started_at),
  foreign key (session_id, terms_revision)
    references public.tracking_continuity_terms(session_id, revision) on delete cascade
);

alter table public.tracking_continuity_cases enable row level security;
revoke all on public.tracking_continuity_cases from public, anon, authenticated, service_role;

create table public.tracking_continuity_case_reviews (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.tracking_continuity_cases(id) on delete cascade,
  reviewer_user_id uuid references public.profiles(id) on delete set null,
  previous_state text not null,
  next_state text not null,
  reason text not null,
  created_at timestamptz not null default clock_timestamp()
);
alter table public.tracking_continuity_case_reviews enable row level security;
revoke all on public.tracking_continuity_case_reviews from public, anon, authenticated, service_role;
create index tracking_continuity_case_reviews_case_idx on public.tracking_continuity_case_reviews(case_id, created_at);

create index tracking_continuity_cases_open_idx on public.tracking_continuity_cases(session_id, opened_at)
  where recovered_at is null and tracking_ended_at is null;

create index tracking_continuity_pickup_idx on public.provider_shipment_events(shipment_id, created_at)
  where event_type = 'STATUS' and status = 'IN_TRANSIT';

create index tracking_continuity_holds_idx on public.tracking_continuity_cases(vehicle_id)
  where review_state = 'ON_HOLD';

create index tracking_continuity_gps_observed_idx on public.telematics_positions(assignment_id, vehicle_id, observed_at desc)
  where valid and synthetic_transport = 'PROTOCOL' and demo_epoch is null;

create function public.evaluate_tracking_continuity(run_at timestamptz, requested_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  changed integer := 0;
  ended integer := 0;
  opened integer := 0;
begin
  if run_at is null or not isfinite(run_at) or requested_limit is null or requested_limit not between 1 and 100 then
    raise exception 'INVALID_TRACKING_CONTINUITY_SWEEP_LIMIT';
  end if;
  -- Only one worker handles an interruption at a time. A delayed or repeated
  -- invocation can see a recovered signal without creating another case.
  if not pg_try_advisory_xact_lock(8030307) then
    return jsonb_build_object('opened', 0, 'recovered', 0, 'ended', 0, 'busy', true);
  end if;

  with terminal as (
    select c.id from public.tracking_continuity_cases c
    join public.provider_shipments p on p.id = c.shipment_id
    where c.recovered_at is null and c.tracking_ended_at is null
      and (p.operational_status in ('COMPLETED', 'CANCELLED')
           or p.tracking_gps_assignment_id is distinct from c.gps_assignment_id)
    order by c.opened_at, c.id limit requested_limit
  )
  update public.tracking_continuity_cases c set tracking_ended_at = run_at
  from terminal t where c.id = t.id;
  get diagnostics ended = row_count;

  with restored as (
    select c.id, fix.observed_at from public.tracking_continuity_cases c
    join public.provider_shipments p on p.id = c.shipment_id
    join public.tracking_continuity_terms t
      on t.session_id = c.session_id and t.revision = c.terms_revision
    join lateral (
      select g.observed_at from public.telematics_positions g
      where g.assignment_id = c.gps_assignment_id and g.vehicle_id = c.vehicle_id
        and g.valid and g.synthetic_transport = 'PROTOCOL' and g.demo_epoch is null
        and g.observed_at > c.gap_started_at and g.observed_at <= run_at
      order by g.observed_at desc limit 1
    ) fix on true
    where c.recovered_at is null and c.tracking_ended_at is null
      and p.tracking_gps_assignment_id = c.gps_assignment_id
      and fix.observed_at + make_interval(mins => t.reporting_window_minutes) > run_at
    order by c.opened_at, c.id limit requested_limit
  )
  update public.tracking_continuity_cases c set recovered_at = run_at
  from restored r where c.id = r.id;
  get diagnostics changed = row_count;

  with due as (
    select s.id session_id, t.revision, p.id shipment_id, p.assigned_vehicle_id,
      p.tracking_gps_assignment_id, clock.gap_started_at, fix.observed_at,
      clock.gap_started_at + make_interval(mins => t.reporting_window_minutes) deadline_at
    from public.tracking_continuity_terms t
    join public.tracking_sessions s on s.id = t.session_id
    join public.provider_shipments p on p.id = s.shipment_id
    join public.telematics_device_assignments gps on gps.id = p.tracking_gps_assignment_id
      and gps.vehicle_id = p.assigned_vehicle_id
    join public.telematics_devices device on device.id = gps.device_id and not device.synthetic
    join lateral (
      select e.created_at from public.provider_shipment_events e
      where e.shipment_id = p.id and e.event_type = 'STATUS'
        and e.status = 'IN_TRANSIT' and e.created_at <= run_at
      order by e.created_at limit 1
    ) pickup on true
    left join lateral (
      select g.observed_at from public.telematics_positions g
      where g.assignment_id = p.tracking_gps_assignment_id and g.vehicle_id = p.assigned_vehicle_id
        and g.valid and g.synthetic_transport = 'PROTOCOL' and g.demo_epoch is null
        and g.observed_at >= greatest(pickup.created_at, t.accepted_at, p.tracking_source_started_at, p.location_reset_at)
        and g.observed_at <= run_at
      order by g.observed_at desc limit 1
    ) fix on true
    cross join lateral (
      select greatest(pickup.created_at, t.accepted_at, p.tracking_source_started_at,
        p.location_reset_at, fix.observed_at) gap_started_at
    ) clock
    where t.state = 'ACCEPTED' and t.accepted_at <= run_at
      and s.state = 'CONNECTED' and s.provider_location_consent and not s.awaiting_partner
      and p.tracking_mode = 'LOCATION_AND_STATUS' and p.tracking_location_source = 'GPS'
      and p.tracking_gps_assignment_id is not null
      and p.operational_status in ('IN_TRANSIT', 'UNLOADING', 'ISSUE')
      and clock.gap_started_at + make_interval(mins => t.reporting_window_minutes) <= run_at
      and not exists (
        select 1 from public.tracking_continuity_cases c
        where c.session_id = s.id and c.terms_revision = t.revision
          and c.gps_assignment_id = p.tracking_gps_assignment_id
          and (c.gap_started_at = clock.gap_started_at
               or c.recovered_at is null and c.tracking_ended_at is null)
      )
    order by deadline_at, s.id limit requested_limit
    for update of s skip locked
  )
  insert into public.tracking_continuity_cases (
    session_id, terms_revision, shipment_id, vehicle_id, gps_assignment_id,
    gap_started_at, deadline_at, opened_at, last_usable_fix_at
  )
  select session_id, revision, shipment_id, assigned_vehicle_id, tracking_gps_assignment_id,
    gap_started_at, deadline_at, run_at, observed_at from due
  on conflict (session_id, terms_revision, gps_assignment_id, gap_started_at) do nothing;
  get diagnostics opened = row_count;

  return jsonb_build_object('opened', opened, 'recovered', changed, 'ended', ended, 'busy', false);
end;
$$;

revoke all on function public.evaluate_tracking_continuity(timestamptz, integer) from public, anon, authenticated, service_role;

create function public.sweep_tracking_continuity(requested_limit integer default 50)
returns jsonb language sql security definer set search_path = '' as $$
  select public.evaluate_tracking_continuity(clock_timestamp(), requested_limit);
$$;

revoke all on function public.sweep_tracking_continuity(integer) from public, anon, authenticated;
grant execute on function public.sweep_tracking_continuity(integer) to service_role;

create function public.review_tracking_continuity_case(
  actor_user_id uuid, case_id uuid, expected_state text, decision text, reason text
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  current_case public.tracking_continuity_cases;
  next_state text;
  review_note text := btrim(coalesce(reason, ''));
begin
  if not public.managed_actor_has_permission(actor_user_id, 'TRUST') then
    raise exception 'FORBIDDEN';
  end if;
  if length(review_note) not between 8 and 1000 or review_note ~ '[[:cntrl:]]' then
    raise exception 'TRACKING_CONTINUITY_REVIEW_REASON_REQUIRED';
  end if;

  select * into current_case from public.tracking_continuity_cases
    where id = case_id for update;
  if not found or current_case.review_state is distinct from expected_state then
    raise exception 'TRACKING_CONTINUITY_CASE_CHANGED';
  end if;
  next_state := case
    when current_case.review_state = 'NEEDS_REVIEW' and decision = 'DISMISS' then 'DISMISSED'
    when current_case.review_state = 'NEEDS_REVIEW' and decision = 'HOLD' then 'ON_HOLD'
    when current_case.review_state = 'ON_HOLD' and decision = 'RESTORE' then 'RESTORED'
  end;
  if next_state is null then raise exception 'INVALID_TRACKING_CONTINUITY_DECISION'; end if;

  -- Synchronize a hold with the existing vehicle lock taken when assigning
  -- Tracking. An already assigned shipment can continue with normal commands.
  perform 1 from public.vehicles where id = current_case.vehicle_id for update;
  update public.tracking_continuity_cases
  set review_state = next_state, reviewed_at = clock_timestamp(), reviewed_by = actor_user_id,
      review_reason = review_note
  where id = case_id;
  insert into public.tracking_continuity_case_reviews(case_id, reviewer_user_id, previous_state, next_state, reason)
  values (case_id, actor_user_id, current_case.review_state, next_state, review_note);
  insert into public.audit_logs(actor_user_id, action, entity_type, entity_id, details)
  values (actor_user_id, 'TRACKING_CONTINUITY_REVIEW', 'tracking_continuity_case', case_id,
    jsonb_build_object('previousState', current_case.review_state, 'nextState', next_state));
  return next_state;
end;
$$;
revoke all on function public.review_tracking_continuity_case(uuid, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.review_tracking_continuity_case(uuid, uuid, text, text, text) to service_role;

create function public.tracking_continuity_session_case(actor_user_id uuid, target_session_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  session_record public.tracking_sessions;
  result jsonb;
begin
  select * into session_record from public.tracking_sessions where id = target_session_id;
  if not found or public.tracking229_can_read(actor_user_id, session_record) is not true then
    raise exception 'NOT_FOUND';
  end if;
  select jsonb_build_object('id', c.id, 'termsRevision', c.terms_revision,
    'openedAt', c.opened_at, 'deadlineAt', c.deadline_at, 'lastUsableFixAt', c.last_usable_fix_at,
    'recoveredAt', c.recovered_at, 'trackingEndedAt', c.tracking_ended_at, 'reviewState', c.review_state)
  into result from public.tracking_continuity_cases c where c.session_id = target_session_id
  order by (c.review_state = 'ON_HOLD') desc, c.opened_at desc, c.id limit 1;
  return result;
end;
$$;
revoke all on function public.tracking_continuity_session_case(uuid, uuid) from public, anon, authenticated;
grant execute on function public.tracking_continuity_session_case(uuid, uuid) to service_role;

create function public.tracking_continuity_review_queue(actor_user_id uuid, requested_page integer default 1)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not public.managed_actor_has_permission(actor_user_id, 'TRUST') then
    raise exception 'FORBIDDEN';
  end if;
  if requested_page is null or requested_page not between 1 and 10000 then
    raise exception 'INVALID_TRACKING_CONTINUITY_PAGE';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'reference', c.reference, 'vehicleNumber', c.vehicle_number,
    'deadlineAt', c.deadline_at, 'openedAt', c.opened_at, 'lastUsableFixAt', c.last_usable_fix_at,
    'recoveredAt', c.recovered_at, 'trackingEndedAt', c.tracking_ended_at,
    'reviewState', c.review_state, 'reviewReason', c.review_reason,
    'reportingWindowMinutes', c.reporting_window_minutes
  ) order by c.queue_order, c.opened_at desc, c.id), '[]'::jsonb) into result
  from (
    select c.*, s.reference, v.platform_number vehicle_number, t.reporting_window_minutes,
      case c.review_state when 'NEEDS_REVIEW' then 0 when 'ON_HOLD' then 1 else 2 end queue_order
    from public.tracking_continuity_cases c
    join public.tracking_sessions s on s.id = c.session_id
    join public.vehicles v on v.id = c.vehicle_id
    join public.tracking_continuity_terms t on t.session_id = c.session_id and t.revision = c.terms_revision
    order by queue_order, c.opened_at desc, c.id limit 20 offset (requested_page - 1) * 20
  ) c;
  return result;
end;
$$;
revoke all on function public.tracking_continuity_review_queue(uuid, integer) from public, anon, authenticated;
grant execute on function public.tracking_continuity_review_queue(uuid, integer) to service_role;

create function public.reject_work_on_tracking_continuity_hold()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.assigned_vehicle_id is not distinct from old.assigned_vehicle_id then
    return new;
  end if;
  perform 1 from public.vehicles where id = new.assigned_vehicle_id for update;
  if exists (
    select 1 from public.tracking_continuity_cases
    where vehicle_id = new.assigned_vehicle_id and review_state = 'ON_HOLD'
  ) then
    raise exception 'VEHICLE_TRACKING_REVIEW_HOLD';
  end if;
  return new;
end;
$$;
revoke all on function public.reject_work_on_tracking_continuity_hold() from public, anon, authenticated, service_role;
create trigger tracking_continuity_hold_before_assignment
  before insert or update of assigned_vehicle_id on public.provider_shipments
  for each row execute function public.reject_work_on_tracking_continuity_hold();

commit;
