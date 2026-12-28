-- FEAT-MKT-001. Visitors explore managed examples. Active members can also
-- discover published businesses, subject to their account's visibility choice.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create function loadgistic_identity.directory_audience(viewer_id uuid)
returns text language sql stable set search_path=pg_catalog,pg_temp as $$
 select case
  when viewer_id is null then 'DEMO'
  when not exists (
    select from public.profiles p join auth.users u on u.id=p.id
    where p.id=viewer_id and p.active and u.deleted_at is null and u.email_confirmed_at is not null
  ) then 'DENIED'
  when loadgistic_identity.hides_examples(viewer_id) then 'REAL'
  else 'ALL'
 end
$$;
revoke all on function loadgistic_identity.directory_audience(uuid) from public,anon,authenticated,service_role;

-- Preserve the deployed service-only signatures during rolling upgrades.
-- Derive scoped overloads from the reviewed projections so vehicle authority,
-- review exclusions, phone search, and cursor ordering stay identical.
do $scoped$
declare
 source text;
 definition text;
begin
 select prosrc,pg_get_functiondef(oid) into strict source,definition from pg_proc
  where oid='public.transporter_directory_page(text,text,integer)'::regprocedure;
 if encode(sha256(convert_to(source,'UTF8')),'hex')<>'affc2114e9f050f591ecf16b078d6f6e4cf163dce9131c0bcb2d75dd6deae307'
 then raise exception 'TRANSPORTER_DIRECTORY_SOURCE_CHANGED';end if;
 definition:=replace(definition,'page_size integer)','page_size integer, viewer_id uuid)');
 definition:=replace(definition,'order by ledger.handle limit',$filter$
   and case (select loadgistic_identity.directory_audience(viewer_id))
    when 'ALL' then true
    when 'REAL' then not loadgistic_identity.is_example_subject(ledger.subject_kind,ledger.subject_id)
    when 'DEMO' then loadgistic_identity.is_example_subject(ledger.subject_kind,ledger.subject_id)
    else false end
  order by ledger.handle limit$filter$);
 if strpos(definition,'viewer_id uuid)')=0 or strpos(definition,'directory_audience(viewer_id)')=0
 then raise exception 'TRANSPORTER_SCOPE_NOT_APPLIED';end if;
 execute definition;

 select prosrc,pg_get_functiondef(oid) into strict source,definition from pg_proc
  where oid='public.logistics_directory_page(text,text,text,boolean)'::regprocedure;
 if encode(sha256(convert_to(source,'UTF8')),'hex')<>'e2662e1c02429c09ceed20633cc57760d60938db544cbd40631ac8522a81c2d9'
 then raise exception 'LOGISTICS_DIRECTORY_SOURCE_CHANGED';end if;
 definition:=replace(definition,'hide_examples boolean)','hide_examples boolean, viewer_id uuid)');
 definition:=replace(definition,'(not hide_examples or not flags.example)',$filter$
   case (select loadgistic_identity.directory_audience(viewer_id))
    when 'ALL' then (not hide_examples or not flags.example)
    when 'REAL' then not flags.example
    when 'DEMO' then flags.example
    else false end$filter$);
 if strpos(definition,'viewer_id uuid)')=0 or strpos(definition,'directory_audience(viewer_id)')=0
 then raise exception 'LOGISTICS_SCOPE_NOT_APPLIED';end if;
 execute definition;
end $scoped$;

revoke all on function public.transporter_directory_page(text,text,integer,uuid),
 public.logistics_directory_page(text,text,text,boolean,uuid) from public,anon,authenticated;
grant execute on function public.transporter_directory_page(text,text,integer,uuid),
 public.logistics_directory_page(text,text,text,boolean,uuid) to service_role;
notify pgrst,'reload schema';
commit;
