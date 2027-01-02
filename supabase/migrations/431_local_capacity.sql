-- FEAT-CAP-001. Local service is a private offer based on a catalog place.
-- It is independent of the reported device position and preferred coverage.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- Legacy RADIUS polygons have no deadline and remain unlisted.
alter table public.capacities add column capacity_area_until timestamptz;
alter table public.capacities add constraint local_offer_fields check (
 capacity_area_until is null or (
  availability_geometry is not distinct from 'RADIUS' and capacity_area_center_place_ref is not null
  and capacity_area_center_label is not null and work_radius_km is not null and work_radius_km in (5,10,20,40)
  and capacity_area_center_lat is not null and capacity_area_center_lat between -90 and 90
  and capacity_area_center_lng is not null and capacity_area_center_lng between -180 and 180
  and isfinite(capacity_area_until) and capacity_area_until>updated_at
  and capacity_area_until<=updated_at+interval '12 hours'
  and current_route_points_json='[]'::jsonb and capacity_area_boundary_json='[]'::jsonb
  and journey_start_at is null and journey_end_at is null
 )) not valid;
alter table public.capacities drop constraint capacity_partial_policy_check;
alter table public.capacities add constraint capacity_partial_policy_check check (
 coalesce(market_status,status::text)<>'PARTIAL' or (
   not accepts_full_load and accepts_partial_load and (
    (availability_geometry='ROUTE' and current_origin_place_ref is not null and current_destination_place_ref is not null)
    or (availability_geometry='RADIUS' and capacity_area_center_place_ref is not null and (
     capacity_area_until is not null or
      (jsonb_typeof(capacity_area_boundary_json)='array' and jsonb_array_length(capacity_area_boundary_json) between 3 and 5)
    ))
   )
 )) not valid;

create or replace function public.check_published_route() returns trigger language plpgsql
set search_path=pg_catalog,public,pg_temp as $$
begin
 if coalesce(new.market_status,new.status::text) in ('EMPTY','PARTIAL','FULL')
   and not public.usable_planned_route(new.availability_geometry,new.current_route_points_json)
   and not coalesce(new.availability_geometry='RADIUS' and new.capacity_area_until>statement_timestamp(),false)
 then raise exception 'PLANNED_ROUTE_REQUIRED';end if;
 return new;
end $$;

-- Keep vehicle locking, expected report id, source, private grants, pairing,
-- review tasks and location obfuscation in the one existing publish operation.
do $patch$
declare def text:=pg_get_functiondef('public.publish_provider_capacity_pre_radius163(uuid,jsonb)'::regprocedure);
 edit record;
begin
 for edit in select * from (values
  ('  work_radius integer;', '  work_radius integer;
  local_until timestamptz;'),
  ($old$    if command->>'availability_geometry' is distinct from 'ROUTE' then$old$,
   $new$    if command->>'availability_geometry'='RADIUS' then
      if command->>'capacity_area_hours' is null then raise exception 'PLANNED_ROUTE_REQUIRED';end if;
      if command->>'capacity_area_hours' not in ('1','2','4','8','12')
        or coalesce(command->>'work_radius_km','') not in ('5','10','20','40')
        or coalesce(command->'current_route_places','[]'::jsonb)<>'[]'::jsonb
        or coalesce(command->'capacity_area_boundary_places','[]'::jsonb)<>'[]'::jsonb
        or nullif(command->>'journey_start_at','') is not null or nullif(command->>'journey_end_at','') is not null
      then raise exception 'INVALID_LOCAL_AVAILABILITY';end if;
      geometry_value:='RADIUS';
      work_radius:=(command->>'work_radius_km')::integer;
      local_until:=timestamp_value+make_interval(hours=>(command->>'capacity_area_hours')::integer);
      first_point:=public.provider_capacity_place_points(jsonb_build_array(
        jsonb_build_object('place_ref',command->>'capacity_area_center_place_ref')),1,1,'LOCALITY_REQUIRED')->0;
      area_center_ref:=first_point->>'place_ref';
      area_center_label:=first_point->>'label';
      area_center_lat:=(first_point->>'lat')::double precision;
      area_center_lng:=(first_point->>'lng')::double precision;
    else
    if command->>'availability_geometry' is distinct from 'ROUTE' then$new$),
  ('    last_point:=route_points->(jsonb_array_length(route_points)-1);',
   '    last_point:=route_points->(jsonb_array_length(route_points)-1);
    end if;'),
  ('prior_space.current_route_points_json=route_points',
   'prior_space.current_route_points_json=route_points and prior_space.availability_geometry=geometry_value
        and prior_space.capacity_area_center_place_ref is not distinct from area_center_ref
        and prior_space.work_radius_km is not distinct from work_radius
        and (local_until is null or prior_space.capacity_area_until>timestamp_value)'),
  ('capacity_area_boundary_json,journey_start_at,journey_end_at','capacity_area_boundary_json,journey_start_at,journey_end_at,capacity_area_until'),
  ('    area_boundary,departure,arrival','    area_boundary,departure,arrival,local_until'),
  ($old$timestamp_value,timestamp_value+interval '24 hours','BOTH'$old$,
   $new$timestamp_value,coalesce(local_until,timestamp_value+interval '24 hours'),'BOTH'$new$)
 ) e(original,replacement) loop
  if strpos(def,edit.original)=0 then raise exception 'LOCAL_OFFER_WRITE_DRIFT %',edit.original;end if;
  def:=replace(def,edit.original,edit.replacement);
 end loop;
 execute def;
end $patch$;

-- A local offer covers a named area, not a scheduled journey. Both query
-- endpoints must be inside the work radius. A broad default lane tolerance
-- must never move either endpoint outside the area a driver offered.
create function public.local_capacity_matches(item jsonb,query jsonb) returns boolean language plpgsql stable
set search_path=pg_catalog,public,extensions,pg_temp as $$
declare center geography; radius_m double precision; field text;
begin
 if item->>'availability_geometry' is distinct from 'RADIUS'
    or not coalesce((item->>'capacity_area_until')::timestamptz>statement_timestamp(),false)
    or item->>'current_signal_geometry_visible'='false'
    or nullif(query->>'geometry','')='ROUTE' or query ?| array['depart_after','arrive_by']
    or item->>'capacity_area_center_lat' is null or item->>'capacity_area_center_lng' is null
    or coalesce(item->>'work_radius_km','') not in('5','10','20','40') then return false;end if;
 center:=st_setsrid(st_makepoint((item->>'capacity_area_center_lng')::float8,(item->>'capacity_area_center_lat')::float8),4326)::geography;
 radius_m:=(item->>'work_radius_km')::float8*1000;
 foreach field in array array['origin','destination','area'] loop
  if query->>(field||'_lat') is not null and not coalesce(st_dwithin(center,
    st_setsrid(st_makepoint((query->>(field||'_lng'))::float8,(query->>(field||'_lat'))::float8),4326)::geography,
    radius_m,false),false) then return false;end if;
 end loop;
 -- All non-geographic checks (including the actual obscured location,
 -- requested vehicle, permissions, freshness and load flags) still apply.
 return public.capacity_payload_matches_pre_route_space(
   (item-'availability_geometry')||jsonb_build_object('planned_legs','[]'::jsonb,'recurring_corridors','[]'::jsonb,
    'updated_at',case when item->>'status'='PARTIAL' then coalesce(item->>'available_percent_reported_at','-infinity') else item->>'updated_at' end),
    query-array['origin_lat','origin_lng','destination_lat','destination_lng','area_lat','area_lng','geometry']);
end $$;
revoke all on function public.local_capacity_matches(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.local_capacity_matches(jsonb,jsonb) to service_role;

do $patch$
declare def text:=pg_get_functiondef('public.private_route_space_matches(jsonb,jsonb)'::regprocedure);
 anchor text:=$old$ if scope<>'PLANNED' and public.capacity_payload_matches_pre_route_space($old$;
begin
 if strpos(def,anchor)=0 then raise exception 'LOCAL_OFFER_MATCH_DRIFT';end if;
 execute replace(def,anchor,$new$ if item->>'availability_geometry'='RADIUS' then
  if scope<>'PLANNED' and public.local_capacity_matches(item,query) then matches:=matches||jsonb_build_array('current');end if;
 elsif scope<>'PLANNED' and public.capacity_payload_matches_pre_route_space($new$);
end $patch$;

create or replace function public.capacity_payload_matches(item jsonb,query jsonb) returns boolean
language sql stable set search_path=pg_catalog,public,extensions,pg_temp as $$
 select case when item?'planned_legs' then (
    public.usable_planned_route(item->>'availability_geometry',item->'current_route_points')
    or (item->>'availability_geometry'='RADIUS' and coalesce((item->>'capacity_area_until')::timestamptz>statement_timestamp(),false)))
  and jsonb_array_length(public.private_route_space_matches(item,query))>0
 else public.capacity_payload_matches_pre_route_space(item||jsonb_build_object('recurring_corridors','[]'::jsonb),query) end
$$;

-- Expose the service center only to the current reporter and authorized
-- partners. Public profile/map functions deliberately retain route-only gates.
do $patch$
declare p record;def text;k text;
 anchor text:='and public.usable_planned_route(capacity.availability_geometry,capacity.current_route_points_json)';
begin
 for p in select oid::regprocedure sig,proname from pg_proc where pronamespace='public'::regnamespace and
   proname in('account_capacity_rows','business_capacity_rows','provider_capacity_workspace') loop
  def:=pg_get_functiondef(p.sig);
  if strpos(def,'capacity_area_center_place_ref'',null::text')=0 then raise exception 'LOCAL_OFFER_PROJECTION_DRIFT %',p.proname;end if;
  foreach k in array array['capacity_area_center_place_ref','capacity_area_center_label','capacity_area_center_lat','capacity_area_center_lng'] loop
    def:=replace(def,quote_literal(k)||',null::text',quote_literal(k)||',case when capacity.capacity_area_until is not null then capacity.'||k||' end');
  end loop;
  def:=replace(def,$old$'availability_geometry',case when capacity.availability_geometry='ROUTE' then$old$,
    $new$'capacity_area_until',capacity.capacity_area_until,
    'availability_geometry',case when capacity.availability_geometry='ROUTE' or capacity.capacity_area_until is not null then$new$);
  if p.proname<>'provider_capacity_workspace' then
   if strpos(def,anchor)=0 then raise exception 'LOCAL_OFFER_READ_DRIFT %',p.proname;end if;
   def:=replace(def,anchor,$new$and (public.usable_planned_route(capacity.availability_geometry,capacity.current_route_points_json)
         or (capacity.availability_geometry='RADIUS' and capacity.capacity_area_until>statement_timestamp()))$new$);
   def:=replace(def,$old$'matched_preferred',true,$old$,$new$'matched_preferred',true,
    'availability_geometry',null,'capacity_area_until',null,'work_radius_km',null,
    'capacity_area_center_place_ref',null,'capacity_area_center_label',null,'capacity_area_center_lat',null,'capacity_area_center_lng',null,$new$);
  end if;
  execute def;
 end loop;
 def:=pg_get_functiondef((select oid from pg_proc where pronamespace='public'::regnamespace and proname='provider_visibility_issues'));
 if strpos(def,'c.available_percent_reported_at,c.journey_end_at,review.requested_at')=0 then raise exception 'LOCAL_OFFER_REMINDER_DRIFT';end if;
 def:=replace(def,'c.available_percent_reported_at,c.journey_end_at,review.requested_at',
   'c.available_percent_reported_at,coalesce(c.capacity_area_until,c.journey_end_at) journey_end_at,c.capacity_area_until,review.requested_at');
 execute replace(def,'when not public.usable_planned_route(availability_geometry,current_route_points_json)',
   'when capacity_area_until is null and not public.usable_planned_route(availability_geometry,current_route_points_json)');
end $patch$;
-- A company driver may resume the last authorized shift, including a full
-- vehicle. Resuming after a break never buys another shift or revives an
-- earlier route. The publishing team must renew expired local availability.
do $resume$
declare def text:=pg_get_functiondef('public.set_provider_assigned_vehicle_duty_pre_phone157(uuid,jsonb)'::regprocedure);
 edit record;workspace_def text:=pg_get_functiondef((select oid from pg_proc where pronamespace='public'::regnamespace and proname='provider_capacity_workspace'));
begin
 if strpos(def,'source.capacity_area_until')>0 then return;end if;
 for edit in select * from (values
  ($old$coalesce(candidate.market_status,candidate.status::text) in ('EMPTY','PARTIAL')$old$,
   $new$coalesce(candidate.market_status,candidate.status::text) in ('EMPTY','PARTIAL','FULL')$new$),
  ($old$if source.availability_geometry is distinct from 'ROUTE' then raise exception 'PLANNED_ROUTE_REQUIRED';end if;$old$,
   $new$if source.availability_geometry='RADIUS' and source.capacity_area_until is not null then
      if source.capacity_area_until<=greatest(timestamp_value,statement_timestamp()) then raise exception 'CAPACITY_CONFIGURATION_REQUIRED';end if;
    elsif source.availability_geometry is distinct from 'ROUTE' then raise exception 'PLANNED_ROUTE_REQUIRED';end if;$new$),
  ('capacity_area_boundary_json,journey_start_at,journey_end_at','capacity_area_boundary_json,journey_start_at,journey_end_at,capacity_area_until'),
  ('case when on_duty then source.journey_end_at end','case when on_duty then source.journey_end_at end,case when on_duty then source.capacity_area_until end'),
  ($old$actor_user_id,timestamp_value,timestamp_value+interval '24 hours'$old$,
   $new$actor_user_id,timestamp_value,coalesce(case when on_duty then source.capacity_area_until end,timestamp_value+interval '24 hours')$new$)
 ) e(original,replacement) loop
  if strpos(def,edit.original)=0 then raise exception 'LOCAL_OFFER_DUTY_DRIFT %',edit.original;end if;
  def:=replace(def,edit.original,edit.replacement);
 end loop;
 execute def;
 for edit in select * from (values
   ('duty_configuration_available'',exists(select 1 from public.capacities saved',
    'duty_configuration_available'',coalesce((select saved.availability_geometry=''ROUTE'' or saved.capacity_area_until>statement_timestamp() from public.capacities saved'),
   ($old$coalesce(saved.market_status,saved.status::text) in ('EMPTY','PARTIAL','FULL'))$old$,
    $new$coalesce(saved.market_status,saved.status::text) in ('EMPTY','PARTIAL','FULL')
      order by saved.updated_at desc,saved.id desc limit 1),false)$new$)
 ) e(original,replacement) loop
  if strpos(workspace_def,edit.original)=0 then raise exception 'LOCAL_OFFER_DUTY_STATUS_DRIFT %',edit.original;end if;
  workspace_def:=replace(workspace_def,edit.original,edit.replacement);
 end loop;
 execute workspace_def;
end $resume$;

-- Keep the existing undated route policy. A local shift expires even if
-- neither party returns to the app. Explicitly going off duty can end it sooner.
create or replace function public.retain_active_capacity_until_off_duty() returns trigger
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
begin
 if new.capacity_area_until is not null then
  new.expires_at:=least(new.expires_at,new.capacity_area_until);
 elsif coalesce(new.market_status,new.status::text) in ('EMPTY','PARTIAL') then
  new.expires_at:='infinity'::timestamptz;
 end if;
 return new;
end $$;
notify pgrst,'reload schema';
commit;
