-- Remove only the history page RPC and its ordering index.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030360);
drop function public.managed_verification_history_page(uuid,integer,integer);
drop index public.verification_requests_owner_history_idx;
notify pgrst,'reload schema';
commit;
