-- FEAT-TRK-001. Per-recipient read receipts for private, unresolved GPS interruptions.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

create table public.tracking_continuity_update_receipts (
  case_id uuid not null references public.tracking_continuity_cases(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz,
  primary key (case_id, actor_id)
);
alter table public.tracking_continuity_update_receipts enable row level security;
revoke all on public.tracking_continuity_update_receipts from public, anon, authenticated, service_role;
create index tracking_continuity_updates_unread_actor_idx
  on public.tracking_continuity_update_receipts(actor_id, case_id) where read_at is null;

-- Derive the small recipient set from the actual shipment parties. Check the
-- same current grants at insertion, reading, and acknowledgement. A business
-- staff location grant or a guest tracking link is not shipment ownership.
create function public.tracking_continuity_update_recipients(target_case_id uuid)
returns table (actor_id uuid)
language sql stable security definer set search_path = '' as $$
  select distinct candidate.actor_id
  from public.tracking_continuity_cases c
  join public.tracking_sessions s on s.id = c.session_id and s.shipment_id = c.shipment_id
  join public.provider_shipments p on p.id = s.shipment_id and p.assigned_vehicle_id = c.vehicle_id
    and p.tracking_gps_assignment_id = c.gps_assignment_id
  cross join lateral (
    select s.owner_user_id as actor_id
    union all select m.user_id from public.business_workspace_members m
      where s.origin_kind = 'BROKER_REQUEST' and m.workspace_id = s.workspace_id and m.active and m.role = 'OWNER'
    union all select p.assigned_driver_user_id
    union all select m.user_id from public.organization_members m
      where m.organization_id = p.provider_organization_id and m.membership_role = 'OWNER'
    union all select pr.user_id from public.provider_profiles pr where pr.id = p.provider_profile_id
  ) candidate
  join public.profiles actor on actor.id = candidate.actor_id and actor.active
  where c.id = target_case_id and c.recovered_at is null and c.tracking_ended_at is null
    and c.review_state in ('NEEDS_REVIEW', 'ON_HOLD') and s.state = 'CONNECTED'
    and p.operational_status not in ('COMPLETED', 'CANCELLED')
    and (
      public.tracking229_actual_owner(actor.id, s)
      or (public.provider_tracking_actor_owns_shipment(actor.id, p.id) and (
        (actor.id = p.assigned_driver_user_id and actor.id = public.capacity_active_driver_id(c.vehicle_id))
        or public.fleet_actor_can_use_vehicle(actor.id, c.vehicle_id, true)
      ))
    )
$$;
revoke all on function public.tracking_continuity_update_recipients(uuid) from public, anon, authenticated, service_role;

create function public.capture_tracking_continuity_update_recipients()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.tracking_continuity_update_receipts(case_id, actor_id)
  select new.id, r.actor_id from public.tracking_continuity_update_recipients(new.id) r
  on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.capture_tracking_continuity_update_recipients() from public, anon, authenticated, service_role;
create trigger tracking_continuity_updates_on_open after insert on public.tracking_continuity_cases
  for each row execute function public.capture_tracking_continuity_update_recipients();

insert into public.tracking_continuity_update_receipts(case_id, actor_id)
select c.id, r.actor_id from public.tracking_continuity_cases c
cross join lateral public.tracking_continuity_update_recipients(c.id) r
where c.recovered_at is null and c.tracking_ended_at is null and c.review_state in ('NEEDS_REVIEW', 'ON_HOLD')
on conflict do nothing;

create function public.tracking_continuity_updates(actor_user_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with authorized as materialized (
    select c.id, c.session_id, c.opened_at,
      case when s.reference ~ '^LG[TX]-[A-Z0-9-]{1,60}$' then s.reference end as reference
    from public.tracking_continuity_update_receipts u
    join public.tracking_continuity_cases c on c.id = u.case_id
    join public.tracking_sessions s on s.id = c.session_id
    where u.actor_id = actor_user_id and u.read_at is null and c.recovered_at is null
      and c.tracking_ended_at is null and c.review_state in ('NEEDS_REVIEW', 'ON_HOLD')
      and exists (select 1 from public.tracking_continuity_update_recipients(c.id) r where r.actor_id = u.actor_id)
  ), page as (select * from authorized order by opened_at desc, id limit 25)
  select jsonb_build_object('unreadCount', (select count(*) from authorized), 'items',
    coalesce((select jsonb_agg(jsonb_build_object('caseId', id, 'sessionId', session_id, 'reference', reference, 'openedAt', opened_at)
      order by opened_at desc, id) from page), '[]'::jsonb))
$$;
revoke all on function public.tracking_continuity_updates(uuid) from public, anon, authenticated;
grant execute on function public.tracking_continuity_updates(uuid) to service_role;

create function public.acknowledge_tracking_continuity_update(actor_user_id uuid, target_session_id uuid, target_case_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.tracking_continuity_update_receipts u set read_at = coalesce(u.read_at, clock_timestamp())
  where u.actor_id = actor_user_id and u.case_id = target_case_id
    and exists (select 1 from public.tracking_continuity_cases c where c.id = u.case_id and c.session_id = target_session_id)
    and exists (select 1 from public.tracking_continuity_update_recipients(u.case_id) r where r.actor_id = u.actor_id);
  if not found then raise exception 'NOT_FOUND'; end if;
  return true;
end;
$$;
revoke all on function public.acknowledge_tracking_continuity_update(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.acknowledge_tracking_continuity_update(uuid, uuid, uuid) to service_role;
commit;
