-- Isolated Play review fixtures can exercise existing private workflows without
-- presenting a synthetic ownership or operating authority review as evidence.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030359);

create function loadgistic_identity.private_play_review_vehicle_allows(target_vehicle_id uuid)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 -- Keep the private-review joins out of public and partner-wide reads.
 select case when exists(select 1 from public.vehicle_capacity_sharing sharing
  where sharing.vehicle_id=target_vehicle_id and sharing.mode='PRIVATE') then exists(
  select 1 from public.vehicles v
  join public.app_review_accounts owner on owner.enabled and
   (owner.organization_id,owner.provider_profile_id) is not distinct from (v.organization_id,v.provider_profile_id)
  join public.app_review_accounts driver on driver.enabled and driver.user_id=public.capacity_active_driver_id(v.id) and
   (driver.organization_id,driver.provider_profile_id) is not distinct from (v.organization_id,v.provider_profile_id)
  where v.id=target_vehicle_id and public.business_vehicle_review_scope(v.id) is true
   and public.native_review_account_allowed(owner.user_id) and public.native_review_account_allowed(driver.user_id)
   and public.private_capacity_actor_controls_vehicle(owner.user_id,v.id)
   and (v.organization_id is null or exists (
    select 1 from public.organization_members m where m.organization_id=v.organization_id
     and m.user_id=owner.user_id and m.membership_role='OWNER'
   ))
 ) else false end
$$;
revoke all on function loadgistic_identity.private_play_review_vehicle_allows(uuid)
 from public,anon,authenticated,service_role;

do $review_scope$
declare
 routine constant regprocedure:='public.provider_vehicle_discovery_allows(uuid)'::regprocedure;
 prior constant text:=$before$ if exists(select 1 from public.current_provider_vehicle_authority_rows proof$before$;
 next constant text:=$after$ if loadgistic_identity.private_play_review_vehicle_allows(vehicle.id) then return true;end if;
 if exists(select 1 from public.current_provider_vehicle_authority_rows proof$after$;
 definition text; source text; metadata jsonb;
begin
 select pg_get_functiondef(p.oid),p.prosrc,to_jsonb(p)-'prosrc' into strict definition,source,metadata from pg_proc p where p.oid=routine;
 if md5(source)<>'918b0795d7f9b2bd672c6a419345deaf' or length(source)-length(replace(source,prior,''))<>length(prior)
 then raise exception 'PLAY_REVIEW_VEHICLE_SCOPE_SOURCE_DRIFT';end if;
 execute replace(definition,prior,next);
 if not exists(select 1 from pg_proc p where p.oid=routine and p.prosrc=replace(source,prior,next) and to_jsonb(p)-'prosrc'=metadata)
 then raise exception 'PLAY_REVIEW_VEHICLE_SCOPE_POSTCONDITION';end if;
end $review_scope$;
notify pgrst,'reload schema';
commit;
