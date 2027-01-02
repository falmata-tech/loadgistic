-- FEAT-CON-001. Rollback-only application flow for a real registered device.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.check_phone(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is not true then raise exception '412: %',reason;end if;end $$;
create function pg_temp.phone_denied(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '412: expected denial %',expected;
end $$;

do $test$
#variable_conflict use_variable
declare
 admin_actor uuid;driver uuid:=gen_random_uuid();buyer uuid:=gen_random_uuid();provider uuid:=gen_random_uuid();
 actor uuid;vehicle uuid;workspace uuid;membership bigint;partner uuid;authority_source uuid;areas text[];
 auth_id uuid:=gen_random_uuid();phone uuid:=gen_random_uuid();secret text:=encode(gen_random_bytes(32),'hex');
 capability text:=encode(gen_random_bytes(32),'hex');session_key uuid;shipment uuid;
 binding jsonb;proof jsonb;report_cmd jsonb;result jsonb;permission jsonb;tx jsonb;gps jsonb;
 offer jsonb;reply jsonb;offer_id uuid;stamp timestamptz;first_fix timestamptz;role_name text;
begin
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.check_phone(not has_table_privilege(role_name,'loadgistic_tracking.shift_phone_permissions','SELECT,INSERT,UPDATE,DELETE')
    and not has_function_privilege(role_name,'loadgistic_tracking.shift_phone(uuid,timestamptz)','EXECUTE')
    and not has_function_privilege(role_name,'loadgistic_tracking.shift_phone_permission(uuid,timestamptz)','EXECUTE')
    and has_function_privilege(role_name,'public.agreement_phone_consent(uuid,uuid,jsonb)','EXECUTE')=(role_name='service_role'),'privileges');
 end loop;
 select id into strict admin_actor from profiles where role='ADMIN' and active order by id limit 1;
 foreach actor in array array[driver,buyer] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(actor,actor||'@example.invalid',now(),now());
 end loop;
 update profiles set role='DRIVER',active=true,drives_truck=true where id=driver;
 update profiles set role='SHIPPER',active=true,first_name='Synthetic' where id=buyer;
 insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,driver,'Synthetic phone operator','phone412-'||driver,'OWNER_OPERATOR');
 foreach actor in array array[driver,buyer] loop perform accept_content_policy(actor,'2026-10-09');end loop;
 vehicle:=(create_provider_vehicle(driver,'{"make":"Test","model":"Van","plate":"DUTY-412","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(driver,jsonb_build_object('driver_user_id',driver,'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',true));
 insert into company_pages(provider_profile_id,published,account_name) values(provider,true,'Synthetic phone operator');
 perform set_provider_vehicle_publication(driver,vehicle,'LIVE');
 authority_source:=submit_managed_verification(driver,jsonb_build_object(
  'subject_type','VEHICLE','subject_id',vehicle,'verification_type','VEHICLE_OWNERSHIP',
  'document_name','Synthetic vehicle title','original_name','title.pdf','mime_type','application/pdf',
  'storage_path','supabase://verification/verification/phone-title-'||vehicle||'.pdf'));
 perform review_managed_verification(admin_actor,authority_source,'APPROVED','Synthetic dispatch testing ownership evidence.');
 perform confirm_provider_vehicle_authority(admin_actor,authority_source,jsonb_build_object(
  'fact_kind','OWNERSHIP','review_note','Confirmed the synthetic provider owns the test vehicle.',
  'context_revision',managed_provider_authority_review_context(admin_actor,array[authority_source])->0->>'contextRevision'));
 workspace:=(business_workspace_create(buyer,jsonb_build_object('name','Phone team','handle','phone-'||left(buyer::text,12),'kind','BROKER'))->>'id')::uuid;
 perform public.review_managed_verification(admin_actor,
  public.submit_managed_verification(buyer,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/phone-'||workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');
 partner:=(request_account_connection(buyer,'PROVIDER_PROFILE',provider)->>'id')::uuid;
 perform decide_account_connection(driver,partner,'ACCEPT');
 perform grant_account_capacity_access(driver,partner,vehicle);
 select revision into strict membership from business_workspace_members where workspace_id=workspace and user_id=buyer;
 stamp:=clock_timestamp();
 gps:=jsonb_build_object('source','PHONE','schedule','DAILY','minutes',30,
  'start',to_char((stamp-interval '1 hour') at time zone 'Africa/Addis_Ababa','HH24:MI'),
  'end',to_char((stamp+interval '4 hours') at time zone 'Africa/Addis_Ababa','HH24:MI'));
 offer:=jsonb_build_object('action','PROPOSE','vehicleId',vehicle,'days',7,'gps',gps);

 -- Registration alone and another user's consent are insufficient.
 perform pg_temp.phone_denied(format('select agreement_phone_consent(%L,%L,''{}'')',buyer,vehicle),'FORBIDDEN');
 insert into auth.sessions(id,user_id,created_at,updated_at) values(auth_id,driver,clock_timestamp(),clock_timestamp());
 binding:=register_phone_location_installation(driver,phone,secret,vehicle,false,auth_id);
 permission:=agreement_phone_consent(driver,vehicle,'{}');
 perform pg_temp.check_phone(permission@>'{"available":false,"enabled":false}','enrollment is not consent');
 perform pg_temp.phone_denied(format('select agreement_phone_consent(%L,%L,%L)',driver,vehicle,
  jsonb_build_object('enabled',true,'revision',permission->>'revision')),'AGREEMENT_GPS_REQUIRED');
 proof:=jsonb_build_object('installation_id',phone,'secret_digest',secret,'binding_id',binding->>'bindingId','revision',binding->>'revision',
   'report_id',gen_random_uuid(),'observed_at',clock_timestamp());
 report_cmd:=jsonb_build_object('vehicle_id',vehicle,'approximate_lat',9,'approximate_lng',38.7,'location_precision_km',10);
 perform refresh_provider_capacity_location(driver,report_cmd||jsonb_build_object('phone_installation',proof));
 permission:=agreement_phone_consent(driver,vehicle,'{}');
 perform pg_temp.check_phone(permission@>'{"available":true,"enabled":false}','ready still requires manual opt-in');
 perform pg_temp.phone_denied(format('select manage_vehicle_agreements_v2(%L,%L,%L,%L,1,%L,true)',buyer,workspace,membership,partner,offer),'AGREEMENT_GPS_REQUIRED');
 tx:=jsonb_build_object('enabled',true,'revision',permission->>'revision');
 permission:=agreement_phone_consent(driver,vehicle,tx);
 perform pg_temp.check_phone(permission@>'{"enabled":true}','driver consent saved');
 perform pg_temp.phone_denied(format('select agreement_phone_consent(%L,%L,%L)',driver,vehicle,tx),'AGREEMENT_CONFLICT');
 perform pg_temp.phone_denied(format('select manage_vehicle_agreements_v2(%L,%L,%L,%L,1,%L,false)',buyer,workspace,membership,partner,offer),'AGREEMENT_GPS_DISABLED');
 perform pg_temp.phone_denied(format('select manage_vehicle_agreements_v2(%L,%L,%L,%L,1,%L,true)',buyer,workspace,membership,partner,
  offer||jsonb_build_object('gps',gps-'source')),'AGREEMENT_GPS_REQUIRED');
 perform pg_temp.phone_denied(format('select manage_vehicle_agreements_v2(%L,%L,%L,%L,1,%L,true)',buyer,workspace,membership,partner,
  offer||jsonb_build_object('gps',gps||'{"source":"MANUAL"}')),'DIRECTORY_INVALID_INPUT');
 result:=manage_vehicle_agreements_v2(buyer,workspace,membership,partner,1,offer,true);
 perform pg_temp.check_phone(result#>>'{items,0,phoneReady}'='true' and result#>>'{items,0,gpsReady}'='false'
    and result#>'{items,0,agreement,gps}'=gps,'source-specific readiness');
 reply:=jsonb_build_object('action','ACCEPT','agreementId',result#>>'{items,0,agreement,id}','gps',gps);
 perform pg_temp.phone_denied(format('select manage_vehicle_agreements_v2(%L,null,null,%L,1,%L,true)',driver,partner,
  reply||jsonb_build_object('gps',gps-'source')),'AGREEMENT_CONFLICT');
 permission:=agreement_phone_consent(driver,vehicle,jsonb_build_object('enabled',false,'revision',permission->>'revision'));
 permission:=agreement_phone_consent(driver,vehicle,jsonb_build_object('enabled',true,'revision',permission->>'revision'));
 perform pg_temp.phone_denied(format('select manage_vehicle_agreements_v2(%L,null,null,%L,1,%L,true)',driver,partner,reply),'AGREEMENT_GPS_REQUIRED');
 perform manage_vehicle_agreements_v2(driver,null,null,partner,1,(reply-'gps')||'{"action":"DECLINE"}',true);
 result:=manage_vehicle_agreements_v2(buyer,workspace,membership,partner,1,offer,true);
 offer_id:=(result#>>'{items,0,agreement,id}')::uuid;
 reply:=jsonb_build_object('action','ACCEPT','agreementId',offer_id,'gps',gps);
 result:=manage_vehicle_agreements_v2(driver,null,null,partner,1,reply,true);
 perform pg_temp.check_phone(result#>'{items,0,agreement,gps}'=gps and result#>>'{items,0,agreement,gpsStatus}'='SCHEDULED','unrelated prior fix excluded');

 -- A normal refresh reuses the same registration, and consent. Simulated
 -- reports and successful native updates outside work hours do not count.
 result:=register_phone_location_installation(driver,phone,secret,vehicle,false,auth_id);
 perform pg_temp.check_phone(result->>'bindingId'=binding->>'bindingId' and permission=agreement_phone_consent(driver,vehicle,'{}'),'normal renewal');
 begin
  update loadgistic_tracking.vehicle_agreements set shift_start_eat=((stamp+interval '2 hours') at time zone 'Africa/Addis_Ababa')::time where id=offer_id;
  proof:=proof||jsonb_build_object('report_id',gen_random_uuid(),'observed_at',clock_timestamp());
  perform refresh_provider_capacity_location(driver,report_cmd||jsonb_build_object('phone_installation',proof));
  perform pg_temp.check_phone(not exists(select from phone_location_report_receipts where binding_id=(binding->>'bindingId')::uuid and work_shift_fix),'off-hours excluded');
  raise exception using errcode='ZX412',message='restore shift';
 exception when sqlstate 'ZX412' then null; end;
 begin
  proof:=proof||jsonb_build_object('report_id',gen_random_uuid(),'observed_at',clock_timestamp());
  perform authorize_phone_location_report(driver,vehicle,proof);
  update vehicle_driver_locations set demo_epoch=1,observed_at=(proof->>'observed_at')::timestamptz,updated_at=(proof->>'observed_at')::timestamptz where vehicle_id=vehicle;
  perform pg_temp.check_phone(not exists(select from phone_location_report_receipts where binding_id=(binding->>'bindingId')::uuid and work_shift_fix),'synthetic fix and receipt alone excluded');
  raise exception using errcode='ZX412',message='restore phone';
 exception when sqlstate 'ZX412' then null; end;
 first_fix:=clock_timestamp();
 proof:=proof||jsonb_build_object('report_id',gen_random_uuid(),'observed_at',first_fix);
 perform refresh_provider_capacity_location(driver,report_cmd||jsonb_build_object('phone_installation',proof));
 perform pg_temp.check_phone(exists(select from phone_location_report_receipts where report_id=(proof->>'report_id')::uuid and work_shift_fix),'foreground report committed');
 perform pg_temp.check_phone(manage_vehicle_agreements_v2(buyer,workspace,membership,partner,1,'{}',true)#>>'{items,0,agreement,gpsStatus}'='REPORTING','foreground report visible');
 perform pg_temp.phone_denied(format('select refresh_provider_capacity_location(%L,%L)',driver,report_cmd||jsonb_build_object('phone_installation',proof||
  jsonb_build_object('report_id',gen_random_uuid(),'observed_at',first_fix-interval '4 minutes'))),'INVALID_PHONE_LOCATION');

 -- The normal delegated shipment lease also writes a verified receipt.
 select array_agg(id order by id) into areas from(select id from place_catalog where latitude is not null and longitude is not null order by id limit 2)c;
 tx:=jsonb_build_object('workspaceId',workspace,'clientRequestId',gen_random_uuid(),'cargoDescription','Phone shipping',
  'pickupDate',current_date,'deliveryDate',current_date+1,'route',jsonb_build_array(
   jsonb_build_object('placeRef',areas[1]),jsonb_build_object('placeRef',areas[2])));
 result:=create_tracking_session(buyer,tx);
 session_key:=(result->>'id')::uuid;
 result:=manage_tracking_request(buyer,session_key,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',driver,'revision',result->'revision'));
 result:=accept_tracking_request(driver,session_key,(result->>'revision')::bigint,'{"trackingMode":"LOCATION_AND_STATUS"}');
 shipment:=(result->>'shipmentId')::uuid;
 perform issue_registered_tracking_device_lease(driver,shipment,phone,secret,capability,10);
 stamp:=clock_timestamp();
 tx:=jsonb_build_object('lat',9.02,'lng',38.71,'area','Around current device area','precision_km',10,'source','DEVICE_OBSCURED','observed_at',stamp,'report_id',gen_random_uuid());
 result:=report_tracking_device_location(capability,tx);
 perform pg_temp.check_phone(result->>'recorded'='true' and exists(select from phone_location_report_receipts where report_id=(tx->>'report_id')::uuid and work_shift_fix),'background report committed');
 perform pg_temp.check_phone(agreement_phone_consent(driver,vehicle,'{}')->>'enabled'='true','normal phone reports preserve consent');

 -- Move the service clock in isolated scenarios. Neither a replacement
 -- phone nor a reassigned driver can complete or restart the prior agreement.
 begin
  perform register_phone_location_installation(driver,gen_random_uuid(),encode(gen_random_bytes(32),'hex'),vehicle,true,auth_id);
  perform pg_temp.check_phone(not exists(select from loadgistic_tracking.vehicle_agreements a cross join lateral loadgistic_tracking.gps_shift(a,clock_timestamp()) w where a.id=offer_id),'new phone excluded');
  raise exception using errcode='ZX412',message='restore binding';
 exception when sqlstate 'ZX412' then null; end;
 begin
  update driver_vehicle_assignments set active=false where driver_user_id=driver and vehicle_id=vehicle;
  perform pg_temp.check_phone(not exists(select from loadgistic_tracking.vehicle_agreements a cross join lateral loadgistic_tracking.gps_shift(a,clock_timestamp()) w where a.id=offer_id),'driver change stops checks');
  raise exception using errcode='ZX412',message='restore driver';
 exception when sqlstate 'ZX412' then null; end;
 begin
  insert into telematics_location_sources(vehicle_id,source,precision_km,selected_by) values(vehicle,'GPS',10,driver)
   on conflict(vehicle_id) do update set source='GPS',selected_at=clock_timestamp();
  perform pg_temp.check_phone(not exists(select from loadgistic_tracking.vehicle_agreements a cross join lateral loadgistic_tracking.gps_shift(a,clock_timestamp()) w where a.id=offer_id),'source change stops checks');
  raise exception using errcode='ZX412',message='restore source';
 exception when sqlstate 'ZX412' then null; end;
 begin
  update phone_location_report_receipts set created_at=stamp+interval '32 minutes 1 second',observed_at=stamp+interval '32 minutes'
   where report_id=(tx->>'report_id')::uuid;
  perform evaluate_agreement_continuity(stamp+interval '33 minutes',100);
  perform pg_temp.check_phone((select count(*)=1 and bool_and(recovered_at=stamp+interval '32 minutes') from loadgistic_tracking.agreement_gps_cases where agreement_id=offer_id),'brief missed deadline retained after recovery');
  raise exception using errcode='ZX412',message='restore time';
 exception when sqlstate 'ZX412' then null; end;
 perform evaluate_agreement_continuity(stamp+interval '29 minutes',100);
 perform pg_temp.check_phone(not exists(select from loadgistic_tracking.agreement_gps_cases where agreement_id=offer_id),'not due');
 perform evaluate_agreement_continuity(stamp+interval '31 minutes',100);
 result:=manage_vehicle_agreements_v2(buyer,workspace,membership,partner,1,'{}',true);
 perform pg_temp.check_phone(result#>>'{items,0,agreement,gpsStatus}'='REVIEW'
  and (result#>>'{items,0,agreement,gpsCase,deadline}')::timestamptz=stamp+interval '30 minutes'
  and result::text!~*'latitude|longitude|bindingId|installationId|driverId|assignmentId|authSession','no location or device leakage');
 -- Release remains available after loss of freshness. No future consent
 -- or report can revive monitoring for this particular agreement.
 update vehicle_driver_locations set observed_at=null,phone_binding_id=null where vehicle_id=vehicle;
 permission:=agreement_phone_consent(driver,vehicle,'{}');
 perform pg_temp.check_phone(permission@>'{"available":false,"enabled":true}' and permission->>'revision' is not null,'offline opt-out available');
 permission:=agreement_phone_consent(driver,vehicle,jsonb_build_object('enabled',false,'revision',permission->>'revision'));
 perform pg_temp.check_phone(permission->>'enabled'='false' and not exists(select from loadgistic_tracking.vehicle_agreements a cross join lateral loadgistic_tracking.gps_shift(a,clock_timestamp()) w where a.id=offer_id),'privacy revocation');
 proof:=proof||jsonb_build_object('report_id',gen_random_uuid(),'observed_at',clock_timestamp());
 perform refresh_provider_capacity_location(driver,report_cmd||jsonb_build_object('phone_installation',proof));
 perform pg_temp.check_phone(not exists(select from phone_location_report_receipts where report_id=(proof->>'report_id')::uuid and work_shift_fix),'post-revocation report ignored');
 perform agreement_phone_consent(driver,vehicle,jsonb_build_object('enabled',true,'revision',permission->>'revision'));
 perform evaluate_agreement_continuity(stamp+interval '125 minutes',100);
 result:=manage_vehicle_agreements_v2(buyer,workspace,membership,partner,1,'{}',true);
 perform pg_temp.check_phone((select count(*)=1 and bool_and(tracking_ended_at is not null and recovered_at is null) from loadgistic_tracking.agreement_gps_cases where agreement_id=offer_id)
  and result#>>'{items,0,agreement,gpsStatus}'='STOPPED' and result#>>'{items,0,agreement,status}'='ACTIVE','only reporting stopped and prior incident retained');
end $test$;
rollback;
