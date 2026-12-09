-- FEAT-CSP-001. All fixture data rolls back and no Storage objects are written.
begin;
set local search_path=pg_catalog,public,extensions,pg_temp;
create function pg_temp.assert_capture(ok boolean,label text) returns void language plpgsql as $$
begin
 if ok is not true then raise exception '%',label;end if;
end $$;
create function pg_temp.capture_denied(statement text,code text) returns void language plpgsql as $$
begin
 begin execute statement;exception when others then
  if sqlerrm=code then return;end if;
  raise;
 end;
 raise exception 'EXPECTED_CAPTURE_DENIAL:%',code;
end $$;
do $test$
declare
 driver uuid:=gen_random_uuid();broker uuid:=gen_random_uuid();provider_profile uuid:=gen_random_uuid();
 vehicle uuid;workspace uuid;connection uuid;grant_id uuid;route uuid;assignment uuid;assignment_time timestamptz;
 latest_report uuid;earlier_capture uuid;capture uuid;photo uuid;saved jsonb;location jsonb;boundary geometry;report_command jsonb;
 gateway_id uuid:=gen_random_uuid();device_id uuid:=gen_random_uuid();device_assignment uuid:=gen_random_uuid();fix_time timestamptz;
 plan jsonb;leg jsonb;planned_route uuid;
 photo_path text:='supabase://capacity-photo/capacity/'||to_char(current_date,'YYYY-MM-DD')||'/'||gen_random_uuid()||'.jpg';
 signature text;role_name text;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
  (driver,'fresh-photo-driver-'||driver||'@example.invalid',now(),'{}'),
  (broker,'fresh-photo-broker-'||broker||'@example.invalid',now(),'{}');
 update public.profiles set role='DRIVER',active=true,drives_truck=true where id=driver;
 update public.profiles set role='SHIPPER',active=true where id=broker;
 insert into public.provider_profiles(id,user_id,business_name,handle)
 values(provider_profile,driver,'Fresh photo fixture','fresh-photo-'||left(driver::text,12));
 insert into public.company_pages(provider_profile_id,published) values(provider_profile,true);
 perform public.accept_content_policy(driver,'2026-10-09');
 vehicle:=(public.create_provider_vehicle(driver,
  '{"make":"Isuzu","model":"Fresh photo fixture","plate":"CARGO-329","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform public.update_fleet_driver_access(driver,jsonb_build_object('driver_user_id',driver,
  'vehicle_id',vehicle,'can_manage_capacity',true,'can_manage_tracking',true));
 select a.id,a.assigned_at into strict assignment,assignment_time from public.driver_vehicle_assignments a
 where a.id=public.cargo_photo_driver_assignment(driver,vehicle);
 perform public.set_provider_vehicle_publication(driver,vehicle,'LIVE');
 report_command:=jsonb_build_object('vehicle_id',vehicle,
  'status','EMPTY','visibility','PRIVATE','sharing_mode','PRIVATE','availability_geometry','ROUTE',
  'accepted_loads','FTL','current_route_places',jsonb_build_array(
   jsonb_build_object('place_ref',(select id from public.place_catalog where normalized_name='addis ababa' limit 1)),
   jsonb_build_object('place_ref',(select id from public.place_catalog where normalized_name='adama' limit 1))),
  'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',10);
 latest_report:=public.publish_provider_capacity(driver,report_command||'{"photo_storage_path":null}');
 perform pg_temp.capture_denied(format('select public.publish_provider_capacity(%L,%L)',
  driver,report_command||jsonb_build_object('photo_storage_path',photo_path)), 'CARGO_PHOTO_CAPTURE_REQUIRED');
 perform pg_temp.assert_capture(not exists(select 1 from public.capacities where vehicle_id=vehicle and photo_storage_path=photo_path),
  'REPORT_BYPASSED_CURRENT_TRIP_CAPTURE');
 select route_instance_id into strict route from public.capacities where id=latest_report;
 workspace:=(public.business_workspace_create(broker,jsonb_build_object('name','Fresh photo broker',
  'handle','fresh-photos-broker-'||left(broker::text,8),'kind','SHIPPER'))->>'id')::uuid;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=broker;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(broker,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 connection:=(public.request_account_connection(broker,'PROVIDER_PROFILE',provider_profile)->>'id')::uuid;
 perform public.decide_account_connection(driver,connection,'ACCEPT');
 grant_id:=(public.grant_account_capacity_access(driver,connection,vehicle)->>'id')::uuid;

 perform pg_temp.capture_denied(format('select public.cargo_photo_begin_capture(%L,%L,%L)',broker,vehicle,route),
  'CARGO_PHOTO_FORBIDDEN');
 earlier_capture:=public.cargo_photo_begin_capture(driver,vehicle,route);
 perform public.cargo_photo_request(broker,workspace,vehicle,gen_random_uuid(),route);
 photo:=public.cargo_photo_reserve_capture(driver,vehicle,null,earlier_capture,photo_path,1024,null);
 saved:=public.cargo_photo_activate(driver,photo);
 perform pg_temp.assert_capture(saved->>'captureVerification'='CAMERA_ONLY','CAMERA_WITHOUT_LOCATION_MISLABELED');
 perform pg_temp.assert_capture(public.cargo_photo_business_summary(broker,workspace,vehicle,route)->'request'->>'status'='PENDING',
  'CAMERA_OPENED_BEFORE_REQUEST_WRONGLY_FULFILLED_IT');
 perform pg_temp.capture_denied(format('select public.cargo_photo_reserve_capture(%L,%L,%L,%L,%L,1024,null)',
  driver,vehicle,route,earlier_capture,photo_path),'CARGO_PHOTO_CAPTURE_EXPIRED');

 capture:=public.cargo_photo_begin_capture(driver,vehicle,route);
 location:=jsonb_build_object('lat',9.4,'lng',38.74,'accuracyMeters',20,'observedAt',clock_timestamp());
 photo_path:=replace(photo_path,right(photo_path,40),gen_random_uuid()||'.jpg');
 perform pg_temp.capture_denied(format('select public.cargo_photo_reserve_capture(%L,%L,%L,%L,%L,1024,%L)',
  driver,vehicle,route,capture,photo_path,location),'CARGO_PHOTO_OUTSIDE_LOCATION');
 saved:=public.cargo_photo_business_summary(broker,workspace,vehicle,route);
 perform pg_temp.assert_capture(saved->'photo'->>'id'=photo::text and saved->'request'->>'status'='PENDING',
  'OUTSIDE_CAPTURE_REPLACED_PHOTO_OR_FULFILLED_REQUEST');

 earlier_capture:=capture;
 capture:=public.cargo_photo_begin_capture(driver,vehicle,route);
 perform pg_temp.capture_denied(format('select public.cargo_photo_reserve_capture(%L,%L,%L,%L,%L,1024,null)',
  driver,vehicle,route,earlier_capture,photo_path),'CARGO_PHOTO_CAPTURE_EXPIRED');
 location:=jsonb_build_object('lat',9.03,'lng',38.74,'accuracyMeters',20,'observedAt',clock_timestamp());
 photo:=public.cargo_photo_reserve_capture(driver,vehicle,route,capture,photo_path,1024,location);
 saved:=public.cargo_photo_activate(driver,photo);
 perform pg_temp.assert_capture(saved->>'captureVerification'='NEAR_REPORTED_LOCATION','NEAR_CAPTURE_DID_NOT_MATCH');
 saved:=public.cargo_photo_business_summary(broker,workspace,vehicle,route);
 perform pg_temp.assert_capture(saved->'photo'->>'id'=photo::text and saved->'request'->>'status'='FULFILLED'
  and saved->'photo'->>'captureVerification'='NEAR_REPORTED_LOCATION'
  and ((saved->'photo')-array['id','vehicleId','receivedAt','cameraCapturedAt','source','captureVerification'])='{}'::jsonb
  and saved::text not like '%supabase://%', 'PHOTO_CONTEXT_EXPOSED_OR_REQUEST_NOT_FULFILLED');
 perform pg_temp.assert_capture(public.cargo_photo_provider_state(driver,vehicle,route)->'photo'->>'captureVerification'
  ='NEAR_REPORTED_LOCATION','DRIVER_CANNOT_READ_OWN_VERIFICATION');

 capture:=public.cargo_photo_begin_capture(driver,vehicle,route);
 update public.cargo_photo_capture_challenges set created_at=clock_timestamp()-interval '6 minutes',
  expires_at=clock_timestamp()-interval '1 minute' where id=capture;
 perform pg_temp.capture_denied(format('select public.cargo_photo_reserve_capture(%L,%L,%L,%L,%L,1024,null)',
  driver,vehicle,route,capture,photo_path),'CARGO_PHOTO_CAPTURE_EXPIRED');

 boundary:=st_project(st_setsrid(st_makepoint(38.74,9.03),4326)::geography,10000,0)::geometry;
 location:=jsonb_build_object('lat',st_y(boundary),'lng',st_x(boundary),'accuracyMeters',30,'observedAt',clock_timestamp());
 perform pg_temp.assert_capture(public.cargo_photo_capture_proximity(vehicle,assignment_time,clock_timestamp(),clock_timestamp(),location)
  ='CAMERA_ONLY','UNCERTAIN_RADIUS_BOUNDARY_MISLABELED');
 location:=jsonb_build_object('lat',9.03,'lng',38.74,'accuracyMeters',20,'observedAt',clock_timestamp()-interval '3 minutes');
 perform pg_temp.assert_capture(public.cargo_photo_capture_proximity(vehicle,assignment_time,clock_timestamp(),clock_timestamp(),location)
  ='CAMERA_ONLY','STALE_CAMERA_LOCATION_MISLABELED');
 update public.capacities set location_updated_at=clock_timestamp()-interval '25 minutes' where id=latest_report;
 location:=location||jsonb_build_object('observedAt',clock_timestamp());
 perform pg_temp.assert_capture(public.cargo_photo_capture_proximity(vehicle,assignment_time,clock_timestamp(),clock_timestamp(),location)
  ='CAMERA_ONLY','STALE_CAPACITY_LOCATION_MISLABELED');
 update public.capacities set location_updated_at=clock_timestamp() where id=latest_report;
 insert into public.telematics_location_sources(vehicle_id,source,precision_km) values(vehicle,'GPS',10)
 on conflict(vehicle_id) do update set source='GPS',precision_km=10,selected_at=clock_timestamp();
 perform pg_temp.assert_capture(public.cargo_photo_capture_proximity(vehicle,assignment_time,clock_timestamp(),clock_timestamp(),location)
  ='CAMERA_ONLY','OLD_PHONE_LOCATION_SURVIVED_SOURCE_CHANGE');

 -- Use the actual publishing function with a disposable, valid telematics observation.
 insert into public.telematics_gateways(id,label,token_digest)
 values(gateway_id,'Camera proof fixture',md5(gateway_id::text)||md5(gateway_id::text));
 insert into public.telematics_devices(id,gateway_id,provider_profile_id,protocol,gateway_device_id,imei,protocol_device_id,label,model_profile)
 values(device_id,gateway_id,provider_profile,'gt06',3290000001,'329000000000001','329000000000001','Camera proof GPS','UNVERIFIED');
 insert into public.telematics_device_assignments(id,device_id,vehicle_id)
 values(device_assignment,device_id,vehicle);
 fix_time:=clock_timestamp();
 insert into public.telematics_positions(gateway_id,event_key,payload_digest,device_id,assignment_id,vehicle_id,observed_at,received_at,valid,latitude,longitude,speed_kph,course)
 values(gateway_id,'cargo-photo-test',md5(device_id::text)||md5(device_id::text),device_id,device_assignment,vehicle,fix_time,fix_time,true,9.03,38.74,0,0);
 perform pg_temp.assert_capture(public.apply_telematics_capacity_location(vehicle),'GPS_FIX_NOT_PUBLISHED');
 location:=location||jsonb_build_object('observedAt',clock_timestamp());
 perform pg_temp.assert_capture(public.cargo_photo_capture_proximity(vehicle,assignment_time,clock_timestamp(),clock_timestamp(),location)
  ='NEAR_REPORTED_LOCATION','CURRENT_ACTIVE_GPS_REPORT_DID_NOT_MATCH');

 -- Starting an upcoming trip changes the current route and invalidates the old camera.
 plan:=public.vehicle_trip_workspace(driver,vehicle);
 leg:=jsonb_build_object('points',jsonb_build_array(
  jsonb_build_object('placeRef',(select id from public.place_catalog where normalized_name='adama' limit 1)),
  jsonb_build_object('placeRef',(select id from public.place_catalog where normalized_name='addis ababa' limit 1))),
  'inquiries',true,'reserved',35);
 plan:=public.vehicle_trip_workspace(driver,vehicle,plan||jsonb_build_object('legs',jsonb_build_array(leg)));
 planned_route:=(plan->'legs'->0->>'route_id')::uuid;
 perform pg_temp.capture_denied(format('select public.cargo_photo_begin_capture(%L,%L,%L)',driver,vehicle,planned_route),'CARGO_PHOTO_ROUTE_CHANGED');
 capture:=public.cargo_photo_begin_capture(driver,vehicle,route);
 plan:=public.start_vehicle_planned_route(driver,vehicle,plan||jsonb_build_object(
  'route_id',planned_route,'available_percent',35,'accepted_loads','BOTH'));
 set constraints retire_route_photos_after_plan,retire_route_photos_after_capacity immediate;
 perform pg_temp.assert_capture((plan->>'current_id')::uuid=planned_route,'PLANNED_ROUTE_PROMOTION_CHANGED_ID');
 photo_path:=replace(photo_path,right(photo_path,40),gen_random_uuid()||'.jpg');
 perform pg_temp.capture_denied(format('select public.cargo_photo_reserve_capture(%L,%L,%L,%L,%L,1024,null)',
  driver,vehicle,route,capture,photo_path),'CARGO_PHOTO_ROUTE_CHANGED');
 perform pg_temp.capture_denied(format('select public.cargo_photo_reserve_capture(%L,%L,null,%L,%L,1024,null)',
  driver,vehicle,capture,photo_path),'CARGO_PHOTO_CAPTURE_EXPIRED');
 route:=planned_route;
 capture:=public.cargo_photo_begin_capture(driver,vehicle,route);
 photo:=public.cargo_photo_reserve_capture(driver,vehicle,route,capture,photo_path,1024,null);
 perform public.cargo_photo_activate(driver,photo);
 perform pg_temp.assert_capture(public.cargo_photo_business_summary(broker,workspace,vehicle,route)->'photo'->>'id'=photo::text,
  'NEW_CURRENT_ROUTE_COULD_NOT_RECEIVE_FRESH_PHOTO');

 update public.telematics_devices set active=false where id=device_id;
 perform pg_temp.assert_capture(public.cargo_photo_capture_proximity(vehicle,assignment_time,clock_timestamp(),clock_timestamp(),location)
  ='CAMERA_ONLY','DISABLED_GPS_STILL_MATCHED');
 perform public.revoke_account_capacity_access(driver,grant_id,1);
 perform pg_temp.capture_denied(format('select public.cargo_photo_business_summary(%L,%L,%L,%L)',
  broker,workspace,vehicle,route),'CARGO_PHOTO_FORBIDDEN');
 capture:=public.cargo_photo_begin_capture(driver,vehicle,route);
 update public.driver_vehicle_assignments set active=false where id=assignment;
 update public.driver_vehicle_assignments set active=true,assigned_at=assignment_time where id=assignment;
 perform pg_temp.capture_denied(format('select public.cargo_photo_reserve_capture(%L,%L,null,%L,%L,1024,null)',
  driver,vehicle,capture,photo_path),'CARGO_PHOTO_CAPTURE_EXPIRED');

 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.assert_capture(not has_table_privilege(role_name,'public.cargo_photo_capture_challenges','SELECT'),
   'DIRECT_CAPTURE_TABLE_READ');
  foreach signature in array array[
   'public.cargo_photo_reserve(uuid,uuid,text,text,timestamptz,integer)',
   'public.cargo_photo_reserve_route(uuid,uuid,text,text,timestamptz,integer,uuid)',
   'public.cargo_photo_capture_proximity(uuid,timestamptz,timestamptz,timestamptz,jsonb)'
  ] loop
   perform pg_temp.assert_capture(not has_function_privilege(role_name,signature,'EXECUTE'),'DIRECT_CAPTURE_PRIVATE_RPC_ACCESS');
  end loop;
 end loop;
 foreach role_name in array array['anon','authenticated'] loop
  perform pg_temp.assert_capture(not has_function_privilege(role_name,'public.cargo_photo_begin_capture(uuid,uuid,uuid)','EXECUTE')
   and not has_function_privilege(role_name,'public.cargo_photo_reserve_capture(uuid,uuid,uuid,uuid,text,integer,jsonb)','EXECUTE'),
   'DIRECT_CAPTURE_BROWSER_RPC_ACCESS');
 end loop;
 raise notice 'PASS: expiring private capture, near/outside/uncertain reports, exact assignment and route, request lifecycle, and no coordinate projection';
end $test$;
rollback;
