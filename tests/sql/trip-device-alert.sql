-- FEAT-TRK-001. Genuine assignment and bilateral consent on a disposable vehicle.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.assert418(ok boolean,label text) returns void language plpgsql as $$
begin if ok is not true then raise exception '418: %',label;end if;end $$;
create function pg_temp.denied418(command text,expected text) returns void language plpgsql as $$
begin
 begin execute command;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '418: expected %',expected;
end $$;

do $test$
declare
  admin_id uuid;
  manager uuid := gen_random_uuid();
  driver uuid := gen_random_uuid();
  owner_id uuid := gen_random_uuid();
  stranger uuid := gen_random_uuid();
  org uuid := gen_random_uuid();
  shipment uuid := gen_random_uuid();
  gateway uuid := gen_random_uuid();
  vehicle uuid;
  sess uuid;
  incident uuid;
  actor uuid;
  place_ids text[];
  anchor timestamptz := clock_timestamp();
  imei text := '418' || lpad(floor(random() * 999999999999)::bigint::text, 12, '0');
  result jsonb;
  token text:=encode(gen_random_bytes(32),'hex');
  event jsonb;
  captured timestamptz;
  value text;
  case_row jsonb;
begin
  select id into strict admin_id from profiles where role = 'ADMIN' and active order by id limit 1;
  foreach actor in array array[manager, driver, owner_id, stranger] loop
    insert into auth.users(id, email, email_confirmed_at, last_sign_in_at) values(actor, actor || '@example.invalid', anchor, anchor);
    update profiles set role = (case when id = manager then 'TRANSPORTER' when id = driver then 'DRIVER' else 'SHIPPER' end)::user_role,
      active = true where id = actor;
    perform accept_content_policy(actor, '2026-10-09');
  end loop;
  insert into organizations(id, name, handle, type) values(org, 'Continuity updates fleet', 'updates418-' || manager, 'TRANSPORT_COMPANY');
  insert into organization_members(user_id, organization_id, membership_role) values(manager, org, 'OWNER'), (driver, org, 'DRIVER');
  insert into drivers(user_id, organization_id, name, active) values(driver, org, 'Updates test driver', true);
  vehicle := (create_provider_vehicle(manager, '{"make":"Test","model":"Van","plate":"UPDATES-418","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}') ->> 'id')::uuid;
  perform update_fleet_driver_access(manager, jsonb_build_object('driver_user_id', driver, 'vehicle_id', vehicle, 'can_manage_tracking', true, 'can_manage_capacity', true));
  perform register_telematics_gateway(admin_id, gateway, 'Local updates gateway', token, false);
  result := provision_telematics_device(admin_id, jsonb_build_object('gatewayId', gateway, 'gatewayDeviceId', 418,
    'imei', imei, 'protocol', 'gt06', 'protocolDeviceId', imei, 'ownerOrganizationId', org, 'label', 'Local hardware', 'synthetic', false, 'modelProfile', 'UNVERIFIED'));
  perform assign_telematics_device(manager, jsonb_build_object('deviceId', result ->> 'id', 'vehicleId', vehicle, 'expectedRevision', result ->> 'revision'));
  perform select_telematics_location_source(manager, jsonb_build_object('vehicleId', vehicle, 'source','GPS','precisionKm',10,'expectedRevision','1970-01-01T00:00:00Z'));
  select array_agg(id order by id) into place_ids from (select id from place_catalog where latitude is not null order by id limit 2) places;
  perform loadgistic_tracking.create_provider_tracking_with_recipients(manager, jsonb_build_object('id',shipment, 'vehicle_id',vehicle,
    'origin_place_ref',place_ids[1], 'destination_place_ref',place_ids[2], 'cargo_summary','Local Updates fixture',
    'tracking_mode','LOCATION_AND_STATUS','expected_delivery_date',current_date + 2,
    'code','LGX-' || upper(substr(replace(shipment::text,'-',''),1,8)), 'customer_email',owner_id || '@example.invalid',
    'customer_email_digest',encode(gen_random_bytes(32),'hex'), 'tracking_code_hash',encode(gen_random_bytes(32),'hex'),
    'review_code_hash',encode(gen_random_bytes(32),'hex')));
  select id into strict sess from tracking_sessions where shipment_id=shipment;
  select manage_tracking_continuity_terms(owner_id,sess,jsonb_build_object('action','PROPOSE_TERMS','revision',s.revision,
    'continuityTerms', jsonb_build_object('reportingWindowMinutes',30))) into result from tracking_sessions s where s.id=sess;
  perform pg_temp.assert418(result#>>'{continuityTerms,proposed,agreementText}'=
    'GPS stays assigned until delivery ends. Both parties see gaps and alerts. If the shipment owner requests review, authorized staff can see the last approximate area.',
    'A new agreement promises only owner-initiated review');
  perform manage_tracking_continuity_terms(manager,sess,jsonb_build_object('action','ACCEPT_TERMS','revision',result->'revision',
    'termsRevision',result#>'{continuityTerms,proposed,revision}'));
  update provider_shipments set operational_status='IN_TRANSIT' where id=shipment;
  insert into provider_shipment_events(shipment_id,status,event_type,created_by,created_at) values(shipment,'IN_TRANSIT','STATUS',driver,anchor);

  captured:=clock_timestamp();
  event:=jsonb_build_object('gatewayDeviceId',418,'protocol','gt06','protocolDeviceId',imei,
    'observedAt',captured,'receivedAt',captured,'valid',false,'latitude',9.13,'longitude',38.66,'speedKph',0,
    'attributes',jsonb_build_object('alarm','powerCut'),'eventKey','local:power');
  -- No alarm sharing under earlier terms, even on a real hardware binding.
  update tracking_continuity_terms set device_alerts=false where session_id=sess;
  perform ingest_telematics_position(token,event||'{"eventKey":"local:before"}');
  update tracking_continuity_terms set device_alerts=true where session_id=sess;
  perform ingest_telematics_position(token,event||jsonb_build_object('eventKey','local:backfill','observedAt',captured-interval '1 hour'));
  perform ingest_telematics_position(token,event||jsonb_build_object('eventKey','local:future','observedAt',captured+interval '1 minute'));
  perform ingest_telematics_position(token,event||'{"eventKey":"local:battery","attributes":{"alarm":"lowBattery"}}');
  perform pg_temp.assert418(not exists(select from tracking_continuity_cases where session_id=sess),'No retroactive, stale or unrelated alerts');
  perform ingest_telematics_position(token,event);
  perform ingest_telematics_position(token,event);
  perform ingest_telematics_position(token,event||jsonb_build_object('eventKey','local:repeat','observedAt',clock_timestamp()));
  select id into strict incident from tracking_continuity_cases where session_id=sess;
  result:=tracking_continuity_session_case(owner_id,sess);
  perform pg_temp.assert418(result->>'id'=incident::text and result->>'deviceAlert'='powerCut'
    and result->>'canReport'='true' and result->>'reportedAt' is null
    and not (result ?| array['latitude','longitude','imei','assignmentId','operationsShipmentId','deviceId','eventKey']),
    'Private alarm has no location or hardware identifiers');
  perform pg_temp.assert418(tracking_continuity_updates(owner_id)->>'unreadCount'='1'
    and tracking_continuity_updates(driver)->>'unreadCount'='1'
    and tracking_continuity_updates(manager)->>'unreadCount'='1'
    and not exists(select from jsonb_array_elements(tracking_continuity_review_queue(admin_id,1)) x where x->>'id'=incident::text),
    'Existing in-app alerts, no unrequested staff review');
  perform pg_temp.denied418(format('select report_tracking_interruption(%L,%L,%L)',manager,sess,incident),'FORBIDDEN');
  perform pg_temp.denied418(format('select tracking_continuity_session_case(%L,%L)',stranger,sess),'NOT_FOUND');
  perform pg_temp.denied418(format('select review_tracking_continuity_case(%L,%L,%L,%L,%L,null,null)',
    admin_id,incident,'NEEDS_REVIEW','HOLD','No evidence or request'),'TRACKING_CONTINUITY_CASE_CHANGED');
  perform pg_temp.assert418(admin_reported_gps_area(admin_id,shipment,incident) is null,'No requested review');
  perform pg_temp.denied418(format('select admin_reported_gps_area(%L,%L,%L)',manager,shipment,incident),'FORBIDDEN');
  -- Work inside a savepoint so the valid fixes cannot affect the deadline fixture below.
  begin
   captured:=clock_timestamp();
   perform ingest_telematics_position(token,event||jsonb_build_object('eventKey','local:fix','valid',true,
     'observedAt',captured,'receivedAt',captured,'attributes','{}'::jsonb));
   perform report_tracking_interruption(owner_id,sess,incident);
   perform ingest_telematics_position(token,event||jsonb_build_object('eventKey','local:later','valid',true,
     'observedAt',clock_timestamp(),'receivedAt',clock_timestamp(),'attributes','{}'::jsonb,'latitude',8.05));
   perform report_tracking_interruption(owner_id,sess,incident);
   result:=admin_reported_gps_area(admin_id,shipment,incident);
   perform pg_temp.assert418((result#>>'{current_location,updated_at}')::timestamptz=captured
     and result#>>'{current_location,location_precision_km}'='10' and result#>>'{current_location,location_source}'='TELEMATICS'
     and (result#>>'{current_location,location_lat}')::float8<>9.13 and (result#>>'{current_location,location_lng}')::float8<>38.66
     and jsonb_array_length(result->'route')=2 and not result ?| array['position_id','device_id','vehicle_id','imei'],
     'Only the first review area, coarsened, with city endpoints');
   perform pg_temp.assert418((select count(*)=1 from audit_logs where actor_user_id=admin_id
     and entity_id=incident and action='TRACKING_REVIEW_AREA_VIEWED' and details='{}')
     and admin_reported_gps_area(admin_id,gen_random_uuid(),incident) is null
     and admin_reported_gps_area(admin_id,shipment,gen_random_uuid()) is null,'Every access scoped and audited');
   update tracking_continuity_terms set review_area=false where session_id=sess;
   perform pg_temp.assert418(admin_reported_gps_area(admin_id,shipment,incident) is null,'Older agreements excluded');
   update tracking_continuity_terms set review_area=true where session_id=sess;
   perform review_tracking_continuity_case(admin_id,incident,'NEEDS_REVIEW','DISMISS','Checked the connector with both parties',null,null);
   perform pg_temp.assert418(admin_reported_gps_area(admin_id,shipment,incident) is null,'Closed case loses map');
   raise sqlstate 'Z0420';
  exception when sqlstate 'Z0420' then null;
  end;
  perform report_tracking_interruption(owner_id,sess,incident);
  perform pg_temp.assert418(admin_reported_gps_area(admin_id,shipment,incident) is null,'Invalid fixes never create an area');
  select x into strict case_row from jsonb_array_elements(tracking_continuity_review_queue(admin_id,1)) x where x->>'id'=incident::text;
  perform pg_temp.assert418(case_row->>'deviceAlert'='powerCut' and case_row->>'operationsShipmentId'=shipment::text
   and case_row->>'reviewState'='NEEDS_REVIEW' and not case_row ?| array['imei','latitude','longitude','deviceId'],
   'Trust and Operations can follow the existing shipment, no control transfer');
  perform pg_temp.assert418(review_tracking_continuity_case(admin_id,incident,'NEEDS_REVIEW','DISMISS',
    'Checked a loose power connector with both parties',null,null)='DISMISSED','Staff manually resolved after contact');

  foreach value in array array['tampering','removing','powerOff','gpsAntennaCut'] loop
   perform ingest_telematics_position(token,event||jsonb_build_object('eventKey','local:'||value,
     'attributes',jsonb_build_object('alarm',value),'observedAt',clock_timestamp(),'receivedAt',clock_timestamp()));
   perform pg_temp.assert418(tracking_continuity_session_case(owner_id,sess)->>'deviceAlert'=value,'Distinct hardware alert '||value);
  end loop;
  perform pg_temp.assert418((select count(*)=5 from tracking_continuity_cases where session_id=sess and device_alert is not null)
   and not exists(select from tracking_continuity_cases where session_id=sess and review_state='ON_HOLD'),'No duplicate or automatic penalty');
  perform evaluate_tracking_continuity(captured+interval '31 minutes',50);
  perform pg_temp.assert418((select count(*)=1 from tracking_continuity_cases where session_id=sess and device_alert is null)
    and not exists(select from tracking_continuity_cases where session_id=sess and recovered_at is not null),
    'Bad fixes do not count as recovery. Alert does not suppress a missed deadline');
  update provider_shipments set operational_status='COMPLETED' where id=shipment;
  perform ingest_telematics_position(token,event||jsonb_build_object('eventKey','local:end',
    'observedAt',clock_timestamp(),'receivedAt',clock_timestamp(),'attributes','{"alarm":"powerCut"}'::jsonb));
  perform evaluate_tracking_continuity(captured+interval '32 minutes',50);
  perform pg_temp.assert418((select count(*)=6 and bool_and(tracking_ended_at is not null)
    from tracking_continuity_cases where session_id=sess)
    and tracking_continuity_updates(owner_id)->>'unreadCount'='0','Terminal release stops alerts');
end $test$;
rollback;
