-- FEAT-TRK-001. Genuine assignment and bilateral consent on a disposable vehicle.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.assert413(ok boolean,label text) returns void language plpgsql as $$
begin if ok is not true then raise exception '413: %',label;end if;end $$;
create function pg_temp.denied413(command text,expected text) returns void language plpgsql as $$
begin
 begin execute command;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '413: expected %',expected;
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
  imei text := '413' || lpad(floor(random() * 999999999999)::bigint::text, 12, '0');
  result jsonb;
  before_push bigint;
  before_mail bigint;
  enterprise uuid;
  invitation uuid;
  broker_case uuid;
  saved jsonb;
  previous_case uuid;
  report_stamp timestamptz;
  role_name text;
  legacy_text text:='Keep the assigned GPS tracker reporting from pickup until delivery is confirmed or the shipment is formally resolved. Contact your shipment partner and Loadgistic Support if reporting stops. If a usable GPS update does not arrive within the agreed window, Loadgistic will open a review. Verified concerns may lead to restrictions or a report through authorized channels.';
begin
  select id into strict admin_id from profiles where role = 'ADMIN' and active order by id limit 1;
  foreach actor in array array[manager, driver, owner_id, stranger] loop
    insert into auth.users(id, email, email_confirmed_at, last_sign_in_at) values(actor, actor || '@example.invalid', anchor, anchor);
    update profiles set role = (case when id = manager then 'TRANSPORTER' when id = driver then 'DRIVER' else 'SHIPPER' end)::user_role,
      active = true where id = actor;
    perform accept_content_policy(actor, '2026-10-09');
  end loop;
  insert into organizations(id, name, handle, type) values(org, 'Continuity updates fleet', 'updates413-' || manager, 'TRANSPORT_COMPANY');
  insert into organization_members(user_id, organization_id, membership_role) values(manager, org, 'OWNER'), (driver, org, 'DRIVER');
  insert into drivers(user_id, organization_id, name, active) values(driver, org, 'Updates test driver', true);
  vehicle := (create_provider_vehicle(manager, '{"make":"Test","model":"Van","plate":"UPDATES-413","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}') ->> 'id')::uuid;
  perform update_fleet_driver_access(manager, jsonb_build_object('driver_user_id', driver, 'vehicle_id', vehicle, 'can_manage_tracking', true, 'can_manage_capacity', true));
  perform register_telematics_gateway(admin_id, gateway, 'Local updates gateway', encode(gen_random_bytes(32),'hex'), false);
  result := provision_telematics_device(admin_id, jsonb_build_object('gatewayId', gateway, 'gatewayDeviceId', 413,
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
  perform pg_temp.assert413(result#>>'{continuityTerms,proposed,agreementText}'=
    'GPS stays assigned until delivery ends. Both parties see gaps and alerts. If the shipment owner requests review, authorized staff can see the last approximate area.',
    'A new agreement promises only owner-initiated review');
  perform manage_tracking_continuity_terms(manager,sess,jsonb_build_object('action','ACCEPT_TERMS','revision',result->'revision',
    'termsRevision',result#>'{continuityTerms,proposed,revision}'));
  update provider_shipments set operational_status='IN_TRANSIT' where id=shipment;
  insert into provider_shipment_events(shipment_id,status,event_type,created_by,created_at) values(shipment,'IN_TRANSIT','STATUS',driver,anchor);
  select count(*) into before_push from native_push_outbox;
  select count(*) into before_mail from email_deliveries;
  perform evaluate_tracking_continuity(anchor + interval '31 minutes',50);
  perform evaluate_tracking_continuity(anchor + interval '31 minutes',50);
  select id into strict incident from tracking_continuity_cases where session_id=sess;
  foreach role_name in array array['anon','authenticated','service_role'] loop
    perform pg_temp.assert413(not has_table_privilege(role_name,'tracking_continuity_cases','SELECT,UPDATE')
      and not has_function_privilege(role_name,'loadgistic_tracking.can_report_trip(uuid,public.tracking_sessions)','EXECUTE')
      and not has_function_privilege(role_name,'review_tracking_continuity_case(uuid,uuid,text,text,text)','EXECUTE')
      and has_function_privilege(role_name,'report_tracking_interruption(uuid,uuid,uuid)','EXECUTE')=(role_name='service_role'),
      'No browser access or bypass');
  end loop;
  result:=tracking_continuity_session_case(owner_id,sess);
  perform pg_temp.assert413(result->>'reviewPolicy'='PARTNER_REPORT' and result->>'canReport'='true'
    and result->'reportedAt'='null'::jsonb and result->>'id'=incident::text,'Owner sees only own report option');
  perform pg_temp.assert413((select count(*)=3 from tracking_continuity_update_receipts where case_id=incident)
    and tracking_continuity_updates(owner_id)->>'unreadCount'='1'
    and tracking_continuity_updates(driver)->>'unreadCount'='1'
    and tracking_continuity_updates(admin_id)->>'unreadCount'='0','Private participant alerts remain active');
  foreach actor in array array[manager,driver] loop
    perform pg_temp.assert413(tracking_continuity_session_case(actor,sess)->>'canReport'='false','Carrier is a reader only');
    perform pg_temp.denied413(format('select report_tracking_interruption(%L,%L,%L)',actor,sess,incident),'FORBIDDEN');
  end loop;
  perform pg_temp.denied413(format('select report_tracking_interruption(%L,%L,%L)',stranger,sess,incident),'NOT_FOUND');
  perform pg_temp.denied413(format('select report_tracking_interruption(%L,%L,%L)',owner_id,sess,gen_random_uuid()),'NOT_FOUND');
  perform pg_temp.denied413(format('select report_tracking_interruption(%L,%L,%L)',owner_id,gen_random_uuid(),incident),'NOT_FOUND');
  perform pg_temp.assert413(not exists(select from jsonb_array_elements(tracking_continuity_review_queue(admin_id,1)) x
    where x->>'id'=incident::text),'Unreported interruptions are absent from the queue');
  perform pg_temp.denied413(format('select review_tracking_continuity_case(%L,%L,%L,%L,%L,null,null)',
    admin_id,incident,'NEEDS_REVIEW','HOLD','No report has been made'),'TRACKING_CONTINUITY_CASE_CHANGED');
  perform pg_temp.denied413(format('select review_tracking_continuity_case(%L,%L,%L,%L,%L)',
    admin_id,incident,'NEEDS_REVIEW','DISMISS','No report has been made'),'TRACKING_CONTINUITY_CASE_CHANGED');
  perform pg_temp.assert413(not exists(select from tracking_continuity_case_reviews where case_id=incident)
    and not exists(select from audit_logs where entity_id=incident),'No automatic action or attempted write');
  perform acknowledge_tracking_continuity_update(owner_id,sess,incident);
  perform pg_temp.assert413(tracking_continuity_session_case(owner_id,sess)->>'canReport'='true',
    'Dismissing a notification does not make a report');

  -- A recovered interruption can still be reported. Neither reporting nor
  -- resending the request changes the recovery clock or decides the dispute.
  update tracking_continuity_cases set recovered_at=anchor+interval '32 minutes' where id=incident;
  saved:=report_tracking_interruption(owner_id,sess,incident);
  report_stamp:=(saved->>'reportedAt')::timestamptz;
  perform pg_temp.assert413(report_stamp is not null and saved->>'caseId'=incident::text
    and saved-array['caseId','reportedAt']='{}'::jsonb
    and report_tracking_interruption(owner_id,sess,incident)=saved,'Idempotent private receipt');
  result:=tracking_continuity_session_case(manager,sess);
  perform pg_temp.assert413(result->>'canReport'='false' and result->>'reportedAt'=saved->>'reportedAt'
    and result->>'reviewState'='NEEDS_REVIEW' and (result->>'recoveredAt')::timestamptz=anchor+interval '32 minutes'
    and not (result ?| array['reportedBy','reported_by','reviewReason','latitude','longitude','gpsAssignmentId']),
    'Partner sees request time, no actor identity, staff notes or position');
  select x into strict result from jsonb_array_elements(tracking_continuity_review_queue(admin_id,1)) x where x->>'id'=incident::text;
  perform pg_temp.assert413(result->>'reportedAt'=saved->>'reportedAt' and not (result ?| array['reportedBy','reported_by','latitude','longitude']),
    'Reported case reaches the existing staff queue without extra personal data');
  perform pg_temp.denied413(format('select review_tracking_continuity_case(%L,%L,%L,%L,%L,null,null)',
    admin_id,incident,'NEEDS_REVIEW','HOLD','Evidence has changed'),'TRACKING_CONTINUITY_CASE_CHANGED');
  perform pg_temp.assert413(review_tracking_continuity_case(admin_id,incident,'NEEDS_REVIEW','DISMISS',
    'The driver confirmed the recovery',anchor+interval '32 minutes',null)='DISMISSED','Evidence-aware decision');
  perform pg_temp.assert413(report_tracking_interruption(owner_id,sess,incident)=saved
    and (select count(*)=1 from audit_logs where entity_id=incident and action='TRACKING_INTERRUPTION_REPORTED')
    and (select count(*)=1 from tracking_continuity_case_reviews where case_id=incident)
    and tracking_continuity_session_case(owner_id,sess)->>'reviewState'='DISMISSED',
    'Retry after decision cannot reopen, apply a hold, or duplicate the report');

  -- Simulate the proposal already on file when the migration ran. Accept
  -- that precise revision later and verify it still promises automatic review.
  select manage_tracking_continuity_terms(owner_id,sess,jsonb_build_object('action','PROPOSE_TERMS','revision',s.revision,
    'continuityTerms',jsonb_build_object('reportingWindowMinutes',60))) into result from tracking_sessions s where s.id=sess;
  update tracking_continuity_terms set review_policy='AUTOMATIC',agreement_text=legacy_text where session_id=sess and state='PROPOSED';
  result:=manage_tracking_continuity_terms(manager,sess,jsonb_build_object('action','ACCEPT_TERMS','revision',result->'revision',
    'termsRevision',result#>'{continuityTerms,proposed,revision}'));
  perform pg_temp.assert413(result#>>'{continuityTerms,accepted,agreementText}'=legacy_text,'Prior consent unchanged');
  perform evaluate_tracking_continuity(anchor+interval '62 minutes',50);
  select id into strict previous_case from tracking_continuity_cases where session_id=sess and id<>incident;
  result:=tracking_continuity_session_case(owner_id,sess);
  perform pg_temp.assert413(result->>'reviewPolicy'='AUTOMATIC' and result->>'canReport'='false'
    and result->>'id'=previous_case::text and result->'reportedAt'='null'::jsonb
    and exists(select from jsonb_array_elements(tracking_continuity_review_queue(admin_id,1)) x where x->>'id'=previous_case::text),
    'Old agreement automatically reaches TRUST');
  perform pg_temp.denied413(format('select report_tracking_interruption(%L,%L,%L)',owner_id,sess,previous_case),'TRACKING_CONTINUITY_CASE_CHANGED');
  perform pg_temp.assert413(review_tracking_continuity_case(admin_id,previous_case,'NEEDS_REVIEW','HOLD',
    'Previously agreed automatic review',null,null)='ON_HOLD'
    and (select count(*)=before_push from native_push_outbox) and (select count(*)=before_mail from email_deliveries),
    'Legacy review and holds still work. Recording and reporting do not send mail or push');
  perform review_tracking_continuity_case(admin_id,previous_case,'ON_HOLD','RESTORE','Support confirmed access',null,null);
end $test$;
rollback;
