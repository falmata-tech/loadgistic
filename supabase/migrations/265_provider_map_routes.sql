-- FEAT-CAP-001. Give the assigned driver's own map the same route overlays as a
-- connected team's projection, preserving the legacy pair-specific editor.
begin;
do $patch$
declare definition text:=pg_get_functiondef('public.provider_capacity_workspace(uuid)'::regprocedure);
 anchor text:='''current_route_points'',capacity.current_route_points_json,';
begin
 if strpos(definition,anchor)=0 then raise exception 'OWNER_MAP_ROUTE_DRIFT';end if;
 execute replace(definition,anchor,anchor||$body$
    'planned_legs',public.vehicle_visible_trip_legs(capacity.vehicle_id),
    'fleet_corridors',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'route_points',r.route_points_json) order by r.created_at,r.id),'[]'::jsonb)
      from public.vehicle_preferred_corridors(capacity.vehicle_id) r where r.provider_corridor),
 $body$);
end $patch$;
notify pgrst,'reload schema';
commit;
