-- Restore lifecycle lock order and remove only the new invariant.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030357);

do $lifecycle$
declare routine constant regprocedure:='public.set_vehicle_lifecycle(uuid,uuid,boolean,text)'::regprocedure;
 definition text; metadata jsonb; original text;
 old_lock constant text:=$old$ -- Personal restoration and registration take the provider lock before the
 -- target vehicle lock. Read authority again after acquiring both.
 if desired_active then
  select * into vehicle from vehicles where id=target_vehicle_id;
  if not found or not lifecycle_actor_can_manage(actor_user_id,vehicle.organization_id,vehicle.provider_profile_id) then raise exception 'NOT_FOUND';end if;
  if vehicle.provider_profile_id is not null then
   perform 1 from public.provider_profiles p where p.id=vehicle.provider_profile_id for update;
  end if;
  restoring_provider_profile_id:=vehicle.provider_profile_id;
 end if;
 select * into vehicle from vehicles where id=target_vehicle_id for update;
 if not found or not lifecycle_actor_can_manage(actor_user_id,vehicle.organization_id,vehicle.provider_profile_id)
  or desired_active and vehicle.provider_profile_id is distinct from restoring_provider_profile_id
 then raise exception 'NOT_FOUND';end if;$old$;
 new_lock constant text:=$new$ select * into vehicle from vehicles where id=target_vehicle_id for update;
 if not found or not lifecycle_actor_can_manage(actor_user_id,vehicle.organization_id,vehicle.provider_profile_id) then raise exception 'NOT_FOUND';end if;$new$;
 old_declaration constant text:=$old$ visibility_value capacity_visibility; restoring_provider_profile_id uuid;$old$;
 new_declaration constant text:=$new$ visibility_value capacity_visibility;$new$;
begin
 select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc',p.prosrc into strict definition,metadata,original
 from pg_catalog.pg_proc p where p.oid=routine;
 if pg_catalog.md5(original)<>'7dcf5ec9032f38b41f97a192d7dde087'
  or (length(definition)-length(replace(definition,old_lock,'')))<>length(old_lock)
  or (length(definition)-length(replace(definition,old_declaration,'')))<>length(old_declaration)
 then raise exception 'SELF_MANAGED_VEHICLE_LIFECYCLE_SOURCE_DRIFT';end if;
 execute replace(replace(definition,old_lock,new_lock),old_declaration,new_declaration);
 if (select pg_catalog.md5(p.prosrc) from pg_catalog.pg_proc p where p.oid=routine)<>'73512e59592c1a462ecaf82268c58a3f'
  or (select to_jsonb(p)-'prosrc' from pg_catalog.pg_proc p where p.oid=routine) is distinct from metadata
 then raise exception 'SELF_MANAGED_VEHICLE_LIFECYCLE_POSTCONDITION';end if;
end $lifecycle$;

drop trigger check_self_managed_type_change on public.provider_profiles;
drop function loadgistic_identity.check_self_managed_type_change();
drop trigger limit_self_managed_active_vehicle on public.vehicles;
drop function loadgistic_identity.limit_self_managed_active_vehicle();

notify pgrst,'reload schema';
commit;
