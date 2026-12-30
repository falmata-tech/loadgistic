-- FEAT-FTR-001 / FEAT-SPN-001. No active client, service or scheduler may
-- publish or read the old programme. Retain historical records for recovery.
begin;
set local lock_timeout='3s';
set local search_path=pg_catalog,public,pg_temp;

create schema retired_showcase;
revoke all on schema retired_showcase from public, anon, authenticated, service_role;
alter table public.featured_provider_days disable trigger sync_featured_tiktok_broadcast_state;
-- Explicit allowlist keeps partner billing assistance and account access unchanged.
do $retire$
declare
  entry regprocedure;
  found_count integer:=0;
begin
  for entry in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace
    and p.proname in (
    'can_manage_featured',
    'disable_managed_sponsorship',
    'featured_eligible_account_links',
    'featured_eligible_truck_links',
    'featured_eligible_truck_links_scoped',
    'featured_programme_candidates',
    'featured_provider_candidates_scoped',
    'featured_truck_primary_theme',
    'featured_truck_regular_signals',
    'featured_truck_theme',
    'generate_managed_featured_days',
    'generate_managed_featured_days_core',
    'generate_managed_featured_days_for_date',
    'generate_managed_featured_days_global_legacy',
    'lock_featured_actor',
    'managed_admin_featured_day',
    'managed_featured_controls',
    'managed_featured_group_for_date',
    'managed_featured_overview',
    'managed_featured_overview_global_legacy',
    'prepare_managed_featured_days',
    'public_featured_provider_candidates',
    'public_featured_provider_candidates_pre_identity141',
    'public_featured_provider_candidates_pre_regular_scope',
    'save_managed_featured_controls',
    'save_managed_featured_provider_day',
    'save_managed_featured_truck_day',
    'save_managed_sponsorship',
    'set_managed_featured_tiktok_broadcast',
    'sync_featured_tiktok_broadcast_state',
    'validate_featured_broadcast_command'
  ) loop
    execute format('alter function %s set schema retired_showcase',entry);
    found_count:=found_count+1;
  end loop;
  if found_count<>31 then raise exception 'UNEXPECTED_SHOWCASE_FUNCTION_COUNT'; end if;
end $retire$;
alter table public.provider_sponsorships set schema retired_showcase;
alter table public.featured_provider_days set schema retired_showcase;
alter table public.featured_provider_slots set schema retired_showcase;
alter table public.sponsors set schema retired_showcase;
alter table public.featured_rotation_selections set schema retired_showcase;
alter table public.featured_automation_status set schema retired_showcase;
alter table public.sponsor_placements set schema retired_showcase;
alter table public.featured_theme_rotation_selections set schema retired_showcase;
alter table public.featured_account_rotation_selections set schema retired_showcase;
alter table public.featured_account_manual_selections set schema retired_showcase;
alter table public.featured_account_saved_day_observations set schema retired_showcase;

-- Copy only the retired fields while holding the same locks required to detach them.
lock table public.platform_controls, public.support_agent_profiles in access exclusive mode;
create table retired_showcase.settings as
 select singleton,featured_mode,featured_target_count from public.platform_controls;
create table retired_showcase.permissions as
 select user_id,can_manage_featured from public.support_agent_profiles;
alter table retired_showcase.settings enable row level security;
alter table retired_showcase.permissions enable row level security;
revoke all on all tables in schema retired_showcase from public,anon,authenticated,service_role;
revoke all on all functions in schema retired_showcase from public,anon,authenticated,service_role;
alter table public.platform_controls drop column featured_mode, drop column featured_target_count;
alter table public.support_agent_profiles drop column can_manage_featured;

-- The billing compatibility endpoint still checks the administrator and rejects activation.
create or replace function public.save_managed_platform_controls(actor_user_id uuid, command jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $function$
begin
  if not exists(select 1 from public.profiles where id=actor_user_id and active and role::text='ADMIN')
    then raise exception 'FORBIDDEN'; end if;
  if command->>'section'='ACCESS' then raise exception 'BILLING_RETIRED'; end if;
  raise exception 'INVALID_PLATFORM_CONTROLS';
end
$function$;

-- Edit only the known clauses. Drift in an authorization function aborts this migration.
do $scope$
declare
  step record;
  source text;
begin
  for step in select * from (values
    ('public.create_managed_support_agent(uuid,uuid,jsonb)',
      $was$    can_manage_customers,can_manage_operations,can_manage_trust,can_manage_billing,can_manage_support,can_manage_brokerage,can_manage_featured,created_at,updated_at)$was$,
      $now$    can_manage_customers,can_manage_operations,can_manage_trust,can_manage_billing,can_manage_support,can_manage_brokerage,created_at,updated_at)$now$),
    ('public.create_managed_support_agent(uuid,uuid,jsonb)',
      $was$    coalesce((command->>'can_manage_support')::boolean,true),coalesce((command->>'can_manage_brokerage')::boolean,false),coalesce((command->>'can_manage_featured')::boolean,false),now(),now());$was$,
      $now$    coalesce((command->>'can_manage_support')::boolean,true),coalesce((command->>'can_manage_brokerage')::boolean,false),now(),now());$now$),
    ('public.create_managed_support_agent(uuid,uuid,jsonb)',
      $was$      'support',coalesce((command->>'can_manage_support')::boolean,true),'brokerage',coalesce((command->>'can_manage_brokerage')::boolean,false),'featured',coalesce((command->>'can_manage_featured')::boolean,false))),now());$was$,
      $now$      'support',coalesce((command->>'can_manage_support')::boolean,true),'brokerage',coalesce((command->>'can_manage_brokerage')::boolean,false))),now());$now$),
    ('public.update_managed_support_agent(uuid,uuid,jsonb)',
      $was$    can_manage_support=support_value,can_manage_brokerage=coalesce((command->>'can_manage_brokerage')::boolean,false),can_manage_featured=coalesce((command->>'can_manage_featured')::boolean,false),updated_at=now() where user_id=agent_user_id;$was$,
      $now$    can_manage_support=support_value,can_manage_brokerage=coalesce((command->>'can_manage_brokerage')::boolean,false),updated_at=now() where user_id=agent_user_id;$now$),
    ('public.update_managed_support_agent(uuid,uuid,jsonb)',
      $was$      'requeuedMember',requeued_member,'requeuedGuest',requeued_guest,'brokerage',coalesce((command->>'can_manage_brokerage')::boolean,false),'featured',coalesce((command->>'can_manage_featured')::boolean,false)),now());$was$,
      $now$      'requeuedMember',requeued_member,'requeuedGuest',requeued_guest,'brokerage',coalesce((command->>'can_manage_brokerage')::boolean,false)),now());$now$),
    ('public.managed_admin_record_command(uuid,text,uuid,jsonb)',
      $was$,
        'can_manage_featured',support_record.can_manage_featured));$was$,
      $now$)); -- Preserve the remaining staff permissions.$now$),
    ('public.managed_support_agent_page(uuid,integer,integer)',
      $was$    'can_manage_billing',row.can_manage_billing,'can_manage_support',row.can_manage_support,'can_manage_brokerage',row.can_manage_brokerage,'can_manage_featured',row.can_manage_featured,$was$,
      $now$    'can_manage_billing',row.can_manage_billing,'can_manage_support',row.can_manage_support,'can_manage_brokerage',row.can_manage_brokerage,$now$),
    ('public.current_user_projection_pre_identity141()',
      $was$    'can_manage_support',coalesce(support_agent.can_manage_support,false),'can_manage_brokerage',coalesce(support_agent.can_manage_brokerage,false),'can_manage_featured',coalesce(support_agent.can_manage_featured,false),$was$,
      $now$    'can_manage_support',coalesce(support_agent.can_manage_support,false),'can_manage_brokerage',coalesce(support_agent.can_manage_brokerage,false),$now$),
    ('public.current_user_projection_pre_provider_fleet145()',
      $was$    'can_manage_support',coalesce(support_agent.can_manage_support,false),'can_manage_brokerage',coalesce(support_agent.can_manage_brokerage,false),'can_manage_featured',coalesce(support_agent.can_manage_featured,false),$was$,
      $now$    'can_manage_support',coalesce(support_agent.can_manage_support,false),'can_manage_brokerage',coalesce(support_agent.can_manage_brokerage,false),$now$),
    ('public.demo_world_execute_atomic_handover()',
      $was$ if exists(select 1 from public.featured_provider_slots slot
      join public.featured_provider_days day on day.id=slot.day_id
      where day.feature_date>=today_utc
        and (slot.vehicle_id in(vehicle_a,vehicle_b) or slot.driver_user_id in(driver_1,driver_4)))
    then raise exception 'DEMO_HANDOVER_SAVED_FEATURED';end if;$was$,
      $now$ -- Retired programme no longer constrains synthetic assignments.$now$),
    ('public.demo_world_execute_duty(bigint,uuid)',
      $was$ if exists(select 1 from public.featured_provider_slots slot
    join public.featured_provider_days day on day.id=slot.day_id
    where day.feature_date>=(now_value at time zone 'UTC')::date
     and(slot.vehicle_id=vehicle.id or slot.driver_user_id=driver_id))
  then raise exception 'DEMO_DUTY_SAVED_FEATURED';end if;$was$,
      $now$ -- Retired programme no longer constrains synthetic assignments.$now$)
  ) as change(signature, before_text, after_text)
  loop
    source:=pg_get_functiondef(step.signature::regprocedure);
    if array_length(string_to_array(source, step.before_text),1) is distinct from 2 then
      raise exception 'UNEXPECTED_WORKFLOW_DEFINITION %',step.signature;
    end if;
    execute replace(source, step.before_text, step.after_text);
  end loop;
end $scope$;

notify pgrst, 'reload schema';
commit;
