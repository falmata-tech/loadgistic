-- The current route is stored on the capacity report. Only unstarted routes
-- are stored in vehicle_trip_plans. Dates are estimates, including past dates.
begin;
set local lock_timeout='5s';

create function public.check_upcoming_route_limit() returns trigger
language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
 if jsonb_array_length(new.legs)>2 then
  if tg_op='INSERT' then raise exception 'PLANNED_ROUTE_LIMIT';end if;
  if jsonb_array_length(new.legs)>jsonb_array_length(old.legs) then raise exception 'PLANNED_ROUTE_LIMIT';end if;
 end if;
 return null;
end $$;
revoke all on function public.check_upcoming_route_limit() from public,anon,authenticated,service_role;
-- AFTER checks the operation actually performed by INSERT ... ON CONFLICT.
-- No migration update is needed, so historical routes and photo IDs survive.
create trigger check_upcoming_route_limit after insert or update of legs on public.vehicle_trip_plans
 for each row execute function public.check_upcoming_route_limit();

do $migration$
declare
 definition text:=pg_get_functiondef('public.vehicle_trip_workspace(uuid,uuid,jsonb)'::regprocedure);
 anchor text:='  if jsonb_array_length(command->''legs'')>0 and coalesce(main.market_status';
begin
 if (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1 then raise exception 'TRIP_PLAN_LIMIT_DEFINITION_CHANGED';end if;
 execute replace(definition,anchor,$limit$  if jsonb_array_length(command->'legs')>2 and
   (jsonb_array_length(command->'legs')>coalesce(jsonb_array_length(plan.legs),0)
    or (select count(*)<>count(distinct proposed->>'route_id') from jsonb_array_elements(command->'legs') proposed)
    or exists(select 1 from jsonb_array_elements(command->'legs') proposed
     where not exists(select 1 from jsonb_array_elements(plan.legs) saved
       where saved->>'route_id'=proposed->>'route_id'))) then
   raise exception 'PLANNED_ROUTE_LIMIT';
  end if;
$limit$||anchor);
end $migration$;
notify pgrst,'reload schema';
commit;
