-- FEAT-SIM-001. Owner-operated repair of an enabled catalog that never ran.
-- Preview with apply=false. Apply requires the exact reviewed digest.
\set ON_ERROR_STOP on
begin;
set local search_path=pg_catalog,public,pg_temp;
set local timezone='UTC';
set local lock_timeout='5s';
set local statement_timeout='20s';

\if :apply
select id as locked_controller from public.demo_world_control where id=1 for update \gset
lock table public.demo_world_steps,public.demo_world_receipts,
 public.demo_world_targets in share mode nowait;
\endif

create temp table demo_capacity_recovery on commit drop as
select to_jsonb(control) as before_state,control.activated_at,
 encode(sha256(convert_to(jsonb_build_array(to_jsonb(control),
   (select jsonb_agg(to_jsonb(target) order by target_key) from public.demo_world_targets target),
   pg_get_functiondef('public.demo_world_claim_batch(uuid,integer)'::regprocedure))::text,'UTF8')),'hex') as digest,
 (select count(*) from public.demo_world_targets where scenario_paused_at is null) as runnable_targets
from public.demo_world_control control
where control.id=1 and control.enabled and control.catalog_version=2 and control.manifest_version=1
 and control.last_dispatch_at is null and control.activated_at<statement_timestamp()-interval '2 days'
 and (control.catalog_starts_at is null or control.catalog_starts_at=control.activated_at)
 and (select count(*) from public.demo_world_targets)=5
 and exists(select 1 from public.demo_world_targets where scenario_paused_at is null)
 and not exists(select 1 from public.demo_world_steps)
 and not exists(select 1 from public.demo_world_receipts);

do $preflight$
begin
 if (select count(*) from demo_capacity_recovery)<>1 then
  raise exception 'DEMO_CAPACITY_FIRST_DISPATCH_SCOPE_CHANGED';
 end if;
end $preflight$;
select digest,activated_at,runnable_targets from demo_capacity_recovery;

\if :apply
select set_config('loadgistic.demo_capacity_recovery_digest', :'expected_digest',true) as reviewed_digest \gset
do $repair$
declare before_row demo_capacity_recovery%rowtype;
 anchor constant timestamptz:=clock_timestamp();
 changed public.demo_world_control%rowtype;
begin
 select * into strict before_row from demo_capacity_recovery;
 if before_row.digest is distinct from current_setting('loadgistic.demo_capacity_recovery_digest') then
  raise exception 'DEMO_CAPACITY_FIRST_DISPATCH_DIGEST_CHANGED';
 end if;
 update public.demo_world_control set activated_at=anchor,catalog_starts_at=anchor where id=1
 returning * into strict changed;
 if changed.activated_at is distinct from anchor or changed.catalog_starts_at is distinct from anchor
  or to_jsonb(changed)-array['activated_at','catalog_starts_at']
  is distinct from before_row.before_state-array['activated_at','catalog_starts_at'] then
  raise exception 'DEMO_CAPACITY_FIRST_DISPATCH_READBACK_FAILED';
 end if;
end $repair$;
select activated_at as new_activation, last_dispatch_at is null as never_dispatched
 from public.demo_world_control where id=1;
commit;
\else
rollback;
\endif
