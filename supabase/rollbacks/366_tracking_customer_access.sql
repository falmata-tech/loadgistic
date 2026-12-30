-- Roll back the app first. Remove the new operation from service access
-- while retaining the privacy cutoff. Never clear revocations or restore
-- access to completed shipments when moving back to an older client.
begin;
set local lock_timeout='5s';
revoke execute on function public.tracking_customer_access(uuid,uuid,uuid,boolean) from service_role;
notify pgrst,'reload schema';
commit;
-- To resume after confirming both clients support the operation again:
-- grant execute on function public.tracking_customer_access(uuid,uuid,uuid,boolean) to service_role;
