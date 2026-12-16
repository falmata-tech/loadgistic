-- Rollback-only exercise of profile ownership, public projection and requests.
begin;
set local statement_timeout='45s';
set local search_path=public,extensions,pg_temp;

create function pg_temp.assert_logistics(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%',label;end if;end $$;

create function pg_temp.deny_logistics(command text,expected text) returns void language plpgsql as $$
begin
 begin execute command;exception when others then if sqlerrm=expected then return;end if;raise;end;
 raise exception 'EXPECTED_DENIAL:%',expected;
end $$;

do $test$
declare reviewer uuid:=gen_random_uuid(); owner_actor uuid:=gen_random_uuid(); other uuid:=gen_random_uuid();
 provider_actor uuid:=gen_random_uuid(); provider uuid:=gen_random_uuid(); workspace uuid; actor uuid;
 handle text:='logistics364-'||replace(owner_actor::text,'-',''); request_id uuid; kind text; relation uuid;
 city text; settings jsonb; listed jsonb; revision bigint; licence_id uuid;
begin
 perform pg_temp.assert_logistics(not has_function_privilege('anon','public.logistics_directory_page(text,text,text,boolean)','EXECUTE')
  and not has_function_privilege('authenticated','public.logistics_directory_connection(uuid,text,boolean)','EXECUTE')
  and not has_table_privilege('anon','public.business_workspaces','SELECT'),'PUBLIC_LOGISTICS_RAW_PRIVILEGES');
 foreach actor in array array[reviewer,owner_actor,other,provider_actor] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_app_meta_data,raw_user_meta_data)
  values(actor,'directory364-'||actor||'@example.invalid',now(),now(),'{}','{}');
  perform public.accept_content_policy(actor,'2026-10-09');
 end loop;
 update public.profiles set role='ADMIN',active=true where id=reviewer;
 update public.profiles set role='SHIPPER',active=true,first_name='Private owner',last_name='Directory witness' where id=owner_actor;
 update public.profiles set role='SHIPPER',active=true,first_name='Different owner' where id=other;
 update public.profiles set role='DRIVER',active=true,drives_truck=true,first_name='Synthetic driver' where id=provider_actor;
 insert into public.provider_profiles(id,user_id,business_name,handle) values(provider,provider_actor,'Synthetic logistics directory transporter', 'directory364-hauler-'||left(provider::text,8));
 insert into public.company_pages(provider_profile_id,published,account_name) values(provider,true,'Synthetic logistics directory transporter');

 select id into strict city from public.place_catalog where id='builtin:addis ababa' and place_type='city';
 workspace:=(public.business_workspace_create(owner_actor,jsonb_build_object('name','Synthetic Arrow Brokerage','handle',handle,
  'kind','BROKER','cityPlaceRef',city))->>'id')::uuid;
 settings:=public.logistics_public_profile_settings(owner_actor,workspace);
 revision:=(settings->>'version')::bigint;
 perform pg_temp.assert_logistics((settings->>'published')::boolean=false and (settings->>'eligible')::boolean=false,'UNVERIFIED_PROFILE_DEFAULT');
 perform pg_temp.deny_logistics(format('select public.logistics_public_profile_settings(%L,%L)',other,workspace),'LOGISTICS_PROFILE_FORBIDDEN');
 perform pg_temp.deny_logistics(format('select public.save_logistics_public_profile(%L,%L,%L,true,''Early'','''',null)',owner_actor,workspace,revision),'LOGISTICS_PROFILE_INELIGIBLE');
 perform pg_temp.deny_logistics(format('select public.logistics_directory_connection(%L,%L,true)',provider_actor,handle),'LOGISTICS_PROFILE_NOT_FOUND');

 foreach kind in array array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'] loop
  request_id:=public.submit_managed_verification(owner_actor,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
   'verification_type',kind,'document_name','Synthetic '||kind,'storage_path','supabase://verification/verification/directory364-'||workspace||'-'||kind||'.pdf',
   'original_name','fixture.pdf','mime_type','application/pdf','expires_on',current_date+30));
  perform public.review_managed_verification(reviewer,request_id,'APPROVED','Synthetic business directory regression evidence.');
  if kind='BUSINESS_LICENSE' then licence_id:=request_id;end if;
 end loop;
 perform pg_temp.assert_logistics(not exists(select 1 from public.logistics_directory_page('','',handle,false)),
  'VERIFIED_WORKSPACE_AUTO_PUBLISHED');
 revision:=(public.logistics_public_profile_settings(owner_actor,workspace)->>'version')::bigint;
 perform pg_temp.deny_logistics(format('select public.save_logistics_public_profile(%L,%L,%L,true,''Try'','''',null)',other,workspace,revision),'LOGISTICS_PROFILE_FORBIDDEN');
 settings:=public.save_logistics_public_profile(owner_actor,workspace,revision,true,'Arranges cargo deliveries.','Central routes','+12025550139');
 perform pg_temp.assert_logistics((settings->>'published')::boolean and (settings->>'eligible')::boolean and (settings->>'version')::bigint=revision+1,'PUBLISH_NOT_SAVED');
 perform pg_temp.deny_logistics(format('select public.save_logistics_public_profile(%L,%L,%L,false,''Old'','''',null)',owner_actor,workspace,revision),'LOGISTICS_PROFILE_REVISION_CONFLICT');
 revision:=(settings->>'version')::bigint;
 select p.item into strict listed from public.logistics_directory_page('','',handle,false) as p(item);
 perform pg_temp.assert_logistics(listed=jsonb_build_object('name','Synthetic Arrow Brokerage','handle',handle,'city','Addis Ababa, Ethiopia',
  'bio','Arranges cargo deliveries.','coverage','Central routes','phone','+12025550139','example',false),'PUBLIC_PROFILE_PROJECTION_CHANGED');
 perform pg_temp.assert_logistics(exists(select 1 from public.logistics_directory_page('arrow','','',false) as p(item) where p.item=listed)
  and exists(select 1 from public.logistics_directory_page('@'||handle,'','',false) as p(item) where p.item=listed)
  and exists(select 1 from public.logistics_directory_page('+1 (202) 555-0139','','',false) as p(item) where p.item=listed)
  and not exists(select 1 from public.logistics_directory_page('private owner','','',false) as p(item) where p.item=listed)
  and not exists(select 1 from public.logistics_directory_page('synthetic%', '', '', false) as p(item) where p.item=listed)
  and not exists(select 1 from public.logistics_directory_page('arrow',handle,'',false) as p(item) where p.item=listed),'DIRECTORY_SEARCH_OR_CURSOR_LEAK');
 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id=owner_actor;
 perform pg_temp.assert_logistics((select (p.item->>'example')::boolean from public.logistics_directory_page('','',handle,false) as p(item))
  and not exists(select 1 from public.logistics_directory_page('','',handle,true)),'EXAMPLE_FILTER_FAILED');

 perform pg_temp.deny_logistics(format('select public.logistics_directory_connection(%L,%L,true)',owner_actor,handle),'LOGISTICS_PROFILE_FORBIDDEN');
 perform pg_temp.assert_logistics(public.logistics_directory_connection(provider_actor,handle,false)='{"status":null,"canRequest":true}',
  'TRANSPORTER_CONNECTION_INITIAL_STATE');
 perform pg_temp.assert_logistics(public.logistics_directory_connection(provider_actor,handle,true)='{"status":"PENDING","canRequest":false}'
  and public.logistics_directory_connection(provider_actor,handle,true)='{"status":"PENDING","canRequest":false}','REQUEST_NOT_IDEMPOTENT');
 select c.id into strict relation from public.account_connections c where c.requester_kind='PROVIDER_PROFILE' and c.requester_id=provider
  and c.recipient_kind='BUSINESS' and c.recipient_id=workspace and c.status='PENDING';
 perform public.decide_account_connection(owner_actor,relation,'ACCEPT');
 perform pg_temp.assert_logistics(public.logistics_directory_connection(provider_actor,handle,false)='{"status":"ACCEPTED","canRequest":false}'
  and not exists(select 1 from public.account_capacity_grants g where g.connection_id=relation),'CONNECTION_NOT_ACCEPTED_OR_GRANTED_ACCESS');

 update public.verification_requests set expires_on=current_date-1 where id=licence_id;
 perform pg_temp.assert_logistics(not exists(select 1 from public.logistics_directory_page('','',handle,false)),'EXPIRED_DOCUMENT_PUBLIC_PROFILE');
 perform pg_temp.deny_logistics(format('select public.logistics_directory_connection(%L,%L,true)',provider_actor,handle),'LOGISTICS_PROFILE_NOT_FOUND');
 settings:=public.save_logistics_public_profile(owner_actor,workspace,revision,false,'Arranges cargo deliveries.','Central routes',null);
 perform pg_temp.assert_logistics(not (settings->>'published')::boolean and not (settings->>'eligible')::boolean,'INELIGIBLE_CANNOT_UNPUBLISH');
 update public.verification_requests set expires_on=current_date+30 where id=licence_id;
 perform pg_temp.assert_logistics(not exists(select 1 from public.logistics_directory_page('','',handle,false))
  and (select status='ACCEPTED' from public.account_connections where id=relation),'UNPUBLISH_BROKE_CONNECTION_OR_REAPPEARED');
end $test$;

rollback;
