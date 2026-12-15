-- Restore the pre-356 read rule and remove only the designation metadata.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030356);

do $primary$
declare routine constant regprocedure:='public.provider_vehicle_discovery_allows(uuid)'::regprocedure;
 definition text; metadata jsonb;
 prior_text constant text:=$old$ select p.user_id into owner_id from public.provider_profiles p
 where p.id=vehicle.provider_profile_id and p.self_managed_primary_vehicle_id=vehicle.id;
 if not found then return false;end if;$old$;
 next_text constant text:=$new$ select p.user_id into owner_id from public.provider_profiles p where p.id=vehicle.provider_profile_id;$new$;
begin
 select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc'
  into strict definition,metadata from pg_proc p where p.oid=routine;
 if (select md5(p.prosrc) from pg_proc p where p.oid=routine)<>'918b0795d7f9b2bd672c6a419345deaf'
  or (length(definition)-length(replace(definition,prior_text,'')))<>length(prior_text)
 then raise exception 'SELF_MANAGED_PRIMARY_AUTHORITY_SOURCE_DRIFT';end if;
 execute replace(definition,prior_text,next_text);
 if (select md5(p.prosrc) from pg_proc p where p.oid=routine)<>'873d81f5ce2994dae4660faec5713db3'
  or (select to_jsonb(p)-'prosrc' from pg_proc p where p.oid=routine) is distinct from metadata
 then raise exception 'SELF_MANAGED_PRIMARY_AUTHORITY_POSTCONDITION';end if;
end $primary$;

drop trigger remember_self_managed_primary_vehicle on public.vehicles;
drop function loadgistic_identity.remember_self_managed_primary_vehicle();
alter table public.provider_profiles drop column self_managed_primary_vehicle_id;
notify pgrst,'reload schema';
commit;
