-- FEAT-ENT-001. Secondary signed-in lookups. Fresh, rollback-only identities.
begin;
create function pg_temp.require380(ok boolean,label text) returns void language plpgsql as $$
begin if ok is not true then raise exception '%',label;end if;end $$;

create function pg_temp.approve380(reviewer uuid,owner_id uuid,workspace uuid) returns uuid language plpgsql as $$
declare kind text; proof uuid;
begin
 foreach kind in array array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'] loop
  proof:=public.submit_managed_verification(owner_id,jsonb_build_object('subject_type','BUSINESS_WORKSPACE',
   'subject_id',workspace,'verification_type',kind,'document_name','Synthetic '||kind,
   'storage_path','supabase://verification/verification/directory380-'||workspace||'-'||kind||'.pdf',
   'original_name','fixture.pdf','mime_type','application/pdf','expires_on',current_date+30));
  perform public.review_managed_verification(reviewer,proof,'APPROVED','Synthetic business directory evidence.');
 end loop;
 return proof;
end $$;

do $test$
declare
 actor uuid:=gen_random_uuid();owner_id uuid:=gen_random_uuid();viewer uuid:=gen_random_uuid();
 reviewer uuid:=gen_random_uuid();uid uuid;workspace uuid;second_id uuid;viewer_workspace uuid;
 token text:='lookup380-'||left(owner_id::text,12);alias380 text:=token||'-first';
 manager text:='Private'||left(viewer::text,8);wanted jsonb;item jsonb;settings jsonb;role_name text;
 proof uuid;proc regprocedure;total bigint;
begin
 foreach proc in array array['public.provider_business_directory_v3(uuid,text,integer,integer)'::regprocedure,
   'public.provider_business_directory_v2(uuid,text,integer,integer)'::regprocedure,
   'public.provider_business_directory(uuid,text,integer,integer)'::regprocedure,
   'public.business_workspace_search(uuid,text,integer)'::regprocedure] loop
  perform pg_temp.require380(not has_function_privilege('anon',proc,'execute')
   and not has_function_privilege('authenticated',proc,'execute')
   and has_function_privilege('service_role',proc,'execute'),'DIRECTORY_RPC_PRIVILEGE');
 end loop;
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.require380(not has_function_privilege(role_name,'loadgistic_identity.logistics_directory_identity(public.business_workspaces)','execute')
   and not has_function_privilege(role_name,'loadgistic_identity.logistics_directory_rows(uuid,text,boolean)','execute')
   and not has_function_privilege(role_name,'loadgistic_identity.provider_business_directory_page(uuid,text,integer,integer,boolean)','execute'),
   'INTERNAL_DIRECTORY_HELPER_EXPOSED');
 end loop;
 foreach uid in array array[actor,owner_id,viewer,reviewer] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_app_meta_data,raw_user_meta_data)
   values(uid,'qa-directory380-'||uid||'@example.invalid',now(),now(),'{}','{}');
 end loop;
 update public.profiles set active=true,role='DRIVER',first_name='Carrier' where id=actor;
 update public.profiles set active=true,role='ADMIN' where id=reviewer;
 update public.profiles set active=true,role='SHIPPER',first_name='Viewer' where id=viewer;
 update public.profiles set active=true,role='SHIPPER',first_name=null where id=owner_id;
 insert into public.provider_profiles(user_id,business_name,handle) values(actor,'Carrier','hauler-'||token);
 workspace:=(public.business_workspace_create(owner_id,jsonb_build_object('name',token||' First',
   'handle',alias380,'kind','BROKER','cityPlaceRef','builtin:addis ababa'))->>'id')::uuid;
 second_id:=(public.business_workspace_create(owner_id,jsonb_build_object('name',token||' Second',
   'handle',token||'-second','kind','BROKER'))->>'id')::uuid;
 viewer_workspace:=(public.business_workspace_create(viewer,jsonb_build_object('name','Viewer','handle','viewer-'||left(viewer::text,12),'kind','BROKER'))->>'id')::uuid;

 foreach uid in array array[reviewer,owner_id,null::uuid] loop
  begin
   perform public.provider_business_directory_v3(uid,token);
   raise exception 'UNAUTHORIZED_VIEWER_ALLOWED';
  exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 end loop;
 begin
  perform public.provider_business_directory_v3(actor,token,0,31);
  raise exception 'INVALID_PAGE_ALLOWED';
 exception when raise_exception then if sqlerrm<>'INVALID_BUSINESS_INPUT' then raise;end if;end;

 -- No manager first name, no documents and no publication are necessary for identity.
 wanted:=jsonb_build_object('id',workspace,'name',token||' First','handle',alias380,'kind','BROKER','example',false);
 select payload,total_count into strict item,total from public.provider_business_directory_v3(actor,token,0,1);
 perform pg_temp.require380(item=wanted and total=2 and exists(
  select from public.provider_business_directory_v3(actor,token,1,1) where payload->>'id'=second_id::text and total_count=2)
  and not exists(select from public.provider_business_directory_v3(actor,token,2,1)),'BASIC_ROWS_OR_PAGING_WRONG');
 perform pg_temp.require380(exists(select from public.provider_business_directory_v3(actor,'@'||upper(alias380)) where payload=wanted)
  and not exists(select from public.provider_business_directory_v2(actor,token))
  and not exists(select from public.provider_business_directory(actor,token))
  and public.business_workspace_search(actor,'@'||alias380)->0=(wanted-'example')||'{"city":null}'::jsonb,
  'BASIC_OR_LEGACY_CONTRACT');
 update public.profiles set first_name=manager where id=owner_id;
 perform pg_temp.require380(not exists(select from public.provider_business_directory_v3(actor,manager))
  and not public.business_network_active(workspace),'BASIC_MANAGER_INDEXED_OR_NETWORK_ENABLED');

 -- Neither alternate endpoint may expose unshared details, even when looking up a known ID.
 perform pg_temp.approve380(reviewer,viewer,viewer_workspace);
 select payload into strict item from public.workspace_account_directory_page(viewer,viewer_workspace,1,alias380);
 perform pg_temp.require380(item->>'id'=workspace::text and item->'managerName'='null' and item->'city'='null'
  and not exists(select from public.workspace_account_directory_page(viewer,viewer_workspace,1,manager))
  and not exists(select from public.account_directory_page(viewer,manager)),'SECONDARY_LOOKUP_EXPOSED_OWNER');
 update auth.users set banned_until=now()+interval '1 day' where id=owner_id;
 perform pg_temp.require380(not exists(select from public.provider_business_directory_v3(actor,token))
  and public.business_workspace_search(actor,token)='[]' and not exists(
   select from public.workspace_account_directory_page(viewer,viewer_workspace,1,alias380)),'BANNED_OWNER_VISIBLE');
 update auth.users set banned_until=null where id=owner_id;
 begin
  update public.account_public_handles set subject_id=second_id where handle=alias380;
  perform pg_temp.require380(not exists(select from public.provider_business_directory_v3(actor,alias380))
   and exists(select from public.provider_business_directory_v3(actor,token) where total_count=1 and payload->>'id'=second_id::text),
    'MISMATCHED_HANDLE_VISIBLE_OR_COUNTED');
  raise exception using errcode='P0380',message='rollback handle mismatch';
 exception when sqlstate 'P0380' then null;end;

 -- Changing the preference must remove identity-only examples from search and totals.
 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id=owner_id;
 perform pg_temp.require380(exists(select from public.provider_business_directory_v3(actor,token) where payload->'example'='true' and total_count=2),
  'EXAMPLE_MARK_MISSING');
 insert into loadgistic_identity.hidden_example_preferences(user_id) values(actor);
 perform pg_temp.require380(not exists(select from public.provider_business_directory_v3(actor,token))
  and public.business_workspace_search(actor,token)='[]','HIDDEN_EXAMPLES_VISIBLE');
 delete from loadgistic_identity.hidden_example_preferences where user_id=actor;
 update auth.users set raw_app_meta_data='{}' where id=owner_id;

 proof:=pg_temp.approve380(reviewer,owner_id,workspace);
 perform pg_temp.require380(exists(select from public.provider_business_directory_v3(actor,alias380) where payload=wanted)
  and not exists(select from public.provider_business_directory_v2(actor,token)),'VERIFICATION_PUBLISHED_PRIVATE_DETAILS');
 settings:=public.save_logistics_public_profile(owner_id,workspace,
  (public.logistics_public_profile_settings(owner_id,workspace)->>'version')::bigint,true,'Freight service.','',null);
 select payload,total_count into strict item,total from public.provider_business_directory_v2(actor,token);
 perform pg_temp.require380(total=1 and item->>'managerName'=manager and item->>'city' is not null
  and jsonb_array_length(item->'documents')=3
  and exists(select from public.provider_business_directory_v3(actor,manager) where payload=item)
  and exists(select from public.provider_business_directory(actor,token) where payload=item-'example' and total_count=1)
  and exists(select from public.workspace_account_directory_page(viewer,viewer_workspace,1,manager) where payload->>'id'=workspace::text),
  'PUBLISHED_DETAIL_OR_LEGACY_COUNT_WRONG');
 update public.verification_requests set expires_on=current_date-1 where id=proof;
 perform pg_temp.require380(exists(select from public.provider_business_directory_v3(actor,alias380) where payload=wanted)
  and not exists(select from public.provider_business_directory_v2(actor,token))
  and not exists(select from public.provider_business_directory_v3(actor,manager))
  and public.business_workspace_search(actor,alias380)->0->'city'='null'
  and not exists(select from public.workspace_account_directory_page(viewer,viewer_workspace,1,manager)),
  'EXPIRED_DETAILS_SURVIVED');
 update public.verification_requests set expires_on=current_date+30 where id=proof;
 perform public.save_logistics_public_profile(owner_id,workspace,(settings->>'version')::bigint,false,'','',null);
 perform pg_temp.require380(exists(select from public.provider_business_directory_v3(actor,alias380) where payload=wanted)
  and not exists(select from public.provider_business_directory(actor,token))
  and not exists(select from public.workspace_account_directory_page(viewer,viewer_workspace,1,manager)),
  'WITHDRAWN_PROFILE_DETAILS_SURVIVED');
 raise notice 'PASS: basic logistics identity, publication, eligibility, example filters, audience, legacy peers and paging';
end $test$;
rollback;
