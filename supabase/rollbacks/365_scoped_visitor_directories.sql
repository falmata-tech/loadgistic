-- Restore the previous application first. Legacy service-role overloads and
-- all marketplace records survive this rollback.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
drop function public.transporter_directory_page(text,text,integer,uuid);
drop function public.logistics_directory_page(text,text,text,boolean,uuid);
drop function loadgistic_identity.directory_audience(uuid);
notify pgrst,'reload schema';
commit;
