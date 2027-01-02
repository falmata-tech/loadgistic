-- FEAT-TRK-001 / NR-102. Rollback only. Real GPS assignment, two different
-- trip agreements. Each branch uses a fresh simulated clock.
begin;
set local search_path = public, extensions, pg_temp;
set local statement_timeout = '45s';

create function pg_temp.continuity_ok(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception '408: %', label; end if;
end;
$$;

create function pg_temp.continuity_denied(command text, expected text) returns void language plpgsql as $$
begin
  begin execute command;
  exception when raise_exception then if sqlerrm = expected then return; end if; raise;
  end;
  raise exception '408: expected %', expected;
end;
$$;

do $test$
#variable_conflict use_variable
declare
  admin_actor uuid;
  driver uuid := gen_random_uuid();
  short_owner uuid := gen_random_uuid();
  long_owner uuid := gen_random_uuid();
  provider uuid := gen_random_uuid();
  gateway uuid := gen_random_uuid();
  short_shipment uuid := gen_random_uuid();
  long_shipment uuid := gen_random_uuid();
  vehicle uuid;
  device uuid;
  assignment uuid;
  actor uuid;
  shipment uuid;
  session_id uuid;
  short_session uuid;
  long_session uuid;
  review_id uuid;
  seen_at timestamptz;
  term_window integer;
  places text[];
  result jsonb;
  commands jsonb;
  anchor timestamptz := clock_timestamp();
  imei text := '408' || lpad(floor(random() * 999999999999)::bigint::text, 12, '0');
begin
  select id into strict admin_actor from profiles where role = 'ADMIN' and active order by id limit 1;
  foreach actor in array array[driver, short_owner, long_owner] loop
    insert into auth.users(id, email, email_confirmed_at, last_sign_in_at)
    values(actor, actor || '@example.invalid', anchor, anchor);
    update profiles set role = (case when id = driver then 'DRIVER' else 'SHIPPER' end)::public.user_role,
      active = true, drives_truck = id = driver where id = actor;
    perform accept_content_policy(actor, '2026-10-09');
  end loop;

  perform public.business_workspace_create(short_owner,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(short_owner::text,12)));
  perform public.business_workspace_create(long_owner,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(long_owner::text,12)));
  insert into provider_profiles(id, user_id, business_name, handle)
  values(provider, driver, 'Continuity report fixture', 'continuity408-' || driver);
  vehicle := (create_provider_vehicle(driver, '{"make":"Test","model":"Van","plate":"CONTINUITY-408","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}') ->> 'id')::uuid;
  perform update_fleet_driver_access(driver, jsonb_build_object('driver_user_id', driver, 'vehicle_id', vehicle,
    'can_manage_tracking', true, 'can_manage_capacity', true));
  perform register_telematics_gateway(admin_actor, gateway, 'Local continuity gateway', encode(gen_random_bytes(32), 'hex'), false);
  result := provision_telematics_device(admin_actor, jsonb_build_object('gatewayId', gateway, 'gatewayDeviceId', 408,
    'imei', imei, 'protocol', 'gt06', 'protocolDeviceId', imei, 'ownerProviderProfileId', provider,
    'label', 'Local continuity tracker', 'synthetic', false, 'modelProfile', 'UNVERIFIED'));
  device := (result ->> 'id')::uuid;
  perform assign_telematics_device(driver, jsonb_build_object('deviceId', device, 'vehicleId', vehicle,
    'expectedRevision', result ->> 'revision'));
  select id into strict assignment from telematics_device_assignments where device_id = device and ended_at is null;
  perform select_telematics_location_source(driver, jsonb_build_object('vehicleId', vehicle, 'source', 'GPS',
    'precisionKm', 10, 'expectedRevision', '1970-01-01T00:00:00Z'));

  select array_agg(id order by id) into places from (
    select id from place_catalog where latitude is not null and longitude is not null order by id limit 2
  ) locations;
  commands := jsonb_build_object('vehicle_id', vehicle, 'origin_place_ref', places[1],
    'destination_place_ref', places[2], 'cargo_summary', 'Local continuity cargo', 'tracking_mode', 'LOCATION_AND_STATUS',
    'expected_delivery_date', current_date + 2);

  foreach shipment in array array[short_shipment, long_shipment] loop
    actor := case when shipment = short_shipment then short_owner else long_owner end;
    term_window := case when shipment = short_shipment then 30 else 60 end;
    perform create_provider_tracking_with_recipients(driver, commands || jsonb_build_object('id', shipment,
      'code', 'LGX-' || upper(substr(replace(shipment::text, '-', ''), 1, 8)), 'customer_email', actor || '@example.invalid',
      'customer_email_digest', encode(gen_random_bytes(32), 'hex'), 'tracking_code_hash', encode(gen_random_bytes(32), 'hex'),
      'review_code_hash', encode(gen_random_bytes(32), 'hex')));
    select id into strict session_id from tracking_sessions where shipment_id = shipment;
    if shipment = short_shipment then short_session := session_id; else long_session := session_id; end if;
    select manage_tracking_continuity_terms(actor, session_id, jsonb_build_object('action', 'PROPOSE_TERMS',
      'revision', s.revision, 'continuityTerms', jsonb_build_object('reportingWindowMinutes', term_window)))
    into result from tracking_sessions s where s.id = session_id;
    perform manage_tracking_continuity_terms(driver, session_id, jsonb_build_object('action', 'ACCEPT_TERMS',
      'revision', result -> 'revision', 'termsRevision', result #> '{continuityTerms,proposed,revision}'));
    update provider_shipments set operational_status = 'IN_TRANSIT' where id = shipment;
    insert into provider_shipment_events(shipment_id, status, event_type, note, created_by, created_at)
    values(shipment, 'IN_TRANSIT', 'STATUS', 'Local pickup fixture', driver, anchor),
          (shipment, 'IN_TRANSIT', 'STATUS', 'Repeated in-transit update', driver, anchor + interval '25 min');
  end loop;

  perform pg_temp.continuity_ok(
    not has_function_privilege('service_role','review_tracking_continuity_case(uuid,uuid,text,text,text)','execute')
    and has_function_privilege('service_role','review_tracking_continuity_case(uuid,uuid,text,text,text,timestamptz,timestamptz)','execute')
    and not has_function_privilege('authenticated','review_tracking_continuity_case(uuid,uuid,text,text,text,timestamptz,timestamptz)','execute')
    and not has_function_privilege('anon','review_tracking_continuity_case(uuid,uuid,text,text,text,timestamptz,timestamptz)','execute')
    and not has_function_privilege('service_role','loadgistic_tracking.recovered_trip_gaps(timestamptz,integer)','execute')
    and not has_table_privilege('authenticated','loadgistic_tracking.trip_monitor_start','select'),
    'No service bypass, public mutation or caller-supplied clock');
  begin
    insert into telematics_positions(gateway_id,event_key,payload_digest,device_id,assignment_id,
      vehicle_id,observed_at,received_at,valid,latitude,longitude,speed_kph,synthetic_transport)
    values(gateway,'408:early',repeat('e',64),device,assignment,vehicle,anchor + interval '29 min',
      anchor + interval '32 min',true,9,38,20,'PROTOCOL');
    perform pg_temp.continuity_ok(evaluate_tracking_continuity(anchor + interval '33 min',50)->>'opened'='0',
      'Buffered on-time observation closes the gap without a false case');
    raise sqlstate 'Z0408';
  exception when sqlstate 'Z0408' then null;
  end;
  begin
    insert into telematics_positions(gateway_id,event_key,payload_digest,device_id,assignment_id,
      vehicle_id,observed_at,received_at,valid,latitude,longitude,speed_kph,synthetic_transport)
    values(gateway,'408:first',repeat('d',64),device,assignment,vehicle,anchor + interval '32 min',
      anchor + interval '32 min',true,9,38,20,'PROTOCOL'),
      (gateway,'408:newer',repeat('c',64),device,assignment,vehicle,anchor + interval '33 min',
      anchor + interval '33 min',true,9,38,20,'PROTOCOL');
    begin
      perform pg_temp.continuity_ok(evaluate_tracking_continuity(anchor + interval '49 min',50)->>'opened'='0',
        'No historical outage reconstruction after delayed infrastructure');
      update loadgistic_tracking.trip_monitor_start set started_at=anchor + interval '31 min';
      perform pg_temp.continuity_ok(evaluate_tracking_continuity(anchor + interval '33 min',50)->>'opened'='0',
        'No rollout backfill');
      raise sqlstate 'Z0408';
    exception when sqlstate 'Z0408' then null;
    end;
    result:=evaluate_tracking_continuity(anchor + interval '33 min',1);
    perform pg_temp.continuity_ok(result->>'opened'='1' and result->>'recovered'='1',
      'Short interruption recovered between scheduler invocations');
    select id into strict review_id from tracking_continuity_cases c where c.session_id=short_session
     and c.recovered_at=anchor + interval '32 min' and c.review_state='NEEDS_REVIEW';
    perform pg_temp.continuity_ok((tracking_continuity_updates(short_owner)->>'unreadCount')='0'
      and tracking_continuity_session_case(long_owner,long_session) is null,
      'No current-outage alert and no bleed into the second agreement');
    perform pg_temp.continuity_ok(evaluate_tracking_continuity(anchor + interval '34 min',50)->>'opened'='0',
      'No duplicate recovered case');
    raise sqlstate 'Z0408';
  exception when sqlstate 'Z0408' then null;
  end;

  perform pg_temp.continuity_ok(evaluate_tracking_continuity(anchor + interval '31 min',50)->>'opened'='1','Live gap');
  select id into strict review_id from tracking_continuity_cases c where c.session_id=short_session;
  perform report_tracking_interruption(short_owner,short_session,review_id);
  perform pg_temp.continuity_denied(format('select review_tracking_continuity_case(%L,%L,%L,%L,%L,null,null)',
    short_owner,review_id,'NEEDS_REVIEW','HOLD','Unauthorized reviewer'),'FORBIDDEN');
  begin
    update provider_shipments set operational_status='CANCELLED' where id=short_shipment;
    perform pg_temp.continuity_denied(format('select review_tracking_continuity_case(%L,%L,%L,%L,%L,null,null)',
      admin_actor,review_id,'NEEDS_REVIEW','HOLD','Trip ended before sweep'),'TRACKING_CONTINUITY_CASE_CHANGED');
    perform pg_temp.continuity_ok(evaluate_tracking_continuity(anchor + interval '32 min',50)->>'ended'='1','Trip closed');
    perform pg_temp.continuity_denied(format('select review_tracking_continuity_case(%L,%L,%L,%L,%L,null,null)',
      admin_actor,review_id,'NEEDS_REVIEW','HOLD','Trip ended after sweep'),'TRACKING_CONTINUITY_CASE_CHANGED');
    raise sqlstate 'Z0408';
  exception when sqlstate 'Z0408' then null;
  end;
  insert into telematics_positions(gateway_id,event_key,payload_digest,device_id,assignment_id,
    vehicle_id,observed_at,received_at,valid,latitude,longitude,speed_kph,synthetic_transport)
  values(gateway,'408:restored',repeat('d',64),device,assignment,vehicle,anchor + interval '32 min',
    anchor + interval '32 min',true,9,38,20,'PROTOCOL');
  result:=evaluate_tracking_continuity(anchor + interval '33 min',50);
  perform pg_temp.continuity_ok(result->>'opened'='0' and result->>'recovered'='1','Recover without duplicate');
  select recovered_at into strict seen_at from tracking_continuity_cases where id=review_id;
  perform pg_temp.continuity_denied(format('select review_tracking_continuity_case(%L,%L,%L,%L,%L,null,null)',
    admin_actor,review_id,'NEEDS_REVIEW','HOLD','GPS returned while reviewing'),'TRACKING_CONTINUITY_CASE_CHANGED');
  perform pg_temp.continuity_ok(not exists(select from tracking_continuity_case_reviews where case_id=review_id)
    and (select review_state from tracking_continuity_cases where id=review_id)='NEEDS_REVIEW',
    'Stale hold cannot write a decision or change vehicle access');
  perform pg_temp.continuity_ok(review_tracking_continuity_case(admin_actor,review_id,'NEEDS_REVIEW','DISMISS',
    'Reviewed the resumed reporting',seen_at,null)='DISMISSED','Fresh evidence allows a decision');
end;
$test$;
rollback;
