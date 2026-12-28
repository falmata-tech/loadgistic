-- FEAT-TRK-001. Use ordinary GPS, Tracking and handover commands in a rollback.
begin;
set local statement_timeout='40s';
create function pg_temp.denied305(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception 'Expected %',expected;
end $$;
do $test$
declare
 admin_actor uuid; owner_actor uuid:=gen_random_uuid(); customer uuid:=gen_random_uuid(); provider uuid:=gen_random_uuid();
 vehicle uuid; other_vehicle uuid; device uuid; assignment uuid; gateway uuid:=gen_random_uuid(); movement uuid; first_shipment uuid:=gen_random_uuid(); second_shipment uuid:=gen_random_uuid(); status_only uuid:=gen_random_uuid();
 city_ids text[]; customer_email text:=customer||'@example.invalid'; digest text:=encode(gen_random_bytes(32),'hex');
 owner_digest text:=encode(gen_random_bytes(32),'hex'); imei text:='305'||lpad((floor(random()*999999999999)::bigint)::text,12,'0');
 result jsonb; assign_command jsonb; create_command jsonb; proof jsonb; point_at timestamptz;
begin
 select id into strict admin_actor from public.profiles where role='ADMIN' and active order by id limit 1;
 insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(owner_actor,owner_actor||'@example.invalid',now(),now()),(customer,customer_email,now(),now());
 update public.profiles set role='DRIVER',active=true,drives_truck=true where id=owner_actor;
 update public.profiles set role='SHIPPER',active=true where id=customer;
 perform public.business_workspace_create(customer,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(customer::text,12)));
 insert into public.provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,owner_actor,'Continuity test','continuity-'||owner_actor,'OWNER_OPERATOR');
 perform public.accept_content_policy(owner_actor,'2026-10-09');
 vehicle:=(public.create_provider_vehicle(owner_actor,'{"make":"Test","model":"Delivery van","plate":"TRACKING-GPS-305","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 insert into public.vehicles(provider_profile_id,label,category,cargo_configuration) values(provider,'Second test vehicle','Box','Mini Box Truck') returning id into other_vehicle;
 perform public.update_fleet_driver_access(owner_actor,jsonb_build_object('driver_user_id',owner_actor,'vehicle_id',vehicle,'can_manage_capacity',true,'can_manage_tracking',true));
 perform public.register_telematics_gateway(admin_actor,gateway,'Synthetic test gateway',digest,false);
 result:=public.provision_telematics_device(admin_actor,jsonb_build_object('gatewayId',gateway,'gatewayDeviceId',305,'imei',imei,'protocol','gt06','protocolDeviceId',imei,
  'ownerProviderProfileId',provider,'label','Local test hardware','synthetic',false,'modelProfile','UNVERIFIED'));
 device:=(result->>'id')::uuid;
 result:=public.assign_telematics_device(owner_actor,jsonb_build_object('deviceId',device,'vehicleId',vehicle,'expectedRevision',result->>'revision'));
 assign_command:=jsonb_build_object('deviceId',device,'expectedRevision',result->>'revision');
 select id into strict assignment from public.telematics_device_assignments a where a.device_id=device and a.ended_at is null;
 perform public.select_telematics_location_source(owner_actor,jsonb_build_object('vehicleId',vehicle,'source','GPS','precisionKm',10,'expectedRevision','1970-01-01T00:00:00Z'));
 select array_agg(id order by id) into city_ids from(select p.id from public.place_catalog p where p.latitude is not null and p.longitude is not null order by p.id limit 2) cities;
 create_command:=jsonb_build_object('vehicle_id',vehicle,'origin_place_ref',city_ids[1],'destination_place_ref',city_ids[2],
  'cargo_summary','Local synthetic cargo','customer_email',customer_email,'customer_email_digest',owner_digest,
  'tracking_mode','LOCATION_AND_STATUS','expected_delivery_date',(current_date+2)::text);
 foreach movement in array array[first_shipment,second_shipment,status_only] loop
  perform public.create_provider_tracking_with_recipients(owner_actor,create_command||jsonb_build_object('id',movement,'code','LGX-'||upper(substr(replace(movement::text,'-',''),1,8)),
   'tracking_mode',case when movement=status_only then 'STATUS_ONLY' else 'LOCATION_AND_STATUS' end,'tracking_code_hash',encode(gen_random_bytes(32),'hex'),'review_code_hash',encode(gen_random_bytes(32),'hex')));
 end loop;
 if (select count(*) from public.provider_shipments where id=any(array[first_shipment,second_shipment]) and tracking_gps_assignment_id=assignment)<>2 then raise exception 'TWO_GPS_PINS_REQUIRED';end if;
 perform pg_temp.denied305(format('select public.assign_telematics_device(%L,%L::jsonb)',owner_actor,assign_command),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 perform pg_temp.denied305(format('select public.assign_telematics_device(%L,%L::jsonb)',owner_actor,assign_command||jsonb_build_object('vehicleId',other_vehicle)),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 perform pg_temp.denied305(format('select public.assign_telematics_device(%L,%L::jsonb)',owner_actor,assign_command||'{"expectedRevision":"1970-01-01T00:00:00Z"}'),'TELEMATICS_CHANGED');
 perform pg_temp.denied305(format('select public.assign_telematics_device(%L,%L::jsonb)',customer,assign_command),'FORBIDDEN');
 perform pg_temp.denied305(format('select public.deactivate_own_account(%L,%L)',owner_actor,'DEACTIVATE'),'ACCOUNT_HAS_ACTIVE_WORK');
 perform pg_temp.denied305(format('select public.request_telematics_command(%L,%L::jsonb)',owner_actor,jsonb_build_object('deviceId',device,'command','REBOOT','idempotencyKey',gen_random_uuid())),'DEVICE_COMMAND_UNSUPPORTED');
 perform pg_temp.denied305(format('select public.request_telematics_command(%L,%L::jsonb)',owner_actor,jsonb_build_object('deviceId',device,'command','REPORT_INTERVAL','intervalSeconds',3600,'idempotencyKey',gen_random_uuid())),'DEVICE_COMMAND_UNSUPPORTED');
 perform pg_temp.denied305(format('update public.telematics_devices set active=false where id=%L',device),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 perform pg_temp.denied305(format('update public.telematics_device_assignments set vehicle_id=%L where id=%L',other_vehicle,assignment),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 perform pg_temp.denied305(format('delete from public.telematics_device_assignments where id=%L',assignment),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 perform pg_temp.denied305(format('delete from public.telematics_devices where id=%L',device),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 perform pg_temp.denied305(format('select public.set_vehicle_lifecycle(%L,%L,false,%L)',admin_actor,vehicle,'Active shipment'),'TRUCK_HAS_ACTIVE_TRACKING');
 result:=public.assign_telematics_device(owner_actor,assign_command||jsonb_build_object('vehicleId',vehicle));
 if result->>'revision'<>assign_command->>'expectedRevision' or not exists(select from public.telematics_device_assignments a where a.id=assignment and a.ended_at is null) then raise exception 'SAME_ASSIGNMENT_WAS_REPLACED';end if;
 -- A blocked detach cannot prevent new intake, current-position read, proof or approval.
 point_at:=clock_timestamp();
 result:=public.ingest_telematics_position(digest,jsonb_build_object('eventKey','305:normal-report','gatewayDeviceId',305,'protocol','gt06','protocolDeviceId',imei,
  'observedAt',point_at,'receivedAt',point_at,'valid',true,'latitude',9.03,'longitude',38.74,'speedKph',20,'course',90,'attributes','{}'::jsonb));
 if public.tracking_selected_location(first_shipment)->>'location_source' is distinct from 'TELEMATICS' or public.tracking_selected_location(second_shipment)->>'location_source' is distinct from 'TELEMATICS' then raise exception 'GPS_INTAKE_INTERRUPTED';end if;
 proof:='{"path":"supabase://shipment-proof/continuity-test.jpg","original_name":"proof.jpg","mime_type":"image/jpeg"}';
 perform public.update_provider_tracking_status(owner_actor,first_shipment,jsonb_build_object('next_status','LOADING','proof',proof));
 perform public.update_provider_tracking_status(owner_actor,first_shipment,jsonb_build_object('next_status','IN_TRANSIT','location','{"area":"Test vehicle area","lat":9.03,"lng":38.74,"precision_km":10,"source":"DEVICE_OBSCURED"}'::jsonb));
 perform public.update_provider_tracking_status(owner_actor,first_shipment,jsonb_build_object('next_status','UNLOADING','proof',proof));
 perform pg_temp.denied305(format('select public.update_provider_tracking_status(%L,%L,%L::jsonb)',owner_actor,first_shipment,'{"next_status":"COMPLETED"}'),'TRACKING_OWNER_APPROVAL_REQUIRED');
 result:=public.approve_provider_handover(first_shipment,owner_digest,clock_timestamp());
 if result->>'approved' is distinct from 'true' then raise exception 'HANDOVER_FAILED';end if;
 update public.provider_shipments set guest_expires_at=now()-interval '1 hour',operational_status='ISSUE' where id=second_shipment;
 perform pg_temp.denied305(format('select public.assign_telematics_device(%L,%L::jsonb)',owner_actor,assign_command),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 perform pg_temp.denied305(format('select public.recover_provider_tracking(%L,%L,%L::jsonb)',owner_actor,second_shipment,
  jsonb_build_object('action','CANCEL','confirm','CANCEL','reason','Owner cannot release a live GPS shipment','revision',(select updated_at from public.provider_shipments where id=second_shipment))),'TRACKING_STAFF_RELEASE_REQUIRED');
 perform public.recover_provider_tracking(admin_actor,second_shipment,jsonb_build_object('action','CANCEL','confirm','CANCEL','reason','Scoped test recovery after documented interruption','revision',(select updated_at from public.provider_shipments where id=second_shipment)));
 -- The remaining unfinished STATUS_ONLY shipment receives no positions and needs no GPS lock.
 result:=public.assign_telematics_device(owner_actor,assign_command||jsonb_build_object('vehicleId',other_vehicle));
 if result->>'vehicleId' is distinct from other_vehicle::text then raise exception 'TERMINAL_REASSIGN_FAILED';end if;
 if not exists(select from public.telematics_positions p where p.assignment_id=assignment and p.event_key='305:normal-report') then raise exception 'TRACKING_EVIDENCE_REMOVED';end if;
 if has_function_privilege('authenticated','public.gps_assignment_in_active_tracking(uuid,uuid)','execute')
  or has_function_privilege('anon','public.guard_active_tracking_gps()','execute')
  or has_function_privilege('service_role','public.gps_tracking_privacy_closure(public.telematics_devices)','execute') then raise exception 'GPS_GUARD_EXPOSED';end if;
end $test$;
rollback;
