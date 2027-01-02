-- FEAT-TRK-001. Bilateral opt-in for one assigned phone on one shipment only.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.assert415(ok boolean,label text) returns void language plpgsql as $$
begin if ok is not true then raise exception '415: %',label;end if;end $$;
create function pg_temp.denied415(command text,expected text) returns void language plpgsql as $$
begin
 begin execute command;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '415: expected %',expected;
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
  vehicle uuid;
  sess uuid;
  incident uuid;
  actor uuid;
  place_ids text[];
  anchor timestamptz:=clock_timestamp();
  auth_id uuid:=gen_random_uuid();
  phone uuid:=gen_random_uuid();
  other_shipment uuid:=gen_random_uuid();
  other_sess uuid;
  secret text:=encode(gen_random_bytes(32),'hex');
  capability text:=encode(gen_random_bytes(32),'hex');
  second_capability text:=encode(gen_random_bytes(32),'hex');
  binding jsonb;result jsonb;proposal jsonb;decision jsonb;fix jsonb;details jsonb;
  epoch uuid;stamp timestamptz;role_name text;
begin
  select id into strict admin_id from profiles where role = 'ADMIN' and active order by id limit 1;
  foreach actor in array array[manager, driver, owner_id, stranger] loop
    insert into auth.users(id, email, email_confirmed_at, last_sign_in_at) values(actor, actor || '@example.invalid', anchor, anchor);
    update profiles set role = (case when id = manager then 'TRANSPORTER' when id = driver then 'DRIVER' else 'SHIPPER' end)::user_role,
      active = true where id = actor;
    perform accept_content_policy(actor, '2026-10-09');
  end loop;
  insert into organizations(id, name, handle, type) values(org, 'Continuity updates fleet', 'updates415-' || manager, 'TRANSPORT_COMPANY');
  insert into organization_members(user_id, organization_id, membership_role) values(manager, org, 'OWNER'), (driver, org, 'DRIVER');
  insert into drivers(user_id, organization_id, name, active) values(driver, org, 'Updates test driver', true);
  vehicle := (create_provider_vehicle(manager, '{"make":"Test","model":"Van","plate":"UPDATES-415","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}') ->> 'id')::uuid;
  perform update_fleet_driver_access(manager, jsonb_build_object('driver_user_id', driver, 'vehicle_id', vehicle, 'can_manage_tracking', true, 'can_manage_capacity', true));

  insert into auth.sessions(id,user_id,created_at,updated_at) values(auth_id,driver,clock_timestamp(),clock_timestamp());
  binding:=register_phone_location_installation(driver,phone,secret,vehicle,false,auth_id);
  select array_agg(id order by id) into place_ids from (select id from place_catalog where latitude is not null order by id limit 2) places;
  perform loadgistic_tracking.create_provider_tracking_with_recipients(manager, jsonb_build_object('id',shipment, 'vehicle_id',vehicle,
    'origin_place_ref',place_ids[1], 'destination_place_ref',place_ids[2], 'cargo_summary','Local Updates fixture',
    'tracking_mode','LOCATION_AND_STATUS','expected_delivery_date',current_date + 2,
    'code','LGX-' || upper(substr(replace(shipment::text,'-',''),1,8)), 'customer_email',owner_id || '@example.invalid',
    'customer_email_digest',encode(gen_random_bytes(32),'hex'), 'tracking_code_hash',encode(gen_random_bytes(32),'hex'),
    'review_code_hash',encode(gen_random_bytes(32),'hex')));
  select id into strict sess from tracking_sessions where shipment_id=shipment;
  perform loadgistic_tracking.create_provider_tracking_with_recipients(manager,jsonb_build_object('id',other_shipment,'vehicle_id',vehicle,
    'origin_place_ref',place_ids[1],'destination_place_ref',place_ids[2],'cargo_summary','Separate shipment',
    'tracking_mode','LOCATION_AND_STATUS','expected_delivery_date',current_date+2,
    'code','LGX-'||upper(substr(replace(other_shipment::text,'-',''),1,8)),'customer_email',owner_id||'@example.invalid',
    'customer_email_digest',encode(gen_random_bytes(32),'hex'),'tracking_code_hash',encode(gen_random_bytes(32),'hex'),
    'review_code_hash',encode(gen_random_bytes(32),'hex')));
  select id into strict other_sess from tracking_sessions where shipment_id=other_shipment;

  foreach role_name in array array['anon','authenticated','service_role'] loop
   perform pg_temp.assert415(not has_function_privilege(role_name,'loadgistic_tracking.trip_phone(public.tracking_sessions,timestamptz)','EXECUTE')
      and not has_function_privilege(role_name,'loadgistic_tracking.phone_trip_sweep(timestamptz,integer,integer,integer)','EXECUTE')
      and not has_function_privilege(role_name,'loadgistic_tracking.confirm_trip_phone_fix()','EXECUTE')
      and not has_function_privilege(role_name,'public.accept_exact_tracking_terms(uuid,public.tracking_sessions,bigint)','EXECUTE'),
      'No direct sweep, binding or decision access');
  end loop;

  result:=tracking_session_terms_detail(owner_id,sess);
  proposal:=jsonb_build_object('action','PROPOSE_TERMS','revision',result->'revision',
    'continuityTerms',jsonb_build_object('reportingWindowMinutes',30,'reportingSource','PHONE'));
  perform pg_temp.assert415(result#>>'{continuityTerms,reportingSource}'='PHONE'
    and result#>>'{continuityTerms,phoneReady}'='false' and result#>>'{continuityTerms,canPropose}'='false',
    'Registration and location consent alone are insufficient');
  perform pg_temp.denied415(format('select manage_tracking_continuity_terms(%L,%L,%L)',owner_id,sess,proposal),'TRACKING_PHONE_REQUIRED');
  perform issue_registered_tracking_device_lease(driver,shipment,phone,secret,capability,10);
  perform issue_registered_tracking_device_lease(driver,other_shipment,phone,secret,second_capability,10);
  perform pg_temp.denied415(format('select manage_tracking_continuity_terms(%L,%L,%L)',owner_id,sess,proposal),'TRACKING_PHONE_REQUIRED');
  stamp:=clock_timestamp();
  fix:=jsonb_build_object('lat',9.02,'lng',38.71,'area','Around current device area','precision_km',10,
    'source','DEVICE_OBSCURED','observed_at',stamp,'report_id',gen_random_uuid());
  result:=report_tracking_device_location(capability,fix);
  select trip_epoch into strict epoch from tracking_device_leases where token_digest=capability;
  perform pg_temp.assert415(result->>'recorded'='true' and epoch is not null and
    exists(select from phone_location_report_receipts where report_id=(fix->>'report_id')::uuid and trip_epoch=epoch and not work_shift_fix),
    'Only a committed background fix is linked to this shipment');
  result:=report_tracking_device_location(capability,fix||jsonb_build_object('report_id',gen_random_uuid(),'observed_at',clock_timestamp()));
  perform pg_temp.assert415(result->>'reason'='THROTTLED' and (select count(*)=1 from phone_location_report_receipts where trip_epoch=epoch),
    'A throttled upload cannot extend continuity');
  details:=tracking_session_terms_detail(driver,sess)->'continuityTerms';
  perform pg_temp.assert415(details->>'phoneReady'='true' and details->>'canPropose'='true'
   and details->>'phoneReportingActive'='false' and (details->>'lastPhoneReportAt')::timestamptz=stamp
   and not exists(select from tracking_continuity_terms where session_id=sess)
   and tracking_session_terms_detail(owner_id,other_sess)#>>'{continuityTerms,phoneReady}'='false'
   and tracking_session_terms_detail(manager,sess)#>>'{continuityTerms,canPropose}'='false',
    'No implicit consent, fleet manager substitution or cross-load readiness');
  perform pg_temp.denied415(format('select manage_tracking_continuity_terms(%L,%L,%L)',manager,sess,proposal),'FORBIDDEN');
  perform pg_temp.denied415(format('select manage_tracking_continuity_terms(%L,%L,%L)',stranger,sess,proposal),'FORBIDDEN');
  perform pg_temp.denied415(format('select manage_tracking_continuity_terms(%L,%L,%L)',owner_id,sess,
    proposal#-'{continuityTerms,reportingSource}'),'TRACKING_SESSION_CHANGED');
  perform pg_temp.denied415(format('select manage_tracking_continuity_terms(%L,%L,%L)',owner_id,sess,
    jsonb_set(proposal,'{continuityTerms,reportingSource}','"CELL"')),'INVALID_TRACKING_INPUT');
  perform pg_temp.denied415(format('select manage_tracking_continuity_terms(%L,%L,%L)',owner_id,sess,
    jsonb_set(proposal,'{continuityTerms,reportingWindowMinutes}','29')),'INVALID_TRACKING_INPUT');

  result:=manage_tracking_continuity_terms(owner_id,sess,proposal);
  decision:=jsonb_build_object('action','ACCEPT_TERMS','revision',result->'revision','termsRevision',result#>'{continuityTerms,proposed,revision}');
  perform pg_temp.assert415(result#>>'{continuityTerms,proposed,reportingSource}'='PHONE'
    and result#>>'{continuityTerms,proposed,agreementText}'='Keep the assigned phone reporting during this shipment. Missed reports are saved privately. The shipment owner can request a review.'
    and result#>>'{continuityTerms,canDecide}'='false' and result#>>'{continuityTerms,phoneReportingActive}'='false'
    and tracking_session_terms_detail(driver,sess)#>>'{continuityTerms,canDecide}'='true'
    and tracking_session_terms_detail(manager,sess)#>>'{continuityTerms,canDecide}'='false',
    'Source-specific opt-in requires the assigned driver');
  perform pg_temp.denied415(format('select manage_tracking_continuity_terms(%L,%L,%L)',manager,sess,decision),'FORBIDDEN');
  perform pg_temp.denied415(format('select manage_tracking_continuity_terms(%L,%L,%L)',owner_id,sess,decision),'FORBIDDEN');
  perform pg_temp.denied415(format('select accept_exact_tracking_terms(%L,s,1) from tracking_sessions s where id=%L',driver,sess),
    'TRACKING_TERMS_ACCEPTANCE_REQUIRED');
  begin
    perform revoke_tracking_device_lease(capability);
    details:=tracking_session_terms_detail(driver,sess)->'continuityTerms';
    perform pg_temp.assert415(details->>'canDecide'='false' and details->>'canDecline'='true','Decline remains possible when device disconnected');
    perform pg_temp.denied415(format('select manage_tracking_continuity_terms(%L,%L,%L)',driver,sess,decision),'TRACKING_PHONE_REQUIRED');
    perform manage_tracking_continuity_terms(driver,sess,decision||'{"action":"DECLINE_TERMS"}');
    raise exception using errcode='ZX415',message='restore live lease';
  exception when sqlstate 'ZX415' then null;end;
  result:=manage_tracking_continuity_terms(driver,sess,decision);
  details:=result->'continuityTerms';
  perform pg_temp.assert415(details->>'phoneReportingActive'='true' and details#>>'{accepted,reportingSource}'='PHONE'
    and details::text !~* '(binding|epoch|installation|lease|latitude|longitude|device_id)'
    and exists(select from tracking_continuity_terms where session_id=sess and state='ACCEPTED'
      and review_policy='PARTNER_REPORT' and phone_epoch=epoch)
    and not (tracking_session_detail(owner_id,sess)?'continuityTerms'),
    'No device data in the terms, no terms in ordinary detail');
  perform evaluate_tracking_continuity(clock_timestamp()+interval '34 minutes',100);
  perform pg_temp.assert415(not exists(select from tracking_continuity_cases where session_id=sess),
    'No missed-report clock before pickup');
  anchor:=clock_timestamp();
  update provider_shipments set operational_status='IN_TRANSIT' where id in(shipment,other_shipment);
  insert into provider_shipment_events(shipment_id,status,event_type,created_by,created_at)
   values(shipment,'IN_TRANSIT','STATUS',driver,anchor),(other_shipment,'IN_TRANSIT','STATUS',driver,anchor);

  -- Paused monitoring for expired, rotated and revoked authority. Restoring a
  -- driver permission must not revive consent silently.
  begin
    perform issue_registered_tracking_device_lease(driver,shipment,phone,secret,encode(gen_random_bytes(32),'hex'),10);
    perform evaluate_tracking_continuity(anchor+interval '34 minutes',100);
    perform pg_temp.assert415(tracking_session_terms_detail(owner_id,sess)#>>'{continuityTerms,phoneReportingActive}'='false'
     and not exists(select from tracking_continuity_cases where session_id=sess),'Rotated lease cannot inherit consent');
    raise exception using errcode='ZX415',message='restore lease';
  exception when sqlstate 'ZX415' then null;end;
  begin
    update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=auth_id;
    perform evaluate_tracking_continuity(anchor+interval '34 minutes',100);
    perform pg_temp.assert415(tracking_session_terms_detail(owner_id,sess)#>>'{continuityTerms,phoneReportingActive}'='false'
     and not exists(select from tracking_continuity_cases where session_id=sess),'Expired auth cannot trigger a report');
    raise exception using errcode='ZX415',message='restore session';
  exception when sqlstate 'ZX415' then null;end;
  begin
    update driver_permissions set can_manage_tracking=false where user_id=driver;
    update driver_permissions set can_manage_tracking=true where user_id=driver;
    perform evaluate_tracking_continuity(anchor+interval '34 minutes',100);
    perform pg_temp.assert415(tracking_session_terms_detail(owner_id,sess)#>>'{continuityTerms,phoneReportingActive}'='false'
     and not exists(select from tracking_continuity_cases where session_id=sess),'Removed permission retires prior consent');
    raise exception using errcode='ZX415',message='restore permissions';
  exception when sqlstate 'ZX415' then null;end;
  begin
    -- Simulate the next eligible, genuine background receipt between sweeps.
    insert into phone_location_report_receipts(binding_id,report_id,observed_at,created_at,trip_epoch)
     values((binding->>'bindingId')::uuid,gen_random_uuid(),anchor+interval '31 minutes',anchor+interval '31 minutes',epoch);
    perform evaluate_tracking_continuity(anchor+interval '34 minutes',100);
    perform evaluate_tracking_continuity(anchor+interval '35 minutes',100);
    perform pg_temp.assert415((select count(*)=1 and bool_and(recovered_at=anchor+interval '31 minutes')
      from tracking_continuity_cases where session_id=sess)
     and not exists(select from tracking_continuity_update_receipts u join tracking_continuity_cases c on c.id=u.case_id
      where c.session_id=sess),'Recently recovered gap is saved once and no longer alerts');
    raise exception using errcode='ZX415',message='restore receipts';
  exception when sqlstate 'ZX415' then null;end;

  perform evaluate_tracking_continuity(anchor+interval '29 minutes',100);
  perform pg_temp.assert415(not exists(select from tracking_continuity_cases where session_id=sess),'Respect the agreement window');
  perform evaluate_tracking_continuity(anchor+interval '31 minutes',100);
  perform evaluate_tracking_continuity(anchor+interval '32 minutes',100);
  select id into strict incident from tracking_continuity_cases where session_id=sess;
  details:=tracking_continuity_session_case(owner_id,sess);
  perform pg_temp.assert415(details->>'reportingSource'='PHONE' and details->>'reviewPolicy'='PARTNER_REPORT'
    and details->>'canReport'='true' and (details->>'deadlineAt')::timestamptz=anchor+interval '30 minutes'
    and (select count(*)=3 from tracking_continuity_update_receipts where case_id=incident)
    and not exists(select from tracking_continuity_cases where session_id=other_sess)
    and not exists(select from jsonb_array_elements(tracking_continuity_review_queue(admin_id,1)) x where x->>'id'=incident::text),
    'Only this shipment and its partners see one interruption');
  perform pg_temp.denied415(format('select report_tracking_interruption(%L,%L,%L)',driver,sess,incident),'FORBIDDEN');
  perform report_tracking_interruption(owner_id,sess,incident);
  perform pg_temp.assert415(exists(select from jsonb_array_elements(tracking_continuity_review_queue(admin_id,1)) x
   where x->>'id'=incident::text and x->>'reportingSource'='PHONE'),'Review starts only after owner report');
  perform pg_temp.denied415(format('select review_tracking_continuity_case(%L,%L,%L,%L,%L,null,null)',
    admin_id,incident,'NEEDS_REVIEW','HOLD','Phone missed a report'),'INVALID_TRACKING_CONTINUITY_DECISION');
  perform pg_temp.denied415(format('select review_tracking_continuity_case(%L,%L,%L,%L,%L)',
    admin_id,incident,'NEEDS_REVIEW','HOLD','Phone missed a report'),'INVALID_TRACKING_CONTINUITY_DECISION');
  begin
    insert into phone_location_report_receipts(binding_id,report_id,observed_at,created_at,trip_epoch)
     values((binding->>'bindingId')::uuid,gen_random_uuid(),anchor+interval '33 minutes',anchor+interval '33 minutes',epoch);
    perform evaluate_tracking_continuity(anchor+interval '34 minutes',100);
    perform pg_temp.assert415((select recovered_at=anchor+interval '33 minutes' and tracking_ended_at is null
      from tracking_continuity_cases where id=incident),'Recovery needs the same phone and shipment');
    raise exception using errcode='ZX415',message='restore interruption';
  exception when sqlstate 'ZX415' then null;end;
  perform revoke_tracking_device_lease(capability);
  perform evaluate_tracking_continuity(anchor+interval '35 minutes',100);
  perform pg_temp.assert415((select tracking_ended_at=anchor+interval '35 minutes' and recovered_at is null
     from tracking_continuity_cases where id=incident)
    and tracking_session_terms_detail(owner_id,sess)#>>'{continuityTerms,phoneReportingActive}'='false'
    and tracking_continuity_updates(owner_id)->>'unreadCount'='0','Stop ends checks without pretending recovery');
  perform review_tracking_continuity_case(admin_id,incident,'NEEDS_REVIEW','DISMISS',
    'Contacted the driver and confirmed device issue',null,anchor+interval '35 minutes');
end $test$;
rollback;
