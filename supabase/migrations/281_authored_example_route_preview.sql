-- A separately approved snapshot lets signed-out visitors explore sample itineraries.
-- A normal trip editor never publishes a route into this table.
begin;
create table public.example_capacity_route_previews(
 vehicle_id uuid primary key references public.vehicles(id) on delete cascade,
 organization_id uuid references public.organizations(id),provider_profile_id uuid references public.provider_profiles(id),
 assignment_id uuid not null references public.driver_vehicle_assignments(id) on delete cascade,
 driver_id uuid not null references public.profiles(id),plan_revision integer not null,
 legs jsonb not null check(jsonb_typeof(legs)='array' and jsonb_array_length(legs) between 1 and 12),
 check(num_nonnulls(organization_id,provider_profile_id)=1)
);
alter table public.example_capacity_route_previews enable row level security;
revoke all on public.example_capacity_route_previews from public,anon,authenticated,service_role;

create function public.authored_example_route_snapshots() returns table(vehicle_id uuid,legs jsonb)
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select v.id,x.active_legs from public.example_capacity_route_previews s
 join public.vehicles v on v.id=s.vehicle_id and v.active and v.publication_status='LIVE'
  and v.organization_id is not distinct from s.organization_id and v.provider_profile_id is not distinct from s.provider_profile_id
 join public.driver_vehicle_assignments a on a.id=s.assignment_id and a.active and a.vehicle_id=v.id and a.driver_user_id=s.driver_id
 join public.vehicle_trip_plans p on p.assignment_id=a.id and p.revision=s.plan_revision
 join auth.users u on u.id=s.driver_id and u.deleted_at is null and u.raw_app_meta_data->>'fixture_source' in('loadgistic','loadgistic-production-pilot-v1')
 cross join lateral (select jsonb_agg(value order by n) active_legs from jsonb_array_elements(s.legs) with ordinality r(value,n)
  where value->>'ends' is null or (value->>'ends')::timestamptz>=now())x
 where x.active_legs is not null and public.capacity_public_policy_allows(v.id) and public.capacity_example_account(v.organization_id,v.provider_profile_id)
$$;
revoke all on function public.authored_example_route_snapshots() from public,anon,authenticated,service_role;

-- Keep the original fast cursor for every current-only caller. The preview branch
-- searches additional routes only for explicitly approved, still eligible examples.
do $keep$
declare d text:=pg_get_functiondef('public.public_capacity_page(jsonb,timestamptz,uuid,integer)'::regprocedure);
begin
 if strpos(d,'public.example_market_assigned_drivers()')=0 or strpos(d,'candidate.visibility=''OPEN''')=0
  then raise exception 'EXAMPLE_PREVIEW_BASE_DRIFT';end if;
 execute replace(d,'FUNCTION public.public_capacity_page(','FUNCTION public.public_capacity_page_pre_preview281(');
end $keep$;
revoke all on function public.public_capacity_page_pre_preview281(jsonb,timestamptz,uuid,integer) from public,anon,authenticated,service_role;

-- Extend the availability predicate only for an explicitly reviewed preview. A
-- full truck may still have free space on a later route.
do $full_sample$
declare d text:=pg_get_functiondef('public.public_capacity_page_pre_preview281(jsonb,timestamptz,uuid,integer)'::regprocedure);
 needle text:='and coalesce(capacity.market_status,capacity.status::text) in (''EMPTY'',''PARTIAL'')';
begin
 if strpos(d,needle)=0 then raise exception 'EXAMPLE_FULL_SAMPLE_DRIFT';end if;
 d:=replace(d,needle,$predicate$and (coalesce(capacity.market_status,capacity.status::text) in ('EMPTY','PARTIAL')
  or (query->'example_itineraries'='true'::jsonb and capacity.market_status='FULL' and capacity.vehicle_id in
   (select approved.vehicle_id from public.authored_example_route_snapshots() approved)))$predicate$);
 execute replace(d,'coalesce(candidate.market_status,candidate.status::text) in (''EMPTY'',''PARTIAL'')',
  'coalesce(candidate.market_status,candidate.status::text) in (''EMPTY'',''PARTIAL'',''FULL'')');
end $full_sample$;


create or replace function public.public_capacity_page(query jsonb default '{}'::jsonb,cursor_updated_at timestamptz default null,
 cursor_id uuid default null,requested_page_size integer default 14) returns table(payload jsonb)
language plpgsql stable security definer set search_path=pg_catalog,public,extensions,pg_temp as $$
declare scope text:=coalesce(nullif(query->>'route_scope',''),'ANY');route_terms jsonb;remaining jsonb;bounds geometry;
 route_keys text[]:=array['route_scope','status','min_available_percent','freshness','load_type','origin_lat','origin_lng','origin_radius_km',
  'destination_lat','destination_lng','destination_radius_km','area_lat','area_lng','area_radius_km','direction_mode','depart_after','arrive_by','geometry'];
begin
 if query->'example_itineraries' is distinct from 'true'::jsonb then
  return query select p.payload from public.public_capacity_page_pre_preview281(query,cursor_updated_at,cursor_id,requested_page_size)p;return;
 end if;
 if scope not in('ANY','CURRENT','PLANNED') then raise exception 'INVALID_CAPACITY_FILTER';end if;
 if query ? 'viewport' then bounds:=public.capacity_viewport_envelope(query);end if;
 select coalesce(jsonb_object_agg(key,value),'{}') into route_terms from jsonb_each(jsonb_strip_nulls(query)) where key=any(route_keys);
 if scope='CURRENT' or scope='ANY' and not(route_terms ?| array['status','min_available_percent','freshness','load_type','origin_lat','destination_lat','area_lat','depart_after','arrive_by']) and not(query?'viewport') then
  return query select p.payload||case when s.legs is null then '{}'::jsonb else jsonb_build_object('planned_legs',s.legs,'example_itinerary',true)||
    case when scope='CURRENT' then '{"matched_routes":["current"]}'::jsonb else '{}'::jsonb end end
   from public.public_capacity_page_pre_preview281(query,cursor_updated_at,cursor_id,requested_page_size) with ordinality p(payload,n)
   left join public.authored_example_route_snapshots() s on s.vehicle_id=(p.payload->>'vehicle_id')::uuid order by p.n;return;
 end if;
 remaining:=query-route_keys-'viewport';
 return query with samples as materialized(
  select s.* from public.authored_example_route_snapshots()s where not(query?'vehicle_ids') or query->'vehicle_ids' ? s.vehicle_id::text
 ), current_rows as materialized(
  select p.payload||case when s.legs is null then '{}'::jsonb else jsonb_build_object('planned_legs',s.legs,'example_itinerary',true,'matched_routes',jsonb_build_array('current')) end item,1 priority
  from public.public_capacity_page_pre_preview281(query,cursor_updated_at,cursor_id,requested_page_size)p
  left join samples s on s.vehicle_id=(p.payload->>'vehicle_id')::uuid where scope<>'PLANNED'
 ), sample_candidates as materialized(
  select p.payload||jsonb_build_object('planned_legs',s.legs,'example_itinerary',true) item
  from samples s cross join lateral public.public_capacity_page_pre_preview281(remaining||jsonb_build_object('vehicle_ids',jsonb_build_array(s.vehicle_id)),
   cursor_updated_at,cursor_id,requested_page_size)p
 ), matched as materialized(
  select c.item,filtered.routes from sample_candidates c cross join lateral(
   select coalesce(jsonb_agg(r.id order by r.n),'[]') routes
   from jsonb_array_elements_text(public.private_route_space_matches(c.item,route_terms)) with ordinality r(id,n)
   where bounds is null or public.capacity_viewport_matches(c.item||jsonb_build_object('recurring_corridors','[]'::jsonb,
    'current_route_points',case when r.id='current' then c.item->'current_route_points' else
      (select l->'route_points' from jsonb_array_elements(c.item->'planned_legs')l where l->>'route_id'=r.id) end),query)
  )filtered
 ), combined as (
  select item||jsonb_build_object('matched_routes',routes) item,0 priority from matched where jsonb_array_length(routes)>0
  union all select item,priority from current_rows
 ), chosen as (
  select distinct on(item->>'vehicle_id') item from combined order by item->>'vehicle_id',priority
 ) select c.item from chosen c order by (c.item->>'updated_at')::timestamptz desc,(c.item->>'id')::uuid desc
 limit greatest(12,least(coalesce(requested_page_size,14),16))+1;
end $$;
revoke all on function public.public_capacity_page(jsonb,timestamptz,uuid,integer) from public,anon,authenticated;
grant execute on function public.public_capacity_page(jsonb,timestamptz,uuid,integer) to service_role;
notify pgrst,'reload schema';
commit;
