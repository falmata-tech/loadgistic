-- FEAT-IAM-001. Exact business handles locate active owners in the private Accounts inventory.
begin read only;
do $readonly$
declare actor uuid; handle text;
begin
 select p.id,u.username into strict actor,handle
 from public.profiles p join loadgistic_identity.usernames u on u.user_id=p.id
 where p.active and p.role='ADMIN' order by p.id limit 1;
 if not exists(select from public.admin_account_handle_page(actor,handle,0,50) row where row.user_id=actor) then
  raise exception 'EXACT_LOOKUP_FAILED_IN_READ_ONLY_TRANSACTION';
 end if;
end $readonly$;
rollback;

begin;
set local statement_timeout='30s';
do $test$
declare
 admin_actor uuid; founder uuid:=gen_random_uuid(); coowner uuid:=gen_random_uuid(); member uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid();
 handle text:='dispatch-'||founder; workspace uuid; result jsonb; second_id uuid; total bigint;
begin
 select id into strict admin_actor from public.profiles where active and role='ADMIN' order by id limit 1;
 insert into auth.users(id,email,email_confirmed_at)
 select id,'account-search-'||id||'@example.test',now() from unnest(array[founder,coowner,member,staff]) id;
 update public.profiles set role='SHIPPER',active=true where id=any(array[founder,coowner,member]);
 update public.profiles set role='SUPPORT',active=true where id=staff;
 insert into public.support_agent_profiles(user_id,active,can_manage_customers) values(staff,true,false)
 on conflict(user_id) do update set active=true,can_manage_customers=false;
 -- Old founders could choose the same name before they created the workspace.
 perform public.claim_user_username(founder,handle);
 perform public.business_workspace_create(founder,jsonb_build_object('kind','SHIPPER','name','Private dispatch','handle',handle));
 select w.id into strict workspace from public.business_workspaces w where w.handle='dispatch-'||founder;
 insert into public.business_workspace_members(workspace_id,user_id,role,active) values(workspace,coowner,'OWNER',true),(workspace,member,'STAFF',true);
 select a.payload,a.total_count into strict result,total from public.admin_account_handle_page(admin_actor,'@'||upper(handle),0,1) a;
 if result-array['id','username','matched_business_handle','matched_business_name']<>'{}'::jsonb then raise exception 'LOOKUP_EXPOSED_EXTRA_ACCOUNT_FIELDS';end if;
 if total<>2 or result->>'id'<>founder::text or result->>'username'<>handle or result->>'matched_business_handle'<>handle or result->>'matched_business_name'<>'Private dispatch' then raise exception 'FOUNDER_DEDUP_FAILED';end if;
 select a.user_id,a.payload,a.total_count into strict second_id,result,total from public.admin_account_handle_page(admin_actor,handle,1,1) a;
 if total<>2 or second_id<>coowner or result?'username' or result->>'matched_business_handle'<>handle then raise exception 'BUSINESS_HANDLE_ASSIGNED_TO_PERSON';end if;
 if exists(select from public.admin_account_handle_page(admin_actor,left(handle,12),0,20)) then raise exception 'PARTIAL_HANDLE_MATCH';end if;
 update public.business_workspace_members set active=false where user_id=coowner and workspace_id=workspace;
 if exists(select from public.admin_account_handle_page(admin_actor,handle,0,20) a where a.user_id=coowner) then raise exception 'INACTIVE_MEMBERSHIP_RETURNED';end if;
 update public.business_workspace_members set active=true where user_id=coowner and workspace_id=workspace;
 update public.profiles set active=false where id=coowner;
 if exists(select from public.admin_account_handle_page(admin_actor,handle,0,20) a where a.user_id=coowner) then raise exception 'INACTIVE_OWNER_RETURNED';end if;
 update public.business_workspaces set active=false where id=workspace;
 select a.payload into strict result from public.admin_account_handle_page(admin_actor,handle,0,20) a;
 if result?'matched_business_handle' or result->>'username'<>handle then raise exception 'INACTIVE_BUSINESS_MATCH';end if;
 begin perform public.admin_account_handle_page(staff,handle,0,20);raise exception 'STAFF_GRANTED';exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 update public.support_agent_profiles set can_manage_customers=true where user_id=staff;
 if not exists(select from public.admin_account_handle_page(staff,handle,0,20)) then raise exception 'AUTHORIZED_STAFF_DENIED';end if;
 update public.support_agent_profiles set active=false where user_id=staff;
 begin perform public.admin_account_handle_page(staff,handle,0,20);raise exception 'INACTIVE_STAFF_GRANTED';exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 begin perform public.admin_account_handle_page(member,handle,0,20);raise exception 'MEMBER_GRANTED';exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 begin perform public.admin_account_handle_page(admin_actor,'@bad handle',0,20);raise exception 'BAD_HANDLE';exception when raise_exception then if sqlerrm<>'INVALID_USERNAME_LOOKUP' then raise;end if;end;
 begin perform public.admin_account_handle_page(admin_actor,handle,0,51);raise exception 'UNBOUNDED_PAGE';exception when raise_exception then if sqlerrm<>'INVALID_USERNAME_LOOKUP' then raise;end if;end;
 if has_function_privilege('anon','public.admin_account_handle_page(uuid,text,integer,integer)','execute')
 or has_function_privilege('authenticated','public.admin_account_handle_page(uuid,text,integer,integer)','execute')
 or not has_function_privilege('service_role','public.admin_account_handle_page(uuid,text,integer,integer)','execute') then raise exception 'LOOKUP_EXPOSED';end if;
end $test$;
rollback;
