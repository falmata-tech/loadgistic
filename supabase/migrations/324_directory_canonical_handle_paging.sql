-- FEAT-MKT-001. Historical handle reservations do not create directory rows.
begin;
set local lock_timeout='3s';

do $migration$
declare definition text:=pg_get_functiondef('public.transporter_directory_page(text,text)'::regprocedure);
 anchor constant text:='where ledger.subject_kind in (''ORGANIZATION'',''PROVIDER_PROFILE'')';
begin
 if (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1 then
  raise exception 'DISCOVERY_PAGINATION_ANCHOR_DRIFT';
 end if;
 execute replace(definition,anchor,anchor||E'\n   and provider.handle=ledger.handle');
end $migration$;

notify pgrst,'reload schema';
commit;
