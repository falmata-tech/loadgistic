-- FEAT-TRK-001. Synthetic milestones and private proof metadata; all rows roll back.
begin;
set local search_path=pg_catalog,public,extensions,pg_temp;
create function pg_temp.expect_proof_capture(ok boolean,label text) returns void language plpgsql as $$
begin if ok is not true then raise exception '%',label;end if;end $$;
create function pg_temp.deny_proof_capture(statement text,code text) returns void language plpgsql as $$
begin
 begin execute statement;exception when raise_exception then if sqlerrm=code then return;end if;raise;end;
 raise exception 'EXPECTED_TRACKING_CAPTURE_ERROR:%',code;
end $$;

do $test$
declare
 manager uuid:=gen_random_uuid(); driver uuid:=gen_random_uuid(); customer uuid:=gen_random_uuid();
 admin_id uuid:=gen_random_uuid(); operations_staff uuid:=gen_random_uuid();
 independent uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); independent_provider uuid:=gen_random_uuid();
 status_shipment uuid:=gen_random_uuid(); location_shipment uuid:=gen_random_uuid(); self_shipment uuid:=gen_random_uuid();
 vehicle uuid; independent_vehicle uuid; actor uuid; shipment uuid; places text[]; base jsonb;
 capture uuid; other_capture uuid; expired uuid; saved jsonb; session_id uuid; owner_digest text;
 viewer_digest text:=encode(gen_random_bytes(32),'hex'); recipient_id uuid; name text;
 proof jsonb:='{"path":"supabase://shipment-proof/fresh-330/manifest.jpg","original_name":"camera.jpg","mime_type":"image/jpeg"}';
 location jsonb:='{"area":"Synthetic shared phone area","lat":9.01,"lng":38.76,"precision_km":10,"source":"DEVICE_OBSCURED"}';
begin
 insert into auth.users(id,email,email_confirmed_at) values
  (admin_id,admin_id||'@example.invalid',clock_timestamp()),(operations_staff,operations_staff||'@example.invalid',clock_timestamp());
 update profiles set active=true,role='ADMIN' where id=admin_id;
 update profiles set active=true,role='SUPPORT' where id=operations_staff;
 insert into support_agent_profiles(user_id,active,can_manage_operations) values(operations_staff,true,true);
 foreach actor in array array[manager,driver,customer,independent] loop
  insert into auth.users(id,email,email_confirmed_at) values(actor,actor||'@example.invalid',clock_timestamp());
  update profiles set active=true,role=(case when actor=manager then 'TRANSPORTER' when actor=customer then 'SHIPPER' else 'DRIVER' end)::user_role,
   drives_truck=actor=independent where id=actor;
  perform accept_content_policy(actor,'2026-10-09');
 end loop;
 perform public.business_workspace_create(customer,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(customer::text,12)));
 insert into organizations(id,name,handle,type) values(org,'Photo fixture fleet','tracking-proof-'||manager,'TRANSPORT_COMPANY');
 insert into organization_members(user_id,organization_id,membership_role) values(manager,org,'OWNER'),(driver,org,'DRIVER');
 insert into drivers(user_id,organization_id,name,active) values(driver,org,'Photo fixture driver',true);
 insert into provider_profiles(id,user_id,business_name,handle)
  values(independent_provider,independent,'Independent photo fixture','tracking-proof-'||independent);
 insert into company_pages(provider_profile_id,published) values(independent_provider,true);
 vehicle:=(create_provider_vehicle(manager,'{"make":"Proof fixture","model":"Loading","plate":"PROOF-330-F","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 independent_vehicle:=(create_provider_vehicle(independent,'{"make":"Proof fixture","model":"Loading","plate":"PROOF-330-I","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(manager,jsonb_build_object('driver_user_id',driver,'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',true));
 perform update_fleet_driver_access(independent,jsonb_build_object('driver_user_id',independent,'vehicle_id',independent_vehicle,'can_manage_tracking',true,'can_manage_capacity',true));
 select array_agg(id order by id) into places from(select id from place_catalog where latitude is not null order by id limit 2) known_places;
 base:=jsonb_build_object('origin_place_ref',places[1],'destination_place_ref',places[2],
  'cargo_summary','Synthetic Tracking camera proof','expected_delivery_date',current_date+2,'customer_email',customer||'@example.invalid');
 foreach shipment in array array[status_shipment,location_shipment,self_shipment] loop
  owner_digest:=encode(gen_random_bytes(32),'hex');
  perform create_provider_tracking_with_recipients(case when shipment=self_shipment then independent else manager end,
   base||jsonb_build_object('id',shipment,'vehicle_id',case when shipment=self_shipment then independent_vehicle else vehicle end,
    'tracking_mode',case when shipment=location_shipment then 'LOCATION_AND_STATUS' else 'STATUS_ONLY' end,
    'customer_email_digest',owner_digest,'tracking_code_hash',encode(gen_random_bytes(32),'hex'),
    'review_code_hash',encode(gen_random_bytes(32),'hex'),'code','LGX-'||upper(substr(replace(shipment::text,'-',''),1,8))));
 end loop;
 select r.recipient_email_digest,r.id into strict owner_digest,recipient_id
 from provider_tracking_recipients r where r.shipment_id=status_shipment and r.recipient_role='OWNER' and r.revoked_at is null;
 insert into provider_tracking_recipients(shipment_id,recipient_role,recipient_email,recipient_email_digest,display_name,shared_by_recipient_id)
  values(status_shipment,'TRACKING_PARTY','proof-observer-'||customer||'@example.invalid',viewer_digest,'Synthetic observer',recipient_id);

 perform pg_temp.deny_proof_capture(format('select tracking_proof_begin_capture(%L,%L,%L)',manager,status_shipment,'LOADING'),'TRACKING_PROOF_CAPTURE_FORBIDDEN');
 perform pg_temp.deny_proof_capture(format('select tracking_proof_begin_capture(%L,%L,%L)',customer,status_shipment,'LOADING'),'NOT_FOUND');
 perform pg_temp.deny_proof_capture(format('select tracking_proof_begin_capture(%L,%L,%L)',driver,status_shipment,'UNLOADING'),'INVALID_STATUS_TRANSITION');
 perform pg_temp.deny_proof_capture(format('select update_provider_tracking_status_with_capture(%L,%L,%L)',driver,status_shipment,
  jsonb_build_object('next_status','LOADING','proof',proof)),'TRACKING_PROOF_CAPTURE_REQUIRED');

 expired:=tracking_proof_begin_capture(driver,status_shipment,'LOADING');
 update tracking_proof_capture_challenges set created_at=clock_timestamp()-interval '6 minutes',expires_at=clock_timestamp()-interval '1 minute' where id=expired;
 perform pg_temp.deny_proof_capture(format('select update_provider_tracking_status_with_capture(%L,%L,%L)',driver,status_shipment,
  jsonb_build_object('next_status','LOADING','proof',proof,'capture_id',expired)),'TRACKING_PROOF_CAPTURE_EXPIRED');
 expired:=tracking_proof_begin_capture(driver,status_shipment,'LOADING');
 capture:=tracking_proof_begin_capture(driver,status_shipment,'LOADING');
 other_capture:=tracking_proof_begin_capture(driver,location_shipment,'LOADING');
 perform pg_temp.deny_proof_capture(format('select update_provider_tracking_status_with_capture(%L,%L,%L)',driver,status_shipment,
  jsonb_build_object('next_status','LOADING','proof',proof,'capture_id',expired)),'TRACKING_PROOF_CAPTURE_EXPIRED');
 perform pg_temp.deny_proof_capture(format('select update_provider_tracking_status_with_capture(%L,%L,%L)',driver,status_shipment,
  jsonb_build_object('next_status','LOADING','proof',proof,'capture_id',other_capture)),'TRACKING_PROOF_CAPTURE_EXPIRED');
 perform pg_temp.deny_proof_capture(format('select update_provider_tracking_status_with_capture(%L,%L,%L)',driver,status_shipment,
  jsonb_build_object('next_status','UNLOADING','proof',proof,'capture_id',capture)),'TRACKING_PROOF_CAPTURE_CHANGED');
 perform pg_temp.deny_proof_capture(format('select update_provider_tracking_status_with_capture(%L,%L,%L)',manager,status_shipment,
  jsonb_build_object('next_status','LOADING','proof',proof,'capture_id',capture)),'TRACKING_PROOF_CAPTURE_FORBIDDEN');
 perform pg_temp.deny_proof_capture(format('select update_provider_tracking_status_with_capture(%L,%L,%L)',driver,status_shipment,
  jsonb_build_object('next_status','LOADING','capture_id',capture)),'TRACKING_HANDOVER_PROOF_REQUIRED');

 -- A normal phone update is not a journey revision and cannot invalidate an open camera.
 saved:=update_provider_tracking_location(driver,location_shipment,location);
 perform pg_temp.expect_proof_capture(saved->>'recorded'='true','TRACKING_FIXTURE_LOCATION_NOT_RECORDED');
 saved:=update_provider_tracking_status_with_capture(driver,location_shipment,
  jsonb_build_object('next_status','LOADING','proof',proof,'capture_id',other_capture,'location',location));
 perform pg_temp.expect_proof_capture(saved->>'status'='LOADING' and saved->>'proof_capture_verification'='CAMERA_ONLY',
  'AUTOMATIC_LOCATION_INVALIDATED_A_CAMERA_OR_UPGRADED_ITS_PROOF');

 saved:=update_provider_tracking_status_with_capture(driver,status_shipment,
  jsonb_build_object('next_status','LOADING','proof',proof,'capture_id',capture));
 perform pg_temp.expect_proof_capture(saved->>'status'='LOADING' and saved->>'proof_capture_verification'='CAMERA_ONLY',
  'STATUS_ONLY_LOADING_REQUIRES_GPS');
 perform pg_temp.deny_proof_capture(format('select update_provider_tracking_status_with_capture(%L,%L,%L)',driver,status_shipment,
  jsonb_build_object('next_status','LOADING','proof',proof,'capture_id',capture)),'TRACKING_PROOF_CAPTURE_EXPIRED');
 perform update_provider_tracking_status_with_capture(driver,status_shipment,'{"next_status":"IN_TRANSIT"}');
 capture:=tracking_proof_begin_capture(driver,status_shipment,'UNLOADING');
 perform update_provider_tracking_status_with_capture(driver,status_shipment,
  jsonb_build_object('next_status','ISSUE','proof',proof,'note','Synthetic delay'));
 perform update_provider_tracking_status_with_capture(driver,status_shipment,'{"next_status":"IN_TRANSIT"}');
 perform pg_temp.deny_proof_capture(format('select update_provider_tracking_status_with_capture(%L,%L,%L)',driver,status_shipment,
  jsonb_build_object('next_status','UNLOADING','proof',proof,'capture_id',capture)),'TRACKING_PROOF_CAPTURE_CHANGED');
 capture:=tracking_proof_begin_capture(driver,status_shipment,'UNLOADING');
 update driver_vehicle_assignments a set assigned_at=clock_timestamp() where a.driver_user_id=driver and a.vehicle_id=vehicle and a.active;
 perform pg_temp.deny_proof_capture(format('select update_provider_tracking_status_with_capture(%L,%L,%L)',driver,status_shipment,
  jsonb_build_object('next_status','UNLOADING','proof',proof,'capture_id',capture)),'TRACKING_PROOF_CAPTURE_CHANGED');
 capture:=tracking_proof_begin_capture(driver,status_shipment,'UNLOADING');
 saved:=update_provider_tracking_status_with_capture(driver,status_shipment,
  jsonb_build_object('next_status','UNLOADING','proof',proof,'capture_id',capture,'location',location));
 perform pg_temp.expect_proof_capture(saved->>'status'='UNLOADING'
  and (select count(*)=3 from provider_shipment_events e where e.shipment_id in (status_shipment,location_shipment)
   and e.proof_capture_verification='CAMERA_ONLY' and e.location_lat is null and e.location_lng is null
   and e.location_source is null and e.proof_storage_path=proof->>'path'), 'CAMERA_METADATA_OR_COORDINATE_PRIVACY_REGRESSED');
 perform pg_temp.expect_proof_capture(exists(select 1 from provider_shipment_events e where e.shipment_id=status_shipment
  and e.status='ISSUE' and e.proof_storage_path is not null and e.proof_capture_verification is null),'ISSUE_PROOF_BEHAVIOR_CHANGED');

 saved:=provider_tracking_detail(driver,status_shipment::text);
 perform pg_temp.expect_proof_capture(exists(select 1 from jsonb_array_elements(saved->'events') e
  where e->>'status'='LOADING' and e->>'proof_capture_verification'='CAMERA_ONLY' and not e?'proof_storage_path'),
  'AUTHORIZED_PROVIDER_EVIDENCE_OR_PATH_PRIVACY_REGRESSED');
 saved:=provider_guest_tracking_for_recipient(status_shipment,owner_digest);
 perform pg_temp.expect_proof_capture(exists(select 1 from jsonb_array_elements(saved->'events') e
  where e->>'status'='UNLOADING' and e->>'proof_capture_verification'='CAMERA_ONLY' and not e?'proof_storage_path'),
  'AUTHORIZED_OWNER_EVIDENCE_OR_PATH_PRIVACY_REGRESSED');
 saved:=provider_guest_tracking_for_recipient(status_shipment,viewer_digest);
 perform pg_temp.expect_proof_capture(not exists(select 1 from jsonb_array_elements(saved->'events') e
  where e->>'proof_capture_verification' is not null or e->>'has_proof'='true'), 'PROOF_METADATA_LEAKED_TO_VIEWER');
 session_id:=(link_tracking_shipment(manager,status_shipment)->>'id')::uuid;
 saved:=tracking_session_detail(driver,session_id);
 perform pg_temp.expect_proof_capture(exists(select 1 from jsonb_array_elements(saved->'shipment'->'events') e
  where e->>'status'='UNLOADING' and e->>'proof_capture_verification'='CAMERA_ONLY' and not e?'proof_storage_path'),
  'AUTHORIZED_TRACKING_SESSION_MISSING_EVIDENCE');
 foreach actor in array array[admin_id,operations_staff] loop
  saved:=managed_admin_operation_record(actor,'TRACKING',status_shipment,'');
  perform pg_temp.expect_proof_capture(exists(select 1 from jsonb_array_elements(saved->'events') e
   where e->>'status'='UNLOADING' and e->>'has_proof'='true' and e->>'proof_capture_verification'='CAMERA_ONLY'
   and not(e ?| array['proof_storage_path','location_lat','location_lng'])), 'AUTHORIZED_OPERATIONS_PROOF_METADATA_OR_PRIVACY');
 end loop;
 update support_agent_profiles set can_manage_operations=false where user_id=operations_staff;
 foreach actor in array array[operations_staff,manager] loop
  perform pg_temp.deny_proof_capture(format('select managed_admin_operation_record(%L,%L,%L,%L)',actor,'TRACKING',status_shipment,''),'FORBIDDEN');
 end loop;
 perform pg_temp.expect_proof_capture(has_function_privilege('service_role','managed_admin_operation_record(uuid,text,uuid,text)','EXECUTE')
  and not has_function_privilege('anon','managed_admin_operation_record(uuid,text,uuid,text)','EXECUTE')
  and not has_function_privilege('authenticated','managed_admin_operation_record(uuid,text,uuid,text)','EXECUTE'), 'ADMIN_PROOF_PROJECTION_GRANTS');
 saved:=approve_provider_handover(status_shipment,owner_digest,clock_timestamp());
 perform pg_temp.expect_proof_capture(saved->>'approved'='true','FRESH_CAPTURE_PREVENTED_OWNER_COMPLETION');

 capture:=tracking_proof_begin_capture(independent,self_shipment,'LOADING');
 saved:=update_provider_tracking_status_with_capture(independent,self_shipment,
  jsonb_build_object('next_status','LOADING','proof',proof,'capture_id',capture));
 perform pg_temp.expect_proof_capture(saved->>'status'='LOADING','SELF_MANAGED_DRIVER_CANNOT_SUBMIT_PROOF');
 update provider_shipment_events e set proof_storage_path=null,proof_original_name=null,proof_mime_type=null
 where e.shipment_id=self_shipment and e.status='LOADING';
 perform pg_temp.expect_proof_capture(not exists(select 1 from provider_shipment_events e where e.shipment_id=self_shipment
  and e.proof_capture_verification is not null), 'ERASED_PROOF_RETENTION');

 foreach name in array array['tracking_proof_begin_capture(uuid,uuid,text)','update_provider_tracking_status_with_capture(uuid,uuid,jsonb)'] loop
  perform pg_temp.expect_proof_capture(has_function_privilege('service_role',name,'EXECUTE')
   and not has_function_privilege('anon',name,'EXECUTE') and not has_function_privilege('authenticated',name,'EXECUTE'), 'TRACKING_CAPTURE_RPC_GRANTS');
 end loop;
 perform pg_temp.expect_proof_capture(not has_table_privilege('service_role','tracking_proof_capture_challenges','SELECT')
  and not has_function_privilege('service_role','tracking_proof_capture_context(uuid,uuid)','EXECUTE'), 'TRACKING_CAPTURE_SCOPE_BYPASS');
 raise notice 'PASS: assigned fleet and independent drivers, isolated Tracking milestones, expiring single-use camera proof, and private metadata';
end $test$;
rollback;
