-- Vehicle configuration is the same on every leg. Reject mismatches before
-- batching the approved sample routes. The authoritative page reader still
-- checks every filter. Capacity, dates and location can vary by leg.
begin;
set local lock_timeout='5s';
do $patch$
declare
 definition text:=pg_get_functiondef('public.public_capacity_page(jsonb,timestamptz,uuid,integer)'::regprocedure);
 original text:=$old$return query with samples as materialized(
  select s.* from public.authored_example_route_snapshots()s
  join public.vehicles v on v.id=s.vehicle_id
  where (not(query?'vehicle_ids') or query->'vehicle_ids' ? s.vehicle_id::text)$old$;
 filtered text:=$new$return query with vehicle_filter as materialized(
  select public.capacity_filter_values(query->>'vehicle_category','vehicle_category') as categories
 ), samples as materialized(
  select s.* from public.authored_example_route_snapshots()s
  join public.vehicles v on v.id=s.vehicle_id
  cross join vehicle_filter f
  where (f.categories is null or coalesce(v.cargo_configuration,v.category)=any(f.categories))
    and (not(query?'vehicle_ids') or query->'vehicle_ids' ? s.vehicle_id::text)$new$;
begin
 if length(definition)-length(replace(definition,original,''))<>length(original) then
  raise exception 'EXAMPLE_ROUTE_VEHICLE_FILTER_DRIFT';
 end if;
 execute replace(definition,original,filtered);
end $patch$;
notify pgrst,'reload schema';
commit;
