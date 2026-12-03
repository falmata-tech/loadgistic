-- FEAT-MKT-001. A percentage, direction and time must match the same route.
begin;
alter function public.capacity_payload_matches(jsonb,jsonb) rename to capacity_payload_matches_pre_route_space;
create function public.private_route_space_matches(item jsonb,query jsonb) returns jsonb
language plpgsql stable set search_path=pg_catalog,public,extensions,pg_temp as $$
declare scope text:=coalesce(nullif(query->>'route_scope',''),'ANY'); matches jsonb:='[]'; leg jsonb; free integer; candidate jsonb;
begin
 if scope not in('ANY','CURRENT','PLANNED') then raise exception 'INVALID_CAPACITY_FILTER';end if;
 if scope<>'PLANNED' and public.capacity_payload_matches_pre_route_space(
  item||jsonb_build_object('planned_legs','[]'::jsonb,'recurring_corridors','[]'::jsonb),query)
  then matches:=matches||jsonb_build_array('current');end if;
 if scope<>'CURRENT' then
  for leg in select value from jsonb_array_elements(coalesce(item->'planned_legs','[]')) loop
   free:=100-(leg->>'reserved')::integer;
   candidate:=item||jsonb_build_object('available_percent',free,'current_route_points',leg->'route_points',
    'status',case when free=0 then 'FULL' when free=100 then 'EMPTY' when free>0 then 'PARTIAL' else 'UNKNOWN' end,
    'availability_geometry','ROUTE','current_signal_geometry_visible',true,'planned_legs','[]'::jsonb,'recurring_corridors','[]'::jsonb,
    'journey_start_at',leg->'starts','journey_end_at',leg->'ends','updated_at',coalesce(leg->>'space_updated_at',item->>'updated_at'),
    'accepts_full_load',free=100,'accepts_partial_load',free>0);
   if public.capacity_payload_matches_pre_route_space(candidate,query) then matches:=matches||jsonb_build_array(leg->>'route_id');end if;
  end loop;
 end if;
 return matches;
end $$;
create function public.capacity_payload_matches(item jsonb,query jsonb) returns boolean
language sql stable set search_path=pg_catalog,public,extensions,pg_temp as $$
 select case when item?'planned_legs' and (coalesce(query->>'route_scope','ANY')<>'ANY' or
  query ?| array['min_available_percent','depart_after','arrive_by'] or nullif(query->>'status','') is not null)
  then jsonb_array_length(public.private_route_space_matches(item,query))>0
  else public.capacity_payload_matches_pre_route_space(item,query) end
$$;
do $patch$
declare proc regprocedure;def text;anchor text:='select payload from authorized_projection where';
begin
 for proc in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in('business_capacity_rows','account_capacity_rows') loop
  def:=pg_get_functiondef(proc);if strpos(def,anchor)=0 then raise exception 'MATCHED_ROUTE_PROJECTION_DRIFT';end if;
  execute replace(def,anchor,'select payload||case when query ? ''route_scope'' or query ? ''min_available_percent'' or query ? ''depart_after'' or query ? ''arrive_by'' or nullif(query->>''status'','''') is not null or query->>''origin_lat'' is not null or query->>''destination_lat'' is not null then jsonb_build_object(''matched_routes'',public.private_route_space_matches(payload,query)) else ''{}''::jsonb end from authorized_projection where');
 end loop;
end $patch$;
revoke all on function public.private_route_space_matches(jsonb,jsonb),public.capacity_payload_matches(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.capacity_payload_matches(jsonb,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
