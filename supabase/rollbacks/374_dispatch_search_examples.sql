-- FEAT-MKT-001. Revert the server reader first.
begin;
set local lock_timeout='3s';
drop function public.business_capacity_search_v2(uuid,uuid,text,integer);
notify pgrst,'reload schema';
commit;
