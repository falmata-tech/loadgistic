-- FEAT-FTR-001 / FEAT-SPN-001. No active client, service or scheduler may
-- publish or read the old programme. Retain historical records for recovery.
begin;
set local lock_timeout='3s';
set local search_path=pg_catalog,public,pg_temp;

alter table public.platform_controls
 add column featured_mode text not null default 'AUTO' check (featured_mode in ('AUTO','MANUAL')),
 add column featured_target_count integer not null default 8 check (featured_target_count between 1 and 8);
alter table public.support_agent_profiles add column can_manage_featured boolean not null default false;
update public.platform_controls p set featured_mode=s.featured_mode,featured_target_count=s.featured_target_count
 from retired_showcase.settings s where p.singleton=s.singleton;
update public.support_agent_profiles p set can_manage_featured=s.can_manage_featured
 from retired_showcase.permissions s where p.user_id=s.user_id;
-- Explicit allowlist keeps partner billing assistance and account access unchanged.
do $retire$
declare
  entry regprocedure;
  found_count integer:=0;
begin
  for entry in select p.oid::regprocedure from pg_proc p where p.pronamespace='retired_showcase'::regnamespace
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
    execute format('alter function %s set schema public',entry);
    found_count:=found_count+1;
  end loop;
  if found_count<>31 then raise exception 'UNEXPECTED_SHOWCASE_FUNCTION_COUNT'; end if;
end $retire$;
alter table retired_showcase.provider_sponsorships set schema public;
alter table retired_showcase.featured_provider_days set schema public;
alter table retired_showcase.featured_provider_slots set schema public;
alter table retired_showcase.sponsors set schema public;
alter table retired_showcase.featured_rotation_selections set schema public;
alter table retired_showcase.featured_automation_status set schema public;
alter table retired_showcase.sponsor_placements set schema public;
alter table retired_showcase.featured_theme_rotation_selections set schema public;
alter table retired_showcase.featured_account_rotation_selections set schema public;
alter table retired_showcase.featured_account_manual_selections set schema public;
alter table retired_showcase.featured_account_saved_day_observations set schema public;

alter table public.featured_provider_days enable trigger sync_featured_tiktok_broadcast_state;
CREATE OR REPLACE FUNCTION public.save_managed_platform_controls(actor_user_id uuid, command jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare prior public.platform_controls%rowtype;mode_value text;count_value integer;result jsonb;
begin
  if not exists(select 1 from public.profiles where id=actor_user_id and active and role::text='ADMIN') then raise exception 'FORBIDDEN'; end if;
  select * into strict prior from public.platform_controls where singleton for update;
  if command->>'section'='ACCESS' then
    raise exception 'BILLING_RETIRED';
  elsif command->>'section'='FEATURED' then
    mode_value:=command->>'mode';
    begin count_value:=(command->>'target_count')::integer; exception when others then raise exception 'INVALID_PLATFORM_CONTROLS'; end;
    if mode_value is null or mode_value not in ('AUTO','MANUAL') or count_value is null or count_value not between 1 and 8 then raise exception 'INVALID_PLATFORM_CONTROLS'; end if;
    if mode_value=prior.featured_mode and count_value=prior.featured_target_count then return to_jsonb(prior); end if;
    update public.platform_controls set featured_mode=mode_value,featured_target_count=count_value,
      updated_at=now(),updated_by=actor_user_id where singleton returning to_jsonb(platform_controls) into result;
  else raise exception 'INVALID_PLATFORM_CONTROLS'; end if;
  insert into public.audit_logs(actor_user_id,action,entity_type,details)
    values(actor_user_id,'PLATFORM_CONTROLS_UPDATED','platform_controls',jsonb_build_object('section',command->>'section','before',to_jsonb(prior)-'updated_by','after',result-'updated_by'));
  return result;
end $function$
;
-- Edit only the known clauses. Drift in an authorization function aborts this migration.
do $scope$
declare
  step record;
  source text;
begin
  for step in select * from (values
    ('public.create_managed_support_agent(uuid,uuid,jsonb)',
      $was$    can_manage_customers,can_manage_operations,can_manage_trust,can_manage_billing,can_manage_support,can_manage_brokerage,created_at,updated_at)$was$,
      $now$    can_manage_customers,can_manage_operations,can_manage_trust,can_manage_billing,can_manage_support,can_manage_brokerage,can_manage_featured,created_at,updated_at)$now$),
    ('public.create_managed_support_agent(uuid,uuid,jsonb)',
      $was$    coalesce((command->>'can_manage_support')::boolean,true),coalesce((command->>'can_manage_brokerage')::boolean,false),now(),now());$was$,
      $now$    coalesce((command->>'can_manage_support')::boolean,true),coalesce((command->>'can_manage_brokerage')::boolean,false),coalesce((command->>'can_manage_featured')::boolean,false),now(),now());$now$),
    ('public.create_managed_support_agent(uuid,uuid,jsonb)',
      $was$      'support',coalesce((command->>'can_manage_support')::boolean,true),'brokerage',coalesce((command->>'can_manage_brokerage')::boolean,false))),now());$was$,
      $now$      'support',coalesce((command->>'can_manage_support')::boolean,true),'brokerage',coalesce((command->>'can_manage_brokerage')::boolean,false),'featured',coalesce((command->>'can_manage_featured')::boolean,false))),now());$now$),
    ('public.update_managed_support_agent(uuid,uuid,jsonb)',
      $was$    can_manage_support=support_value,can_manage_brokerage=coalesce((command->>'can_manage_brokerage')::boolean,false),updated_at=now() where user_id=agent_user_id;$was$,
      $now$    can_manage_support=support_value,can_manage_brokerage=coalesce((command->>'can_manage_brokerage')::boolean,false),can_manage_featured=coalesce((command->>'can_manage_featured')::boolean,false),updated_at=now() where user_id=agent_user_id;$now$),
    ('public.update_managed_support_agent(uuid,uuid,jsonb)',
      $was$      'requeuedMember',requeued_member,'requeuedGuest',requeued_guest,'brokerage',coalesce((command->>'can_manage_brokerage')::boolean,false)),now());$was$,
      $now$      'requeuedMember',requeued_member,'requeuedGuest',requeued_guest,'brokerage',coalesce((command->>'can_manage_brokerage')::boolean,false),'featured',coalesce((command->>'can_manage_featured')::boolean,false)),now());$now$),
    ('public.managed_admin_record_command(uuid,text,uuid,jsonb)',
      $was$)); -- Preserve the remaining staff permissions.$was$,
      $now$,
        'can_manage_featured',support_record.can_manage_featured));$now$),
    ('public.managed_support_agent_page(uuid,integer,integer)',
      $was$    'can_manage_billing',row.can_manage_billing,'can_manage_support',row.can_manage_support,'can_manage_brokerage',row.can_manage_brokerage,$was$,
      $now$    'can_manage_billing',row.can_manage_billing,'can_manage_support',row.can_manage_support,'can_manage_brokerage',row.can_manage_brokerage,'can_manage_featured',row.can_manage_featured,$now$),
    ('public.current_user_projection_pre_identity141()',
      $was$    'can_manage_support',coalesce(support_agent.can_manage_support,false),'can_manage_brokerage',coalesce(support_agent.can_manage_brokerage,false),$was$,
      $now$    'can_manage_support',coalesce(support_agent.can_manage_support,false),'can_manage_brokerage',coalesce(support_agent.can_manage_brokerage,false),'can_manage_featured',coalesce(support_agent.can_manage_featured,false),$now$),
    ('public.current_user_projection_pre_provider_fleet145()',
      $was$    'can_manage_support',coalesce(support_agent.can_manage_support,false),'can_manage_brokerage',coalesce(support_agent.can_manage_brokerage,false),$was$,
      $now$    'can_manage_support',coalesce(support_agent.can_manage_support,false),'can_manage_brokerage',coalesce(support_agent.can_manage_brokerage,false),'can_manage_featured',coalesce(support_agent.can_manage_featured,false),$now$),
    ('public.demo_world_execute_atomic_handover()',
      $was$ -- Retired programme no longer constrains synthetic assignments.$was$,
      $now$ if exists(select 1 from public.featured_provider_slots slot
      join public.featured_provider_days day on day.id=slot.day_id
      where day.feature_date>=today_utc
        and (slot.vehicle_id in(vehicle_a,vehicle_b) or slot.driver_user_id in(driver_1,driver_4)))
    then raise exception 'DEMO_HANDOVER_SAVED_FEATURED';end if;$now$),
    ('public.demo_world_execute_duty(bigint,uuid)',
      $was$ -- Retired programme no longer constrains synthetic assignments.$was$,
      $now$ if exists(select 1 from public.featured_provider_slots slot
    join public.featured_provider_days day on day.id=slot.day_id
    where day.feature_date>=(now_value at time zone 'UTC')::date
     and(slot.vehicle_id=vehicle.id or slot.driver_user_id=driver_id))
  then raise exception 'DEMO_DUTY_SAVED_FEATURED';end if;$now$)
  ) as change(signature, before_text, after_text)
  loop
    source:=pg_get_functiondef(step.signature::regprocedure);
    if array_length(string_to_array(source, step.before_text),1) is distinct from 2 then
      raise exception 'UNEXPECTED_WORKFLOW_DEFINITION %',step.signature;
    end if;
    execute replace(source, step.before_text, step.after_text);
  end loop;
end $scope$;
grant all on public.provider_sponsorships to service_role;
grant all on public.featured_provider_days to service_role;
grant all on public.featured_provider_slots to service_role;
grant all on public.sponsors to service_role;
grant select on public.featured_rotation_selections to service_role;
grant select on public.featured_automation_status to service_role;
grant all on public.sponsor_placements to service_role;
grant select on public.featured_theme_rotation_selections to service_role;
grant select on public.featured_account_rotation_selections to service_role;
grant select on public.featured_account_manual_selections to service_role;
grant select on public.featured_account_saved_day_observations to service_role;
grant execute on function public.can_manage_featured(uuid) to service_role;
grant execute on function public.disable_managed_sponsorship(uuid, uuid) to service_role;
grant execute on function public.featured_eligible_account_links() to service_role;
grant execute on function public.featured_eligible_truck_links(text[]) to service_role;
grant execute on function public.featured_programme_candidates(text[], text[]) to service_role;
grant execute on function public.featured_truck_regular_signals(uuid[]) to service_role;
grant execute on function public.generate_managed_featured_days() to service_role;
grant execute on function public.lock_featured_actor(uuid) to service_role;
grant execute on function public.managed_admin_featured_day(uuid, date, text, text[]) to service_role;
grant execute on function public.managed_featured_controls(uuid) to service_role;
grant execute on function public.managed_featured_overview(uuid) to service_role;
grant execute on function public.prepare_managed_featured_days(uuid) to service_role;
grant execute on function public.public_featured_provider_candidates(text[]) to service_role;
grant execute on function public.save_managed_featured_controls(uuid, jsonb) to service_role;
grant execute on function public.save_managed_featured_provider_day(uuid, jsonb) to service_role;
grant execute on function public.save_managed_featured_truck_day(uuid, jsonb) to service_role;
grant execute on function public.save_managed_sponsorship(uuid, jsonb) to service_role;
grant execute on function public.set_managed_featured_tiktok_broadcast(uuid, date, text) to service_role;
grant execute on function public.validate_featured_broadcast_command(jsonb) to service_role;

drop table retired_showcase.permissions,retired_showcase.settings;
drop schema retired_showcase;
notify pgrst, 'reload schema';
commit;
