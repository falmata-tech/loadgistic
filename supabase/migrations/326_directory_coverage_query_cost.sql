-- FEAT-MKT-001. Load public directory pages with one preferred-coverage and authority lookup per vehicle.
begin;
set local lock_timeout='3s';

do $migration$
declare definition text; patch record; signature text;
begin
 for patch in select * from (values
  (1,'loadgistic_identity.discovery_provider_identity(uuid,uuid)',
   $old$else false end as show) full_profile$old$,
   $new$else false end as show offset 0) full_profile$new$),
  (2,'public.vehicle_preferred_corridors(uuid)',
   $old$ select r.* from public.vehicles v join public.profile_routes r on
   (r.organization_id=v.organization_id or r.provider_profile_id=v.provider_profile_id)
 where v.id=vehicle and v.active and ((r.assigned_vehicle_id=v.id and r.assigned_driver_user_id=public.capacity_active_driver_id(v.id))$old$,
   $new$ with target as materialized (
  select v.id,v.organization_id,v.provider_profile_id,public.capacity_active_driver_id(v.id) active_driver
  from public.vehicles v where v.id=vehicle and v.active
 ) select r.* from target v join public.profile_routes r on
   (r.organization_id=v.organization_id or r.provider_profile_id=v.provider_profile_id)
 where ((r.assigned_vehicle_id=v.id and r.assigned_driver_user_id=v.active_driver)$new$),
  (3,'public.transporter_directory_page(text,text)',
   $old$'routes',coalesce(routes.items,'[]'::jsonb),
   'areas',coalesce(preferred_areas.items,'[]'::jsonb)$old$,
   $new$'routes',coalesce(preferred.routes,'[]'::jsonb),
   'areas',coalesce(preferred.areas,'[]'::jsonb)$new$),
  (4,'public.transporter_directory_page(text,text)',
   $old$  left join lateral (select public.provider_vehicle_authority_state(v.id) state) authority on true
  left join lateral (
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
   select jsonb_agg(points.stops order by r.provider_corridor,r.corridor_vehicles is null,r.created_at,r.id) items from public.vehicle_preferred_corridors(v.id) r
   cross join lateral (select jsonb_agg(jsonb_build_object('label',pt->>'label','point',jsonb_build_array(pt->'lng',pt->'lat')) order by seq) stops
    from jsonb_array_elements(r.route_points_json) with ordinality as pts(pt,seq)
    where jsonb_typeof(pt->'lat')='number' and jsonb_typeof(pt->'lng')='number') points
   where true
    and r.organization_id is not distinct from v.organization_id and r.provider_profile_id is not distinct from v.provider_profile_id
    and r.geometry='ROUTE' and jsonb_array_length(points.stops)>=2
  ) routes on true$old$,
   $new$  left join lateral (select public.provider_vehicle_authority_state(v.id) state offset 0) authority on true
  left join lateral (
   with preferences as materialized (
    select r.id,r.geometry,r.provider_corridor,r.corridor_vehicles,r.created_at,r.route_points_json,r.area_boundary_json
    from public.vehicle_preferred_corridors(v.id) r
    where r.organization_id is not distinct from v.organization_id and r.provider_profile_id is not distinct from v.provider_profile_id
   ), shapes as (
    select r.*, points.items
    from preferences r
    cross join lateral (
     select jsonb_agg(jsonb_build_object('label',pt->>'label','point',jsonb_build_array(pt->'lng',pt->'lat')) order by seq) items
     from jsonb_array_elements(case when r.geometry='RADIUS' then r.area_boundary_json else r.route_points_json end) with ordinality as pts(pt,seq)
     where r.geometry='RADIUS' or (jsonb_typeof(pt->'lat')='number' and jsonb_typeof(pt->'lng')='number')
    ) points
    where (r.geometry='ROUTE' and jsonb_array_length(points.items)>=2)
     or (r.geometry='RADIUS' and public.capacity_area_polygon(r.area_boundary_json) is not null)
   )
   select jsonb_agg(shapes.items order by shapes.provider_corridor,shapes.corridor_vehicles is null,shapes.created_at,shapes.id)
     filter(where shapes.geometry='ROUTE') routes,
    jsonb_agg(shapes.items order by shapes.created_at,shapes.id) filter(where shapes.geometry='RADIUS') areas
   from shapes
  ) preferred on true$new$)
 ) replacements(sequence,signature,old,new) order by sequence loop
  if signature is distinct from patch.signature then
   if definition is not null then execute definition;end if;
   signature:=patch.signature;
   definition:=pg_get_functiondef(signature::regprocedure);
  end if;
  if (length(definition)-length(replace(definition,patch.old,'')))/length(patch.old)<>1 then
   raise exception 'DISCOVERY_DIRECTORY_COST_DRIFT: %',patch.signature;
  end if;
  definition:=replace(definition,patch.old,patch.new);
 end loop;
 execute definition;
end $migration$;

notify pgrst,'reload schema';
commit;
