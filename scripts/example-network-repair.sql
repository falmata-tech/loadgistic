-- Caller supplies explicit operator-reviewed vehicle/report/owner tuples from the source
-- manifest. Local and hosted adapters own binding and transaction/rollback independently.
do $repair$
declare entry jsonb; ids jsonb; v public.vehicles; c public.capacities; points jsonb; first_stop jsonb; last_stop jsonb;
begin
  for entry in select value from jsonb_array_elements(current_setting('loadgistic.example_repairs')::jsonb) loop
    ids:=entry->'ids';
    select * into strict v from public.vehicles where id=(ids->>'vehicle')::uuid and active for update;
    if v.organization_id is distinct from (ids->>'organization')::uuid or v.provider_profile_id is distinct from (ids->>'profile')::uuid
      or not public.capacity_example_account(v.organization_id,v.provider_profile_id) then raise exception 'EXAMPLE_OWNER_MISMATCH %',entry->>'vehicle';end if;
    select * into strict c from public.capacities where vehicle_id=v.id order by updated_at desc,id desc limit 1 for update;
    if public.usable_planned_route(c.availability_geometry,c.current_route_points_json) then continue;end if;
    if c.id<>(ids->>'report')::uuid or c.provider_organization_id is distinct from v.organization_id or c.provider_profile_id is distinct from v.provider_profile_id
      or coalesce(c.market_status,c.status::text)<>entry->>'status' then raise exception 'EXAMPLE_REPORT_CHANGED %',entry->>'report';end if;
    points:=public.provider_capacity_place_points((select jsonb_agg(jsonb_build_object('place_ref',value) order by n)
      from jsonb_array_elements_text(entry->'stops') with ordinality s(value,n)),2,5,'EXAMPLE_SAVED_STOP_MISSING');
    first_stop:=points->0;last_stop:=points->-1;
    update public.capacities set availability_geometry='ROUTE',movement_scope=entry->>'movement',current_route_points_json=points,
      origin=first_stop->>'label',destination=last_stop->>'label',current_route_origin=first_stop->>'label',current_route_destination=last_stop->>'label',
      corridor=concat(first_stop->>'label',' → ',last_stop->>'label'),origin_place_ref=first_stop->>'place_ref',current_origin_place_ref=first_stop->>'place_ref',
      origin_lat=(first_stop->>'lat')::float8,current_origin_lat=(first_stop->>'lat')::float8,origin_lng=(first_stop->>'lng')::float8,current_origin_lng=(first_stop->>'lng')::float8,
      destination_place_ref=last_stop->>'place_ref',current_destination_place_ref=last_stop->>'place_ref',destination_lat=(last_stop->>'lat')::float8,
      current_destination_lat=(last_stop->>'lat')::float8,destination_lng=(last_stop->>'lng')::float8,current_destination_lng=(last_stop->>'lng')::float8,
      local_place_ref=null,local_place_label=null,local_center_lat=null,local_center_lng=null,local_radius_km=null,work_radius_km=null,
      capacity_area_center_place_ref=null,capacity_area_center_label=null,capacity_area_center_lat=null,capacity_area_center_lng=null,capacity_area_boundary_json='[]',
      route_instance_id=gen_random_uuid() where id=c.id;
  end loop;
end $repair$;
