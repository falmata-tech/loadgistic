-- Self-Managed Driver accounts have one active vehicle, including Draft.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030357);

-- Preserve all data. Resolve legacy inventory explicitly before enforcing the
-- rule, so migration never retires a truck or changes an active shipment.
lock table public.provider_profiles, public.vehicles in share row exclusive mode;
do $preflight$
declare conflicts integer;
begin
 select count(*) into conflicts from (
  select p.id from public.provider_profiles p join public.vehicles v on v.provider_profile_id=p.id and v.active
  where coalesce(p.transporter_account_type,'SELF_MANAGED_DRIVER')='SELF_MANAGED_DRIVER'
  group by p.id having count(*)>1
 ) over_limit;
 if conflicts>0 then
  raise exception 'SELF_MANAGED_ACTIVE_VEHICLES_OVER_LIMIT: % account(s)',conflicts
   using hint='Resolve unfinished Tracking and retire extra vehicles through the existing owner workflow before retrying.';
 end if;
end $preflight$;

create function loadgistic_identity.limit_self_managed_active_vehicle()
returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $fn$
declare model text;
begin
 if new.provider_profile_id is null or not new.active then return new;end if;
 if tg_op='UPDATE' and old.active and old.provider_profile_id is not distinct from new.provider_profile_id then
  return new;
 end if;
 select coalesce(p.transporter_account_type,'SELF_MANAGED_DRIVER') into model
 from public.provider_profiles p where p.id=new.provider_profile_id for update;
 if not found then return new;end if;
 if model='SELF_MANAGED_DRIVER' and exists(select 1 from public.vehicles v
  where v.provider_profile_id=new.provider_profile_id and v.active and v.id<>new.id)
 then raise exception 'SINGLE_TRUCK_LIMIT';end if;
 -- Write the locked profile row on activation for either personal model.
 -- At REPEATABLE READ, competing activations or model changes with an older
 -- snapshot must fail serialization after this transaction commits.
 -- An allowed restoration fills the empty slot with its existing vehicle
 -- ID. The established AFTER INSERT trigger handles new registrations.
 update public.provider_profiles p
 set self_managed_primary_vehicle_id=case when model='SELF_MANAGED_DRIVER' and tg_op='UPDATE' then new.id
  else p.self_managed_primary_vehicle_id end
 where p.id=new.provider_profile_id;
 return new;
end $fn$;
revoke all on function loadgistic_identity.limit_self_managed_active_vehicle() from public,anon,authenticated,service_role;
create trigger limit_self_managed_active_vehicle before insert or update of active,provider_profile_id on public.vehicles
 for each row execute function loadgistic_identity.limit_self_managed_active_vehicle();

create function loadgistic_identity.check_self_managed_type_change()
returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $fn$
begin
 if coalesce(new.transporter_account_type,'SELF_MANAGED_DRIVER')='SELF_MANAGED_DRIVER'
 and coalesce(old.transporter_account_type,'SELF_MANAGED_DRIVER')<>'SELF_MANAGED_DRIVER'
 and exists(select 1 from public.vehicles v where v.provider_profile_id=new.id and v.active offset 1)
 then raise exception 'SINGLE_TRUCK_LIMIT';end if;
 return new;
end $fn$;
revoke all on function loadgistic_identity.check_self_managed_type_change() from public,anon,authenticated,service_role;
create trigger check_self_managed_type_change before update of transporter_account_type on public.provider_profiles
 for each row execute function loadgistic_identity.check_self_managed_type_change();

do $lifecycle$
declare routine constant regprocedure:='public.set_vehicle_lifecycle(uuid,uuid,boolean,text)'::regprocedure;
 definition text; metadata jsonb; original text;
 old_lock constant text:=$old$ select * into vehicle from vehicles where id=target_vehicle_id for update;
 if not found or not lifecycle_actor_can_manage(actor_user_id,vehicle.organization_id,vehicle.provider_profile_id) then raise exception 'NOT_FOUND';end if;$old$;
 new_lock constant text:=$new$ -- Personal restoration and registration take the provider lock before the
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
 then raise exception 'NOT_FOUND';end if;$new$;
 old_declaration constant text:=$old$ visibility_value capacity_visibility;$old$;
 new_declaration constant text:=$new$ visibility_value capacity_visibility; restoring_provider_profile_id uuid;$new$;
begin
 select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc',p.prosrc into strict definition,metadata,original
 from pg_catalog.pg_proc p where p.oid=routine;
 if pg_catalog.md5(original)<>'73512e59592c1a462ecaf82268c58a3f'
  or (length(definition)-length(replace(definition,old_lock,'')))<>length(old_lock)
  or (length(definition)-length(replace(definition,old_declaration,'')))<>length(old_declaration)
 then raise exception 'SELF_MANAGED_VEHICLE_LIFECYCLE_SOURCE_DRIFT';end if;
 execute replace(replace(definition,old_lock,new_lock),old_declaration,new_declaration);
 if (select pg_catalog.md5(p.prosrc) from pg_catalog.pg_proc p where p.oid=routine)<>'7dcf5ec9032f38b41f97a192d7dde087'
  or (select to_jsonb(p)-'prosrc' from pg_catalog.pg_proc p where p.oid=routine) is distinct from metadata
 then raise exception 'SELF_MANAGED_VEHICLE_LIFECYCLE_POSTCONDITION';end if;
end $lifecycle$;

notify pgrst,'reload schema';
commit;
