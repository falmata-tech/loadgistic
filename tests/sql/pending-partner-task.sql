-- FEAT-NOT-001. Exercise the same matching request in Updates and Partners.
begin;
set local search_path=pg_catalog,public,pg_temp;
do $test$
declare
 driver uuid:=gen_random_uuid(); owner_id uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid();
 demo uuid:=gen_random_uuid(); actor uuid; provider uuid:=gen_random_uuid(); team uuid;
 request_id uuid;first_request uuid;example_request uuid;outgoing uuid;outgoing_team uuid;
 member_rev bigint;count_ids integer;result jsonb;page jsonb;at_time timestamptz:=clock_timestamp();
begin
 foreach actor in array array[driver,owner_id,staff,demo] loop
  insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data)
  values(actor,'partner-task-'||actor||'@example.invalid',now(),
    case when actor=demo then '{"fixture_source":"loadgistic"}'::jsonb else '{}'::jsonb end);
  update public.profiles set active=true,role=(case when actor=driver then 'DRIVER' else 'SHIPPER' end)::user_role
  where id=actor;
 end loop;
 insert into provider_profiles(id,user_id,business_name,handle) values(provider,driver,'Partner task test','task-'||driver);
 insert into company_pages(provider_profile_id,published,account_name) values(provider,true,'Partner task test');
 for n in 1..15 loop
  team:=gen_random_uuid();request_id:=gen_random_uuid();
  insert into business_workspaces(id,name,handle,kind) values(team,'Task team '||n,'task-'||team,'BROKER');
  insert into business_workspace_members(workspace_id,user_id,role,can_view_capacity,can_view_tracking)
  values(team,case when n=13 then demo else owner_id end,'OWNER',true,true);
  if n=1 then first_request:=request_id;end if;
  if n=13 then example_request:=request_id;end if;
  if n=14 then update business_workspaces set active=false where id=team;end if;
  if n=15 then
   outgoing:=request_id;outgoing_team:=team;
   insert into account_connections(id,requester_kind,requester_id,recipient_kind,recipient_id,pair_key,status,requested_by,created_at,updated_at)
   values(request_id,'PROVIDER_PROFILE',provider,'BUSINESS',team,team::text||':'||provider,'PENDING',driver,at_time+interval '1 minute',at_time+interval '1 minute');
  else
   insert into account_connections(id,requester_kind,requester_id,recipient_kind,recipient_id,pair_key,status,requested_by,created_at,updated_at)
   values(request_id,'BUSINESS',team,'PROVIDER_PROFILE',provider,team::text||':'||provider,
    case when n in (1,13,14) then 'PENDING' else 'ACCEPTED' end,owner_id,
    at_time+make_interval(secs=>n),at_time+make_interval(secs=>n));
  end if;
 end loop;
 result:=public.pending_partner_task(driver,null,null);
 if result is distinct from jsonb_build_array(jsonb_build_object('id',example_request,'updatedAt',at_time+interval '13 seconds'))
 then raise exception 'TASK_LATEST_VISIBLE_OR_OUTPUT_SCOPE';end if;
 perform public.set_own_example_visibility(driver,true);
 result:=public.pending_partner_task(driver,null,null);
 page:=public.workspace_account_connection_page(driver,null,null,1,false);
 if result->0->>'id' is distinct from first_request::text or page->'items'->0->>'id' is distinct from first_request::text
 then raise exception 'TASK_BURIED_BEHIND_NEWER_RECORDS';end if;
 select count(distinct item->>'id') into count_ids from generate_series(1,2) p
 cross join lateral jsonb_array_elements(public.workspace_account_connection_page(driver,null,null,p,false)->'items') item;
 if count_ids<>14 then raise exception 'TASK_PAGE_BOUNDARY';end if;
 page:=public.workspace_account_connection_page(driver,null,null,1,true);
 if jsonb_array_length(page->'items')<>11 or jsonb_path_exists(page,'$.items[*] ? (@.status != "ACCEPTED")')
 then raise exception 'TASK_ACCEPTED_ONLY';end if;
 update account_connections set status='DECLINED' where id=first_request;
 if public.pending_partner_task(driver,null,null) is distinct from '[]'::jsonb then raise exception 'TASK_STALE';end if;
 select revision into strict member_rev from business_workspace_members where workspace_id=outgoing_team and user_id=owner_id;
 if public.pending_partner_task(owner_id,outgoing_team,member_rev)->0->>'id' is distinct from outgoing::text
 then raise exception 'TASK_TEAM_MANAGER';end if;
 begin
  perform public.pending_partner_task(owner_id,outgoing_team,member_rev+1);
  raise exception 'TASK_REVISION_NOT_CHECKED';
 exception when raise_exception then if sqlerrm<>'DIRECTORY_REVISION_CONFLICT' then raise;end if;end;
 begin
  perform public.pending_partner_task(staff,outgoing_team,member_rev);
  raise exception 'TASK_NONMEMBER';
 exception when raise_exception then if sqlerrm<>'DIRECTORY_FORBIDDEN' then raise;end if;end;
 insert into business_workspace_members(workspace_id,user_id,role,can_view_capacity,can_view_tracking)
 values(outgoing_team,staff,'STAFF',true,true) returning revision into member_rev;
 if public.pending_partner_task(staff,outgoing_team,member_rev) is distinct from '[]'::jsonb then raise exception 'TASK_STAFF';end if;
 if has_function_privilege('authenticated','public.pending_partner_task(uuid,uuid,bigint)','EXECUTE')
  or has_function_privilege('anon','public.pending_partner_task(uuid,uuid,bigint)','EXECUTE')
  or not has_function_privilege('service_role','public.pending_partner_task(uuid,uuid,bigint)','EXECUTE')
 then raise exception 'TASK_GRANTS';end if;
 raise notice 'PASS current partner alert, pagination, hidden examples, unavailable accounts, scope and grants';
end $test$;
rollback;
