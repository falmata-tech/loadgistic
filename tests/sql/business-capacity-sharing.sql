-- FEAT-ENT/SHR/CAP-001. Normal command-created synthetic actors; full rollback.
begin;
create function pg_temp.assert_business_capacity(ok boolean,label text) returns void language plpgsql as $$begin if ok is not true then raise exception '%',label;end if;end$$;
create function pg_temp.capacity_business_denied(statement text,code text) returns void language plpgsql as $$begin begin execute statement;exception when others then if position(code in sqlerrm)>0 then return;end if;raise;end;raise exception 'EXPECTED_CAPACITY_DENIAL:%',code;end$$;
do $test$
declare provider_id uuid:=gen_random_uuid();second_provider_id uuid:=gen_random_uuid();owner_id uuid:=gen_random_uuid();staff_id uuid:=gen_random_uuid();foreign_id uuid:=gen_random_uuid();uid uuid;
 profile_id uuid:=gen_random_uuid();truck uuid;workspace uuid;other_workspace uuid;second_workspace uuid;grant_id uuid;invitation uuid;
 second_profile_id uuid:=gen_random_uuid();second_vehicle uuid;second_grant uuid;first_filter_page record;second_filter_page record;provider_filter jsonb;
 first_handle text:='capacity161-'||substr(provider_id::text,1,12);second_handle text:='capacity161-'||substr(second_provider_id::text,1,12);
 origin_ref text;destination_ref text;version_value bigint;result jsonb;payload jsonb;capacity uuid;
 first_connection uuid;other_connection uuid;account_grant uuid;other_grant uuid;other_team_grant uuid;
 owner_email text:='owner-'||owner_id||'@example.invalid';digest text:=encode(gen_random_bytes(32),'hex');
begin
 foreach uid in array array[provider_id,second_provider_id,owner_id,staff_id,foreign_id] loop
  insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values(uid,case when uid=owner_id then owner_email else uid||'@example.invalid' end,now(),'{}');
 end loop;
 update profiles set role='DRIVER',active=true,drives_truck=true,full_name='Synthetic Provider' where id in(provider_id,second_provider_id);
 update profiles set role='SHIPPER',active=true where id in(owner_id,staff_id,foreign_id);
 insert into provider_profiles(id,user_id,business_name,handle) values(profile_id,provider_id,'Capacity business fixture','capacity161-'||substr(provider_id::text,1,12));
 insert into company_pages(provider_profile_id,published) values(profile_id,true);
 perform accept_content_policy(provider_id,'2026-10-09');
 truck:=(create_provider_vehicle(provider_id,'{"make":"Isuzu","model":"Synthetic sharing","plate":"SHARING-161","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(provider_id,jsonb_build_object('driver_user_id',provider_id,'vehicle_id',truck,'can_manage_capacity',true,'can_manage_tracking',true));
 perform set_provider_vehicle_publication(provider_id,truck,'LIVE');
 select id into strict origin_ref from place_catalog where normalized_name='addis ababa' limit 1;
 select id into strict destination_ref from place_catalog where normalized_name='adama' limit 1;
 capacity:=publish_provider_capacity(provider_id,jsonb_build_object('vehicle_id',truck,'status','EMPTY','visibility','PRIVATE','sharing_mode','PRIVATE','availability_geometry','ROUTE','accepted_loads','FTL',
  'current_route_places',jsonb_build_array(jsonb_build_object('place_ref',origin_ref),jsonb_build_object('place_ref',destination_ref)),
  'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20));
 workspace:=(business_workspace_create(owner_id,jsonb_build_object('name','Synthetic capacity broker','handle','capacity161-'||substr(owner_id::text,1,12),'kind','BROKER'))->>'id')::uuid;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=owner_id;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(owner_id,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 other_workspace:=(business_workspace_create(foreign_id,jsonb_build_object('name','Synthetic other shipper','handle','capacity161-'||substr(foreign_id::text,1,12),'kind','BROKER'))->>'id')::uuid;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=foreign_id;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(foreign_id,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',other_workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||other_workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(other_workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 perform pg_temp.assert_business_capacity(jsonb_array_length(business_workspace_search(provider_id,'Synthetic capacity broker',10))=1,'ELIGIBLE_RECIPIENT_NOT_SEARCHABLE');
 perform pg_temp.assert_business_capacity((select count(*)=0 from business_capacity_filtered_page(owner_id,workspace)),'UNSHARED_TRUCK_VISIBLE');
 perform pg_temp.capacity_business_denied(format('select grant_business_capacity_access(%L,%L,%L)',foreign_id,truck,workspace),'BUSINESS_FORBIDDEN');
 result:=grant_business_capacity_access(provider_id,truck,workspace);grant_id:=(result->>'id')::uuid;
 perform pg_temp.assert_business_capacity(not exists(select 1 from business_capacity_filtered_page(owner_id,workspace))
  and not public.cargo_photo_workspace_granted(workspace,truck)
  and not exists(select 1 from tracking_request_targets(workspace,null,truck)),'LEGACY_GRANT_REQUIRES_TRANSPORTER_CONNECTION');
 first_connection:=(request_account_connection(owner_id,'PROVIDER_PROFILE',profile_id)->>'id')::uuid;
 perform decide_account_connection(provider_id,first_connection,'ACCEPT');
 perform pg_temp.assert_business_capacity((result->>'created')::boolean,'ELIGIBLE_BUSINESS_SHARE_DENIED');
 select p.payload into payload from business_capacity_filtered_page(owner_id,workspace) p;
 perform pg_temp.assert_business_capacity(payload->>'vehicle_id'=truck::text and payload->>'access_scope'='BUSINESS','TEAM_SHARE_MISSING');
 perform pg_temp.assert_business_capacity(payload->>'assigned_driver_first_name'='Synthetic' and payload->>'cargo_configuration'='Mini Box Truck','EXISTING_SAFE_PROJECTION_LOST');
 perform pg_temp.assert_business_capacity((select count(*)=0 from business_capacity_filtered_page(foreign_id,other_workspace)),'FOREIGN_TEAM_INHERITED_SHARE');
 perform pg_temp.capacity_business_denied(format('select * from business_capacity_filtered_page(%L,%L)',foreign_id,workspace),'BUSINESS_FORBIDDEN');
 perform pg_temp.capacity_business_denied(format('select * from business_capacity_provider_options(%L,%L)',foreign_id,workspace),'BUSINESS_FORBIDDEN');
 perform pg_temp.assert_business_capacity((select count(*)=0 from business_capacity_provider_options(foreign_id,other_workspace)),'FOREIGN_PROVIDER_OPTIONS_LEAK');
 perform pg_temp.assert_business_capacity((select array_agg(handle)=array[first_handle] from business_capacity_provider_options(owner_id,workspace)),'SHARED_PROVIDER_MISSING');
 insert into provider_profiles(id,user_id,business_name,handle) values(second_profile_id,second_provider_id,'Private provider fixture',second_handle);
 insert into company_pages(provider_profile_id,published,directory_listed) values(second_profile_id,true,false);
 perform accept_content_policy(second_provider_id,'2026-10-09');
 second_vehicle:=(create_provider_vehicle(second_provider_id,'{"make":"Isuzu","model":"Second fixture","plate":"SHARING-161-B","cargo_configuration":"Cargo van","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(second_provider_id,jsonb_build_object('driver_user_id',second_provider_id,'vehicle_id',second_vehicle,'can_manage_capacity',true,'can_manage_tracking',true));
 perform set_provider_vehicle_publication(second_provider_id,second_vehicle,'LIVE');
 perform publish_provider_capacity(second_provider_id,jsonb_build_object('vehicle_id',second_vehicle,'status','EMPTY','visibility','PRIVATE','sharing_mode','PRIVATE','availability_geometry','ROUTE','accepted_loads','FTL',
  'current_route_places',jsonb_build_array(jsonb_build_object('place_ref',origin_ref),jsonb_build_object('place_ref',destination_ref)),
  'location_source','DEVICE_OBSCURED','approximate_lat',8.92,'approximate_lng',38.84,'location_precision_km',20));
 perform pg_temp.assert_business_capacity((select count(*)=0 from business_capacity_filtered_page(owner_id,workspace,null,null,100,jsonb_build_object('provider_handles',array[second_handle]))),'PROVIDER_FILTER_LEAKED_UNSHARED');
 second_grant:=(grant_business_capacity_access(second_provider_id,second_vehicle,workspace)->>'id')::uuid;
 insert into public.account_connections(requester_kind,requester_id,recipient_kind,recipient_id,pair_key,status,requested_by,decided_by)
 values('PROVIDER_PROFILE',second_profile_id,'BUSINESS',workspace,'BUSINESS:'||workspace||'|PROVIDER_PROFILE:'||second_profile_id,
  'ACCEPTED',second_provider_id,owner_id);
 perform pg_temp.assert_business_capacity((select array_agg(handle order by handle)=array(select unnest(array[first_handle,second_handle]) order by 1) from business_capacity_provider_options(owner_id,workspace)),'MULTI_PROVIDER_OPTIONS_LOST_PRIVATE_GRANT');
 provider_filter:=jsonb_build_object('provider_handles',array[first_handle,second_handle]);
 select r.* into first_filter_page from business_capacity_filtered_page(owner_id,workspace,null,null,1,provider_filter) r limit 1;
 select r.* into second_filter_page from business_capacity_filtered_page(owner_id,workspace,(first_filter_page.payload->>'updated_at')::timestamptz,(first_filter_page.payload->>'id')::uuid,1,provider_filter) r limit 1;
 perform pg_temp.assert_business_capacity(first_filter_page.payload->>'provider_handle' in(first_handle,second_handle) and second_filter_page.payload->>'provider_handle' in(first_handle,second_handle) and first_filter_page.payload->>'provider_handle'<>second_filter_page.payload->>'provider_handle','PROVIDER_UNION_CURSOR_NOT_STABLE');
 perform pg_temp.assert_business_capacity((select count(*)=1 and bool_and(page.payload->>'provider_handle'=first_handle) from business_capacity_filtered_page(owner_id,workspace,null,null,1,jsonb_build_object('provider_handles',array[first_handle])) page),'PROVIDER_FILTER_APPLIED_AFTER_PAGING');
 perform revoke_business_capacity_access(second_provider_id,second_grant,1);
 perform pg_temp.assert_business_capacity((select array_agg(handle)=array[first_handle] from business_capacity_provider_options(owner_id,workspace)),'REVOKED_PROVIDER_OPTION_RETAINED');
 -- One person can select a second workspace while an already-open tab still
 -- reads the first. Each result must derive from the explicitly requested grant.
 second_workspace:=(business_workspace_create(owner_id,jsonb_build_object('name','Second network','handle','other161-'||substr(owner_id::text,1,12),'kind','BROKER'))->>'id')::uuid;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=owner_id;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(owner_id,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',second_workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||second_workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(second_workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 perform pg_temp.assert_business_capacity((business_workspace_context(owner_id)->>'selectedWorkspaceId')::uuid=second_workspace,'SELECTED_SECOND_WORKSPACE');
 perform pg_temp.assert_business_capacity((select count(*)=0 from business_capacity_filtered_page(owner_id,second_workspace))
  and (business_capacity_search(owner_id,second_workspace,'Synthetic',1)->>'total')::int=0,'SECOND_WORKSPACE_INHERITED_GRANT');
 perform pg_temp.assert_business_capacity((select count(*)=1 from business_capacity_filtered_page(owner_id,workspace) page where page.payload->>'vehicle_id'=truck::text),'ORIGINAL_WORKSPACE_TAB_LOST_OWN_GRANT');
 perform business_workspace_select(owner_id,workspace);
 perform pg_temp.assert_business_capacity((business_workspace_context(owner_id)->>'selectedWorkspaceId')::uuid=workspace,'RESTORED_FIRST_WORKSPACE');
 perform pg_temp.assert_business_capacity((select count(*)=0 from business_capacity_filtered_page(owner_id,workspace,null,null,100,'{"vehicle_category":"Cargo van"}')),'TRUCK_FILTER_IGNORED');
 perform pg_temp.assert_business_capacity((select count(*)=1 from business_capacity_filtered_page(owner_id,workspace,null,null,100,'{"vehicle_category":"Cargo van,Mini Box Truck","status":"EMPTY,PARTIAL"}')),'MULTI_FILTER_MATCH_LOST');
 perform pg_temp.assert_business_capacity((business_capacity_search(owner_id,workspace,'Synthetic',1)->>'total')::integer=1,'BUSINESS_TRANSPORTER_SEARCH_MISSING');
 perform pg_temp.capacity_business_denied(format('select business_capacity_search(%L,%L,%L)',foreign_id,workspace,'Synthetic'),'BUSINESS_FORBIDDEN');
 -- Normal exact-email invitation acceptance grants only configured business work.
 result:=business_workspace_command(owner_id,workspace,jsonb_build_object('action','INVITE','expectedVersion',1,'email',staff_id||'@example.invalid','role','STAFF','capacity',true,'tracking',false));
 invitation:=(result->>'invitationId')::uuid;perform business_workspace_accept_invitation(staff_id,invitation);
 perform pg_temp.assert_business_capacity((select count(*)=1 from business_capacity_filtered_page(staff_id,workspace)),'NEW_AUTHORIZED_STAFF_MISSING_SHARE');
 version_value:=(select version from business_workspaces where id=workspace);
 perform business_workspace_command(owner_id,workspace,jsonb_build_object('action','UPDATE_MEMBER','expectedVersion',version_value,'userId',staff_id,'role','STAFF','capacity',false,'tracking',true,'active',true));
 perform pg_temp.capacity_business_denied(format('select * from business_capacity_filtered_page(%L,%L)',staff_id,workspace),'BUSINESS_FORBIDDEN');
 perform pg_temp.capacity_business_denied(format('select * from business_capacity_provider_options(%L,%L)',staff_id,workspace),'BUSINESS_FORBIDDEN');
 version_value:=(select version from business_workspaces where id=workspace);
 perform business_workspace_command(owner_id,workspace,jsonb_build_object('action','UPDATE_MEMBER','expectedVersion',version_value,'userId',staff_id,'role','STAFF','capacity',true,'tracking',false,'active',true));
 -- Revoking the publisher's business grant removes it for everyone immediately.
 perform revoke_business_capacity_access(provider_id,grant_id,1);
 perform pg_temp.assert_business_capacity((select count(*)=0 from business_capacity_filtered_page(owner_id,workspace)) and (select count(*)=0 from business_capacity_filtered_page(staff_id,workspace)),'REVOKED_TEAM_SHARE_RETAINED');
 perform pg_temp.capacity_business_denied(format('select grant_named_private_capacity_access(%L,%L,%L,%L,%L)',provider_id,truck,owner_email,digest,'Retired email share'),'EMAIL_CAPACITY_RETIRED');
 perform pg_temp.assert_business_capacity((select count(*)=0 from business_capacity_filtered_page(owner_id,workspace)) and (select count(*)=0 from business_capacity_filtered_page(staff_id,workspace)),'RETIRED_EMAIL_SHARE_VISIBLE');
 result:=grant_business_capacity_access(provider_id,truck,workspace);grant_id:=(result->>'id')::uuid;
 version_value:=(select version from business_workspaces where id=workspace);
 perform business_workspace_command(owner_id,workspace,jsonb_build_object('action','REMOVE_MEMBER','expectedVersion',version_value,'userId',staff_id));
 perform pg_temp.capacity_business_denied(format('select * from business_capacity_filtered_page(%L,%L)',staff_id,workspace),'BUSINESS_FORBIDDEN');
 perform pg_temp.assert_business_capacity(not has_table_privilege('anon','business_capacity_grants','SELECT') and not has_table_privilege('authenticated','business_capacity_grants','SELECT') and (select relrowsecurity from pg_class where oid='business_capacity_grants'::regclass),'BROWSER_TABLE_ACCESS');
 perform pg_temp.assert_business_capacity(not has_function_privilege('service_role','business_capacity_rows(uuid,uuid,timestamptz,uuid,integer,jsonb)','EXECUTE') and not has_function_privilege('authenticated','business_capacity_filtered_page(uuid,uuid,timestamptz,uuid,integer,jsonb)','EXECUTE'),'PROJECTION_BYPASS');
 perform pg_temp.assert_business_capacity(has_function_privilege('service_role','business_capacity_provider_options(uuid,uuid)','EXECUTE') and not has_function_privilege('anon','business_capacity_provider_options(uuid,uuid)','EXECUTE') and not has_function_privilege('authenticated','business_capacity_provider_options(uuid,uuid)','EXECUTE'),'PROVIDER_OPTION_BYPASS');
 -- Exclusive sharing is an affirmative policy, even with two paths to the same workspace.
 other_connection:=(request_account_connection(foreign_id,'PROVIDER_PROFILE',profile_id)->>'id')::uuid;
 perform pg_temp.capacity_business_denied(format('select grant_account_capacity_access(%L,%L,%L,true,null)',provider_id,other_connection,truck),'DIRECTORY_FORBIDDEN');
 perform pg_temp.capacity_business_denied(format('select grant_connected_business_capacity_access(%L,%L,%L)',provider_id,truck,other_workspace),'CAPACITY_CONNECTION_REQUIRED');
 perform decide_account_connection(provider_id,other_connection,'ACCEPT');
 account_grant:=(grant_account_capacity_access(provider_id,first_connection,truck)->>'id')::uuid;
 other_grant:=(grant_account_capacity_access(provider_id,other_connection,truck)->>'id')::uuid;
 perform pg_temp.capacity_business_denied(format('select grant_account_capacity_access(%L,%L,%L,true,1)',provider_id,first_connection,truck),'CAPACITY_EXCLUSIVE_CONFLICT');
 perform pg_temp.assert_business_capacity((select not exclusive and revision=1 from account_capacity_grants where id=account_grant)
  and account_capacity_grant_valid(other_grant),'REJECTED_EXCLUSIVITY_CHANGED_GRANTS');
 perform revoke_account_capacity_access(provider_id,other_grant,1);
 other_team_grant:=(grant_business_capacity_access(provider_id,truck,other_workspace)->>'id')::uuid;
 perform pg_temp.capacity_business_denied(format('select grant_account_capacity_access(%L,%L,%L,true,1)',provider_id,first_connection,truck),'CAPACITY_EXCLUSIVE_CONFLICT');
 perform revoke_business_capacity_access(provider_id,other_team_grant,1);
 result:=grant_account_capacity_access(provider_id,first_connection,truck,true,1);
 perform pg_temp.assert_business_capacity(result->>'id'=account_grant::text and result->>'revision'='2' and result->>'exclusive'='true'
  and (select count(*)=1 and bool_or(page.payload->>'exclusive_to_workspace'='true') from business_capacity_filtered_page(owner_id,workspace) page),
  'EXCLUSIVE_WORKSPACE_BADGE_OR_DUPLICATE_RECIPIENT');
 perform pg_temp.assert_business_capacity(not exists(select 1 from public_capacity_page(jsonb_build_object('capacity_id',capacity)))
  and not exists(select 1 from business_capacity_filtered_page(foreign_id,other_workspace)), 'EXCLUSIVE_VEHICLE_LEAKED');
 perform pg_temp.capacity_business_denied(format('select grant_account_capacity_access(%L,%L,%L)',provider_id,other_connection,truck),'CAPACITY_EXCLUSIVE_CONFLICT');
 perform pg_temp.capacity_business_denied(format('select grant_business_capacity_access(%L,%L,%L)',provider_id,truck,other_workspace),'CAPACITY_EXCLUSIVE_CONFLICT');
 perform pg_temp.capacity_business_denied(format('update business_capacity_grants set revoked_at=null where id=%L',other_team_grant),'CAPACITY_EXCLUSIVE_CONFLICT');
 perform pg_temp.capacity_business_denied(format('select grant_account_capacity_access(%L,%L,%L,false,1)',provider_id,first_connection,truck),'DIRECTORY_REVISION_CONFLICT');
 perform pg_temp.capacity_business_denied(format('select grant_account_capacity_access(%L,%L,%L,false,2)',foreign_id,first_connection,truck),'DIRECTORY_FORBIDDEN');
 perform pg_temp.assert_business_capacity(not ((grant_account_capacity_access(provider_id,first_connection,truck)) ? 'exclusive')
  and (select exclusive and revision=2 from account_capacity_grants where id=account_grant),'OLD_CLIENT_CLEARED_EXCLUSIVE');

 -- Temporary ineligibility removes the badge and preserves the restriction.
 update business_workspaces set active=false where id=workspace;
 perform pg_temp.assert_business_capacity(not account_capacity_grant_valid(account_grant)
  and not loadgistic_identity.capacity_exclusive_to_workspace(truck,workspace),'ARCHIVED_WORKSPACE_BADGE_RETAINED');
 perform pg_temp.capacity_business_denied(format('select grant_business_capacity_access(%L,%L,%L)',provider_id,truck,other_workspace),'CAPACITY_EXCLUSIVE_CONFLICT');
 update business_workspaces set active=true where id=workspace;
 perform decide_account_connection(provider_id,first_connection,'REVOKE');
 perform pg_temp.assert_business_capacity(not account_capacity_grant_valid(account_grant)
  and not exists(select 1 from business_capacity_filtered_page(owner_id,workspace))
  and not cargo_photo_workspace_granted(workspace,truck)
  and not exists(select 1 from tracking_request_targets(workspace,null,truck)),
  'DISCONNECTED_TRANSPORTER_VISIBLE_THROUGH_DIRECT_GRANT');
 result:=grant_connected_business_capacity_access(provider_id,truck,other_workspace);
 other_grant:=(result->>'id')::uuid;
 perform pg_temp.assert_business_capacity(result->>'workspaceId'=other_workspace::text and result->>'created'='true'
  and account_capacity_grant_valid(other_grant) and not exists(select 1 from business_capacity_grants
   where vehicle_id=truck and workspace_id=other_workspace and revoked_at is null),'COMPATIBILITY_SHARE_BYPASSED_CONNECTION');
 perform pg_temp.capacity_business_denied(format('update account_connections set status=%L where id=%L','ACCEPTED',first_connection),'CAPACITY_EXCLUSIVE_CONFLICT');
 result:=grant_account_capacity_access(provider_id,first_connection,truck,false,2);
 perform pg_temp.assert_business_capacity(result->>'exclusive'='false' and result->>'revision'='3'
  and not has_function_privilege('authenticated','public.grant_account_capacity_access(uuid,uuid,uuid,boolean,integer)','EXECUTE')
  and not has_function_privilege('service_role','loadgistic_identity.capacity_exclusive_to_workspace(uuid,uuid)','EXECUTE'),'EXCLUSIVE_CLEAR_OR_ACL');
 perform pg_temp.capacity_business_denied(format('select revoke_connected_business_capacity_access(%L,%L,1)',foreign_id,other_grant),'DIRECTORY_FORBIDDEN');
 perform revoke_connected_business_capacity_access(provider_id,other_grant,1);
 perform revoke_connected_business_capacity_access(provider_id,grant_id,1);
 perform pg_temp.assert_business_capacity(not account_capacity_grant_valid(other_grant)
  and not exists(select 1 from business_capacity_filtered_page(owner_id,workspace))
  and not has_function_privilege('authenticated','public.grant_connected_business_capacity_access(uuid,uuid,uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.revoke_connected_business_capacity_access(uuid,uuid,integer)','EXECUTE'),'COMPATIBILITY_REVOKE_OR_ACL');
 raise notice 'PASS: reviewed eligible businesses remain discoverable/shareable; team shares, staff, filters, retired-email denial, revocation and ACL';
end $test$;
rollback;
