-- FEAT-CON-001. Rollback-only application flow for agreed hardware shifts.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.assert417(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is not true then raise exception '417: %',reason;end if;end $$;
create function pg_temp.denied417(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '417: expected denial %',expected;
end $$;

do $test$
#variable_conflict use_variable
declare
 admin_actor uuid;driver uuid:=gen_random_uuid();buyer uuid:=gen_random_uuid();provider uuid:=gen_random_uuid();
 actor uuid;vehicle uuid;workspace uuid;membership bigint;partner uuid;authority_source uuid;
 gateway uuid:=gen_random_uuid();device uuid;assignment uuid;offer_id uuid;request_id uuid;role_name text;
 imei text:='417'||lpad((floor(random()*999999999999)::bigint)::text,12,'0');
 token text:=encode(gen_random_bytes(32),'hex');
 stamp timestamptz;first_fix timestamptz;
 friday timestamptz:=((date_trunc('week',now() at time zone 'Africa/Addis_Ababa')+interval '11 days 22 hours') at time zone 'Africa/Addis_Ababa');
 result jsonb;gps jsonb;offer jsonb;reply jsonb;pair jsonb;source_cmd jsonb;
begin
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.assert417(not has_function_privilege(role_name,'loadgistic_tracking.shift_blocks_gps_command(uuid,uuid)','EXECUTE')
    and not has_function_privilege(role_name,'loadgistic_tracking.guard_work_shift_vehicle()','EXECUTE')
    and not has_function_privilege(role_name,'loadgistic_tracking.guard_work_hours_gps()','EXECUTE'),'internal routines stay private');
 end loop;
 select id into strict admin_actor from profiles where role='ADMIN' and active order by id limit 1;
 foreach actor in array array[driver,buyer] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(actor,actor||'@example.invalid',now(),now());
 end loop;
 update profiles set role='DRIVER',active=true,drives_truck=true where id=driver;
 update profiles set role='SHIPPER',active=true,first_name='Synthetic' where id=buyer;
 insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,driver,'Synthetic shift operator','shift417-'||driver,'OWNER_OPERATOR');
 foreach actor in array array[driver,buyer] loop perform accept_content_policy(actor,'2026-10-09');end loop;
 vehicle:=(create_provider_vehicle(driver,'{"make":"Test","model":"Van","plate":"DUTY-417","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(driver,jsonb_build_object('driver_user_id',driver,'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',true));
 insert into company_pages(provider_profile_id,published,account_name) values(provider,true,'Synthetic shift operator');
 perform set_provider_vehicle_publication(driver,vehicle,'LIVE');
 authority_source:=submit_managed_verification(driver,jsonb_build_object(
  'subject_type','VEHICLE','subject_id',vehicle,'verification_type','VEHICLE_OWNERSHIP',
  'document_name','Synthetic vehicle title','original_name','title.pdf','mime_type','application/pdf',
  'storage_path','supabase://verification/verification/shift-title-'||vehicle||'.pdf'));
 perform review_managed_verification(admin_actor,authority_source,'APPROVED','Synthetic dispatch testing ownership evidence.');
 perform confirm_provider_vehicle_authority(admin_actor,authority_source,jsonb_build_object(
  'fact_kind','OWNERSHIP','review_note','Confirmed the synthetic provider owns the test vehicle.',
  'context_revision',managed_provider_authority_review_context(admin_actor,array[authority_source])->0->>'contextRevision'));
 workspace:=(business_workspace_create(buyer,jsonb_build_object('name','Shift team','handle','shift-'||left(buyer::text,12),'kind','BROKER'))->>'id')::uuid;
 perform public.review_managed_verification(admin_actor,
  public.submit_managed_verification(buyer,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/shift-'||workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');
 partner:=(request_account_connection(buyer,'PROVIDER_PROFILE',provider)->>'id')::uuid;
 perform decide_account_connection(driver,partner,'ACCEPT');
 perform grant_account_capacity_access(driver,partner,vehicle);
 select revision into strict membership from business_workspace_members where workspace_id=workspace and user_id=buyer;
 perform register_telematics_gateway(admin_actor,gateway,'Hardware fixture',token,false);
 result:=provision_telematics_device(admin_actor,jsonb_build_object('gatewayId',gateway,'gatewayDeviceId',417,'imei',imei,'protocol','gt06',
   'protocolDeviceId',imei,'ownerProviderProfileId',provider,'label','Rollback test hardware','synthetic',false,'modelProfile','UNVERIFIED'));
 device:=(result->>'id')::uuid;
 result:=assign_telematics_device(driver,jsonb_build_object('deviceId',device,'vehicleId',vehicle,'expectedRevision',result->>'revision'));
 select id into strict assignment from telematics_device_assignments where device_id=device and ended_at is null;
 perform select_telematics_location_source(driver,jsonb_build_object('vehicleId',vehicle,'source','GPS','precisionKm',10,'expectedRevision','1970-01-01T00:00:00Z'));
 stamp:=clock_timestamp();
 gps:=jsonb_build_object('schedule','DAILY','minutes',30,
  'start',to_char((stamp-interval '1 hour') at time zone 'Africa/Addis_Ababa','HH24:MI'),
  'end',to_char((stamp+interval '4 hours') at time zone 'Africa/Addis_Ababa','HH24:MI'));
 offer:=jsonb_build_object('action','PROPOSE','vehicleId',vehicle,'days',7,'gps',gps);

 pair:=jsonb_build_object('deviceId',device,'expectedRevision',result->>'revision');
 select jsonb_build_object('vehicleId',vehicle,'source','MOBILE','precisionKm',10,'expectedRevision',revision)
 into strict source_cmd from telematics_location_sources where vehicle_id=vehicle;
 result:=manage_vehicle_agreements_v2(buyer,workspace,membership,partner,1,offer,true);
 offer_id:=(result#>>'{items,0,agreement,id}')::uuid;
 reply:=jsonb_build_object('action','ACCEPT','agreementId',offer_id,'gps',gps);
 perform pg_temp.assert417(not loadgistic_tracking.shift_blocks_gps_command(assignment,vehicle),'proposal alone never locks hardware');
 begin
  result:=select_telematics_location_source(driver,source_cmd);
  perform select_telematics_location_source(driver,source_cmd||jsonb_build_object('source','GPS','expectedRevision',result->>'revision'));
  perform pg_temp.denied417(format('select manage_vehicle_agreements_v2(%L,null,null,%L,1,%L,true)',driver,partner,reply),'AGREEMENT_GPS_REQUIRED');
  raise exception 'restore pending offer' using errcode='ZX417';
 exception when sqlstate 'ZX417' then null;end;

 -- The registered hardware profile does not expose control commands to users.
 -- Exercise the lower-level queue directly, including a job queued pre-shift.
 insert into telematics_commands(device_id,owner_user_id,assignment_id,vehicle_id,idempotency_key,command,state,expires_at)
 values(device,driver,assignment,vehicle,gen_random_uuid(),'REBOOT','REQUESTED',stamp+interval '1 hour');
 result:=manage_vehicle_agreements_v2(driver,null,null,partner,1,reply,true);
 stamp:=clock_timestamp();
 perform pg_temp.assert417(result#>>'{items,0,agreement,status}'='ACTIVE'
  and loadgistic_tracking.shift_blocks_gps_command(assignment,vehicle)
  and not loadgistic_tracking.shift_blocks_gps_command(gen_random_uuid(),vehicle),'only the agreed hardware epoch is locked');
 result:=claim_telematics_commands(token);
 perform pg_temp.assert417(result='[]'::jsonb and exists(
   select from telematics_commands where device_id=device and state='FAILED' and failure_code='AGREEMENT_GPS_LOCKED'),
  'gateway must not dispatch a reboot queued before the shift');
 perform pg_temp.denied417(format($cmd$
  insert into telematics_commands(device_id,owner_user_id,assignment_id,vehicle_id,idempotency_key,command,interval_seconds,state,expires_at)
  values(%L,%L,%L,%L,gen_random_uuid(),'REPORT_INTERVAL',3600,'REQUESTED',clock_timestamp()+interval '1 hour')$cmd$,
  device,driver,assignment,vehicle),'AGREEMENT_GPS_LOCKED');
 perform pg_temp.denied417(format('select assign_telematics_device(%L,%L)',driver,pair),'AGREEMENT_GPS_LOCKED');
 perform pg_temp.denied417(format('select select_telematics_location_source(%L,%L)',driver,source_cmd),'AGREEMENT_GPS_LOCKED');
 perform pg_temp.denied417(format('update telematics_devices set synthetic=true where id=%L',device),'AGREEMENT_GPS_LOCKED');
 perform pg_temp.denied417(format('update telematics_devices set active=false where id=%L',device),'AGREEMENT_GPS_LOCKED');
 perform pg_temp.denied417(format('update telematics_devices set gateway_device_id=418 where id=%L',device),'AGREEMENT_GPS_LOCKED');
 perform pg_temp.denied417(format('delete from telematics_devices where id=%L',device),'AGREEMENT_GPS_LOCKED');
 perform pg_temp.denied417(format('delete from telematics_location_sources where vehicle_id=%L',vehicle),'AGREEMENT_GPS_LOCKED');
 perform pg_temp.denied417(format('delete from telematics_device_assignments where id=%L',assignment),'AGREEMENT_GPS_LOCKED');
 perform pg_temp.denied417(format('update telematics_device_assignments set vehicle_id=gen_random_uuid() where id=%L',assignment),'AGREEMENT_GPS_LOCKED');
 perform assign_telematics_device(driver,pair||jsonb_build_object('vehicleId',vehicle));
 perform pg_temp.assert417(loadgistic_tracking.real_gps_assignment(vehicle)=assignment,'reselecting the same device preserves its epoch');
 begin
  perform select_telematics_location_source(driver,source_cmd||'{"source":"GPS","precisionKm":5}');
  perform pg_temp.assert417(loadgistic_tracking.shift_blocks_gps_command(assignment,vehicle),'accuracy is an independent privacy choice');
  raise exception 'restore accuracy' using errcode='ZX417';
 exception when sqlstate 'ZX417' then null;end;

 -- Use a Friday-to-Saturday overnight window in EAT. No check starts
 -- Saturday night. Monday morning does not belong to a weekday shift.
 begin
  update loadgistic_tracking.vehicle_agreements set work_schedule='WEEKDAYS',shift_start_eat='22:00',shift_end_eat='06:00',
   accepted_at=friday+interval '15 minutes',expires_at=friday+interval '6 days' where id=offer_id;
  perform pg_temp.assert417((select count(*)=0 from loadgistic_tracking.vehicle_agreements a
   cross join (values(interval '0',false),(interval '15 minutes',true),(interval '7 hours 59 minutes',true),
    (interval '8 hours',false),(interval '24 hours',false),(interval '52 hours',false),
    (interval '72 hours',true),(interval '6 days',false)) t(elapsed,expected)
   where a.id=offer_id and exists(select from loadgistic_tracking.gps_shift(a,friday+t.elapsed))<>t.expected),'EAT weekday boundaries and expiry');
  raise exception 'restore shift' using errcode='ZX417';
 exception when sqlstate 'ZX417' then null;end;

 -- A power alert with a real valid fix counts as a fix. A tamper alert
 -- without one and simulated packets are neither reports nor proof of fault.
 first_fix:=stamp+interval '1 minute';
 insert into telematics_positions(gateway_id,event_key,payload_digest,device_id,assignment_id,vehicle_id,
  observed_at,received_at,valid,latitude,longitude,speed_kph,synthetic_transport,attributes)
 values(gateway,'417:power',repeat('a',64),device,assignment,vehicle,first_fix,first_fix,true,9,38,0,'PROTOCOL','{"alarm":"powerCut"}'),
  (gateway,'417:invalid',repeat('b',64),device,assignment,vehicle,stamp+interval '15 minutes',stamp+interval '15 minutes',false,9,38,0,'PROTOCOL','{"alarm":"tampering"}'),
  (gateway,'417:simulated',repeat('c',64),device,assignment,vehicle,stamp+interval '25 minutes',stamp+interval '25 minutes',true,9,38,0,'NETLIFY_DEMO','{}');
 perform evaluate_agreement_continuity(stamp+interval '30 minutes',100);
 perform pg_temp.assert417(not exists(select from loadgistic_tracking.agreement_gps_cases where agreement_id=offer_id),'no premature gap after a power warning');
 perform evaluate_agreement_continuity(stamp+interval '32 minutes',100);
 perform evaluate_agreement_continuity(stamp+interval '33 minutes',100);
 perform pg_temp.assert417((select count(*)=1 and bool_and(review_state='RECORDED' and requested_by is null
   and gap_started_at=first_fix and deadline_at=first_fix+interval '30 minutes')
  from loadgistic_tracking.agreement_gps_cases where agreement_id=offer_id),'one recorded deadline, no automatic escalation');
 result:=manage_vehicle_agreements_v2(buyer,workspace,membership,partner,1,'{}',true);
 perform pg_temp.assert417(result#>>'{items,0,agreement,gpsCase,state}'='RECORDED'
  and result#>>'{items,0,agreement,status}'='ACTIVE' and result::text!~*'latitude|longitude|alarm|powerCut|tampering|assignmentId|deviceId',
  'an interruption does not change dispatch, reveal hardware telemetry or automatically open a review');

 -- Revoke the grant, deactivate through the audited privacy flow, or end
 -- the agreement explicitly. Each path must release only its own shift.
 begin
  update account_capacity_grants set revoked_at=clock_timestamp(),revoked_by=driver where connection_id=partner;
  perform pg_temp.assert417(not loadgistic_tracking.shift_blocks_gps_command(assignment,vehicle),'revocation releases the shift');
  perform assign_telematics_device(driver,pair);
  raise exception 'restore grant' using errcode='ZX417';
 exception when sqlstate 'ZX417' then null;end;
 begin
  perform pg_temp.denied417(format('select deactivate_own_account(%L,%L)',driver,'DEACTIVATE'),'ACCOUNT_HAS_ACTIVE_WORK');
  request_id:=(request_account_deletion(driver)->>'id')::uuid;
  perform pg_temp.denied417(format('select set_vehicle_lifecycle(%L,%L,false,%L)',driver,vehicle,'Retiring a vehicle'),'AGREEMENT_GPS_LOCKED');
  perform pg_temp.denied417(format('update vehicles set provider_profile_id=gen_random_uuid() where id=%L',vehicle),'AGREEMENT_GPS_LOCKED');
  result:=prepare_account_erasure(admin_actor,request_id);
  perform pg_temp.assert417(result->>'status'='ERASING' and not loadgistic_tracking.shift_blocks_gps_command(assignment,vehicle)
    and exists(select from telematics_devices where id=device and not active),'approved erasure closes the shift');
  raise exception 'restore account' using errcode='ZX417';
 exception when sqlstate 'ZX417' then null;end;
 begin
  update loadgistic_tracking.vehicle_agreements set shift_start_eat=((stamp+interval '1 hour') at time zone 'Africa/Addis_Ababa')::time
   where id=offer_id;
  perform set_vehicle_lifecycle(driver,vehicle,false,'Retiring the vehicle before closing an account.');
  perform pg_temp.assert417(exists(select from loadgistic_tracking.vehicle_agreements a where a.id=offer_id
   and a.hardware_stopped_at is not null and a.closed_at is null),'off-hours retirement stops the hardware terms only');
  perform deactivate_own_account(driver,'DEACTIVATE');
  perform pg_temp.assert417(not loadgistic_tracking.shift_blocks_gps_command(assignment,vehicle)
    and exists(select from telematics_devices where id=device and not active),'privacy closure remains available');
  raise exception 'restore account' using errcode='ZX417';
 exception when sqlstate 'ZX417' then null;end;
 begin
  update loadgistic_tracking.vehicle_agreements set shift_start_eat=((stamp+interval '1 hour') at time zone 'Africa/Addis_Ababa')::time
   where id=offer_id;
  perform pg_temp.assert417(not loadgistic_tracking.shift_blocks_gps_command(assignment,vehicle),'no off-hours lock');
  result:=select_telematics_location_source(driver,source_cmd);
  perform select_telematics_location_source(driver,source_cmd||jsonb_build_object('source','GPS','expectedRevision',result->>'revision'));
  result:=manage_vehicle_agreements_v2(buyer,workspace,membership,partner,1,'{}',true);
  perform pg_temp.assert417(result#>>'{items,0,agreement,status}'='ACTIVE' and result#>>'{items,0,agreement,gpsStatus}'='STOPPED'
   and result#>>'{items,0,gpsReady}'='false' and
   manage_vehicle_agreements_v2(driver,null,null,partner,1,'{}',true)#>>'{items,0,agreement,gpsStatus}'='STOPPED',
   'both parties see reporting stopped, no consent inherited after switching back');
  perform evaluate_agreement_continuity(stamp+interval '2 hours',100);
  perform pg_temp.assert417((select count(*)=1 and bool_and(tracking_ended_at is not null and recovered_at is null)
   from loadgistic_tracking.agreement_gps_cases where agreement_id=offer_id),'stopped monitoring retains prior gap without new checks');
  raise exception 'restore agreement' using errcode='ZX417';
 exception when sqlstate 'ZX417' then null;end;
 perform manage_vehicle_agreements_v2(buyer,workspace,membership,partner,1,jsonb_build_object('action','END','agreementId',offer_id),false);
 perform assign_telematics_device(driver,pair);
 perform pg_temp.assert417(not exists(select from telematics_device_assignments where id=assignment and ended_at is null)
   and not loadgistic_tracking.shift_blocks_gps_command(assignment,vehicle),'either party may end work hours before unpairing');
end $test$;
rollback;
