-- FEAT-PRV-001, FEAT-SEO-001. An older server can still receive a request
-- after cutover. It must not serve member records through a guest endpoint.
-- Keep the underlying readers for their scoped security-definer callers.
-- Preserve this restriction through application rollbacks.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
set local search_path=pg_catalog,pg_temp;

revoke execute on function
 public.transporter_directory_page(text,text),
 public.transporter_directory_page(text,text,integer),
 public.resolve_public_provider_handle(text),
 public.public_driver_portrait_file(uuid),
 public.public_transporter_sitemap(text)
from public,anon,authenticated,service_role;

-- Check effective privileges, including inherited grants. Never compensate
-- for drift by granting a previously unavailable reader.
do $verify$
declare reader regprocedure;
begin
 foreach reader in array array[
  'public.transporter_directory_page(text,text)'::regprocedure,
  'public.transporter_directory_page(text,text,integer)'::regprocedure,
  'public.resolve_public_provider_handle(text)'::regprocedure,
  'public.public_driver_portrait_file(uuid)'::regprocedure,
  'public.public_transporter_sitemap(text)'::regprocedure
 ] loop
  if has_function_privilege('service_role',reader,'execute')
   or has_function_privilege('anon',reader,'execute')
   or has_function_privilege('authenticated',reader,'execute')
  then raise exception 'UNSCOPED_DIRECTORY_PRIVILEGE_REMAINS: %',reader;end if;
 end loop;
 foreach reader in array array[
  'public.transporter_directory_page(text,text,integer,uuid)'::regprocedure,
  'public.directory_provider_handle(text,uuid)'::regprocedure,
  'public.directory_driver_portrait_file(uuid,uuid)'::regprocedure
 ] loop
  if not has_function_privilege('service_role',reader,'execute')
   or has_function_privilege('anon',reader,'execute')
   or has_function_privilege('authenticated',reader,'execute')
   or not (select prosecdef from pg_proc where oid=reader)
  then raise exception 'SCOPED_DIRECTORY_PRIVILEGE_DRIFT: %',reader;end if;
 end loop;
end $verify$;

notify pgrst,'reload schema';
commit;
