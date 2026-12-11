-- FEAT-SEC-001 / FEAT-GPS-001. A strictly newer accepted same-phone binding
-- supersedes an older supersession fence; equal timestamp ties fail closed.
-- Preserve every identity, secret, Auth session, assignment, current-phone,
-- lock, lease and revision check. No history, observation or privilege changes.
begin;
select pg_advisory_xact_lock(8030345);
set local lock_timeout='5s';
set local statement_timeout='30s';

do $phone_history345$
declare routine regprocedure:='public.register_phone_location_installation(uuid,uuid,text,uuid,boolean,uuid)'::regprocedure;
 definition text;before_metadata jsonb;after_metadata jsonb;
 before_text text:=$before$exists(select 1 from phone_location_bindings b where b.installation_id=target_installation_id and b.actor_user_id=actor_user_id and b.vehicle_id=vehicle and b.revocation_reason='SUPERSEDED')$before$;
 after_text text:=$after$exists(select 1 from phone_location_bindings b where b.installation_id=target_installation_id and b.actor_user_id=actor_user_id and b.vehicle_id=vehicle and b.revocation_reason='SUPERSEDED'
  and not exists(select 1 from public.phone_location_bindings newer
   where newer.installation_id=b.installation_id and newer.actor_user_id=b.actor_user_id and newer.vehicle_id=b.vehicle_id
    and newer.created_at>b.created_at))$after$;
begin
 select pg_get_functiondef(p.oid),jsonb_build_object('oid',p.oid,'owner',p.proowner,'acl',p.proacl,'config',p.proconfig,
  'arguments',pg_get_function_arguments(p.oid),'result',pg_get_function_result(p.oid),
  'language',p.prolang,'volatility',p.provolatile,'definer',p.prosecdef,'parallel',p.proparallel) into definition,before_metadata
 from pg_proc p where p.oid=routine;
 if (select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') from pg_proc p where p.oid=routine)
   <> 'e7581a4a43c13027a6e2166ffdf38fddedad38ab808ccd772f0eb35c032d9f47'
  or (length(definition)-length(replace(definition,before_text,'')))/length(before_text)<>1
 then raise exception 'PHONE_HISTORY345_SOURCE_DRIFT';end if;
 execute replace(definition,before_text,after_text);
 select jsonb_build_object('oid',p.oid,'owner',p.proowner,'acl',p.proacl,'config',p.proconfig,
  'arguments',pg_get_function_arguments(p.oid),'result',pg_get_function_result(p.oid),
  'language',p.prolang,'volatility',p.provolatile,'definer',p.prosecdef,'parallel',p.proparallel) into after_metadata from pg_proc p where p.oid=routine;
 if after_metadata is distinct from before_metadata
  or (select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') from pg_proc p where p.oid=routine)
   <> '975ddedbc55cd06016ca6715a2f9eed66eb988620f0acd505dd42d9fb82923f6'
 then raise exception 'PHONE_HISTORY345_POSTCONDITION_FAILED';end if;
end $phone_history345$;
commit;
