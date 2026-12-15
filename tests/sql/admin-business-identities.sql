-- Private staff can identify business membership without giving members public usernames.
begin;
set local statement_timeout='30s';
do $test$
declare administrator uuid; person uuid:=gen_random_uuid(); foreign_person uuid:=gen_random_uuid(); w jsonb; result jsonb; i integer;
begin
 select id into strict administrator from public.profiles where active and role='ADMIN' order by id limit 1;
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
 values(person,'business-member-'||person||'@example.test',now(),'{"full_name":"Synthetic business member"}');
 update public.profiles set role='SHIPPER',active=true where id=person;
 for i in 1..6 loop
  w:=public.business_workspace_create(person,jsonb_build_object('kind','BROKER','name','Synthetic business '||i,'handle','member-'||person||'-'||i));
  -- Reconstruct this disposable pre-350 membership; retired signup is not a fixture API.
  update public.business_workspaces b set kind='SHIPPER'
   where b.id=(w->>'id')::uuid and b.handle='member-'||person||'-'||i
    and public.business_workspace_permission(person,b.id,'OWNER');
  if not found then raise exception 'HISTORICAL_BUSINESS_FIXTURE_NOT_RESTORED';end if;
 end loop;
 result:=public.admin_account_businesses(administrator,person,1);
 if result->>'total'<>'6' or result->>'pageCount'<>'2' or jsonb_array_length(result->'items')<>5 then raise exception 'BUSINESS_ACCOUNT_PAGING_FAILED';end if;
 if exists(select from jsonb_array_elements(result->'items') row where row-array['id','name','handle','kind','active','memberRole','memberActive','canViewCapacity','canViewTracking']<>'{}')
 then raise exception 'BUSINESS_ACCOUNT_EXTRA_FIELDS';end if;
 if exists(select from jsonb_array_elements(result->'items') row where row->>'memberRole'<>'OWNER' or row->>'kind'<>'SHIPPER') then raise exception 'BUSINESS_MEMBERSHIP_MISMATCH';end if;
 result:=public.admin_account_businesses(administrator,person,2);
 if jsonb_array_length(result->'items')<>1 or result->>'page'<>'2' then raise exception 'BUSINESS_SECOND_PAGE_FAILED';end if;
 if public.admin_account_businesses(administrator,person,99)->>'page'<>'1' then raise exception 'STALE_BUSINESS_PAGE_FAILED';end if;
 begin perform public.admin_account_businesses(person,administrator,1);raise exception 'MEMBER_BECAME_STAFF';exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 begin perform public.admin_account_businesses(null,person,1);raise exception 'MISSING_ACTOR_AUTHORIZED';exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 begin perform public.admin_account_businesses(administrator,foreign_person,1);raise exception 'UNKNOWN_PERSON_RETURNED';exception when raise_exception then if sqlerrm<>'ACCOUNT_NOT_FOUND' then raise;end if;end;
 begin perform public.admin_account_businesses(administrator,person,0);raise exception 'INVALID_PAGE_ACCEPTED';exception when raise_exception then if sqlerrm<>'INVALID_ACCOUNT_BUSINESS_PAGE' then raise;end if;end;
 if has_function_privilege('anon','public.admin_account_businesses(uuid,uuid,integer)','execute')
  or has_function_privilege('authenticated','public.admin_account_businesses(uuid,uuid,integer)','execute')
  or not has_function_privilege('service_role','public.admin_account_businesses(uuid,uuid,integer)','execute')
 then raise exception 'BUSINESS_ACCOUNT_RPC_EXPOSED';end if;
end $test$;
rollback;
