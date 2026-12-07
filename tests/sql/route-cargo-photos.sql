-- FEAT-CSP-001. Disposable provider and workspace exercising the current route boundary.
begin;
create function pg_temp.assert_photo_filter(ok boolean,label text) returns void language plpgsql as $$
begin if ok is not true then raise exception '%',label;end if;end $$;
create function pg_temp.photo_filter_denied(statement text,code text) returns void language plpgsql as $$
begin
 begin execute statement;exception when others then
  if position(code in sqlerrm)>0 then return;end if;
  raise;
 end;
 raise exception 'EXPECTED_PHOTO_FILTER_DENIAL:%',code;
end $$;
do $test$
declare provider_id uuid:=gen_random_uuid();broker_id uuid:=gen_random_uuid();other_id uuid:=gen_random_uuid();
 provider_profile_id uuid:=gen_random_uuid();vehicle_id uuid;photo_capacity_id uuid;workspace_id uuid;other_workspace uuid;
 connection_id uuid;grant_id uuid;assignment_id uuid;origin_ref text;destination_ref text;
 plan jsonb;leg jsonb;result jsonb;planned_route uuid;current_route uuid;
 current_photo uuid;historical_photo uuid;camera_attempt uuid;queued uuid;
 request_key uuid:=gen_random_uuid();current_request uuid;route_query jsonb;
 path_prefix text:='supabase://capacity-photo/capacity/2026-12-02/';
begin
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
  (provider_id,'photo-filter-provider-'||provider_id||'@example.invalid',now(),'{}'),
  (broker_id,'photo-filter-broker-'||broker_id||'@example.invalid',now(),'{}'),
  (other_id,'photo-filter-other-'||other_id||'@example.invalid',now(),'{}');
 update public.profiles set role='DRIVER',active=true,drives_truck=true where id=provider_id;
 update public.profiles set role='SHIPPER',active=true where id in(broker_id,other_id);
 insert into public.provider_profiles(id,user_id,business_name,handle)
  values(provider_profile_id,provider_id,'Private photo filter fixture','photo-filter-'||substr(provider_id::text,1,12));
 insert into public.company_pages(provider_profile_id,published) values(provider_profile_id,true);
 perform public.accept_content_policy(provider_id,'2026-10-09');
 vehicle_id:=(public.create_provider_vehicle(provider_id,
  '{"make":"Isuzu","model":"Photo filter fixture","plate":"ROUTE-272","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform public.update_fleet_driver_access(provider_id,jsonb_build_object('driver_user_id',provider_id,
  'vehicle_id',vehicle_id,'can_manage_capacity',true,'can_manage_tracking',true));
 assignment_id:=public.cargo_photo_driver_assignment(provider_id,vehicle_id);
 update public.driver_vehicle_assignments set assigned_at=now()-interval '1 day' where id=assignment_id;
 perform public.set_provider_vehicle_publication(provider_id,vehicle_id,'LIVE');
 select id into strict origin_ref from public.place_catalog where normalized_name='addis ababa' limit 1;
 select id into strict destination_ref from public.place_catalog where normalized_name='adama' limit 1;
 photo_capacity_id:=public.publish_provider_capacity(provider_id,jsonb_build_object('vehicle_id',vehicle_id,
  'status','EMPTY','visibility','PRIVATE','sharing_mode','PRIVATE','availability_geometry','ROUTE',
  'accepted_loads','FTL','current_route_places',jsonb_build_array(
   jsonb_build_object('place_ref',origin_ref),jsonb_build_object('place_ref',destination_ref)),
  'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20));
 workspace_id:=(public.business_workspace_create(broker_id,jsonb_build_object('name','Photo filter broker',
  'handle','photo-filter-broker-'||substr(broker_id::text,1,8),'kind','SHIPPER'))->>'id')::uuid;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=broker_id;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(broker_id,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace_id,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||workspace_id||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(workspace_id)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 other_workspace:=(public.business_workspace_create(other_id,jsonb_build_object('name','Unconnected photo broker',
  'handle','photo-filter-other-'||substr(other_id::text,1,8),'kind','SHIPPER'))->>'id')::uuid;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=other_id;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(other_id,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',other_workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||other_workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(other_workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 connection_id:=(public.request_account_connection(broker_id,'PROVIDER_PROFILE',provider_profile_id)->>'id')::uuid;
 perform public.decide_account_connection(provider_id,connection_id,'ACCEPT');
 grant_id:=(public.grant_account_capacity_access(provider_id,connection_id,vehicle_id)->>'id')::uuid;

 plan:=public.vehicle_trip_workspace(provider_id,vehicle_id);
 current_route:=(plan->>'current_id')::uuid;
 leg:=jsonb_build_object('points',jsonb_build_array(jsonb_build_object('placeRef',destination_ref),jsonb_build_object('placeRef',origin_ref)),'inquiries',true);
 plan:=public.vehicle_trip_workspace(provider_id,vehicle_id,plan||jsonb_build_object('legs',jsonb_build_array(leg||'{"reserved":90}')));
 planned_route:=(plan->'legs'->0->>'route_id')::uuid;
 perform pg_temp.assert_photo_filter(planned_route<>current_route,'DISTINCT_ROUTE_IDS');
 result:=public.cargo_photo_provider_state(provider_id,vehicle_id);
 perform pg_temp.assert_photo_filter(result->'currentRoute'->>'id'=current_route::text
  and jsonb_array_length(result->'routes')=1 and result->'photo'='null'::jsonb,'CURRENT_ROUTE_STATE');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_business_summary(%L,%L,%L,%L)',broker_id,workspace_id,vehicle_id,planned_route),'CARGO_PHOTO_ROUTE_CHANGED');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_provider_state(%L,%L,%L)',provider_id,vehicle_id,planned_route),'CARGO_PHOTO_ROUTE_CHANGED');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_request(%L,%L,%L,%L,%L)',broker_id,workspace_id,vehicle_id,request_key,planned_route),'CARGO_PHOTO_ROUTE_CHANGED');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_begin_capture(%L,%L,%L)',provider_id,vehicle_id,planned_route),'CARGO_PHOTO_ROUTE_CHANGED');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_business_summary(%L,%L,%L,%L)',other_id,other_workspace,vehicle_id,planned_route),'CARGO_PHOTO_FORBIDDEN');

 current_request:=(public.cargo_photo_request(broker_id,workspace_id,vehicle_id,request_key)->>'id')::uuid;
 perform pg_temp.assert_photo_filter((public.cargo_photo_request(broker_id,workspace_id,vehicle_id,request_key,current_route)->>'id')::uuid=current_request,
  'OMITTED_ROUTE_CURRENT_REQUEST_REPLAY');
 camera_attempt:=public.cargo_photo_begin_capture(provider_id,vehicle_id);
 current_photo:=public.cargo_photo_reserve_capture(provider_id,vehicle_id,null,camera_attempt,path_prefix||gen_random_uuid()||'.jpg',123,null);
 perform public.cargo_photo_activate(provider_id,current_photo);
 result:=public.cargo_photo_business_summary(broker_id,workspace_id,vehicle_id);
 perform pg_temp.assert_photo_filter(result->'photo'->>'id'=current_photo::text and result->'request'->>'status'='FULFILLED'
  and result->'currentRoute'->>'id'=current_route::text,'CURRENT_PHOTO_AND_REQUEST');
 route_query:='{"photo_present":true,"route_scope":"PLANNED","min_available_percent":50}';
 perform pg_temp.assert_photo_filter(not exists(select 1 from public.business_capacity_filtered_page(broker_id,workspace_id,null,null,10,route_query)),
  'CURRENT_PHOTO_WRONGLY_MATCHES_UPCOMING_PLAN');
 result:=(select payload from public.business_capacity_filtered_page(broker_id,workspace_id,null,null,10,
  '{"photo_present":true,"route_scope":"CURRENT"}'));
 perform pg_temp.assert_photo_filter(result->'matched_routes'='["current"]'::jsonb,'CURRENT_PHOTO_ROUTE_NOT_MATCHED');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_business_file(%L,%L,%L)',other_id,other_workspace,current_photo),'CARGO_PHOTO_NOT_FOUND');

 -- Simulate the inaccessible archival row left by the release migration.
 insert into public.cargo_space_photos(vehicle_id,uploaded_by,assignment_id,assignment_assigned_at,
  route_id,storage_path,source,byte_size,state,received_at)
 select a.vehicle_id,provider_id,a.id,a.assigned_at,planned_route,path_prefix||gen_random_uuid()||'.jpg','UPLOAD',123,'HISTORICAL',clock_timestamp()
 from public.driver_vehicle_assignments a where a.id=assignment_id returning id into historical_photo;
 camera_attempt:=public.cargo_photo_begin_capture(provider_id,vehicle_id,current_route);
 queued:=public.cargo_photo_reserve_capture(provider_id,vehicle_id,current_route,camera_attempt,path_prefix||gen_random_uuid()||'.jpg',123,null);
 plan:=public.start_vehicle_planned_route(provider_id,vehicle_id,plan||jsonb_build_object('route_id',planned_route,'available_percent',35,'accepted_loads','BOTH'));
 set constraints retire_route_photos_after_plan,retire_route_photos_after_capacity immediate;
 result:=public.cargo_photo_business_summary(broker_id,workspace_id,vehicle_id);
 perform pg_temp.assert_photo_filter(result->'currentRoute'->>'id'=planned_route::text and result->'photo'='null'::jsonb,
  'LEGACY_UPCOMING_PHOTO_SURFACED_WHEN_CURRENT');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_activate(%L,%L)',provider_id,queued),'CARGO_PHOTO_ROUTE_CHANGED');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_provider_file(%L,%L)',provider_id,historical_photo),'CARGO_PHOTO_NOT_FOUND');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_business_file(%L,%L,%L)',broker_id,workspace_id,current_photo),'CARGO_PHOTO_NOT_FOUND');
 perform pg_temp.assert_photo_filter((select p.cleanup_after>=p.created_at+interval '2 minutes' from public.cargo_space_photos p where p.id=queued)
  and public.cargo_photo_discard_pending(provider_id,queued) is not null,'UPLOAD_FINISHED_AFTER_RETIREMENT');
 perform pg_temp.assert_photo_filter(public.cargo_photo_discard_pending(provider_id,historical_photo) is null
  and exists(select 1 from public.cargo_space_photo_requests r where r.id=current_request and r.status='FULFILLED'
   and r.fulfilled_photo_id=current_photo),'HISTORICAL_DATA_LOST');
 current_request:=(public.cargo_photo_request(broker_id,workspace_id,vehicle_id,gen_random_uuid())->>'id')::uuid;
 camera_attempt:=public.cargo_photo_begin_capture(provider_id,vehicle_id,planned_route);
 current_photo:=public.cargo_photo_reserve_capture(provider_id,vehicle_id,planned_route,camera_attempt,path_prefix||gen_random_uuid()||'.jpg',123,null);
 perform public.revoke_account_capacity_access(provider_id,grant_id,1);
 perform public.cargo_photo_activate(provider_id,current_photo);
 perform pg_temp.assert_photo_filter(exists(select 1 from public.cargo_space_photo_requests r where r.id=current_request and r.status='PENDING'),
  'REVOKED_GRANT_REQUEST_WRONGLY_FULFILLED');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_business_file(%L,%L,%L)',broker_id,workspace_id,current_photo),'CARGO_PHOTO_NOT_FOUND');
 raise notice 'PASS: current-only cargo photos, stale upload, current-only filter, historical data and revocation';

end $test$;

-- An owner who drives this truck uses the same assignment as every other driver. Ownership alone permits viewing/removal.
do $owner$
declare actor uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); truck uuid; other_truck uuid; photo uuid;
 route uuid; image_path text:='supabase://capacity-photo/capacity/2026-12-02/'||gen_random_uuid()||'.jpg';
begin
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values(actor,'photo-fleet-driver-'||actor||'@example.invalid',now(),'{}');
 update public.profiles set role='TRANSPORTER',active=true,drives_truck=true where id=actor;
 insert into public.organizations(id,name,handle,type,city,city_place_ref,public_visibility)
 values(org,'Route photo owner-driver','route-photo-owner-'||org,'TRANSPORT_COMPANY','Addis Ababa',
   (select id from public.place_catalog where normalized_name='addis ababa' limit 1),'PUBLIC');
 insert into public.organization_members(user_id,organization_id,membership_role) values(actor,org,'OWNER');
 insert into public.company_pages(organization_id,published) values(org,true);
 perform public.accept_content_policy(actor,'2026-10-09');
 truck:=(public.create_provider_vehicle(actor,'{"make":"Isuzu","model":"Route photo","plate":"PIC-OWNER-272","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 other_truck:=(public.create_provider_vehicle(actor,'{"make":"Isuzu","model":"Unassigned","plate":"PIC-EMPTY-272","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform public.update_fleet_driver_access(actor,jsonb_build_object('driver_user_id',actor,'vehicle_id',truck,'can_manage_capacity',true,'can_manage_tracking',true));
 perform public.set_provider_vehicle_publication(actor,truck,'LIVE');
 perform public.publish_provider_capacity(actor,jsonb_build_object('vehicle_id',truck,'status','EMPTY','visibility','PRIVATE','sharing_mode','PRIVATE',
   'availability_geometry','ROUTE','accepted_loads','FTL','current_route_places',
   jsonb_build_array(jsonb_build_object('place_ref','builtin:addis ababa'),jsonb_build_object('place_ref','builtin:adama')),
   'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20));
 route:=(public.vehicle_trip_workspace(actor,truck)->>'current_id')::uuid;
 photo:=public.cargo_photo_reserve_route(actor,truck,image_path,'UPLOAD',null,100,route);
 perform public.cargo_photo_activate(actor,photo);
 perform pg_temp.assert_photo_filter(public.cargo_photo_provider_state(actor,truck,route)->'photo'->>'id'=photo::text
   and public.cargo_photo_provider_file(actor,photo)->>'storagePath'=image_path,'ASSIGNED_OWNER_DRIVER_PHOTO');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_reserve(%L,%L,%L,%L,null,100)',actor,other_truck,image_path,'UPLOAD'),'CARGO_PHOTO_FORBIDDEN');
 raise notice 'PASS: assigned fleet owner-driver may upload only for the vehicle they drive';
end $owner$;
rollback;
