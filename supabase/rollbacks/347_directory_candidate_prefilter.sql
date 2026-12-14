-- FEAT-LST-001. Prefilter cheap current public candidates before the unchanged authority check.
-- LIMIT, ordering, account eligibility, DTOs and routine privileges remain unchanged.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030347);

do $directory347_rollback$
declare
 routine regprocedure:='public.transporter_directory_page(text,text)'::regprocedure;
 definition text; before_metadata jsonb;
 before_prefix text:=$before_prefix$with provider_candidates as materialized (
 select ledger.*
 from public.account_public_handles ledger
 left join public.organizations organization on ledger.subject_kind='ORGANIZATION' and organization.id=ledger.subject_id
 left join public.provider_profiles profile on ledger.subject_kind='PROVIDER_PROFILE' and profile.id=ledger.subject_id
 where ledger.handle>after_handle and (only_handle='' or ledger.handle=only_handle)
  and ((organization.type='TRANSPORT_COMPANY' and organization.handle=ledger.handle)
    or (profile.id is not null and profile.handle=ledger.handle))
  and coalesce(organization.public_visibility,profile.public_visibility)='PUBLIC'
  and not coalesce(organization.content_hidden,profile.content_hidden,true)
  and not coalesce(organization.review_workspace,profile.review_workspace,true)
 ), providers as materialized ($before_prefix$;
 after_prefix text:=$after_prefix$with providers as materialized ($after_prefix$;
 before_from text:='from provider_candidates ledger cross join lateral';
 after_from text:='from public.account_public_handles ledger cross join lateral';
begin
 select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc' into strict definition,before_metadata
 from pg_proc p where p.oid=routine;
 if (select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') from pg_proc p where p.oid=routine)
     is distinct from '15532c925c846067dd6bf114d6e6d9550d95c112c41b7ace1af76ca608246722'
  or (length(definition)-length(replace(definition,before_prefix,'')))/length(before_prefix)<>1
  or (length(definition)-length(replace(definition,before_from,'')))/length(before_from)<>1
 then raise exception 'DIRECTORY347_ROLLBACK_SOURCE_DRIFT';end if;

 execute replace(replace(definition,before_prefix,after_prefix),before_from,after_from);

 if (select to_jsonb(p)-'prosrc' from pg_proc p where p.oid=routine) is distinct from before_metadata
  or (select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') from pg_proc p where p.oid=routine)
     is distinct from '15bcbfbbe416566a308f912adf6b6740520bb772b6868010c689610f6e393740'
 then raise exception 'DIRECTORY347_ROLLBACK_POSTCONDITION_FAILED';end if;
end $directory347_rollback$;
notify pgrst,'reload schema';
commit;
