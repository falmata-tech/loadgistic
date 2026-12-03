-- FEAT-MKT-001. Identify operator-managed examples where visitors see history.
begin;
set local lock_timeout='5s';
do $migration$
declare definition text:=pg_get_functiondef('public.transporter_directory_page(text,text)'::regprocedure);
        existing text:='''name'',a.name,''city'',a.city';
begin
 if strpos(definition,existing)=0 then raise exception 'DIRECTORY_PROVENANCE_PROJECTION_DRIFT';end if;
 execute replace(definition,existing,existing||',''example'',public.capacity_example_account(a.organization_id,a.provider_profile_id)');
end
$migration$;
notify pgrst,'reload schema';
commit;
