-- Retired publishing data must never be reachable through the active schema or app roles.
begin;
do $test$
declare
  actor text;
begin
  if exists(select 1 from pg_proc where pronamespace='public'::regnamespace
      and (proname ~ '(featured|sponsorship)' or prosrc ~ '(featured_provider_|can_manage_featured|featured_mode|featured_target_count|provider_sponsorships|sponsor_placements|retired_showcase)'))
    or exists(select 1 from pg_class where relnamespace='public'::regnamespace
      and relname ~ '^(featured_|sponsor_placements$|sponsors$|provider_sponsorships$)')
    or exists(select 1 from information_schema.columns where table_schema='public'
      and column_name in ('can_manage_featured','featured_mode','featured_target_count'))
  then raise exception 'ACTIVE_PROGRAMME_SURFACE';end if;

  if (select count(*) from pg_class where relnamespace='retired_showcase'::regnamespace and relkind='r' and relrowsecurity)<>13
    or (select count(*) from pg_proc where pronamespace='retired_showcase'::regnamespace)<>31
    or exists(select 1 from pg_trigger where tgrelid='retired_showcase.featured_provider_days'::regclass
      and tgname='sync_featured_tiktok_broadcast_state' and tgenabled<>'D')
  then raise exception 'ARCHIVE_RECOVERY_DRIFT';end if;

  foreach actor in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(actor,'retired_showcase','USAGE,CREATE')
      or exists(select 1 from pg_proc where pronamespace='retired_showcase'::regnamespace
          and has_function_privilege(actor,oid,'EXECUTE'))
      or exists(select 1 from pg_class where relnamespace='retired_showcase'::regnamespace and relkind='r'
          and has_table_privilege(actor,oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))
    then raise exception 'UNSAFE_ARCHIVE_GRANT %',actor;end if;
  end loop;
end $test$;
rollback;
