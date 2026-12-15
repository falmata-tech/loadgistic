-- FEAT-IAM-001 / FEAT-ENT-001. Retire new standalone enterprise/receiver registration.
-- Existing workspaces, profile roles, recipients, memberships and evidence stay intact.
-- Operational rollback restores the exact former create command; it changes no account data.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030350);

do $business350_rollback$
declare
 routine regprocedure:='public.business_workspace_create(uuid,jsonb)'::regprocedure;
 definition text; before_metadata jsonb;
 before_text text:=$before$begin
 -- Registration retirement does not change existing workspace or recipient identities.
 if kind_value in('SHIPPER','RECEIVER') then raise exception 'LOGISTICS_PROVIDER_SIGNUP_ONLY';end if;
 if command is null or jsonb_typeof(command)<>'object'$before$;
 after_text text:=$after$begin
 if command is null or jsonb_typeof(command)<>'object'$after$;
begin
 select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc' into strict definition,before_metadata
 from pg_proc p where p.oid=routine;
 if (select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') from pg_proc p where p.oid=routine)
     is distinct from 'eec56146d7e32fa1c362ef942de66e79ee8eaaa9c3f7676f288c7766813dca7b'
  or (length(definition)-length(replace(definition,before_text,'')))/length(before_text)<>1
 then raise exception 'BUSINESS350_ROLLBACK_SOURCE_DRIFT';end if;

 execute replace(definition,before_text,after_text);

 if (select to_jsonb(p)-'prosrc' from pg_proc p where p.oid=routine) is distinct from before_metadata
  or (select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') from pg_proc p where p.oid=routine)
     is distinct from '4c0c2ddd1e4d46790439ee735084abcc13afd9bda6b37f82d8c4e8426e475fe9'
 then raise exception 'BUSINESS350_ROLLBACK_POSTCONDITION_FAILED';end if;
end $business350_rollback$;
notify pgrst,'reload schema';
commit;
