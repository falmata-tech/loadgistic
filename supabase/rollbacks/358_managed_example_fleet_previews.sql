-- Remove the public preview fallback. Leave exact enrollments and evidence intact.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030358);

do $previews$
declare patch record; routine regprocedure; definition text; metadata jsonb;
begin
 for patch in select * from (values
  ('public.transporter_directory_page(text,text)', '6472af28cb5fde940823c16fcffeb12e', '8cc0bfcb0e3ccf31ce5de9aff04d04b0',
   $after$where a.full_profile and (coalesce((authority.state->>'externallyShareable')::boolean,false)
    or loadgistic_identity.example_fleet_preview_allows(v.id))$after$,
   $before$where a.full_profile and coalesce((authority.state->>'externallyShareable')::boolean,false)$before$),
  ('public.public_provider_page_details(uuid,uuid)', 'b33732aef33c9ed6807bdf28b10c0a47', 'ce37143583ec8dc088336cb11aee7bd7',
   $after$from public.vehicles v where (public.provider_vehicle_discovery_allows(v.id)
    or loadgistic_identity.example_fleet_preview_allows(v.id))$after$,
   $before$from public.vehicles v where public.provider_vehicle_discovery_allows(v.id)$before$),
  ('public.example_market_vehicle_ids()', 'b0b3e0cb51f550b734b20e7ec9c08a2f', 'deb11a201792f5b3d4985fd6ff0b5ac9',
   $after$where policy.mode in ('PUBLIC','BOTH') and (public.provider_vehicle_discovery_allows(v.id)
   or loadgistic_identity.example_fleet_preview_allows(v.id))$after$,
   $before$where policy.mode in ('PUBLIC','BOTH') and public.provider_vehicle_discovery_allows(v.id)$before$),
  ('public.authored_example_route_snapshots()', '060cf69ec8e20ec35c8f852b944d9a86', '93ca5e96b313cb8672f4b6a352fdeb50',
   $after$join public.vehicles v on v.id=s.vehicle_id and (public.provider_vehicle_discovery_allows(v.id)
   or loadgistic_identity.example_fleet_preview_allows(v.id))$after$,
   $before$join public.vehicles v on v.id=s.vehicle_id and public.provider_vehicle_discovery_allows(v.id)$before$)
 ) edits(signature,expected_md5,updated_md5,before_text,after_text) loop
  routine:=patch.signature::regprocedure;
  select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc' into strict definition,metadata from pg_proc p where p.oid=routine;
  if (select md5(p.prosrc) from pg_proc p where p.oid=routine) is distinct from patch.expected_md5
   or (length(definition)-length(replace(definition,patch.before_text,'')))<>length(patch.before_text)
  then raise exception 'EXAMPLE_PREVIEW_ROLLBACK_SOURCE_DRIFT: %',patch.signature;end if;
  execute replace(definition,patch.before_text,patch.after_text);
  if (select md5(p.prosrc) from pg_proc p where p.oid=routine) is distinct from patch.updated_md5
   or (select to_jsonb(p)-'prosrc' from pg_proc p where p.oid=routine) is distinct from metadata
  then raise exception 'EXAMPLE_PREVIEW_ROLLBACK_POSTCONDITION: %',patch.signature;end if;
 end loop;
end $previews$;
drop function loadgistic_identity.example_fleet_preview_allows(uuid);
notify pgrst,'reload schema';
commit;
