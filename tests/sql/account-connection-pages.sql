-- FEAT-CON-001. More than 100 current and historical relationships in one private network.
begin;
set local search_path=pg_catalog,public,pg_temp;
create function pg_temp.connection_page_denied(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception 'CONNECTION_PAGE_EXPECTED_DENIAL:%',expected;
end $$;
do $test$
declare
 provider uuid:=gen_random_uuid();owner uuid:=gen_random_uuid();member uuid:=gen_random_uuid();seed_owner uuid:=gen_random_uuid();
 stranger uuid:=gen_random_uuid();actor uuid;provider_account uuid:=gen_random_uuid();workspace uuid;first_workspace uuid;
 saved_example uuid;reference uuid;status_value text;n integer;result jsonb;following jsonb;member_revision bigint;
 all_ids uuid[]:='{}';normal_acceptances integer:=117;normal_count integer:=221;
begin
 foreach actor in array array[provider,owner,member,seed_owner,stranger] loop
  insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data)
  values(actor,'partners-page-'||actor||'@example.invalid',now(),
   case when actor=seed_owner then '{"fixture_source":"loadgistic"}'::jsonb else '{}'::jsonb end);
  update profiles set active=true,role=(case when actor=provider then 'DRIVER' else 'SHIPPER' end)::user_role
   where id=actor;
 end loop;
 insert into provider_profiles(id,user_id,business_name,handle) values(provider_account,provider,'Paged transport provider','partner-pages-'||provider);
 insert into company_pages(provider_profile_id,published,account_name) values(provider_account,true,'Paged transport provider');
 for n in 1..normal_count loop
  workspace:=gen_random_uuid();reference:=gen_random_uuid();
  if n=1 then first_workspace:=workspace;end if;
  if n=2 then saved_example:=reference;end if;
  insert into business_workspaces(id,name,handle,kind) values(workspace,'Paged customer '||n,'partner-page-'||workspace,'SHIPPER');
  insert into business_workspace_members(workspace_id,user_id,role,can_view_capacity,can_view_tracking)
  values(workspace,case when n=2 then seed_owner else owner end,'OWNER',true,true);
  status_value:=case when n<=normal_acceptances then 'ACCEPTED' when n<=normal_acceptances+3 then 'PENDING' else 'REVOKED' end;
  insert into account_connections(id,requester_kind,requester_id,recipient_kind,recipient_id,pair_key,status,requested_by,created_at,updated_at)
  values(reference,'BUSINESS',workspace,'PROVIDER_PROFILE',provider_account,workspace::text||':'||provider_account::text,
   status_value,owner,statement_timestamp()+make_interval(secs=>n),statement_timestamp()+make_interval(secs=>n));
 end loop;
 insert into business_workspace_members(workspace_id,user_id,role,can_view_capacity,can_view_tracking)
 values(first_workspace,member,'STAFF',true,true);
 select m.revision into strict member_revision from business_workspace_members m where m.workspace_id=first_workspace and m.user_id=member;

 result:=public.workspace_account_connection_page(provider,null,null,1,false);
 if (result->>'total')::integer<>normal_count or result->>'page' is distinct from '1' or result->>'pageCount' is distinct from '28'
  or result->>'pageSize' is distinct from '8' or jsonb_array_length(result->'items')<>8
  or not jsonb_path_exists(result,'$.items[*] ? (@.status == "PENDING")')
  or jsonb_path_exists(result,'$.items[*] ? (@.status == "REVOKED")')
  then raise exception 'CONNECTION_PAGE_CURRENT_WORK_BURIED';end if;
 for n in 1..28 loop
  result:=public.workspace_account_connection_page(provider,null,null,n,false);
  all_ids:=all_ids||array(select (item->>'id')::uuid from jsonb_array_elements(result->'items') item);
 end loop;
 if cardinality(all_ids)<>normal_count or (select count(distinct item) from unnest(all_ids) item)<>normal_count then
  raise exception 'CONNECTION_PAGE_MISSING_OR_DUPLICATE';end if;
 result:=public.workspace_account_connection_page(provider,null,null,9999,false);
 if result->>'page' is distinct from '28' or jsonb_array_length(result->'items')<>5 then
  raise exception 'CONNECTION_PAGE_CLAMP';end if;
 result:=public.workspace_account_connection_page(provider,null,null,1,true);
 following:=public.workspace_account_connection_page(provider,null,null,2,true);
 if result->>'total' is distinct from normal_acceptances::text or result->>'pageSize' is distinct from '100'
  or jsonb_array_length(result->'items')<>100 or jsonb_array_length(following->'items')<>17
  or jsonb_path_exists(result,'$.items[*] ? (@.status != "ACCEPTED")')
  or jsonb_path_exists(following,'$.items[*] ? (@.status != "ACCEPTED")') then
  raise exception 'CONNECTION_PAGE_ACCEPTED_SELECTOR';end if;
 if (select count(*) from public.account_connection_list(provider))<>100 then raise exception 'CONNECTION_PAGE_LEGACY_CONTRACT';end if;

 perform public.set_own_example_visibility(provider,true);
 result:=public.workspace_account_connection_page(provider,null,null,2,true);
 if result->>'total' is distinct from (normal_acceptances-1)::text or jsonb_array_length(result->'items')<>16
  or result::text like '%'||saved_example||'%' then raise exception 'CONNECTION_PAGE_HIDDEN_EXAMPLE';end if;
 perform public.set_own_example_visibility(provider,false);

 result:=public.workspace_account_connection_page(member,first_workspace,member_revision,1,false);
 if result->>'total' is distinct from '1' or result->'items'->0->>'canManage' is distinct from 'false'
  or result->'items'->0->>'direction' is distinct from 'OUTGOING'
  or result->'items'->0->'account'->>'id' is distinct from provider_account::text then raise exception 'CONNECTION_PAGE_READ_ONLY_ROLE';end if;
 perform pg_temp.connection_page_denied(format('select public.workspace_account_connection_page(%L,null,null,1,false)',member),'DIRECTORY_WORKSPACE_REQUIRED');
 perform pg_temp.connection_page_denied(format('select public.workspace_account_connection_page(%L,%L,%s,1,false)',member,first_workspace,member_revision+1),'DIRECTORY_REVISION_CONFLICT');
 perform pg_temp.connection_page_denied(format('select public.workspace_account_connection_page(%L,%L,%s,1,false)',stranger,first_workspace,member_revision),'DIRECTORY_FORBIDDEN');
 perform pg_temp.connection_page_denied(format('select public.workspace_account_connection_page(%L,null,null,0,false)',provider),'DIRECTORY_INVALID_INPUT');
 if has_function_privilege('authenticated','public.workspace_account_connection_page(uuid,uuid,bigint,integer,boolean)','EXECUTE')
  or has_function_privilege('anon','public.workspace_account_connection_page(uuid,uuid,bigint,integer,boolean)','EXECUTE') then
  raise exception 'CONNECTION_PAGE_PUBLIC_RPC';end if;
 raise notice 'PASS 221 partners, current-first ordering, complete accepted selectors, hidden examples, legacy response and exact role scope';
end $test$;
rollback;
