-- FEAT-MKT-001 / FEAT-CAP-001. Search usual service within an authorized network.
begin;
set local lock_timeout='3s';

create function public.private_preferred_coverage_matches(item jsonb,query jsonb) returns jsonb
language plpgsql stable set search_path=pg_catalog,public,extensions,pg_temp as $$
declare
 kind text:=query->>'geometry';
 origin_lat float8:=(query->>'origin_lat')::float8;
 origin_lng float8:=(query->>'origin_lng')::float8;
 destination_lat float8:=(query->>'destination_lat')::float8;
 destination_lng float8:=(query->>'destination_lng')::float8;
 area_lat float8:=(query->>'area_lat')::float8;
 area_lng float8:=(query->>'area_lng')::float8;
 origin_radius float8:=(query->>'origin_radius_km')::float8;
 destination_radius float8:=(query->>'destination_radius_km')::float8;
 area_radius float8:=(query->>'area_radius_km')::float8;
 signal jsonb;
 matches jsonb:='[]'::jsonb;
begin
 if kind is null or kind not in('ROUTE','RADIUS') or query->>'route_scope' is distinct from 'PREFERRED'
  or (origin_lat is null)<>(origin_lng is null) or (destination_lat is null)<>(destination_lng is null)
  or (area_lat is null)<>(area_lng is null)
  or (kind='ROUTE' and area_lat is not null) or (kind='RADIUS' and (origin_lat is not null or destination_lat is not null))
  or jsonb_strip_nulls(query) ?| array['status','min_available_percent','depart_after','arrive_by','freshness',
   'load_type','stop_option','photo_present','photo_max_age_hours','near_lat','near_lng','location_source']
 then return matches;end if;

 for signal in select value from jsonb_array_elements(coalesce(item->'recurring_corridors','[]'::jsonb)) loop
  if signal->>'geometry' is distinct from kind then continue;end if;
  if kind='ROUTE' then
   if origin_lat is not null and destination_lat is not null then
    if not public.capacity_route_matches(signal->'route_points',origin_lat,origin_lng,destination_lat,destination_lng,
     origin_radius,destination_radius,'EITHER') then continue;end if;
   elsif origin_lat is not null or destination_lat is not null then
    if not public.capacity_route_point_matches(signal->'route_points',coalesce(origin_lat,destination_lat),coalesce(origin_lng,destination_lng),
     case when origin_lat is not null then origin_radius else destination_radius end) then continue;end if;
   elsif public.capacity_route_line(signal->'route_points') is null then continue;
   end if;
  else
   if area_lat is null then
    if public.capacity_area_polygon(signal->'area_boundary') is null then continue;end if;
   elsif area_lat not between -90 and 90 or area_lng not between -180 and 180
    or not public.capacity_area_matches(signal->'area_boundary',area_lat,area_lng,area_radius) then continue;
   end if;
  end if;
  if public.capacity_viewport_matches(jsonb_build_object('recurring_corridors',jsonb_build_array(signal)),query)
  then matches:=matches||jsonb_build_array(signal);end if;
 end loop;
 return matches;
end $$;
revoke all on function public.private_preferred_coverage_matches(jsonb,jsonb) from public,anon,authenticated,service_role;

do $migration$
declare
 definition text:=pg_get_functiondef('public.business_capacity_rows(uuid,uuid,timestamptz,uuid,integer,jsonb)'::regprocedure);
 output text:='select payload||case when scoped.photo_routes';
 scope text:='end photo_routes) scoped where';
 filter text:=$old$ public.capacity_payload_matches(payload,query - 'q' - 'photo_present' - 'photo_max_age_hours')$old$;
 photo text:=$old$then public.cargo_photo_matching_routes(actor_user_id,target_workspace_id,payload,query) end photo_routes$old$;
 partial text:=$old$case when r.payload->>'status'='PARTIAL'$old$;
begin
 if strpos(definition,output)=0 or strpos(definition,scope)=0 or strpos(definition,filter)=0 or strpos(definition,photo)=0
 then raise exception 'PRIVATE_PREFERRED_COVERAGE_PROJECTION_DRIFT';end if;
 definition:=replace(definition,output,$new$select payload||case when preferred.items is not null then jsonb_build_object(
  'matched_preferred',true,'recurring_corridors',preferred.items,'current_signal_geometry_visible',false,
  'current_route_points','[]'::jsonb,'current_route_id',null,'planned_legs','[]'::jsonb,
  'journey_start_at',null,'journey_end_at',null,'available_percent',null,'available_percent_reported_at',null,
  'location_lat',null,'location_lng',null,'location_area',null,'location_updated_at',null,'location_source',null)
  when scoped.photo_routes$new$);
 definition:=replace(definition,photo,$new$and query->>'route_scope' is distinct from 'PREFERRED'
   then public.cargo_photo_matching_routes(actor_user_id,target_workspace_id,payload,query) end photo_routes$new$);
 definition:=replace(definition,scope,$new$end photo_routes) scoped cross join lateral (
  select case when query->>'route_scope'='PREFERRED' then public.private_preferred_coverage_matches(payload,query) end items offset 0
 ) preferred where$new$);
 execute replace(definition,filter,$new$ case when preferred.items is not null then jsonb_array_length(preferred.items)>0
  and public.capacity_payload_matches_pre_route_space(payload,query-array[
   'route_scope','geometry','viewport','origin_lat','origin_lng','destination_lat','destination_lng','area_lat','area_lng',
   'q','photo_present','photo_max_age_hours'])
  else public.capacity_payload_matches(payload,query - 'q' - 'photo_present' - 'photo_max_age_hours') end$new$);

 definition:=pg_get_functiondef('public.business_capacity_filtered_page(uuid,uuid,timestamptz,uuid,integer,jsonb)'::regprocedure);
 if strpos(definition,partial)=0 then raise exception 'PRIVATE_PREFERRED_COVERAGE_SUMMARY_DRIFT';end if;
 execute replace(definition,partial,partial||' and query->>''route_scope'' is distinct from ''PREFERRED''');
end $migration$;

notify pgrst,'reload schema';
commit;
