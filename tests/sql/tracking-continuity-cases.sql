-- FEAT-TRK-001. Two shipment owners negotiate different windows on one GPS
-- vehicle. Fixture times stand in for elapsed time on a disposable database.
begin;
set local search_path = public, extensions, pg_temp;
set local statement_timeout = '45s';

create function pg_temp.continuity_ok(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception '307: %', label; end if;
end;
$$;

create function pg_temp.continuity_denied(command text, expected text) returns void language plpgsql as $$
begin
  begin execute command;
  exception when raise_exception then if sqlerrm = expected then return; end if; raise;
  end;
  raise exception '307: expected %', expected;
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
  support_id uuid;
  term_window integer;
  places text[];
  result jsonb;
  commands jsonb;
  anchor timestamptz := clock_timestamp();
  imei text := '307' || lpad(floor(random() * 999999999999)::bigint::text, 12, '0');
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
  values(provider, driver, 'Continuity report fixture', 'continuity307-' || driver);
  vehicle := (create_provider_vehicle(driver, '{"make":"Test","model":"Van","plate":"CONTINUITY-307","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}') ->> 'id')::uuid;
  perform update_fleet_driver_access(driver, jsonb_build_object('driver_user_id', driver, 'vehicle_id', vehicle,
    'can_manage_tracking', true, 'can_manage_capacity', true));
  perform register_telematics_gateway(admin_actor, gateway, 'Local continuity gateway', encode(gen_random_bytes(32), 'hex'), false);
  result := provision_telematics_device(admin_actor, jsonb_build_object('gatewayId', gateway, 'gatewayDeviceId', 307,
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

  insert into telematics_positions(gateway_id, event_key, payload_digest, device_id, assignment_id,
    vehicle_id, observed_at, received_at, valid, latitude, longitude, speed_kph, synthetic_transport)
  values(gateway, '307:buffered', repeat('a', 64), device, assignment, vehicle, anchor - interval '1 min', anchor, true, 9, 38, 20, 'PROTOCOL'),
        (gateway, '307:invalid', repeat('b', 64), device, assignment, vehicle, anchor + interval '29 min', anchor + interval '29 min', false, 9, 38, 20, 'PROTOCOL'),
        (gateway, '307:simulated', repeat('c', 64), device, assignment, vehicle, anchor + interval '29 min', anchor + interval '29 min', true, 9, 38, 20, 'NETLIFY_DEMO');

  perform pg_temp.continuity_ok((evaluate_tracking_continuity(anchor + interval '29 min', 50) ->> 'opened')::int = 0,
    'Neither agreement is due before its accepted window');
  result := evaluate_tracking_continuity(anchor + interval '31 min', 50);
  perform pg_temp.continuity_ok((result ->> 'opened')::int = 1, 'Only the short agreement is due');
  select c.id into strict review_id from tracking_continuity_cases c where c.session_id = short_session;
  perform pg_temp.continuity_ok(tracking_continuity_session_case(short_owner, short_session) ->> 'id' = review_id::text,
    'Own shipment owner can see review');
  perform pg_temp.continuity_ok(tracking_continuity_session_case(long_owner, long_session) is null, 'Long agreement keeps its own deadline');
  perform pg_temp.continuity_denied(format('select tracking_continuity_session_case(%L,%L)', long_owner, short_session), 'NOT_FOUND');
  perform pg_temp.continuity_ok(support_tracking_interruption_preview(short_owner,short_session,review_id)->>'trackingCase'=review_id::text,
    'The Support preview resolves the exact interruption reference');
  perform pg_temp.continuity_ok(support_tracking_interruption_preview(long_owner,long_session,review_id) is null,
    'An interruption ID from another shipment cannot attach to an authorized session');
  perform pg_temp.continuity_denied(format('select create_managed_tracking_interruption_support_conversation(%L,%L::jsonb,%L,%L)',
    long_owner,'{"category":"LOAD_TRACKING","body":"Local support test"}',short_session,review_id),'NOT_FOUND');
  support_id:=create_managed_tracking_interruption_support_conversation(short_owner,
    '{"category":"LOAD_TRACKING","body":"Please check the device reporting gap."}',short_session,review_id);
  perform pg_temp.continuity_ok((select tracking_case_id=review_id from support_case_contexts where conversation_id=support_id),
    'Saves the case separately from the customer message');
  perform pg_temp.continuity_ok(managed_support_thread_with_interruption(short_owner,support_id,null,20)#>>'{trackingContext,trackingCase}'=review_id::text,
    'Customer thread keeps the saved case after submission');
  perform pg_temp.continuity_ok(managed_support_thread_with_interruption(admin_actor,support_id,null,20)#>>'{trackingContext,trackingCase}'=review_id::text,
    'Authorized staff thread keeps the saved case');
  perform pg_temp.continuity_denied(format('select managed_support_thread_with_interruption(%L,%L,null,20)',long_owner,support_id),'NOT_FOUND');
  perform pg_temp.continuity_ok(not has_function_privilege('authenticated','support_tracking_interruption_preview(uuid,uuid,uuid)','execute')
    and not has_function_privilege('anon','create_managed_tracking_interruption_support_conversation(uuid,jsonb,uuid,uuid)','execute'),
    'Browser roles cannot call actor-id Support commands');
  perform pg_temp.continuity_denied(format('select tracking_continuity_review_queue(%L,1)', short_owner), 'FORBIDDEN');
  perform pg_temp.continuity_ok(not exists (
    select 1 from jsonb_array_elements(tracking_continuity_review_queue(admin_actor, 1)) row where row->>'id'=review_id::text
  ), 'A Support question does not automatically refer a case to TRUST');
  perform report_tracking_interruption(short_owner,short_session,review_id);
  perform pg_temp.continuity_ok(exists (
    select 1 from jsonb_array_elements(tracking_continuity_review_queue(admin_actor, 1)) row
    where row ->> 'id' = review_id::text and row ->> 'reportingWindowMinutes' = '30'
  ), 'Review queue shows the agreed window only to authorized staff');
  perform pg_temp.continuity_ok(not has_function_privilege('authenticated', 'sweep_tracking_continuity(integer)', 'execute'),
    'Authenticated clients cannot run the sweep');
  perform pg_temp.continuity_ok(not has_function_privilege('service_role', 'evaluate_tracking_continuity(timestamptz,integer)', 'execute'),
    'Service calls use database time only');
  perform pg_temp.continuity_ok((evaluate_tracking_continuity(anchor + interval '31 min', 50) ->> 'opened')::int = 0,
    'Repeat sweep opened another case');

  perform pg_temp.continuity_ok(review_tracking_continuity_case(admin_actor, review_id, 'NEEDS_REVIEW', 'HOLD', 'Reviewed the case evidence', null, null) = 'ON_HOLD',
    'Authorized human review can hold new assignments');
  perform pg_temp.continuity_denied(format('select create_provider_tracking_with_recipients(%L,%L::jsonb)', driver,
    commands || jsonb_build_object('id', gen_random_uuid(), 'code', 'LGX-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
      'customer_email', short_owner || '@example.invalid', 'customer_email_digest', encode(gen_random_bytes(32), 'hex'),
      'tracking_code_hash', encode(gen_random_bytes(32), 'hex'), 'review_code_hash', encode(gen_random_bytes(32), 'hex'))),
    'VEHICLE_TRACKING_REVIEW_HOLD');

  insert into telematics_positions(gateway_id, event_key, payload_digest, device_id, assignment_id,
    vehicle_id, observed_at, received_at, valid, latitude, longitude, speed_kph, synthetic_transport)
  values(gateway, '307:restored', repeat('d', 64), device, assignment, vehicle, anchor + interval '32 min',
    anchor + interval '32 min', true, 9, 38, 20, 'PROTOCOL');
  result := evaluate_tracking_continuity(anchor + interval '33 min', 50);
  perform pg_temp.continuity_ok((result ->> 'recovered')::int = 1 and
    (select review_state from tracking_continuity_cases where id = review_id) = 'ON_HOLD',
    'Fresh fix recovers reporting without overruling a staff hold');
  perform pg_temp.continuity_ok(review_tracking_continuity_case(admin_actor, review_id, 'ON_HOLD', 'RESTORE', 'Verified fresh GPS and support evidence',
    (select recovered_at from tracking_continuity_cases where id = review_id), null) = 'RESTORED',
    'Authorized staff restores access');
  perform pg_temp.continuity_ok((select count(*) from tracking_continuity_case_reviews where case_id = review_id) = 2,
    'Retain both decision reasons');

  result := evaluate_tracking_continuity(anchor + interval '93 min', 50);
  perform pg_temp.continuity_ok((result ->> 'opened')::int = 2 and exists (
    select 1 from tracking_continuity_cases c where c.session_id = long_session
      and c.deadline_at = anchor + interval '92 min'
  ), 'A later interruption opens the longer agreement only after its own deadline');
end;
$test$;

rollback;
