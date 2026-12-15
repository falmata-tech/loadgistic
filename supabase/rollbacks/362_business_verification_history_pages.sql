-- Restore the original business document API and remove its history indexes.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030362);
drop function public.business_verification_documents(uuid,uuid,uuid,integer);
drop index public.verification_requests_business_document_idx;
drop index public.verification_requests_business_history_idx;
notify pgrst,'reload schema';
commit;
