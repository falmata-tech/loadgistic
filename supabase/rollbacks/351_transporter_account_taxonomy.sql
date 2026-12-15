-- Roll back 352 first. Retain chosen transporter types so reapplying 351 preserves customer choices.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030351);
do $taxonomy_rollback$
declare
  signature text;
  routine_name text;
  archive regprocedure;
  record_hashes jsonb;
  restored text;
begin
  foreach signature in array array[
    'public.provider_account_capabilities(uuid)',
    'public.complete_provider_signup(uuid,text)',
    'public.prepare_provider_signup_identity(text,jsonb,timestamptz)'
  ] loop
    routine_name:=split_part(split_part(signature,'(',1),'.',2);
    archive:=replace(signature,'(','_pre_taxonomy351(')::regprocedure;
    record_hashes:=obj_description(archive,'pg_proc')::jsonb;
    restored:=replace(pg_get_functiondef(archive),'FUNCTION public.'||routine_name||'_pre_taxonomy351(','FUNCTION public.'||routine_name||'(');
    if md5(pg_get_functiondef(signature::regprocedure)) is distinct from record_hashes->>'after'
      or md5(restored) is distinct from record_hashes->>'before'
    then raise exception 'TRANSPORTER_351_ROLLBACK_DRIFT: %',signature;end if;
    execute restored;
    execute format('drop function %s',archive);
  end loop;
end $taxonomy_rollback$;
drop function public.transporter_operating_model(uuid,uuid);
notify pgrst,'reload schema';
commit;
