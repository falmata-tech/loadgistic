-- FEAT-MKT-001. Directory coverage may include a vehicle's preferred polygon.
begin;
set local lock_timeout='3s';

do $migration$
declare
 definition text:=pg_get_functiondef('public.transporter_directory_page(text,text)'::regprocedure);
 fields text:=$old$'routes',coalesce(routes.items,'[]'::jsonb))$old$;
 scope text:=$old$left join lateral (
   select jsonb_agg(points.stops order by r.provider_corridor,r.corridor_vehicles is null,r.created_at,r.id) items$old$;
begin
 if strpos(definition,fields)=0 or strpos(definition,scope)=0 then
  raise exception 'DIRECTORY_VEHICLE_COVERAGE_PROJECTION_DRIFT';
 end if;
 definition:=replace(definition,fields,$new$'routes',coalesce(routes.items,'[]'::jsonb),
   'areas',coalesce(preferred_areas.items,'[]'::jsonb))$new$);
 execute replace(definition,scope,$new$left join lateral (
   select jsonb_agg(points.boundary order by area.created_at,area.id) items
   from public.vehicle_preferred_corridors(v.id) area
   cross join lateral (
    select jsonb_agg(jsonb_build_object('label',pt->>'label','point',jsonb_build_array(pt->'lng',pt->'lat')) order by seq) boundary
    from jsonb_array_elements(area.area_boundary_json) with ordinality as vertices(pt,seq)
   ) points
   where area.geometry='RADIUS'
    and area.organization_id is not distinct from v.organization_id
    and area.provider_profile_id is not distinct from v.provider_profile_id
    and public.capacity_area_polygon(area.area_boundary_json) is not null
  ) preferred_areas on true
  left join lateral (
   select jsonb_agg(points.stops order by r.provider_corridor,r.corridor_vehicles is null,r.created_at,r.id) items$new$);
end $migration$;

notify pgrst,'reload schema';
commit;
