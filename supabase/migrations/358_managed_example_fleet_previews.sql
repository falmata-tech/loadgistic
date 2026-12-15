-- Keep enrolled sample vehicles in public previews without granting vehicle authority.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030358);

create function loadgistic_identity.example_fleet_preview_allows(target_vehicle_id uuid)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select exists (
  select 1 from loadgistic_identity.example_fleet_vehicles enrollment
  join public.vehicles vehicle on vehicle.id=enrollment.vehicle_id and vehicle.organization_id=enrollment.organization_id
  join public.organizations fleet on fleet.id=vehicle.organization_id
  where enrollment.vehicle_id=target_vehicle_id and vehicle.provider_profile_id is null
    and vehicle.active and vehicle.publication_status='LIVE'
    and fleet.public_visibility='PUBLIC' and not fleet.content_hidden and not fleet.review_workspace
    and loadgistic_identity.example_fleet_can_publish(fleet.id)
 )
$$;
revoke all on function loadgistic_identity.example_fleet_preview_allows(uuid) from public,anon,authenticated,service_role;

-- Only public display readers get this fallback. Do not change the shared
-- authority, Fleet, Featured publication, grant or Tracking command predicates.
do $previews$
declare patch record; routine regprocedure; definition text; metadata jsonb;
begin
 for patch in select * from (values
  ('public.transporter_directory_page(text,text)', '8cc0bfcb0e3ccf31ce5de9aff04d04b0', '6472af28cb5fde940823c16fcffeb12e',
   $before$where a.full_profile and coalesce((authority.state->>'externallyShareable')::boolean,false)$before$,
   $after$where a.full_profile and (coalesce((authority.state->>'externallyShareable')::boolean,false)
    or loadgistic_identity.example_fleet_preview_allows(v.id))$after$),
  ('public.public_provider_page_details(uuid,uuid)', 'ce37143583ec8dc088336cb11aee7bd7', 'b33732aef33c9ed6807bdf28b10c0a47',
   $before$from public.vehicles v where public.provider_vehicle_discovery_allows(v.id)$before$,
   $after$from public.vehicles v where (public.provider_vehicle_discovery_allows(v.id)
    or loadgistic_identity.example_fleet_preview_allows(v.id))$after$),
  ('public.example_market_vehicle_ids()', 'deb11a201792f5b3d4985fd6ff0b5ac9', 'b0b3e0cb51f550b734b20e7ec9c08a2f',
   $before$where policy.mode in ('PUBLIC','BOTH') and public.provider_vehicle_discovery_allows(v.id)$before$,
   $after$where policy.mode in ('PUBLIC','BOTH') and (public.provider_vehicle_discovery_allows(v.id)
   or loadgistic_identity.example_fleet_preview_allows(v.id))$after$),
  ('public.authored_example_route_snapshots()', '93ca5e96b313cb8672f4b6a352fdeb50', '060cf69ec8e20ec35c8f852b944d9a86',
   $before$join public.vehicles v on v.id=s.vehicle_id and public.provider_vehicle_discovery_allows(v.id)$before$,
   $after$join public.vehicles v on v.id=s.vehicle_id and (public.provider_vehicle_discovery_allows(v.id)
   or loadgistic_identity.example_fleet_preview_allows(v.id))$after$)
 ) edits(signature,expected_md5,updated_md5,before_text,after_text) loop
  routine:=patch.signature::regprocedure;
  select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc' into strict definition,metadata from pg_proc p where p.oid=routine;
  if (select md5(p.prosrc) from pg_proc p where p.oid=routine) is distinct from patch.expected_md5
   or (length(definition)-length(replace(definition,patch.before_text,'')))<>length(patch.before_text)
  then raise exception 'EXAMPLE_PREVIEW_SOURCE_DRIFT: %',patch.signature;end if;
  execute replace(definition,patch.before_text,patch.after_text);
  if (select md5(p.prosrc) from pg_proc p where p.oid=routine) is distinct from patch.updated_md5
   or (select to_jsonb(p)-'prosrc' from pg_proc p where p.oid=routine) is distinct from metadata
  then raise exception 'EXAMPLE_PREVIEW_POSTCONDITION: %',patch.signature;end if;
 end loop;
end $previews$;
notify pgrst,'reload schema';
commit;
