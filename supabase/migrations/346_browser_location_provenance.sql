-- FEAT-GPS-001 / FEAT-TRK-001. A replacement location must carry its own proof.
-- Browser fixes use updated_at. Verified native callers set both proof fields
-- within the same transaction after this shared write.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030346);

do $browser_location346$
declare
 routine regprocedure:='public.refresh_provider_capacity_location_pre_phone157(uuid,jsonb)'::regprocedure;
 definition text;
 before_metadata jsonb;
 before_text text:='precision_km=excluded.precision_km,area=excluded.area,place_ref=excluded.place_ref,updated_at=excluded.updated_at;';
 after_text text:='precision_km=excluded.precision_km,area=excluded.area,place_ref=excluded.place_ref,updated_at=excluded.updated_at,phone_binding_id=null,observed_at=null;';
begin
 select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc' into strict definition,before_metadata
 from pg_proc p where p.oid=routine;
 if (select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') from pg_proc p where p.oid=routine)
    is distinct from '06535654487c1893424bcb35859779fc925e6d450315fa1baa8daac9e1e70266'
  or (length(definition)-length(replace(definition,before_text,'')))/length(before_text)<>1
 then raise exception 'BROWSER_LOCATION346_SOURCE_DRIFT';end if;

 execute replace(definition,before_text,after_text);

 if (select to_jsonb(p)-'prosrc' from pg_proc p where p.oid=routine) is distinct from before_metadata
  or (select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') from pg_proc p where p.oid=routine)
    is distinct from 'd688526849296dd8dd9ba5a77e0050178845b98fcfa4976907b95355b3b0757e'
 then raise exception 'BROWSER_LOCATION346_POSTCONDITION_FAILED';end if;
end $browser_location346$;
commit;
