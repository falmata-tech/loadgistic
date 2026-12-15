-- Keep the Self-Managed Driver exemption on one designated vehicle.
-- Staff-reviewed authority still goes with its own vehicle independently.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030356);

alter table public.provider_profiles
 add column self_managed_primary_vehicle_id uuid
 references public.vehicles(id) on delete set null;
create unique index provider_self_managed_primary_vehicle_idx
 on public.provider_profiles(self_managed_primary_vehicle_id)
 where self_managed_primary_vehicle_id is not null;
comment on column public.provider_profiles.self_managed_primary_vehicle_id is
 'Vehicle eligible to use the Self-Managed Driver exemption. Driver assignment changes never transfer it.';

with designated as (
 select p.id,coalesce((
  select v.id from public.vehicles v
  join public.driver_vehicle_assignments a on a.vehicle_id=v.id and a.active and a.driver_user_id=p.user_id
  where v.provider_profile_id=p.id and v.active and public.capacity_active_driver_id(v.id)=p.user_id
 ),(
  select (array_agg(v.id))[1] from public.vehicles v
  where v.provider_profile_id=p.id and v.active having count(*)=1
 )) as vehicle_id
 from public.provider_profiles p
 where public.transporter_operating_model(null,p.id)='SELF_MANAGED_DRIVER'
)
update public.provider_profiles p set self_managed_primary_vehicle_id=d.vehicle_id
from designated d where p.id=d.id and d.vehicle_id is not null;

create function loadgistic_identity.remember_self_managed_primary_vehicle()
returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $fn$
begin
 if new.provider_profile_id is null or not new.active then return new;end if;
 -- Provider commands already hold the owner-scope lock. An account can
 -- replace a retired primary only when all older vehicles have been retired.
 update public.provider_profiles p set self_managed_primary_vehicle_id=new.id
 where p.id=new.provider_profile_id and coalesce(p.transporter_account_type,'SELF_MANAGED_DRIVER')='SELF_MANAGED_DRIVER'
  and p.self_managed_primary_vehicle_id is distinct from new.id
  and not exists(select 1 from public.vehicles v where v.provider_profile_id=p.id and v.active and v.id<>new.id);
 return new;
end $fn$;
revoke all on function loadgistic_identity.remember_self_managed_primary_vehicle() from public,anon,authenticated,service_role;
create trigger remember_self_managed_primary_vehicle after insert on public.vehicles
 for each row execute function loadgistic_identity.remember_self_managed_primary_vehicle();

do $primary$
declare routine constant regprocedure:='public.provider_vehicle_discovery_allows(uuid)'::regprocedure;
 definition text; metadata jsonb;
 prior_text constant text:=$old$ select p.user_id into owner_id from public.provider_profiles p where p.id=vehicle.provider_profile_id;$old$;
 next_text constant text:=$new$ select p.user_id into owner_id from public.provider_profiles p
 where p.id=vehicle.provider_profile_id and p.self_managed_primary_vehicle_id=vehicle.id;
 if not found then return false;end if;$new$;
begin
 select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc'
  into strict definition,metadata from pg_proc p where p.oid=routine;
 if (select md5(p.prosrc) from pg_proc p where p.oid=routine)<>'873d81f5ce2994dae4660faec5713db3'
  or (length(definition)-length(replace(definition,prior_text,'')))<>length(prior_text)
 then raise exception 'SELF_MANAGED_PRIMARY_AUTHORITY_SOURCE_DRIFT';end if;
 execute replace(definition,prior_text,next_text);
 if (select md5(p.prosrc) from pg_proc p where p.oid=routine)<>'918b0795d7f9b2bd672c6a419345deaf'
  or (select to_jsonb(p)-'prosrc' from pg_proc p where p.oid=routine) is distinct from metadata
 then raise exception 'SELF_MANAGED_PRIMARY_AUTHORITY_POSTCONDITION';end if;
end $primary$;
notify pgrst,'reload schema';
commit;
