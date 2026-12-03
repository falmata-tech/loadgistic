-- FEAT-CAP-001. Apply the same dates and direction to one leg. The driver duty
-- control and the fleet publisher both retire a schedule when work stops.
begin;
set local lock_timeout='5s';
create function public.retire_off_duty_trip_plan() returns trigger language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
begin
 if coalesce(new.market_status,new.status::text)='OFF_DUTY' and not exists(
  select 1 from public.capacities c where c.vehicle_id=new.vehicle_id and (c.updated_at,c.id)>(new.updated_at,new.id)
 ) then
  update public.vehicle_trip_plans p set legs='[]',revision=p.revision+1
  from public.driver_vehicle_assignments a where a.id=p.assignment_id and a.active and a.vehicle_id=new.vehicle_id and p.legs<>'[]'::jsonb;
 end if;
 return new;
end $$;
revoke all on function public.retire_off_duty_trip_plan() from public,anon,authenticated,service_role;
create trigger retire_off_duty_trip_plan after insert or update of market_status,status on public.capacities
 for each row execute function public.retire_off_duty_trip_plan();
do $patch$
declare definition text:=pg_get_functiondef('public.capacity_payload_matches(jsonb,jsonb)'::regprocedure);
 anchor text:=$anchor$item->'current_route_points',(item->>'journey_start_at')::timestamptz,(item->>'journey_end_at')::timestamptz,query
 ) then return false;$anchor$;
begin
 if strpos(definition,anchor)=0 then raise exception 'TRIP_TIME_MATCH_DRIFT';end if;
 execute replace(definition,anchor,$body$item->'current_route_points',(item->>'journey_start_at')::timestamptz,(item->>'journey_end_at')::timestamptz,query
 ) and not exists(
  select 1 from jsonb_array_elements(coalesce(item->'planned_legs','[]'::jsonb)) leg
  where public.capacity_journey_matches('ROUTE',leg->'route_points',(leg->>'starts')::timestamptz,(leg->>'ends')::timestamptz,query)
  and (area_lat is null or public.capacity_route_point_matches(leg->'route_points',area_lat,area_lng,area_radius))
 ) then return false;$body$);
end $patch$;
notify pgrst,'reload schema';
commit;
