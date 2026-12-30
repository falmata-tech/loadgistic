-- FEAT-CON-001. Synthetic account network fixtures are rolled back.
begin;
create function pg_temp.assert_connection(ok boolean,label text) returns void language plpgsql as $$
begin if ok is not true then raise exception '%',label;end if;end $$;
create function pg_temp.connection_denied(statement text) returns void language plpgsql as $$
begin
 begin execute statement;exception when others then
  if position('DIRECTORY_FORBIDDEN' in sqlerrm)>0 then return;end if;
  raise;
 end;
 raise exception 'EXPECTED_DIRECTORY_DENIAL';
end $$;
do $test$
declare provider_owner uuid:=gen_random_uuid();fleet_owner uuid:=gen_random_uuid();business_owner uuid:=gen_random_uuid();staff_id uuid:=gen_random_uuid();driver_id uuid:=gen_random_uuid();outsider uuid:=gen_random_uuid();
 provider_id uuid:=gen_random_uuid();workspace_fixture_id uuid:=gen_random_uuid();org_id uuid:=gen_random_uuid();vehicle_fixture_id uuid:=gen_random_uuid();
 alternate_workspace uuid:=gen_random_uuid();other_relation uuid;connection_id uuid;request_result jsonb;provider_page jsonb;driver_connection uuid;vehicle_grant jsonb;
 authority_request uuid;authority_reviewer uuid;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
  (provider_owner,'provider-'||provider_owner||'@example.invalid',now(),'{}'),
  (fleet_owner,'fleet-'||fleet_owner||'@example.invalid',now(),'{}'),
  (business_owner,'business-'||business_owner||'@example.invalid',now(),'{}'),
  (staff_id,'staff-'||staff_id||'@example.invalid',now(),'{}'),
  (driver_id,'driver-'||driver_id||'@example.invalid',now(),'{}'),
  (outsider,'outsider-'||outsider||'@example.invalid',now(),'{}');
 update profiles set role='DRIVER',active=true,first_name='Amina' where id=provider_owner;
 update profiles set role='TRANSPORTER',active=true where id=fleet_owner;
 update profiles set role='SHIPPER',active=true,first_name='Hana' where id in(business_owner,staff_id,outsider);
 update profiles set role='DRIVER',active=true,first_name='Tarek' where id=driver_id;
 insert into provider_profiles(id,user_id,business_name,handle)
 values(provider_id,provider_owner,'Synthetic hauler','directory-provider-'||substr(provider_owner::text,1,8));
 insert into company_pages(provider_profile_id,published,account_name) values(provider_id,true,'Synthetic hauler');
 insert into business_workspaces(id,name,handle,kind,city) values
 (workspace_fixture_id,'Synthetic cargo desk','directory-cargo-'||substr(business_owner::text,1,8),'SHIPPER','Adama');
 insert into business_workspace_members(workspace_id,user_id,role,can_view_capacity) values
  (workspace_fixture_id,business_owner,'OWNER',true),(workspace_fixture_id,staff_id,'STAFF',true);
 -- Eligible fixture: current owner ID, business license and address evidence.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=business_owner;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(business_owner,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace_fixture_id,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||workspace_fixture_id||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(workspace_fixture_id)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 insert into organizations(id,name,handle,type) values(org_id,'Synthetic fleet','directory-fleet-'||substr(org_id::text,1,8),'TRANSPORT_COMPANY');
 insert into company_pages(organization_id,published) values(org_id,true);
 insert into organization_members(user_id,organization_id,membership_role) values
  (fleet_owner,org_id,'OWNER'),(driver_id,org_id,'DRIVER');
 insert into vehicles(id,organization_id,label,category,active,publication_status)
 values(vehicle_fixture_id,org_id,'Synthetic vehicle','TRUCK',true,'LIVE');
 select id into strict authority_reviewer from profiles where role='ADMIN' and active order by id limit 1;
 authority_request:=submit_managed_verification(fleet_owner,jsonb_build_object(
  'subject_type','VEHICLE','subject_id',vehicle_fixture_id,'verification_type','VEHICLE_OWNERSHIP',
  'document_name','Synthetic relationship test title','original_name','title.pdf','mime_type','application/pdf',
  'storage_path','supabase://verification/verification/relationship-title-'||vehicle_fixture_id||'.pdf'));
 perform review_managed_verification(authority_reviewer,authority_request,'APPROVED','Synthetic relationship fixture.');
 perform confirm_provider_vehicle_authority(authority_reviewer,authority_request,jsonb_build_object(
  'fact_kind','OWNERSHIP','review_note','Matched synthetic organization and vehicle title.',
  'context_revision',managed_provider_authority_review_context(authority_reviewer,array[authority_request])->0->>'contextRevision'));
 insert into drivers(organization_id,user_id,name,active) values(org_id,driver_id,'Synthetic driver',true);
 insert into driver_vehicle_assignments(driver_user_id,vehicle_id,assigned_by,active)
 values(driver_id,vehicle_fixture_id,fleet_owner,true);

 select payload into provider_page from account_directory_page(business_owner,'Synthetic hauler',0,12) limit 1;
 perform pg_temp.assert_connection(provider_page->>'id'=provider_id::text and provider_page->>'kind'='PROVIDER_PROFILE'
  and provider_page->>'managerName'='Amina' and provider_page::text not like '%@example.invalid%','PROVIDER_DIRECTORY_IDENTITY');
 perform pg_temp.assert_connection((select count(*)=0 from account_directory_page(business_owner,'Tarek',0,12)),'EMPLOYED_DRIVER_NOT_STANDALONE_FIND');
 perform pg_temp.connection_denied(format('select * from public.account_directory_page(%L)',provider_owner));
 perform pg_temp.connection_denied(format('select public.request_account_connection(%L,%L,%L)',provider_owner,'BUSINESS',workspace_fixture_id));
 perform pg_temp.connection_denied(format('select * from public.account_directory_page(%L)',outsider));
 perform pg_temp.connection_denied(format('select public.request_account_connection(%L,%L,%L)',staff_id,'PROVIDER_PROFILE',provider_id));

 request_result:=request_account_connection(business_owner,'PROVIDER_PROFILE',provider_id);
 connection_id:=(request_result->>'id')::uuid;
 perform pg_temp.assert_connection(request_result->>'status'='PENDING' and request_result->>'created'='true','REQUEST_NOT_PENDING');
 select payload into provider_page from account_directory_page(business_owner,'Synthetic hauler',0,12) limit 1;
 perform pg_temp.assert_connection(provider_page->>'connectionStatus'='PENDING' and provider_page->>'connectionDirection'='OUTGOING','PENDING_CARD_STATE');
 request_result:=request_account_connection(business_owner,'PROVIDER_PROFILE',provider_id);
 perform pg_temp.assert_connection(request_result->>'id'=connection_id::text and request_result->>'created'='false','DUPLICATE_REQUEST');
 perform pg_temp.assert_connection((select count(*)=0 from business_capacity_grants where workspace_id=workspace_fixture_id)
  and (select count(*)=0 from capacity_access_grants where vehicle_id=vehicle_fixture_id),'REQUEST_CREATED_CAPACITY_GRANT');
 perform pg_temp.connection_denied(format('select public.decide_account_connection(%L,%L,%L)',business_owner,connection_id,'ACCEPT'));
 perform pg_temp.connection_denied(format('select public.decide_account_connection(%L,%L,%L)',staff_id,connection_id,'ACCEPT'));
 request_result:=decide_account_connection(provider_owner,connection_id,'ACCEPT');
 perform pg_temp.assert_connection(request_result->>'status'='ACCEPTED','RECIPIENT_ACCEPTANCE');
 select payload into provider_page from account_directory_page(business_owner,'Synthetic hauler',0,12) limit 1;
 perform pg_temp.assert_connection(provider_page->>'connectionStatus'='ACCEPTED','ACCEPTED_CARD_STATE');
 perform pg_temp.assert_connection((select count(*)=0 from business_capacity_grants where workspace_id=workspace_fixture_id)
  and (select count(*)=0 from capacity_access_grants where vehicle_id=vehicle_fixture_id),'ACCEPTANCE_CREATED_CAPACITY_GRANT');
 perform pg_temp.assert_connection((select count(*)=1 from account_connection_list(staff_id)
  where payload->>'status'='ACCEPTED' and payload->>'direction'='OUTGOING' and payload->>'canManage'='false'),'STAFF_RELATIONSHIP_READ');

 request_result:=request_account_connection(business_owner,'DRIVER',driver_id);
 perform pg_temp.assert_connection(request_result->>'status'='PENDING','DRIVER_REQUEST');
 driver_connection:=(request_result->>'id')::uuid;
 insert into driver_permissions(user_id,can_manage_capacity) values(driver_id,true);
 request_result:=decide_account_connection(driver_id,driver_connection,'ACCEPT');
 perform pg_temp.assert_connection(request_result->>'status'='ACCEPTED','DRIVER_ACCEPTANCE');
 perform pg_temp.connection_denied(format('select public.grant_account_capacity_access(%L,%L,%L)',driver_id,driver_connection,vehicle_fixture_id));
 request_result:=request_account_connection(business_owner,'ORGANIZATION',org_id);
 perform decide_account_connection(fleet_owner,(request_result->>'id')::uuid,'ACCEPT');
 vehicle_grant:=grant_account_capacity_access(driver_id,driver_connection,vehicle_fixture_id,true,null);
 perform pg_temp.assert_connection(vehicle_grant->>'created'='true' and
  vehicle_grant->>'exclusive'='true' and public.account_capacity_grant_valid((vehicle_grant->>'id')::uuid),'DRIVER_EXACT_VEHICLE_GRANT');
 perform pg_temp.assert_connection((select count(*)=0 from public.account_capacity_filtered_page(
  business_owner,repeat('0',64),null,null,100,'{}'::jsonb)),'ACCOUNT_MAP_QUERY_SAFE');
 perform pg_temp.assert_connection((select count(*)=0 from public.business_capacity_filtered_page(
  business_owner,workspace_fixture_id,null,null,100,'{}'::jsonb)),'BUSINESS_MAP_QUERY_SAFE');
 perform pg_temp.assert_connection((grant_account_capacity_access(driver_id,driver_connection,vehicle_fixture_id)->>'created')='false','DUPLICATE_VEHICLE_GRANT');
 perform pg_temp.assert_connection((select count(*)=1 from private_capacity_network(driver_id)), 'ASSIGNED_DRIVER_SHARING_WORKSPACE');
 update driver_permissions set can_manage_capacity=false where user_id=driver_id;
 perform pg_temp.assert_connection((select count(*)=0 from private_capacity_network(driver_id)), 'TRACKING_ONLY_DRIVER_SHARING_ACCESS');
 perform pg_temp.connection_denied(format('select public.account_connection_list(%L)',driver_id));
 perform pg_temp.connection_denied(format('select public.grant_account_capacity_access(%L,%L,%L)',driver_id,driver_connection,vehicle_fixture_id));
 update driver_permissions set can_manage_capacity=true where user_id=driver_id;
 perform pg_temp.connection_denied(format('select public.grant_account_capacity_access(%L,%L,%L)',staff_id,driver_connection,vehicle_fixture_id));
 perform pg_temp.assert_connection((revoke_account_capacity_access(fleet_owner,(vehicle_grant->>'id')::uuid,1)->>'revoked')='true',
  'PROVIDER_OWNER_REVOKES_DRIVER_GRANT');
 perform pg_temp.assert_connection(not public.account_capacity_grant_valid((vehicle_grant->>'id')::uuid),'REVOKED_GRANT_HIDDEN');
 vehicle_grant:=grant_account_capacity_access(driver_id,driver_connection,vehicle_fixture_id,true,null);
 request_result:=decide_account_connection(business_owner,driver_connection,'REVOKE');
 perform pg_temp.assert_connection(request_result->>'status'='REVOKED' and
  not public.account_capacity_grant_valid((vehicle_grant->>'id')::uuid),'DISCONNECT_STOPS_VEHICLE_ACCESS');
 request_result:=request_account_connection(business_owner,'DRIVER',driver_id);
 driver_connection:=(request_result->>'id')::uuid;
 perform pg_temp.assert_connection((decide_account_connection(driver_id,driver_connection,'ACCEPT')->>'status')='ACCEPTED','RECONNECT_ACCEPTED');
 vehicle_grant:=grant_account_capacity_access(driver_id,driver_connection,vehicle_fixture_id,true,null);
 update driver_vehicle_assignments set active=false where driver_user_id=driver_id and vehicle_id=vehicle_fixture_id;
 perform pg_temp.assert_connection(not public.account_capacity_grant_valid((vehicle_grant->>'id')::uuid),'REASSIGNED_DRIVER_GRANT_HIDDEN');
 perform pg_temp.connection_denied(format('select grant_account_capacity_access(%L,%L,%L,false,1)',driver_id,driver_connection,vehicle_fixture_id));
 perform pg_temp.assert_connection((grant_account_capacity_access(fleet_owner,driver_connection,vehicle_fixture_id,false,1)->>'exclusive')='false',
  'FLEET_CANNOT_CLEAR_REASSIGNED_DRIVER_EXCLUSIVITY');
 perform pg_temp.assert_connection(not directory_account_visible('DRIVER',driver_id),'UNASSIGNED_DRIVER_VISIBLE');
 perform pg_temp.connection_denied(format('select public.decide_account_connection(%L,%L,%L)',driver_id,(request_result->>'id')::uuid,'ACCEPT'));
 -- A second tab selected B. Both explicit readers and commands must retain their own scope.
 insert into business_workspaces(id,name,handle,kind) values(alternate_workspace,'Alternate desk','alternate-desk-'||substr(alternate_workspace::text,1,8),'SHIPPER');
 insert into business_workspace_members(workspace_id,user_id,role,can_view_capacity) values(alternate_workspace,business_owner,'OWNER',true);
 -- Eligible fixture: current owner ID, business license and address evidence.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=business_owner;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(business_owner,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',alternate_workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||alternate_workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(alternate_workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 perform public.business_workspace_select(business_owner,alternate_workspace);
 perform pg_temp.assert_connection(exists(select from public.workspace_account_connection_list(business_owner,workspace_fixture_id,1) where payload->>'id'=connection_id::text)
   and not exists(select from public.workspace_account_connection_list(business_owner,alternate_workspace,1)), 'SCOPED_RELATIONSHIPS_CROSSED_TABS');
 other_relation:=(public.workspace_request_account_connection(business_owner,alternate_workspace,1,'PROVIDER_PROFILE',provider_id)->>'id')::uuid;
 perform pg_temp.assert_connection(other_relation<>connection_id and exists(select from public.workspace_account_directory_page(business_owner,workspace_fixture_id,1,'Synthetic hauler',0,12) where payload->>'connectionStatus'='ACCEPTED')
  and exists(select from public.workspace_account_directory_page(business_owner,alternate_workspace,1,'Synthetic hauler',0,12) where payload->>'connectionStatus'='PENDING'),'SCOPED_DISCOVERY_OR_COMMAND');
 perform pg_temp.connection_denied(format('select public.workspace_decide_account_connection(%L,%L,1,%L,%L)',business_owner,workspace_fixture_id,other_relation,'CANCEL'));
 perform pg_temp.connection_denied(format('select public.workspace_request_account_connection(%L,%L,1,%L,%L)',staff_id,workspace_fixture_id,'PROVIDER_PROFILE',provider_id));
 perform pg_temp.connection_denied(format('select * from public.workspace_account_connection_list(%L,%L,1)',outsider,workspace_fixture_id));
 perform pg_temp.assert_connection(exists(select from public.workspace_account_connection_list(business_owner,null,null) where payload->>'id'=other_relation::text),'LEGACY_BUSINESS_READ');
 begin perform public.workspace_decide_account_connection(business_owner,null,null,other_relation,'CANCEL');
  raise exception 'UNBOUND_BUSINESS_WRITE_ACCEPTED';exception when others then if sqlerrm<>'DIRECTORY_WORKSPACE_REQUIRED' then raise;end if;end;
 begin perform public.workspace_decide_account_connection(business_owner,alternate_workspace,2,other_relation,'CANCEL');
  raise exception 'STALE_MEMBERSHIP_ACCEPTED';exception when others then if sqlerrm<>'DIRECTORY_REVISION_CONFLICT' then raise;end if;end;
 perform pg_temp.assert_connection((public.workspace_decide_account_connection(business_owner,alternate_workspace,1,other_relation,'CANCEL')->>'status')='CANCELLED'
  and exists(select from public.workspace_account_connection_list(provider_owner,null,null) where payload->>'id'=connection_id::text)
  and (select workspace_id=alternate_workspace from business_workspace_selections where actor_user_id=business_owner),'LEGACY_PROVIDER_OR_SELECTION_CHANGED');
 perform pg_temp.assert_connection(not has_function_privilege('authenticated','public.workspace_request_account_connection(uuid,uuid,bigint,text,uuid)','EXECUTE')
  and not has_function_privilege('service_role','loadgistic_identity.partner_actor(uuid,uuid,bigint,boolean)','EXECUTE'),'PARTNER_DIRECT_PRIVILEGES');
 update auth.users set email_confirmed_at=null where id=business_owner;
 perform pg_temp.connection_denied(format('select * from public.account_directory_page(%L)',business_owner));
 perform pg_temp.assert_connection(not has_function_privilege('anon','public.account_directory_page(uuid,text,integer,integer)','EXECUTE')
  and not has_function_privilege('authenticated','public.request_account_connection(uuid,text,uuid)','EXECUTE')
  and not has_table_privilege('authenticated','public.account_connections','SELECT')
  and not has_table_privilege('authenticated','public.account_capacity_grants','SELECT'),'DIRECT_BROWSER_PRIVILEGE');
 raise notice 'PASS: signed-in directory, private first names, pending/accepted requests, exact vehicle grants, owner revocation and assignment invalidation';
end $test$;
rollback;
