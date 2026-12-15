-- FEAT-VER-001. Bind the vehicle first, then evaluate exactly its current authority.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030355);

do $verify$
begin
 if not exists(select 1 from pg_catalog.pg_proc p join pg_catalog.pg_language l on l.oid=p.prolang
   where p.oid='public.provider_vehicle_discovery_allows(uuid)'::regprocedure
    and l.lanname='sql' and p.provolatile='s' and p.prosecdef and md5(p.prosrc)='461666d43abe33e3e7477dbb2f4097fe')
 then raise exception 'VEHICLE_PROOF_QUERY_CHANGED';end if;
end $verify$;
create or replace function public.provider_vehicle_discovery_allows(target_vehicle_id uuid)
returns boolean
language plpgsql stable security definer
set search_path=public,pg_temp
as $policy$
declare vehicle public.vehicles%rowtype; owner_id uuid; assigned_driver uuid;
begin
 select v.* into vehicle from public.vehicles v
 where v.id=target_vehicle_id and v.active and v.publication_status='LIVE';
 if not found then return false;end if;
 if not public.provider_scope_can_publish(vehicle.organization_id,vehicle.provider_profile_id) then return false;end if;
 if vehicle.organization_id is not null then
  if exists(select 1 from public.organizations o where o.id=vehicle.organization_id and o.content_hidden) then return false;end if;
 elsif exists(select 1 from public.provider_profiles p where p.id=vehicle.provider_profile_id and p.content_hidden) then
  return false;
 end if;
 if exists(select 1 from public.current_provider_vehicle_authority_rows proof
  where proof.vehicle_id=target_vehicle_id and (proof.fact_kind in ('OWNERSHIP','PERMISSION')
   or proof.fact_kind='OPERATING_LICENCE' and proof.holder_basis in ('OWNED','FINANCED'))) then return true;end if;
 if public.transporter_operating_model(vehicle.organization_id,vehicle.provider_profile_id) is distinct from 'SELF_MANAGED_DRIVER' then return false;end if;
 select p.user_id into owner_id from public.provider_profiles p where p.id=vehicle.provider_profile_id;
 assigned_driver:=public.capacity_active_driver_id(target_vehicle_id);
 return coalesce(assigned_driver=owner_id,not exists(select 1 from public.vehicles other
   where other.active and other.provider_profile_id=vehicle.provider_profile_id and other.id<>target_vehicle_id));
end $policy$;

do $directory$
declare definition text:=pg_get_functiondef('public.transporter_directory_page(text,text)'::regprocedure);
 prior_text constant text:=$prior$where a.full_profile and public.provider_vehicle_discovery_allows(v.id)$prior$;
 next_text constant text:=$next$where a.full_profile and coalesce((authority.state->>'externallyShareable')::boolean,false)$next$;
begin
 if length(definition)-length(replace(definition,prior_text,''))<>length(prior_text)
 then raise exception 'VEHICLE_DIRECTORY_PROOF_QUERY_CHANGED';end if;
 execute replace(definition,prior_text,next_text);
end $directory$;
notify pgrst,'reload schema';
commit;
