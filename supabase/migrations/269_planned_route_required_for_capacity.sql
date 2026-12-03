-- FEAT-CAP-001. Preferred service is discovery context only. Legacy offers
-- without a valid planned route stay editable by the owner and unlisted.
begin;
create function public.usable_planned_route(kind text,points jsonb) returns boolean
language sql immutable set search_path=pg_catalog,pg_temp as $$
 select case when kind is distinct from 'ROUTE' or jsonb_typeof(points) is distinct from 'array' then false else
 jsonb_array_length(points) between 2 and 5 and
 (select count(*)=count(distinct nullif(btrim(p->>'place_ref'),'')) and bool_and(
  nullif(btrim(p->>'label'),'') is not null and case when jsonb_typeof(p->'lat')='number' and jsonb_typeof(p->'lng')='number'
   then (p->>'lat')::numeric between -90 and 90 and (p->>'lng')::numeric between -180 and 180 else false end)
 from jsonb_array_elements(points) p) end
$$;
create function public.check_published_route() returns trigger language plpgsql set search_path=pg_catalog,public,pg_temp as $$
begin
 if coalesce(new.market_status,new.status::text) in('EMPTY','PARTIAL','FULL') and not public.usable_planned_route(new.availability_geometry,new.current_route_points_json)
 then raise exception 'PLANNED_ROUTE_REQUIRED';end if;return new;
end $$;
create trigger check_published_route before insert or update of current_route_points_json,availability_geometry,market_status,status on public.capacities
 for each row execute function public.check_published_route();
do $patch$
declare p record;def text;needle text:='capacity.latest_position=1 and vehicle.publication_status=''LIVE''';
begin
 for p in select oid::regprocedure sig,proname from pg_proc where pronamespace='public'::regnamespace and proname in
 ('public_capacity_page','public_capacity_clusters','capacity_search_public_rows','capacity_search_public_profile_rows','account_capacity_rows','business_capacity_rows') loop
  def:=pg_get_functiondef(p.sig);
  if p.proname<>'public_capacity_clusters' and strpos(def,needle)=0 then raise exception 'PLANNED_CAPACITY_PROJECTION_DRIFT %',p.proname;end if;
  def:=replace(def,needle,needle||' and public.usable_planned_route(capacity.availability_geometry,capacity.current_route_points_json)');
  if p.proname not in('account_capacity_rows','business_capacity_rows') then
   needle:='candidate.visibility=''OPEN'' and public.capacity_sharing_mode(candidate.vehicle_id)';
   if strpos(def,needle)=0 then raise exception 'DISCOVERY_ROUTE_MATCH_DRIFT %',p.proname;end if;
   def:=replace(def,needle,'public.usable_planned_route(candidate.availability_geometry,candidate.current_route_points_json) and public.capacity_journey_matches(''ROUTE'',candidate.current_route_points_json,candidate.journey_start_at,candidate.journey_end_at,jsonb_build_object(''depart_after'',null)||query)
    and (query->>''area_lat'' is null or public.capacity_route_point_matches(candidate.current_route_points_json,(query->>''area_lat'')::float8,(query->>''area_lng'')::float8,coalesce((query->>''area_radius_km'')::float8,50))) and '||needle);
  end if;
  execute def;needle:='capacity.latest_position=1 and vehicle.publication_status=''LIVE''';
 end loop;
end $patch$;
create or replace function public.capacity_payload_matches(item jsonb,query jsonb) returns boolean
language sql stable set search_path=pg_catalog,public,extensions,pg_temp as $$
 select case when item?'planned_legs' then public.usable_planned_route(item->>'availability_geometry',item->'current_route_points')
  and jsonb_array_length(public.private_route_space_matches(item,query))>0
 else public.capacity_payload_matches_pre_route_space(item||jsonb_build_object('recurring_corridors','[]'::jsonb),query) end
$$;
revoke all on function public.usable_planned_route(text,jsonb),public.check_published_route() from public,anon,authenticated;
grant execute on function public.usable_planned_route(text,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
