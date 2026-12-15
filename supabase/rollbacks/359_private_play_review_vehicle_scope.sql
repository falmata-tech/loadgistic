-- Restore the reviewed authority predicate and remove only the private test helper.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030359);

do $review_scope$
declare
 routine constant regprocedure:='public.provider_vehicle_discovery_allows(uuid)'::regprocedure;
 prior constant text:=$before$ if loadgistic_identity.private_play_review_vehicle_allows(vehicle.id) then return true;end if;
 if exists(select 1 from public.current_provider_vehicle_authority_rows proof$before$;
 next constant text:=$after$ if exists(select 1 from public.current_provider_vehicle_authority_rows proof$after$;
 definition text; source text; metadata jsonb;
begin
 select pg_get_functiondef(p.oid),p.prosrc,to_jsonb(p)-'prosrc' into strict definition,source,metadata from pg_proc p where p.oid=routine;
 if md5(replace(source,prior,next))<>'918b0795d7f9b2bd672c6a419345deaf'
   or length(source)-length(replace(source,prior,''))<>length(prior)
 then raise exception 'PLAY_REVIEW_VEHICLE_SCOPE_ROLLBACK_SOURCE_DRIFT';end if;
 execute replace(definition,prior,next);
 if not exists(select 1 from pg_proc p where p.oid=routine and p.prosrc=replace(source,prior,next) and to_jsonb(p)-'prosrc'=metadata)
 then raise exception 'PLAY_REVIEW_VEHICLE_SCOPE_ROLLBACK_POSTCONDITION';end if;
end $review_scope$;
drop function loadgistic_identity.private_play_review_vehicle_allows(uuid);
notify pgrst,'reload schema';
commit;
