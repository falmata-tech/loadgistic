-- Restore the prior client before removing the new registration command.
-- Preserve registrations and their licence context. Reverting the digest would
-- invalidate approved logistics provider evidence after an app rollback.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030349);

do $rollback_logistics_registration$
begin
 if (select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') from pg_proc p
     where p.oid=to_regprocedure('public.logistics_workspace_create(uuid,jsonb)'))
       is distinct from '38363511875d0e6e29e616b6c121f9f4619195815f299a264df9b6cdc809418a'
   or (select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') from pg_proc p
     where p.oid=to_regprocedure('public.business_logistics_provider_registration(uuid)'))
       is distinct from '846674d4eb2c4c9c365c1cd314c82ce1c71c1252d1a4b2c65fbcb1aad9e87c55'
   or (select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') from pg_proc p
     where p.oid=to_regprocedure('public.business_document_identity(uuid,text)'))
       is distinct from 'f4efbdb44d7cec82db02028a84f07ebd9fb8771944d02221c1e54b61c70b0501'
   or to_regclass('loadgistic_identity.logistics_provider_registrations') is null
 then raise exception 'LOGISTICS_REGISTRATION_ROLLBACK_DRIFT';end if;
end $rollback_logistics_registration$;

drop function public.logistics_workspace_create(uuid,jsonb);
notify pgrst,'reload schema';
commit;
