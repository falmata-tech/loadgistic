-- FEAT-CSP-001. Disposable driver, broker, grant and two independently photographed routes.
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
 connection_id uuid;grant_id uuid;photo_id uuid;assignment_id uuid;origin_ref text;destination_ref text;
 plan jsonb;leg jsonb;result jsonb;route_a uuid;route_b uuid;current_route uuid;
 general_photo uuid;photo_a uuid;photo_b uuid;replacement uuid;queued uuid;
 request_key uuid:=gen_random_uuid();request_a uuid;request_b uuid;route_query jsonb;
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
 other_workspace:=(public.business_workspace_create(other_id,jsonb_build_object('name','Unconnected photo broker',
  'handle','photo-filter-other-'||substr(other_id::text,1,8),'kind','SHIPPER'))->>'id')::uuid;
 connection_id:=(public.request_account_connection(broker_id,'PROVIDER_PROFILE',provider_profile_id)->>'id')::uuid;
 perform public.decide_account_connection(provider_id,connection_id,'ACCEPT');
 grant_id:=(public.grant_account_capacity_access(provider_id,connection_id,vehicle_id)->>'id')::uuid;

 plan:=public.vehicle_trip_workspace(provider_id,vehicle_id);
 current_route:=(plan->>'current_id')::uuid;
 leg:=jsonb_build_object('points',jsonb_build_array(jsonb_build_object('placeRef',destination_ref),jsonb_build_object('placeRef',origin_ref)),'inquiries',true);
 plan:=public.vehicle_trip_workspace(provider_id,vehicle_id,plan||jsonb_build_object('legs',jsonb_build_array(leg||'{"reserved":90}',leg||'{"reserved":10}')));
 route_a:=(plan->'legs'->0->>'route_id')::uuid;route_b:=(plan->'legs'->1->>'route_id')::uuid;
 perform pg_temp.assert_photo_filter(route_a<>route_b and route_a<>current_route,'DISTINCT_ROUTE_IDS');
 general_photo:=public.cargo_photo_reserve(provider_id,vehicle_id,path_prefix||gen_random_uuid()||'.jpg','UPLOAD',null,123);
 perform public.cargo_photo_activate(provider_id,general_photo);
 perform pg_temp.assert_photo_filter(public.cargo_photo_business_summary(broker_id,workspace_id,vehicle_id,route_a)->'photo'='null'::jsonb,'GENERAL_PHOTO_ON_PLAN');
 route_query:='{"photo_present":true,"route_scope":"PLANNED","min_available_percent":50}';
 perform pg_temp.assert_photo_filter(not exists(select 1 from public.business_capacity_filtered_page(broker_id,workspace_id,null,null,10,route_query)),'GENERAL_PHOTO_SATISFIES_ROUTE');
 request_a:=(public.cargo_photo_request(broker_id,workspace_id,vehicle_id,request_key,route_a)->>'id')::uuid;
 perform pg_temp.assert_photo_filter((public.cargo_photo_request(broker_id,workspace_id,vehicle_id,request_key,route_a)->>'id')::uuid=request_a,'ROUTE_REQUEST_REPLAY');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_request(%L,%L,%L,%L,%L)',broker_id,workspace_id,vehicle_id,request_key,route_b),'CARGO_PHOTO_INVALID');
 request_b:=(public.cargo_photo_request(broker_id,workspace_id,vehicle_id,gen_random_uuid(),route_b)->>'id')::uuid;
 perform pg_temp.assert_photo_filter(request_a<>request_b,'ROUTE_REQUEST_COLLISION');
 result:=public.cargo_photo_provider_state(provider_id,vehicle_id);
 perform pg_temp.assert_photo_filter(jsonb_array_length(result->'routes')=3 and jsonb_array_length(result->'requests')=0
  and (select count(*)=2 from jsonb_array_elements(result->'routes') r where (r->>'pending')::boolean),'DRIVER_ROUTE_REQUEST_CHOICES');
 photo_a:=public.cargo_photo_reserve_route(provider_id,vehicle_id,path_prefix||gen_random_uuid()||'.jpg','UPLOAD',null,123,route_a);
 perform public.cargo_photo_activate(provider_id,photo_a);
 perform pg_temp.assert_photo_filter(public.cargo_photo_business_summary(broker_id,workspace_id,vehicle_id,route_a)->'request'->>'status'='FULFILLED'
  and public.cargo_photo_business_summary(broker_id,workspace_id,vehicle_id,route_b)->'request'->>'status'='PENDING','WRONG_REQUEST_FULFILLED');
 perform pg_temp.assert_photo_filter(not exists(select 1 from public.business_capacity_filtered_page(broker_id,workspace_id,null,null,10,route_query)),'PHOTO_FROM_UNMATCHED_ROUTE');
 photo_b:=public.cargo_photo_reserve_route(provider_id,vehicle_id,path_prefix||gen_random_uuid()||'.jpg','UPLOAD',null,123,route_b);
 perform public.cargo_photo_activate(provider_id,photo_b);
 result:=(select payload from public.business_capacity_filtered_page(broker_id,workspace_id,null,null,10,route_query));
 perform pg_temp.assert_photo_filter(result->'matched_routes'=jsonb_build_array(route_b),'READ_MATCHED_ROUTE_IDS');
 update public.cargo_space_photos set received_at=now()-interval '2 days' where id=photo_b;
 perform pg_temp.assert_photo_filter(not exists(select 1 from public.business_capacity_filtered_page(broker_id,workspace_id,null,null,10,route_query||'{"photo_max_age_hours":12}')),'FRESH_PHOTO_FROM_OTHER_ROUTE');
 replacement:=public.cargo_photo_reserve_route(provider_id,vehicle_id,path_prefix||gen_random_uuid()||'.jpg','UPLOAD',null,123,route_a);
 perform public.cargo_photo_activate(provider_id,replacement);
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_business_file(%L,%L,%L)',broker_id,workspace_id,photo_a),'CARGO_PHOTO_NOT_FOUND');
 perform pg_temp.assert_photo_filter(public.cargo_photo_business_summary(broker_id,workspace_id,vehicle_id)->'photo'->>'id'=general_photo::text
  and public.cargo_photo_business_summary(broker_id,workspace_id,vehicle_id,route_b)->'photo'->>'id'=photo_b::text,'REPLACED_WRONG_SCOPE');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_request(%L,%L,%L,%L,%L)',broker_id,workspace_id,vehicle_id,gen_random_uuid(),route_a),'CARGO_PHOTO_RATE_LIMITED');
 perform public.cargo_photo_request(broker_id,workspace_id,vehicle_id,gen_random_uuid(),current_route);
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_request(%L,%L,%L,%L)',broker_id,workspace_id,vehicle_id,gen_random_uuid()),'CARGO_PHOTO_RATE_LIMITED');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_business_summary(%L,%L,%L,%L)',other_id,other_workspace,vehicle_id,route_b),'CARGO_PHOTO_FORBIDDEN');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_business_file(%L,%L,%L)',other_id,other_workspace,photo_b),'CARGO_PHOTO_NOT_FOUND');
 plan:=public.start_vehicle_planned_route(provider_id,vehicle_id,plan||jsonb_build_object('route_id',route_a,'available_percent',35,'accepted_loads','BOTH'));
 set constraints retire_route_photos_after_plan,retire_route_photos_after_capacity immediate;
 perform pg_temp.assert_photo_filter(plan->>'current_id'=route_a::text and public.cargo_photo_business_summary(broker_id,workspace_id,vehicle_id,route_a)->'photo'->>'id'=replacement::text,'PROMOTED_ROUTE_LOST_PHOTO');
 perform pg_temp.assert_photo_filter(exists(select 1 from public.cargo_space_photo_requests r where r.route_id=current_route and r.status='CANCELLED'),'RETIRED_ROUTE_REQUEST_PENDING');
 queued:=public.cargo_photo_reserve_route(provider_id,vehicle_id,path_prefix||gen_random_uuid()||'.jpg','UPLOAD',null,123,route_b);
 perform public.vehicle_trip_workspace(provider_id,vehicle_id,plan||'{"legs":[]}');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_provider_file(%L,%L)',provider_id,photo_b),'CARGO_PHOTO_NOT_FOUND');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_business_file(%L,%L,%L)',broker_id,workspace_id,photo_b),'CARGO_PHOTO_NOT_FOUND');
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_activate(%L,%L)',provider_id,queued),'CARGO_PHOTO_FORBIDDEN');
 perform pg_temp.assert_photo_filter((select count(*)=2 from public.cargo_space_photos p where p.id in(photo_b,queued) and p.state='DELETING' and p.cleanup_after<=clock_timestamp()+interval '2 minutes'),'STALE_PHOTO_NOT_QUEUED');
 perform pg_temp.assert_photo_filter((select p.cleanup_after>=p.created_at+interval '2 minutes' from public.cargo_space_photos p where p.id=queued)
  and public.cargo_photo_discard_pending(provider_id,queued) is not null,'UPLOAD_FINISHED_AFTER_RETIREMENT');
 perform pg_temp.assert_photo_filter(public.cargo_photo_provider_file(provider_id,replacement)->>'storagePath' is not null,'CURRENT_FILE_MISSING');
 perform public.revoke_account_capacity_access(provider_id,grant_id,1);
 perform pg_temp.photo_filter_denied(format('select public.cargo_photo_business_file(%L,%L,%L)',broker_id,workspace_id,replacement),'CARGO_PHOTO_NOT_FOUND');
 raise notice 'PASS: route photo scopes, requests, authorization, server age, matching, promotion and cleanup';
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
