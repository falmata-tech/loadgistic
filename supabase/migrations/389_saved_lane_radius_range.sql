-- FEAT-CAP-001. Saved lanes and Dispatch use the same 5–300 km search range.
begin;
set local lock_timeout='3s';
set local statement_timeout='30s';

create function public.saved_lane_radii_valid(filters jsonb) returns boolean
language sql immutable strict parallel safe set search_path=pg_catalog,pg_temp as $$
 select not exists(
  select 1 from unnest(array['originRadiusKm','destinationRadiusKm','currentAreaRadiusKm','truckLocationRadiusKm']) k
  where filters ? k and not case
   when jsonb_typeof(filters->k)='string' and filters->>k ~ '^[0-9]{1,3}$'
   then (filters->>k)::integer between 5 and 300
   else false end
 )
$$;
revoke all on function public.saved_lane_radii_valid(jsonb) from public,anon,authenticated,service_role;

-- Dispatch previously treated 1–4 km as an omitted radius. Preserve that
-- default without changing places, names, ownership, timestamps or other filters.
lock table public.broker_saved_lanes in share row exclusive mode;
with omitted as (
 select l.id,array_agg(k) as keys
 from public.broker_saved_lanes l
 cross join unnest(array['originRadiusKm','destinationRadiusKm','currentAreaRadiusKm','truckLocationRadiusKm']) k
 where btrim(l.filters->>k) ~ '^0{0,2}[1-4]$'
 group by l.id
)
update public.broker_saved_lanes l set filters=l.filters-o.keys from omitted o where l.id=o.id;
alter table public.broker_saved_lanes add constraint saved_lane_radius_range
 check(public.saved_lane_radii_valid(filters));

-- Validate before the upsert so clients receive the existing input error.
do $migration$
declare
 definition text:=pg_get_functiondef('public.broker_lane_command(uuid,uuid,jsonb)'::regprocedure);
 guard text:='or octet_length(lane_filters::text)>4096';
begin
 if strpos(definition,guard)=0 then raise exception 'SAVED_LANE_RADIUS_GUARD_DRIFT';end if;
 execute replace(definition,guard,guard||' or not public.saved_lane_radii_valid(lane_filters)');
end $migration$;
commit;
