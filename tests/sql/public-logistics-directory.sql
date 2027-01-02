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
 city text; basic jsonb; settings jsonb; listed jsonb; revision bigint; licence_id uuid;
 vehicle uuid;session_id uuid;pending_id uuid;selection jsonb;response jsonb;
begin
 perform pg_temp.assert_logistics(not has_function_privilege('anon','public.logistics_directory_page(text,text,text,boolean)','EXECUTE')
  and not has_function_privilege('authenticated','public.logistics_directory_page(text,text,text,boolean,uuid,boolean)','EXECUTE')
  and not has_function_privilege('anon','public.logistics_directory_page(text,text,text,boolean,uuid,boolean)','EXECUTE')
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

 basic:=jsonb_build_object('name','Synthetic Arrow Brokerage','handle',handle,'city','','coverage','','bio','','phone',null,'example',false);
 perform pg_temp.assert_logistics(
  exists(select from public.logistics_directory_page('','',handle,false,provider_actor,true) p where p=basic)
  and exists(select from public.logistics_directory_page('arrow','','',false,provider_actor,true) p where p=basic)
  and exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true) p where p=basic)
  and not exists(select from public.logistics_directory_page('','',handle,false,null,true))
  and not exists(select from public.logistics_directory_page('','',handle,false,provider_actor))
  and not exists(select from public.logistics_directory_page('private owner','','',false,provider_actor,true) p where p=basic)
  and not exists(select from public.logistics_directory_page('addis ababa','','',false,provider_actor,true) p where p=basic),
  'UNVERIFIED_AUTOMATIC_LISTING');
 perform pg_temp.assert_logistics(public.logistics_directory_connection(provider_actor,handle,false)='{"status":null,"canRequest":false}',
   'UNVERIFIED_ACCOUNT_NETWORK_ACTION');
 update public.business_workspaces set active=false where id=workspace;
 perform pg_temp.assert_logistics(not exists(select from public.logistics_directory_page('','',handle,false,provider_actor,true)),'INACTIVE_LISTED');
 update public.business_workspaces set active=true where id=workspace;
 update auth.users set banned_until=now()+interval '1 hour' where id=owner_actor;
 perform pg_temp.assert_logistics(not exists(select from public.logistics_directory_page('','',handle,false,provider_actor,true)),'BANNED_OWNER_LISTED');
 update auth.users set banned_until=null where id=owner_actor;

 foreach kind in array array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'] loop
  request_id:=public.submit_managed_verification(owner_actor,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
   'verification_type',kind,'document_name','Synthetic '||kind,'storage_path','supabase://verification/verification/directory364-'||workspace||'-'||kind||'.pdf',
   'original_name','fixture.pdf','mime_type','application/pdf','expires_on',current_date+30));
  perform public.review_managed_verification(reviewer,request_id,'APPROVED','Synthetic business directory regression evidence.');
  if kind='BUSINESS_LICENSE' then licence_id:=request_id;end if;
 end loop;
 perform pg_temp.assert_logistics(not exists(select 1 from public.logistics_directory_page('','',handle,false)),
  'VERIFIED_WORKSPACE_AUTO_PUBLISHED');
 perform pg_temp.assert_logistics(public.logistics_directory_connection(provider_actor,handle,false)='{"status":null,"canRequest":true}'
  and exists(select from public.logistics_directory_page('','',handle,false,provider_actor,true) p where p=basic),
  'VERIFIED_TEAM_REQUIRES_PUBLICATION');
 begin
  perform pg_temp.assert_logistics(public.logistics_directory_connection(provider_actor,handle,true)->>'status'='PENDING',
   'VERIFIED_BASIC_REQUEST_DENIED');
  raise exception using errcode='P0381',message='rollback_basic_request';
 exception when sqlstate 'P0381' then null;end;
 revision:=(public.logistics_public_profile_settings(owner_actor,workspace)->>'version')::bigint;
 perform pg_temp.deny_logistics(format('select public.save_logistics_public_profile(%L,%L,%L,true,''Try'','''',null)',other,workspace,revision),'LOGISTICS_PROFILE_FORBIDDEN');
 settings:=public.save_logistics_public_profile(owner_actor,workspace,revision,true,'Arranges cargo deliveries.','Central routes','+12025550139');
 perform pg_temp.assert_logistics((settings->>'published')::boolean and (settings->>'eligible')::boolean and (settings->>'version')::bigint=revision+1,'PUBLISH_NOT_SAVED');
 perform pg_temp.deny_logistics(format('select public.save_logistics_public_profile(%L,%L,%L,false,''Old'','''',null)',owner_actor,workspace,revision),'LOGISTICS_PROFILE_REVISION_CONFLICT');
 revision:=(settings->>'version')::bigint;
 select p.item into strict listed from public.logistics_directory_page('','',handle,false,provider_actor) as p(item);
 perform pg_temp.assert_logistics(listed=jsonb_build_object('name','Synthetic Arrow Brokerage','handle',handle,'city','Addis Ababa, Ethiopia',
  'bio','Arranges cargo deliveries.','coverage','Central routes','phone','+12025550139','example',false),'PUBLIC_PROFILE_PROJECTION_CHANGED');
 perform pg_temp.assert_logistics(exists(select 1 from public.logistics_directory_page('arrow','','',false,provider_actor) as p(item) where p.item=listed)
  and exists(select 1 from public.logistics_directory_page('@'||handle,'','',false,provider_actor) as p(item) where p.item=listed)
  and exists(select 1 from public.logistics_directory_page('+1 (202) 555-0139','','',false,provider_actor) as p(item) where p.item=listed)
  and not exists(select 1 from public.logistics_directory_page('private owner','','',false,provider_actor) as p(item) where p.item=listed)
  and not exists(select 1 from public.logistics_directory_page('synthetic%', '', '', false) as p(item) where p.item=listed)
  and not exists(select 1 from public.logistics_directory_page('arrow',handle,'',false,provider_actor) as p(item) where p.item=listed),'DIRECTORY_SEARCH_OR_CURSOR_LEAK');
 perform pg_temp.assert_logistics(
  not exists(select from public.logistics_directory_page('','',handle,false))
  and not exists(select from public.logistics_directory_page('','',handle,false,null))
  and not exists(select from public.logistics_directory_page('arrow','','',true,null) p where p->>'handle'=handle)
  and not exists(select from public.logistics_directory_page('+1 (202) 555-0139','','',false,null) p where p->>'handle'=handle)
  and exists(select from public.logistics_directory_page('','',handle,false,provider_actor) p where p=listed),
  'LOGISTICS_VISITOR_PROFILE_OR_SEARCH_SCOPE');
 -- New clients request structured data. Keep the rest of this legacy
 -- scenario unchanged by undoing these nested changes after verification.
 declare
  saved jsonb;
  published_card jsonb;
  services text[]:=array['Freight forwarding','Third-party logistics','Courier delivery'];
  vehicles text[]:=array['Medium Box Truck','Cargo van','Courier motorcycle','Courier car'];
  places text[]:=array['builtin:bahir dar'];
  pickups text[]:=array['builtin:jimma','builtin:adama'];
  deliveries text[]:=array['builtin:adama','builtin:dire dawa'];
 begin
  perform pg_temp.assert_logistics(not has_table_privilege('service_role','loadgistic_identity.logistics_coverage','SELECT')
    and not has_function_privilege('authenticated','public.logistics_directory_page(text,text,text,boolean,uuid,boolean,text[],text[],text,text,text)','EXECUTE')
    and not has_function_privilege('anon','public.logistics_public_profile_settings(uuid,uuid,boolean)','EXECUTE')
    and not has_function_privilege('authenticated','public.save_logistics_public_profile(uuid,uuid,bigint,boolean,text,text,text,text[],text[],text[],text[],text[])','EXECUTE'),
    'STRUCTURED_ACCOUNT_PRIVILEGES');
  perform pg_temp.deny_logistics(format('select public.logistics_public_profile_settings(%L,%L,true)',other,workspace),'LOGISTICS_PROFILE_FORBIDDEN');
  perform pg_temp.deny_logistics(format($deny$select public.save_logistics_public_profile(%L,%L,%L,true,'','','+12025550199','{}','{}','{}','{}','{}')$deny$,
    other,workspace,revision),'LOGISTICS_PROFILE_FORBIDDEN');
  perform pg_temp.deny_logistics(format($deny$select public.save_logistics_public_profile(%L,%L,%L,true,'','',null,'{}','{}','{invented}','{}','{}')$deny$,
    owner_actor,workspace,revision),'LOGISTICS_PROFILE_INVALID_INPUT');
  perform pg_temp.deny_logistics(format($deny$select public.save_logistics_public_profile(%L,%L,%L,true,'','',null,'{}','{"Tractor + Container Trailer"}','{}','{}','{}')$deny$,
    owner_actor,workspace,revision),'LOGISTICS_PROFILE_INVALID_INPUT');
  perform pg_temp.deny_logistics(format($deny$select public.save_logistics_public_profile(%L,%L,%L,true,'','',null,'{}','{}','{}','{"builtin:adama"}','{"builtin:adama"}')$deny$,
    owner_actor,workspace,revision),'LOGISTICS_PROFILE_INVALID_INPUT');
  saved:=public.save_logistics_public_profile(owner_actor,workspace,revision,true,'Arranges cargo deliveries.','Central routes','+12025550139',
   services,vehicles,places,pickups,deliveries);
  perform pg_temp.assert_logistics((saved->>'version')::bigint=revision+1
    and saved=public.logistics_public_profile_settings(owner_actor,workspace,true)
    and saved->'services'=to_jsonb(services) and saved->'vehicles'=to_jsonb(vehicles)
    and saved#>>'{areas,0,placeRef}'=places[1] and saved#>>'{lanes,0,from,label}'='Jimma, Ethiopia'
    and saved#>>'{lanes,1,to,placeRef}'=deliveries[2],'STRUCTURED_PROFILE_RELOAD');
  perform pg_temp.assert_logistics(saved=public.save_logistics_public_profile(owner_actor,workspace,revision+1,true,'Arranges cargo deliveries.','Central routes','+12025550139',
    services,vehicles,places,pickups,deliveries),'IDENTICAL_OFFER_BUMPED_REVISION');
  perform pg_temp.deny_logistics(format($deny$select public.save_logistics_public_profile(%L,%L,%L,true,'','',null,'{}','{}','{}','{}','{}')$deny$,
    owner_actor,workspace,revision),'LOGISTICS_PROFILE_REVISION_CONFLICT');
  select p into strict published_card from public.logistics_directory_page('','',handle,false,provider_actor,true,'{}','{}',null,null,null) p;
  perform pg_temp.assert_logistics(published_card->'areas'=saved->'areas' and published_card->'lanes'=saved->'lanes'
    and published_card->'vehicles'=saved->'vehicles' and published_card->'services'=saved->'services'
    and exists(select from public.logistics_directory_page('','',handle,false,provider_actor) p where p=listed),
    'STRUCTURED_LEGACY_READBACK');
  perform pg_temp.assert_logistics(
    exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true,
      array['Freight brokerage','Third-party logistics'],array['Cargo van','Pickup truck'],null,pickups[1],deliveries[1]))
    and exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true,'{}',array['Courier car'],null,null,null))
    and exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true,'{}',array['Courier motorcycle'],null,null,null))
    and exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true,'{}','{}',places[1],null,null))
    and exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true,'{}','{}',deliveries[2],null,null))
    and exists(select from public.logistics_directory_page('3pl','','',false,provider_actor,true,'{}','{}',places[1],null,null) p where p=published_card)
    and exists(select from public.logistics_directory_page('Jimma','','',false,provider_actor,true,'{}','{}',null,null,null) p where p=published_card),
    'STRUCTURED_MATCH');
  perform pg_temp.assert_logistics(
    exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true,
      array['Courier delivery'],array['Cargo van'],null,pickups[2],deliveries[2]))
    and not exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true,
      array['Local distribution'],array['Courier car'],null,pickups[2],deliveries[2])),
    'INTERCITY_COURIER_SERVICE_DOES_NOT_IMPLY_LOCAL_DISTRIBUTION');
  perform pg_temp.assert_logistics(
    not exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true,services,vehicles,null,pickups[1],deliveries[2]))
    and not exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true,services,vehicles,null,deliveries[1],pickups[1]))
    and not exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true,services,vehicles,city,null,null))
    and not exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true,array['Freight brokerage'],vehicles,null,null,null))
    and not exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true,services,array['Pickup truck'],null,null,null))
    and not exists(select from public.logistics_directory_page('@'||handle,'','',false,null,true,services,vehicles,null,null,null)),
    'STRUCTURED_OVERMATCH');
  -- Platform staff are ordinary members for directory reads. Store reviewers
  -- have a separate durable identity and cannot access ordinary businesses.
  declare
   play_actor uuid:=gen_random_uuid();
   play_profile uuid:=gen_random_uuid();
   guest_card jsonb;
  begin
   insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
     values(play_actor,'directory386-'||play_actor||'@example.invalid',now(),'{}');
   update public.profiles set role='DRIVER',active=true,drives_truck=true,first_name='Reviewer' where id=play_actor;
   insert into public.provider_profiles(id,user_id,business_name,handle,review_workspace,public_visibility)
     values(play_profile,play_actor,'Private Play profile','play386-'||left(play_profile::text,10),true,'PRIVATE');
   insert into public.app_review_accounts(user_id,provider_profile_id,expected_role)
     values(play_actor,play_profile,'DRIVER');
   perform public.accept_content_policy(play_actor,'2026-10-09');
   perform pg_temp.assert_logistics(public.native_review_account_allowed(play_actor)
     and exists(select from public.logistics_directory_page('','',handle,false,reviewer) p where p=listed)
     and exists(select from public.logistics_directory_page('','',handle,false,provider_actor,true,'{}','{}',null,null,null))
     and not exists(select from public.logistics_directory_page('','',handle,false))
     and not exists(select from public.logistics_directory_page('','',handle,false,null,true,'{}','{}',null,null,null)),
     'ORDINARY_MEMBER_ADMIN_GUEST_AUDIENCE');
   perform pg_temp.assert_logistics(
     not exists(select from public.logistics_directory_page('','',handle,false,play_actor))
     and not exists(select from public.logistics_directory_page('@'||handle,'','',false,play_actor,true))
     and not exists(select from public.logistics_directory_page('','',handle,false,play_actor,true,'{}','{}',null,null,null))
     and not exists(select from public.logistics_directory_page('','',handle,true,play_actor,true,'{}','{}',null,null,null))
     and not exists(select from public.logistics_directory_page('@'||handle,'','',false,play_actor,true,array['Freight forwarding'],vehicles,null,pickups[1],deliveries[1])),
     'PLAY_IDENTITY_READ_REAL_BUSINESS');
   perform pg_temp.assert_logistics(
     not exists(select from public.provider_business_directory(play_actor,handle,0,12))
     and not exists(select from public.provider_business_directory_v2(play_actor,handle,0,12))
     and not exists(select from public.provider_business_directory_v3(play_actor,'@'||handle,0,12))
     and jsonb_array_length(public.business_workspace_search(play_actor,handle,12))=0,
     'PLAY_EXACT_ACCOUNT_DISCLOSURE');
   perform pg_temp.deny_logistics(format('select public.logistics_directory_connection(%L,%L,false)',play_actor,handle),'LOGISTICS_PROFILE_FORBIDDEN');
   perform pg_temp.deny_logistics(format('select public.logistics_directory_connection(%L,%L,true)',play_actor,handle),'LOGISTICS_PROFILE_FORBIDDEN');
   select p into guest_card from public.logistics_directory_page('','','',false,null,true,'{}','{}',null,null,null) p limit 1;
   if guest_card is not null then
    perform pg_temp.assert_logistics(exists(select from public.logistics_directory_page('','',guest_card->>'handle',false,play_actor,true,'{}','{}',null,null,null) p where p=guest_card)
     and not exists(select from public.logistics_directory_page('','','',true,play_actor,true))
     and not exists(select from public.logistics_directory_page('','','',false,play_actor,true) p where p->'example' is distinct from 'true'::jsonb),
     'REVIEWER_EXAMPLE_PROJECTION');
   end if;
   insert into loadgistic_identity.hidden_example_preferences(user_id) values(play_actor);
   perform pg_temp.assert_logistics(not exists(select from public.logistics_directory_page('','','',false,play_actor,true,'{}','{}',null,null,null)),
     'PLAY_EXAMPLES_PREFERENCE_BYPASSED');
   delete from loadgistic_identity.hidden_example_preferences where user_id=play_actor;
   update public.app_review_accounts set enabled=false where user_id=play_actor;
   perform pg_temp.assert_logistics(not exists(select from public.logistics_directory_page('','','',false,play_actor,true))
     and not exists(select from public.logistics_directory_page('','',handle,false,play_actor,true,'{}','{}',null,null,null)),
     'DISABLED_REVIEWER_READ_DIRECTORY');
  end;
  perform public.save_logistics_public_profile(owner_actor,workspace,revision+1,false,'Legacy edit','',null);
  perform pg_temp.assert_logistics(
   exists(select from public.logistics_directory_page('','',handle,false,provider_actor,true,'{}','{}',null,null,null) p where p=basic)
   and not exists(select from public.logistics_directory_page('Jimma','','',false,provider_actor,true,'{}','{}',null,null,null) p where p->>'handle'=handle)
   and not exists(select from public.logistics_directory_page('@'||handle,'','',false,provider_actor,true,services,vehicles,places[1],null,null))
   and public.logistics_public_profile_settings(owner_actor,workspace,true)->'lanes'=saved->'lanes','HIDDEN_OFFER_DISCLOSED_OR_ERASED');
  perform pg_temp.deny_logistics(format($deny$select public.save_logistics_public_profile(%L,%L,%L,true,'','',null)$deny$,
    owner_actor,workspace,revision+2),'LOGISTICS_PROFILE_REVISION_CONFLICT');
  raise exception using errcode='P0384',message='rollback_structured_offer';
 exception when sqlstate 'P0384' then null;end;
 -- The same published fields used by both clients. Restrict the check
 -- to the synthetic workspace, even on a populated development database.
 perform pg_temp.assert_logistics(
  exists(select from public.logistics_directory_page('central routes','','',false,provider_actor) p where p=listed)
  and exists(select from public.logistics_directory_page('cargo deliveries','','',false,provider_actor) p where p=listed)
  and not exists(select from public.logistics_directory_page('cargo deliveries','','',false,null) p where p->>'handle'=handle)
  and not exists(select from public.logistics_directory_page('private owner','','',false,provider_actor) p where p->>'handle'=handle)
  and not exists(select from public.logistics_directory_page('@central','','',false,provider_actor) p where p->>'handle'=handle)
  and not exists(select from public.logistics_directory_page('central%','','',false,provider_actor) p where p->>'handle'=handle)
  and not exists(select from public.logistics_directory_page('central_routes','','',false,provider_actor) p where p->>'handle'=handle)
  and not exists(select from public.logistics_directory_page('central routes',handle,'',false,provider_actor) p where p->>'handle'=handle),
  'PUBLISHED_COVERAGE_SEARCH_SCOPE');
 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id=owner_actor;
 perform pg_temp.assert_logistics((select (p.item->>'example')::boolean from public.logistics_directory_page('','',handle,false) as p(item))
  and not exists(select 1 from public.logistics_directory_page('','',handle,true,provider_actor)),'EXAMPLE_FILTER_FAILED');

 perform pg_temp.assert_logistics(
  exists(select from public.logistics_directory_page('','',handle,false,null) p where p->'phone'='null'::jsonb)
  and not exists(select from public.logistics_directory_page('+1 (202) 555-0139','','',false,null) p where p->>'handle'=handle)
  and not exists(select from public.logistics_directory_page('12025550139','','',false,provider_actor) p where p->>'handle'=handle)
  and exists(select from public.logistics_directory_page('','',handle,true,null))
  and not exists(select from public.logistics_directory_page('','',handle,true,provider_actor)),
  'LOGISTICS_DEMO_REQUIRED_OR_PREFERENCE_IGNORED');
 perform pg_temp.deny_logistics(format('select public.logistics_directory_connection(%L,%L,true)',owner_actor,handle),'LOGISTICS_PROFILE_FORBIDDEN');
 perform pg_temp.assert_logistics(public.logistics_directory_connection(provider_actor,handle,false)='{"status":null,"canRequest":false}',
  'MIXED_MARKETPLACE_PREVIEW_ACTIONABLE');
 perform pg_temp.deny_logistics(format('select public.logistics_directory_connection(%L,%L,true)',provider_actor,handle),'LOGISTICS_PROFILE_NOT_FOUND');
 perform pg_temp.deny_logistics(format('select public.request_account_connection(%L,%L,%L)',owner_actor,'PROVIDER_PROFILE',provider),'DIRECTORY_INVALID_TARGET');
 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id=provider_actor;
 perform pg_temp.assert_logistics(public.logistics_directory_connection(provider_actor,handle,false)='{"status":null,"canRequest":true}',
  'TRANSPORTER_CONNECTION_INITIAL_STATE');
 perform pg_temp.assert_logistics(public.logistics_directory_connection(provider_actor,handle,true)='{"status":"PENDING","canRequest":false}'
  and public.logistics_directory_connection(provider_actor,handle,true)='{"status":"PENDING","canRequest":false}','REQUEST_NOT_IDEMPOTENT');
 select c.id into strict relation from public.account_connections c where c.requester_kind='PROVIDER_PROFILE' and c.requester_id=provider
  and c.recipient_kind='BUSINESS' and c.recipient_id=workspace and c.status='PENDING';
 update auth.users set raw_app_meta_data='{}' where id=owner_actor;
 perform pg_temp.deny_logistics(format('select public.decide_account_connection(%L,%L,%L)',owner_actor,relation,'ACCEPT'),'DIRECTORY_FORBIDDEN');
 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id=owner_actor;
 perform public.decide_account_connection(owner_actor,relation,'ACCEPT');
 perform pg_temp.assert_logistics(public.logistics_directory_connection(provider_actor,handle,false)='{"status":"ACCEPTED","canRequest":false}'
  and not exists(select 1 from public.account_capacity_grants g where g.connection_id=relation),'CONNECTION_NOT_ACCEPTED_OR_GRANTED_ACCESS');

 -- The transporter initiated this relationship. Its acceptance alone does
 -- not expose a vehicle. A specific share allows a request in either order.
 vehicle:=(public.create_provider_vehicle(provider_actor,'{"make":"Isuzu","model":"Fixture","plate":"TEST-367","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform public.update_fleet_driver_access(provider_actor,jsonb_build_object('driver_user_id',provider_actor,'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',true));
 perform public.set_provider_vehicle_publication(provider_actor,vehicle,'LIVE');
 perform pg_temp.assert_logistics(not exists(select 1 from public.tracking_request_targets(workspace,null,vehicle)),'UNSHARED_TARGET_VISIBLE');
 perform public.grant_account_capacity_access(provider_actor,relation,vehicle);
 perform pg_temp.assert_logistics(exists(select 1 from public.tracking_request_targets(workspace,null,vehicle) t
  where t.driver_id=provider_actor and t.connected),'INCOMING_PARTNER_SHARE_HIDDEN');
 selection:=jsonb_build_object('workspaceId',workspace,'route',jsonb_build_array(
  jsonb_build_object('placeRef',city),jsonb_build_object('placeRef','builtin:adama')),
  'cargoDescription','Transporter initiated partnership','deliveryDate',current_date+2);
 response:=public.create_tracking_session(owner_actor,selection);
 session_id:=(response->>'id')::uuid;
 response:=public.manage_tracking_request(owner_actor,session_id,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',provider_actor,'revision',response->'revision'));
 perform public.accept_tracking_request(provider_actor,session_id,(response->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
 response:=public.create_tracking_session(owner_actor,selection);
 pending_id:=(response->>'id')::uuid;
 response:=public.manage_tracking_request(owner_actor,pending_id,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',provider_actor,'revision',response->'revision'));
 begin
  perform public.decide_account_connection(provider_actor,relation,'REVOKE');
  perform pg_temp.deny_logistics(format('select public.accept_tracking_request(%L,%L,%s,%L::jsonb)',provider_actor,pending_id,response->>'revision','{"trackingMode":"STATUS_ONLY"}'),'TRACKING_ACCESS_DENIED');
  response:=public.manage_tracking_request(owner_actor,pending_id,'{"action":"SEARCH","query":"Test"}');
  perform pg_temp.assert_logistics(response->>'status'='WITHDRAWN' and response->>'selected' is null
   and response->>'selectedPartialLoadOwners' is null and response->'items'='[]'::jsonb
   and public.tracking_session_detail(owner_actor,session_id)->>'state'='CONNECTED','DISCONNECT_PENDING_VS_AGREED_TRACKING');
  -- Keep the original approved relationship for the unpublish test below.
  raise exception using errcode='P0367',message='rollback_disconnect_fixture';
 exception when sqlstate 'P0367' then null;end;

 update public.verification_requests set expires_on=current_date-1 where id=licence_id;
 perform pg_temp.assert_logistics(not exists(select 1 from public.logistics_directory_page('','',handle,false)),'EXPIRED_DOCUMENT_PUBLIC_PROFILE');
 perform pg_temp.deny_logistics(format('select public.logistics_directory_connection(%L,%L,true)',provider_actor,handle),'LOGISTICS_PROFILE_NOT_FOUND');
 perform pg_temp.assert_logistics(
  exists(select from public.logistics_directory_page('','',handle,false,provider_actor,true) p where p=basic||'{"example":true}'::jsonb)
  and not exists(select from public.logistics_directory_page('central routes','','',false,provider_actor,true) p where p->>'handle'=handle)
  and not exists(select from public.logistics_directory_page('cargo deliveries','','',false,provider_actor,true) p where p->>'handle'=handle)
  and not exists(select from public.logistics_directory_page('','',handle,false,null,true))
  and not exists(select from public.logistics_directory_page('','',handle,true,provider_actor,true)),
  'EXPIRED_TEAM_DETAIL_LEAK');
 settings:=public.save_logistics_public_profile(owner_actor,workspace,revision,false,'Arranges cargo deliveries.','Central routes',null);
 perform pg_temp.assert_logistics(not (settings->>'published')::boolean and not (settings->>'eligible')::boolean,'INELIGIBLE_CANNOT_UNPUBLISH');
 update public.verification_requests set expires_on=current_date+30 where id=licence_id;
 perform pg_temp.assert_logistics(not exists(select 1 from public.logistics_directory_page('','',handle,false))
  and exists(select from public.logistics_directory_page('','',handle,false,provider_actor,true) p where p=basic||'{"example":true}'::jsonb)
  and public.logistics_directory_connection(provider_actor,handle,false)->>'status'='ACCEPTED'
  and (select status='ACCEPTED' from public.account_connections where id=relation),'UNPUBLISH_BROKE_CONNECTION_OR_REAPPEARED');
end $test$;

rollback;
