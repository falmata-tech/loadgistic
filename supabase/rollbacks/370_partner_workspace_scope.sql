-- Revert the application to the previous business_workspace_context caller first.
begin;
set local lock_timeout='3s';
drop function public.partner_workspace_context(uuid);
notify pgrst, 'reload schema';
commit;
