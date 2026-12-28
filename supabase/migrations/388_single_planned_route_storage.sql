-- FEAT-CAP-001. One upcoming route per assignment, for every reader and writer.
begin;
set local lock_timeout='3s';
set local statement_timeout='30s';
set local search_path=pg_catalog,public,pg_temp;
select pg_advisory_xact_lock(8030388);
lock table public.vehicle_trip_plans, public.example_capacity_route_previews in access exclusive mode;

-- Keep the complete prior records for owner-only recovery, outside the API.
-- Follow the parent assignment's deletion lifecycle just as the live rows do.
create schema retired_trip_plans;
revoke all on schema retired_trip_plans from public,anon,authenticated,service_role;
create table retired_trip_plans.plans as
 select p.*, (public.dispatch_upcoming_leg(p.legs)->0->>'route_id')::uuid as retained_route_id
 from public.vehicle_trip_plans p where jsonb_array_length(p.legs)>1;
create table retired_trip_plans.previews as
 select s.* from public.example_capacity_route_previews s
 where jsonb_array_length(s.legs)>1 or exists(
  select 1 from retired_trip_plans.plans p where p.assignment_id=s.assignment_id
 );
alter table retired_trip_plans.plans
 add primary key(assignment_id), alter column retained_route_id set not null,
 add foreign key(assignment_id) references public.driver_vehicle_assignments(id) on delete cascade;
alter table retired_trip_plans.previews
 add primary key(vehicle_id),
 add foreign key(assignment_id) references public.driver_vehicle_assignments(id) on delete cascade;
alter table retired_trip_plans.plans enable row level security;
alter table retired_trip_plans.previews enable row level security;
revoke all on all tables in schema retired_trip_plans from public,anon,authenticated,service_role;

-- Preserve the route already shown to partners, including its ID, dates and
-- reservations. Invalidate stale edits without changing the current trip.
set constraints public.retire_route_photos_after_plan immediate;
update public.vehicle_trip_plans p
 set legs=public.dispatch_upcoming_leg(a.legs), revision=a.revision+1
 from retired_trip_plans.plans a where p.assignment_id=a.assignment_id;

-- Reuse only the previously approved preview for the retained route. Never
-- republish a stale revision or copy private plan fields into an example.
delete from public.example_capacity_route_previews s using retired_trip_plans.previews a
 where s.vehicle_id=a.vehicle_id;
insert into public.example_capacity_route_previews
 (vehicle_id,organization_id,provider_profile_id,assignment_id,driver_id,plan_revision,legs)
select s.vehicle_id,s.organization_id,s.provider_profile_id,s.assignment_id,s.driver_id,p.revision,jsonb_build_array(approved.leg)
 from retired_trip_plans.previews s
 join public.vehicle_trip_plans p on p.assignment_id=s.assignment_id
 left join retired_trip_plans.plans old on old.assignment_id=s.assignment_id
 cross join lateral (
  select leg from jsonb_array_elements(s.legs) leg
  where leg->>'route_id'=p.legs->0->>'route_id' limit 1
 ) approved
 where s.plan_revision=coalesce(old.revision,p.revision);

-- A validated table constraint applies even to direct SQL and bulk restores.
drop trigger check_upcoming_route_limit on public.vehicle_trip_plans;
drop function public.check_upcoming_route_limit();
alter table public.vehicle_trip_plans add constraint single_planned_route
 check(jsonb_array_length(legs)<=1);
alter table public.example_capacity_route_previews
 drop constraint example_capacity_route_previews_legs_check,
 add constraint single_example_planned_route check(jsonb_typeof(legs)='array' and jsonb_array_length(legs)=1);

-- Keep the existing permission checks, locks, revision checks and RPC grants.
do $update$
declare
 d text;
 proc regprocedure;
 changes integer:=0;
 review text:=$key$,'needsPlanReview',coalesce(jsonb_array_length(plan.legs),0)>1$key$;
begin
 d:=pg_get_functiondef('public.vehicle_trip_workspace(uuid,uuid,jsonb)'::regprocedure);
 if strpos(d,review)=0 or strpos(d,$guard$jsonb_array_length(command->'legs')>1 then raise exception 'PLANNED_ROUTE_LIMIT'$guard$)=0
 then raise exception 'SINGLE_PLAN_WORKSPACE_DRIFT';end if;
 d:=replace(d,review,'');
 execute replace(d,$old$ or jsonb_array_length(command->'legs')>12$old$,'');

 -- Storage is canonical now. Avoid sorting the same one-element array per
 -- vehicle on every dispatch query and in the public example projection.
 for proc in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
  and proname in('account_capacity_rows','business_capacity_rows','authored_example_route_snapshots')
  and prosrc like '%public.dispatch_upcoming_leg(%' loop
  d:=pg_get_functiondef(proc);
  d:=replace(d,'public.dispatch_upcoming_leg(public.vehicle_visible_trip_legs(capacity.vehicle_id))',
   'public.vehicle_visible_trip_legs(capacity.vehicle_id)');
  d:=replace(d,'public.dispatch_upcoming_leg(x.legs)','x.legs');
  if strpos(d,'public.dispatch_upcoming_leg(')>0 then raise exception 'SINGLE_PLAN_READ_DRIFT:%',proc;end if;
  execute d;
  changes:=changes+1;
 end loop;
 if changes<>3 then raise exception 'SINGLE_PLAN_READER_COUNT_DRIFT';end if;
end $update$;
drop function public.dispatch_upcoming_leg(jsonb);
notify pgrst,'reload schema';
commit;
