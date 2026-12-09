-- FEAT-CAP-001. Maintain one upcoming route alongside the explicitly started current route.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030339);

create or replace function public.check_upcoming_route_limit() returns trigger
language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
 if jsonb_array_length(new.legs)<=1 then return null;end if;
 if tg_op='INSERT' then raise exception 'PLANNED_ROUTE_LIMIT';end if;
 -- Starting an existing legacy plan may shrink its exact unchanged set by
 -- one. The edit RPC below requires resolution to a single leg in one save.
 if jsonb_array_length(new.legs)>=jsonb_array_length(old.legs) or exists(
  select 1 from jsonb_array_elements(new.legs) proposed
  where not exists(select 1 from jsonb_array_elements(old.legs) saved where saved=proposed)
 ) then raise exception 'PLANNED_ROUTE_LIMIT';end if;
 return null;
end $$;

create function public.dispatch_upcoming_leg(legs jsonb) returns jsonb
language sql stable set search_path=pg_catalog,pg_temp as $$
 select coalesce((
  select jsonb_build_array(value)
  from jsonb_array_elements(coalesce(legs,'[]'::jsonb)) with ordinality candidate(value,n)
  order by (value->>'starts')::timestamptz nulls last,n limit 1
 ),'[]'::jsonb)
$$;

-- The operational trip workspace and existing start command retain legacy
-- commitments. Only partner/sample projection uses the single earliest leg.
do $update$
declare
 d text;
 p regprocedure;
 old_guard text:=$old$  if jsonb_array_length(command->'legs')>2 and
   (jsonb_array_length(command->'legs')>coalesce(jsonb_array_length(plan.legs),0)
    or (select count(*)<>count(distinct proposed->>'route_id') from jsonb_array_elements(command->'legs') proposed)
    or exists(select 1 from jsonb_array_elements(command->'legs') proposed
     where not exists(select 1 from jsonb_array_elements(plan.legs) saved
       where saved->>'route_id'=proposed->>'route_id'))) then
   raise exception 'PLANNED_ROUTE_LIMIT';
  end if;$old$;
 anchor text;
 projections integer:=0;
begin
 d:=pg_get_functiondef('public.vehicle_trip_workspace(uuid,uuid,jsonb)'::regprocedure);
 if strpos(d,old_guard)=0 then raise exception 'UPCOMING_ROUTE_EDITOR_DRIFT';end if;
 d:=replace(d,old_guard,$new$  if jsonb_array_length(command->'legs')>1 then raise exception 'PLANNED_ROUTE_LIMIT';end if;$new$);
 anchor:=$old$   prior_leg:=null;route_id:=nullif(leg->>'route_id','')::uuid;$old$;
 if strpos(d,anchor)=0 then raise exception 'UPCOMING_ROUTE_ARRIVAL_DRIFT';end if;
 d:=replace(d,anchor,$new$   if starts<main.journey_end_at then raise exception 'TRIP_PLAN_BEFORE_CURRENT_ARRIVAL';end if;
$new$||anchor);
 anchor:=$old$'legs',coalesce(plan.legs,'[]')$old$;
 if strpos(d,anchor)=0 then raise exception 'UPCOMING_ROUTE_WORKSPACE_DRIFT';end if;
 execute replace(d,anchor,anchor||$new$,'needsPlanReview',coalesce(jsonb_array_length(plan.legs),0)>1,
  'current_ends_at',main.journey_end_at$new$);

 for p in select oid::regprocedure from pg_proc
  where pronamespace='public'::regnamespace and proname in('account_capacity_rows','business_capacity_rows') loop
  d:=pg_get_functiondef(p);
  anchor:='public.vehicle_visible_trip_legs(capacity.vehicle_id) legs';
  if strpos(d,anchor)=0 then raise exception 'UPCOMING_ROUTE_PARTNER_DRIFT:%',p;end if;
  execute replace(d,anchor,'public.dispatch_upcoming_leg(public.vehicle_visible_trip_legs(capacity.vehicle_id)) legs');
  projections:=projections+1;
 end loop;
 if projections<>2 then raise exception 'UPCOMING_ROUTE_PARTNER_COUNT_DRIFT';end if;

 d:=pg_get_functiondef('public.authored_example_route_snapshots()'::regprocedure);
 anchor:='select s.vehicle_id,x.legs from snapshots';
 if strpos(d,anchor)=0 then raise exception 'UPCOMING_ROUTE_EXAMPLE_DRIFT';end if;
 execute replace(d,anchor,'select s.vehicle_id,public.dispatch_upcoming_leg(x.legs) from snapshots');
end $update$;

revoke all on function public.dispatch_upcoming_leg(jsonb) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
