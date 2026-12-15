-- FEAT-VER-001. Bind the vehicle first, then evaluate exactly its current authority.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030355);

do $verify$
begin
 if not exists(select 1 from pg_catalog.pg_proc p join pg_catalog.pg_language l on l.oid=p.prolang
   where p.oid='public.provider_vehicle_discovery_allows(uuid)'::regprocedure
    and l.lanname='plpgsql' and p.provolatile='s' and p.prosecdef and md5(p.prosrc)='873d81f5ce2994dae4660faec5713db3')
 then raise exception 'VEHICLE_PROOF_QUERY_CHANGED';end if;
end $verify$;
create or replace function public.provider_vehicle_discovery_allows(target_vehicle_id uuid)
returns boolean
language sql stable security definer
set search_path=public,pg_temp
as $policy$
 select exists(select 1 from public.vehicles v
 left join public.organizations organization on organization.id=v.organization_id
 left join public.provider_profiles provider on provider.id=v.provider_profile_id
 where v.id=target_vehicle_id and v.active and v.publication_status='LIVE'
  and public.provider_scope_can_publish(v.organization_id,v.provider_profile_id)
  and not coalesce(organization.content_hidden,provider.content_hidden,false)
  and (
   exists(select 1 from public.current_provider_vehicle_authority_rows proof
    where proof.vehicle_id=v.id
     and (proof.fact_kind in ('OWNERSHIP','PERMISSION')
      or proof.fact_kind='OPERATING_LICENCE' and proof.holder_basis in ('OWNED','FINANCED')))
   or (public.transporter_operating_model(v.organization_id,v.provider_profile_id)='SELF_MANAGED_DRIVER'
    and (public.capacity_active_driver_id(v.id)=provider.user_id
     or public.capacity_active_driver_id(v.id) is null and not exists(select 1 from public.vehicles other
      where other.active and other.provider_profile_id=v.provider_profile_id and other.id<>v.id)))
  ))
$policy$;

do $directory$
declare definition text:=pg_get_functiondef('public.transporter_directory_page(text,text)'::regprocedure);
 prior_text constant text:=$prior$where a.full_profile and coalesce((authority.state->>'externallyShareable')::boolean,false)$prior$;
 next_text constant text:=$next$where a.full_profile and public.provider_vehicle_discovery_allows(v.id)$next$;
begin
 if length(definition)-length(replace(definition,prior_text,''))<>length(prior_text)
 then raise exception 'VEHICLE_DIRECTORY_PROOF_QUERY_CHANGED';end if;
 execute replace(definition,prior_text,next_text);
end $directory$;
notify pgrst,'reload schema';
commit;
