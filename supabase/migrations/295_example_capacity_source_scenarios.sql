-- The illustrative device belongs to one stationary example report. Device
-- selections, hardware bindings, measured positions and driver consent are separate.
begin;
set local lock_timeout='5s';
alter table public.capacities add column example_location_source text,
 add constraint example_capacity_source_position check (
  example_location_source is null or (
   example_location_source in ('GPS','MOBILE') and location_source is not distinct from 'EXAMPLE'
   and location_lat is not null and location_lng is not null
  )
 );
create function public.clear_replaced_example_source() returns trigger
language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
 if new.example_location_source is not distinct from old.example_location_source
  and (new.location_source is distinct from 'EXAMPLE' or new.location_lat is null or new.location_lng is null) then
  new.example_location_source:=null;
 end if;
 return new;
end $$;
revoke all on function public.clear_replaced_example_source() from public,anon,authenticated,service_role;
create trigger clear_replaced_example_source before update of location_source,location_lat,location_lng on public.capacities
 for each row when(old.example_location_source is not null) execute function public.clear_replaced_example_source();

-- Preserve existing policies, ordering, privilege boundaries and paging. The
-- public candidate already carries the report fields when filtering before LIMIT.
do $patch$
declare entry record; definition text;
begin
 for entry in select * from(values
  ('public.account_capacity_rows(uuid,text,timestamptz,uuid,integer,jsonb)',
   $a$|| jsonb_build_object(
    'authority',public.provider_vehicle_authority_state(vehicle.id)$a$,
   $b$|| jsonb_build_object('example_location_source',capacity.example_location_source) || jsonb_build_object(
    'authority',public.provider_vehicle_authority_state(vehicle.id)$b$),
  ('public.business_capacity_rows(uuid,uuid,timestamptz,uuid,integer,jsonb)',
   $a$|| jsonb_build_object(
    'authority',public.provider_vehicle_authority_state(vehicle.id)$a$,
   $b$|| jsonb_build_object('example_location_source',capacity.example_location_source) || jsonb_build_object(
    'authority',public.provider_vehicle_authority_state(vehicle.id)$b$),
  ('public.provider_capacity_workspace(uuid)',
   $a$jsonb_agg(jsonb_build_object(
    'id',capacity.id,'vehicle_id',capacity.vehicle_id$a$,
   $b$jsonb_agg(jsonb_build_object('example_location_source',capacity.example_location_source) || jsonb_build_object(
    'id',capacity.id,'vehicle_id',capacity.vehicle_id$b$),
  ('public.capacity_search_public_rows(jsonb,timestamptz,uuid,integer)',
   $a$select jsonb_build_object(
  'authority',public.provider_vehicle_authority_state(vehicle_id)$a$,
   $b$select jsonb_build_object('example_location_source',case when visibility='OPEN' then bounded.example_location_source end) || jsonb_build_object(
  'authority',public.provider_vehicle_authority_state(vehicle_id)$b$),
  ('public.public_capacity_page_pre_preview281(jsonb,timestamptz,uuid,integer)',
   $a$select jsonb_build_object(
  'authority',public.provider_vehicle_authority_state(vehicle_id)$a$,
   $b$select jsonb_build_object('example_location_source',case when visibility='OPEN' then bounded.example_location_source end) || jsonb_build_object(
  'authority',public.provider_vehicle_authority_state(vehicle_id)$b$),
  ('public.public_capacity_clusters(jsonb,timestamptz,uuid,integer)',
   $a$where public.usable_planned_route(candidate.availability_geometry,candidate.current_route_points_json)$a$,
   $b$where (not (query ? 'location_source') or public.capacity_published_source_matches(to_jsonb(candidate),query))
    and public.usable_planned_route(candidate.availability_geometry,candidate.current_route_points_json)$b$),
  ('public.capacity_published_source_matches(jsonb,jsonb)',
   $a$when 'DEVICE_OBSCURED' then 'MOBILE'$a$,
   $b$when 'DEVICE_OBSCURED' then 'MOBILE'
  when 'EXAMPLE' then case when nullif(item->>'location_lat','') is not null and nullif(item->>'location_lng','') is not null then item->>'example_location_source' end$b$)
 ) patches(signature,anchor,replacement) loop
  definition:=pg_get_functiondef(entry.signature::regprocedure);
  if (length(definition)-length(replace(definition,entry.anchor,'')))/length(entry.anchor)<>1 then
   raise exception 'EXAMPLE_SOURCE_PROJECTION_CHANGED %',entry.signature;
  end if;
  execute replace(definition,entry.anchor,entry.replacement);
 end loop;
end $patch$;
notify pgrst,'reload schema';
commit;
