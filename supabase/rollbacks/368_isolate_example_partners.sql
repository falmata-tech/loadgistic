-- The previous client can continue to use the stricter RPCs. Keep the scope
-- checks on historical records. Never restore mixed marketplace writes.
-- Emergency stop only if new requests must be paused during client rollback.
-- Existing partners can still manage their connections and agreed shipments.
begin;
set local lock_timeout='5s';
revoke execute on function public.request_account_connection(uuid,text,uuid),
 public.workspace_request_account_connection(uuid,uuid,bigint,text,uuid),
 public.logistics_directory_connection(uuid,text,boolean),
 public.claim_partner_invite(uuid,uuid,bigint,text,boolean) from service_role;
notify pgrst,'reload schema';
commit;
-- Resume after checking real and example partnerships on the restored client:
-- grant execute on function public.request_account_connection(uuid,text,uuid),
--  public.workspace_request_account_connection(uuid,uuid,bigint,text,uuid),
--  public.logistics_directory_connection(uuid,text,boolean),
--  public.claim_partner_invite(uuid,uuid,bigint,text,boolean) to service_role;
