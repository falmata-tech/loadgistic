-- A marketplace request remains withdrawable or declinable after authority lapses.
-- Accept requires current vehicle authority. Agreed Tracking and provider-owned
-- shipment creation use their existing access paths.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030354);

do $tracking_visibility$
declare
 routine constant regprocedure:='public.accept_tracking_request_pre306(uuid,uuid,bigint,jsonb)'::regprocedure;
 definition text; metadata jsonb;
 prior_text constant text:=$before$ if s.state<>'PENDING_PROVIDER' then raise exception 'TRACKING_SESSION_ALREADY_CONNECTED';end if;$before$;
 next_text constant text:=$after$ if s.state<>'PENDING_PROVIDER' then raise exception 'TRACKING_SESSION_ALREADY_CONNECTED';end if;
 if not public.provider_vehicle_discovery_allows(s.requested_vehicle_id)
 then raise exception 'TRACKING_ACCESS_DENIED';end if;$after$;
begin
 select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc'
 into strict definition,metadata from pg_proc p where p.oid=routine;
 if (select md5(p.prosrc) from pg_proc p where p.oid=routine)<>'855746b34f2d22fc6a620adf7b215a56'
  or (length(definition)-length(replace(definition,prior_text,'')))<>length(prior_text)
 then raise exception 'TRACKING_VEHICLE_AUTHORITY_SOURCE_DRIFT';end if;
 execute replace(definition,prior_text,next_text);
 if (select md5(p.prosrc) from pg_proc p where p.oid=routine)<>'aa57ae4e9aabbb697bddd35418b83452'
  or (select to_jsonb(p)-'prosrc' from pg_proc p where p.oid=routine) is distinct from metadata
 then raise exception 'TRACKING_VEHICLE_AUTHORITY_POSTCONDITION';end if;
end $tracking_visibility$;
notify pgrst,'reload schema';
commit;
