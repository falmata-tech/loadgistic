-- An older client can use the unchanged RPCs with the stricter scope. Do not
-- drop the original connection/grant IDs or re-enable public targeting.
-- Emergency stop for incompatible clients only. The previous deployment can
-- still open agreed shipments, receive their updates and finish them.
begin;
set local lock_timeout='5s';
revoke execute on function public.manage_tracking_request(uuid,uuid,jsonb),
 public.accept_tracking_request(uuid,uuid,bigint,jsonb) from service_role;
notify pgrst,'reload schema';
commit;
-- Resume after checking selection and acceptance against the restored client:
-- grant execute on function public.manage_tracking_request(uuid,uuid,jsonb),
--  public.accept_tracking_request(uuid,uuid,bigint,jsonb) to service_role;
