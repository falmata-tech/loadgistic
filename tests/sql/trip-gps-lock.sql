-- FEAT-TRK-001. A scoped rollback, including synthetic command admission
-- and dispatch, separate shipments and real owner/driver/staff actions.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.assert416(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is not true then raise exception '416: %',reason;end if;end $$;
create function pg_temp.denied416(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '416: expected rejection %',expected;
end $$;
do $test$
declare
 staff uuid;manager uuid:=gen_random_uuid();driver uuid:=gen_random_uuid();other_driver uuid:=gen_random_uuid();
 owner_id uuid:=gen_random_uuid();org uuid:=gen_random_uuid();actor uuid;
 vehicle uuid;other_vehicle uuid;device uuid;assignment uuid;gateway uuid:=gen_random_uuid();
 first_load uuid:=gen_random_uuid();second_load uuid:=gen_random_uuid();status_only uuid:=gen_random_uuid();
 load_id uuid;sess uuid;city_ids text[];request jsonb;result jsonb;change jsonb;pair jsonb;card jsonb;
 code text;command_name text;command jsonb;role_name text;
 source_time timestamptz;source_revision timestamptz;
 imei text:='416'||lpad(floor(random()*999999999999)::bigint::text,12,'0');
 token text:=encode(gen_random_bytes(32),'hex');
begin
 select id into strict staff from profiles where role='ADMIN' and active order by id limit 1;
 foreach actor in array array[manager,driver,other_driver,owner_id] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_app_meta_data,raw_user_meta_data)
   values(actor,case when actor=manager then 'falmatad97+gps-trip-'||manager||'@gmail.com' else actor||'@example.invalid' end,
    now(),now(),'{"fixture_source":"loadgistic"}',case when actor=manager then '{"fixture_key":"user-transporter"}'::jsonb else '{}'::jsonb end);
  update profiles set role=(case when actor=manager then 'TRANSPORTER' when actor=owner_id then 'SHIPPER' else 'DRIVER' end)::user_role,
   active=true where id=actor;
  perform accept_content_policy(actor,'2026-10-09');
 end loop;
 insert into organizations(id,name,handle,type) values(org,'Trip GPS test','trip-gps-'||manager,'TRANSPORT_COMPANY');
 insert into organization_members(user_id,organization_id,membership_role)
  values(manager,org,'OWNER'),(driver,org,'DRIVER'),(other_driver,org,'DRIVER');
 insert into drivers(user_id,organization_id,name,active) values(driver,org,'First driver',true),(other_driver,org,'Next driver',true);
 vehicle:=(create_provider_vehicle(manager,'{"make":"Test","model":"Van","plate":"TRIP-416","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 other_vehicle:=(create_provider_vehicle(manager,'{"make":"Test","model":"Van","plate":"TRIP-416-B","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(manager,jsonb_build_object('driver_user_id',driver,'vehicle_id',vehicle,
    'can_manage_tracking',true,'can_manage_capacity',true));
 perform update_fleet_driver_access(manager,jsonb_build_object('driver_user_id',other_driver,'vehicle_id',other_vehicle,
    'can_manage_tracking',true,'can_manage_capacity',true));
 perform register_telematics_gateway(staff,gateway,'Trip hardware test',encode(gen_random_bytes(32),'hex'),false);
 result:=provision_telematics_device(staff,jsonb_build_object('gatewayId',gateway,'gatewayDeviceId',416,
  'imei',imei,'protocol','gt06','protocolDeviceId',imei,'ownerOrganizationId',org,'label','Trip hardware','synthetic',false,'modelProfile','UNVERIFIED'));
 device:=(result->>'id')::uuid;
 result:=assign_telematics_device(manager,jsonb_build_object('deviceId',device,'vehicleId',vehicle,'expectedRevision',result->>'revision'));
 pair:=jsonb_build_object('deviceId',device,'expectedRevision',result->>'revision');
 select id into strict assignment from telematics_device_assignments where device_id=device and ended_at is null;
 perform select_telematics_location_source(manager,jsonb_build_object('vehicleId',vehicle,'source','GPS','precisionKm',10,'expectedRevision','1970-01-01T00:00:00Z'));
 select array_agg(id order by id) into city_ids from(select id from place_catalog where latitude is not null order by id limit 2) c;
 request:=jsonb_build_object('vehicle_id',vehicle,'origin_place_ref',city_ids[1],'destination_place_ref',city_ids[2],
   'cargo_summary','Trip GPS test','customer_email',owner_id||'@example.invalid',
   'customer_email_digest',encode(gen_random_bytes(32),'hex'),'expected_delivery_date',current_date+2);
 foreach load_id in array array[first_load,second_load,status_only] loop
  code:='LGX-'||upper(substr(replace(load_id::text,'-',''),1,8));
  perform loadgistic_tracking.create_provider_tracking_with_recipients(manager,request||jsonb_build_object(
   'id',load_id,'code',code,'tracking_mode',case when load_id=status_only then 'STATUS_ONLY' else 'LOCATION_AND_STATUS' end,
   'tracking_code_hash',encode(gen_random_bytes(32),'hex'),'review_code_hash',encode(gen_random_bytes(32),'hex')));
 end loop;
 select id into strict sess from tracking_sessions where shipment_id=first_load;
 select manage_tracking_continuity_terms(owner_id,sess,jsonb_build_object('action','PROPOSE_TERMS','revision',s.revision,
   'continuityTerms',jsonb_build_object('reportingWindowMinutes',30))) into result from tracking_sessions s where s.id=sess;
 perform manage_tracking_continuity_terms(manager,sess,jsonb_build_object('action','ACCEPT_TERMS','revision',result->'revision',
   'termsRevision',result#>'{continuityTerms,proposed,revision}'));
 perform pg_temp.assert416((select count(*)=2 from provider_shipments where id in(first_load,second_load) and tracking_gps_assignment_id=assignment),
   'Both loads pinned to the same tracker');
 select x into strict card from jsonb_array_elements(telematics_workspace(manager,1)->'devices') x where x->>'id'=device::text;
 perform pg_temp.assert416(card->>'tripGpsLocked'='true' and
    vehicle_telematics_workspace(manager,vehicle)#>>'{devices,0,tripGpsLocked}'='true'
    and card::text not like '%'||first_load||'%' and card::text not like '%'||owner_id||'%',
    'Both scoped device cards show a lock without another party or shipment identifier');
 perform pg_temp.denied416(format('select vehicle_telematics_workspace(%L,%L)',owner_id,vehicle),'FORBIDDEN');
 perform pg_temp.denied416(format('select assign_telematics_device(%L,%L)',manager,pair),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 perform pg_temp.denied416(format('update telematics_devices set synthetic=true where id=%L',device),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 perform pg_temp.denied416(format('update telematics_devices set active=false where id=%L',device),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 perform pg_temp.denied416(format('update vehicles set active=false where id=%L',vehicle),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 perform pg_temp.denied416(format('delete from telematics_device_assignments where id=%L',assignment),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 perform pg_temp.denied416(format('update provider_shipments set tracking_mode=''STATUS_ONLY'' where id=%L',first_load),'TRACKING_MODE_LOCKED');
 perform pg_temp.denied416(format('update provider_shipments set tracking_gps_assignment_id=null where id=%L',first_load),'TRACKING_SOURCE_LOCKED');
 change:=jsonb_build_object('action','REASSIGN','vehicle_id',other_vehicle,'reason','Try a phone vehicle instead',
    'revision',tracking_recovery_context(manager,first_load)->>'revision');
 perform pg_temp.denied416(format('select recover_provider_tracking(%L,%L,%L)',manager,first_load,change),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 perform pg_temp.denied416(format('select recover_provider_tracking(%L,%L,%L)',staff,first_load,change),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 -- An independent Capacity source change is allowed, but it cannot migrate
 -- this shipment to phone, even via a driver correction on the same vehicle.
 select revision into strict source_revision from telematics_location_sources where vehicle_id=vehicle;
 select tracking_source_started_at into strict source_time from provider_shipments where id=first_load;
 perform select_telematics_location_source(manager,jsonb_build_object('vehicleId',vehicle,'source','MOBILE','precisionKm',10,'expectedRevision',source_revision));
 begin
  update provider_shipments set assigned_driver_user_id=other_driver where id=first_load;
  perform pg_temp.assert416((select tracking_location_source='GPS' and tracking_source_started_at=source_time
   and tracking_gps_assignment_id=assignment from provider_shipments where id=first_load),'Same-vehicle handover retained GPS');
  raise exception using errcode='ZX416',message='restore driver';
 exception when sqlstate 'ZX416' then null;end;
 perform pg_temp.assert416((select source='MOBILE' from telematics_location_sources where vehicle_id=vehicle)
  and (select tracking_gps_assignment_id=assignment from provider_shipments where id=first_load),'Separate capacity and shipment sources');
 update provider_shipments set operational_status='ISSUE',guest_expires_at=now()-interval '1 hour' where id=second_load;
 foreach load_id in array array[first_load,second_load] loop
  change:=jsonb_build_object('action','CANCEL','confirm','CANCEL','reason','Authorized resolution after shipment review',
   'revision',tracking_recovery_context(manager,load_id)->>'revision');
  perform pg_temp.denied416(format('select recover_provider_tracking(%L,%L,%L)',manager,load_id,change),'TRACKING_STAFF_RELEASE_REQUIRED');
  perform recover_provider_tracking(staff,load_id,change);
  perform pg_temp.assert416((vehicle_telematics_workspace(manager,vehicle)#>>'{devices,0,tripGpsLocked}')::boolean=(load_id=first_load),
   'The last GPS shipment, not guest access, upload age or a status-only load controls release');
 end loop;
 perform assign_telematics_device(manager,pair);
 delete from telematics_devices where id=device;
 perform pg_temp.assert416(not exists(select from provider_shipments where id in(first_load,second_load,status_only)
    and (tracking_gps_assignment_id is not null or tracking_location_source<>'GPS')),
    'Retired device erasure left no assignment or switch to phone');

 -- Only synthetic devices have command-capable profiles today. Requests
 -- queued before a trip are revalidated when the gateway tries to claim them.
 gateway:=gen_random_uuid();
 imei:='99'||lpad(floor(random()*9999999999999)::bigint::text,13,'0');
 perform register_telematics_gateway(staff,gateway,'Trip command test',token,true);
 result:=provision_telematics_device(staff,jsonb_build_object('gatewayId',gateway,'gatewayDeviceId',416,
  'imei',imei,'protocol','gt06','protocolDeviceId',imei,'ownerOrganizationId',org,'label','Trip command fixture',
  'synthetic',true,'modelProfile','SYNTHETIC_GT06'));
 device:=(result->>'id')::uuid;
 perform assign_telematics_device(manager,jsonb_build_object('deviceId',device,'vehicleId',vehicle,'expectedRevision',result->>'revision'));
 select revision into strict source_revision from telematics_location_sources where vehicle_id=vehicle;
 perform select_telematics_location_source(manager,jsonb_build_object('vehicleId',vehicle,'source','GPS','precisionKm',10,'expectedRevision',source_revision));
 foreach command_name in array array['REBOOT','REPORT_INTERVAL'] loop
  command:=jsonb_build_object('deviceId',device,'command',command_name,'idempotencyKey',gen_random_uuid());
  if command_name='REPORT_INTERVAL' then command:=command||'{"intervalSeconds":3600}';end if;
  perform request_telematics_command(manager,command);
 end loop;
 load_id:=gen_random_uuid();
 perform loadgistic_tracking.create_provider_tracking_with_recipients(manager,request||jsonb_build_object(
   'id',load_id,'code','LGX-'||upper(substr(replace(load_id::text,'-',''),1,8)),'tracking_mode','LOCATION_AND_STATUS',
   'tracking_code_hash',encode(gen_random_bytes(32),'hex'),'review_code_hash',encode(gen_random_bytes(32),'hex')));
 foreach command_name in array array['REBOOT','REPORT_INTERVAL'] loop
  command:=jsonb_build_object('deviceId',device,'command',command_name,'idempotencyKey',gen_random_uuid());
  if command_name='REPORT_INTERVAL' then command:=command||'{"intervalSeconds":3600}';end if;
  perform pg_temp.denied416(format('select request_telematics_command(%L,%L)',manager,command),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
  perform pg_temp.assert416(claim_telematics_commands(token)='[]'::jsonb,'A pre-trip command never reaches the gateway');
 end loop;
 perform pg_temp.assert416((select count(*)=2 from telematics_commands where device_id=device and state='FAILED'
   and failure_code='GPS_DEVICE_HAS_ACTIVE_TRACKING'),'Only the conflicting queued jobs are failed');
 perform request_telematics_command(manager,jsonb_build_object('deviceId',device,'command','LOCATE','idempotencyKey',gen_random_uuid()));
 perform recover_provider_tracking(staff,load_id,jsonb_build_object('action','CANCEL','confirm','CANCEL',
    'reason','Authorized release of test shipment','revision',tracking_recovery_context(staff,load_id)->>'revision'));
 perform request_telematics_command(manager,jsonb_build_object('deviceId',device,'command','REBOOT','idempotencyKey',gen_random_uuid()));
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.assert416(not has_function_privilege(role_name,'loadgistic_tracking.trip_gps_locked(uuid)','EXECUTE')
    and not has_function_privilege(role_name,'loadgistic_tracking.gps_command_block(uuid)','EXECUTE')
    and not has_function_privilege(role_name,'loadgistic_tracking.guard_trip_gps_command()','EXECUTE'),
    'No direct access to scoped GPS checks');
 end loop;
end $test$;
rollback;
