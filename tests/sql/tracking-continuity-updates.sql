-- FEAT-TRK-001. A real accepted agreement and clock sweep create only private in-app Updates.
begin;
-- The pre-team shipment is later attached to a legacy enterprise.
-- Seed that pre-394 grant via the private, postgres-only historical implementation.
set local search_path = public, extensions, pg_temp;
set local statement_timeout = '45s';

create function pg_temp.assert308(ok boolean, label text) returns void language plpgsql as $$
begin if ok is not true then raise exception '308: %', label; end if; end;
$$;
create function pg_temp.denied308(actor uuid, session_id uuid, case_id uuid) returns void language plpgsql as $$
begin
  begin perform public.acknowledge_tracking_continuity_update(actor, session_id, case_id);
  exception when raise_exception then if sqlerrm = 'NOT_FOUND' then return; end if; raise;
  end;
  raise exception '308: unexpected acknowledgement authorization';
end;
$$;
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
  imei text := '308' || lpad(floor(random() * 999999999999)::bigint::text, 12, '0');
  result jsonb;
  before_push bigint;
  before_mail bigint;
  enterprise uuid;
  invitation uuid;
  broker_case uuid;
begin
  select id into strict admin_id from profiles where role = 'ADMIN' and active order by id limit 1;
  foreach actor in array array[manager, driver, owner_id, stranger] loop
    insert into auth.users(id, email, email_confirmed_at, last_sign_in_at) values(actor, actor || '@example.invalid', anchor, anchor);
    update profiles set role = (case when id = manager then 'TRANSPORTER' when id = driver then 'DRIVER' else 'SHIPPER' end)::user_role,
      active = true where id = actor;
    perform accept_content_policy(actor, '2026-10-09');
  end loop;
  insert into organizations(id, name, handle, type) values(org, 'Continuity updates fleet', 'updates308-' || manager, 'TRANSPORT_COMPANY');
  insert into organization_members(user_id, organization_id, membership_role) values(manager, org, 'OWNER'), (driver, org, 'DRIVER');
  insert into drivers(user_id, organization_id, name, active) values(driver, org, 'Updates test driver', true);
  vehicle := (create_provider_vehicle(manager, '{"make":"Test","model":"Van","plate":"UPDATES-308","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}') ->> 'id')::uuid;
  perform update_fleet_driver_access(manager, jsonb_build_object('driver_user_id', driver, 'vehicle_id', vehicle, 'can_manage_tracking', true, 'can_manage_capacity', true));
  perform register_telematics_gateway(admin_id, gateway, 'Local updates gateway', encode(gen_random_bytes(32),'hex'), false);
  result := provision_telematics_device(admin_id, jsonb_build_object('gatewayId', gateway, 'gatewayDeviceId', 308,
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
  perform manage_tracking_continuity_terms(manager,sess,jsonb_build_object('action','ACCEPT_TERMS','revision',result->'revision',
    'termsRevision',result#>'{continuityTerms,proposed,revision}'));
  update provider_shipments set operational_status='IN_TRANSIT' where id=shipment;
  insert into provider_shipment_events(shipment_id,status,event_type,created_by,created_at) values(shipment,'IN_TRANSIT','STATUS',driver,anchor);
  select count(*) into before_push from native_push_outbox;
  select count(*) into before_mail from email_deliveries;
  perform evaluate_tracking_continuity(anchor + interval '31 minutes',50);
  perform evaluate_tracking_continuity(anchor + interval '31 minutes',50);
  select id into strict incident from tracking_continuity_cases where session_id=sess;
  perform pg_temp.assert308((select count(*)=3 from tracking_continuity_update_receipts where case_id=incident),'one receipt per party after repeat sweep');
  foreach actor in array array[owner_id,driver,manager] loop
    result := tracking_continuity_updates(actor);
    perform pg_temp.assert308(result->>'unreadCount'='1' and result#>>'{items,0,sessionId}'=sess::text and result#>>'{items,0,caseId}'=incident::text,'exact private session');
    perform pg_temp.assert308(result#>>'{items,0,reference}'=(select s.reference from tracking_sessions s where s.id=sess),'existing private Tracking reference');
    perform pg_temp.assert308((result#>'{items,0}') - array['sessionId','caseId','reference','openedAt'] = '{}'::jsonb,'no location, contact, or review evidence');
  end loop;
  foreach actor in array array[stranger,admin_id] loop
    perform pg_temp.assert308(tracking_continuity_updates(actor)->>'unreadCount'='0','nonparty has no personal notification');
    perform pg_temp.denied308(actor,sess,incident);
  end loop;
  perform pg_temp.denied308(owner_id,gen_random_uuid(),incident);
  perform pg_temp.assert308(acknowledge_tracking_continuity_update(owner_id,sess,incident) and acknowledge_tracking_continuity_update(owner_id,sess,incident),'own idempotent acknowledgement');
  perform pg_temp.assert308(tracking_continuity_updates(owner_id)->>'unreadCount'='0' and tracking_continuity_updates(manager)->>'unreadCount'='1','others remain unread');
  update driver_permissions set can_manage_tracking=false where user_id=driver;
  perform pg_temp.assert308(tracking_continuity_updates(driver)->>'unreadCount'='0','driver permission revoked');
  perform pg_temp.denied308(driver,sess,incident);
  update organization_members set membership_role='DRIVER' where organization_id=org and user_id=manager;
  perform pg_temp.assert308(tracking_continuity_updates(manager)->>'unreadCount'='0','former fleet manager lost access');
  perform pg_temp.denied308(manager,sess,incident);
  update organization_members set membership_role='OWNER' where organization_id=org and user_id=manager;
  update tracking_continuity_cases set recovered_at=anchor+interval '32 minutes' where id=incident;
  perform pg_temp.assert308(tracking_continuity_updates(manager)->>'unreadCount'='0','recovered tracking removed from outstanding Updates');
  perform pg_temp.denied308(manager,sess,incident);
  perform pg_temp.assert308((select review_state='NEEDS_REVIEW' from tracking_continuity_cases where id=incident),'reader acknowledgement never changes review');
  -- Exercise the other source of ownership with a workspace owner and an actual invited Tracking reader.
  enterprise := (business_workspace_create(owner_id,jsonb_build_object('name','Updates enterprise',
    'handle','updates308-' || left(owner_id::text,12), 'kind','BROKER'))->>'id')::uuid;
  -- Existing enterprise owners/readers retain continuity access after signup retirement.
  update business_workspaces b set kind='SHIPPER'
    where b.id=enterprise and b.handle='updates308-'||left(owner_id::text,12)
      and business_workspace_permission(owner_id,b.id,'OWNER');
  if not found then raise exception 'HISTORICAL_BUSINESS_FIXTURE_NOT_RESTORED';end if;
  select (business_workspace_command(owner_id,enterprise,jsonb_build_object('action','INVITE','expectedVersion',w.version,
    'email',stranger || '@example.invalid','role','STAFF','tracking',true,'capacity',false))->>'invitationId')::uuid
    into strict invitation from business_workspaces w where w.id=enterprise;
  perform business_workspace_accept_invitation(stranger,invitation);
  update tracking_sessions set origin_kind='BROKER_REQUEST',workspace_id=enterprise where id=sess;
  perform pg_temp.assert308((select tracking229_can_read(stranger,s) from tracking_sessions s where s.id=sess),'team member genuinely has Tracking read access');
  insert into tracking_continuity_cases(session_id,terms_revision,shipment_id,vehicle_id,gps_assignment_id,gap_started_at,deadline_at,opened_at)
    select c.session_id,c.terms_revision,c.shipment_id,c.vehicle_id,c.gps_assignment_id,anchor+interval '1 hour',anchor+interval '90 minutes',anchor+interval '91 minutes'
    from tracking_continuity_cases c where c.id=incident returning id into broker_case;
  perform pg_temp.assert308(tracking_continuity_updates(owner_id)#>>'{items,0,caseId}'=broker_case::text,'workspace owner receives own case once');
  perform pg_temp.assert308(tracking_continuity_updates(stranger)->>'unreadCount'='0','staff Tracking access does not imply owner notification');
  perform pg_temp.denied308(stranger,sess,broker_case);
  perform pg_temp.assert308(tracking_continuity_session_case(stranger,sess)->>'canReport'='false'
    and tracking_continuity_session_case(owner_id,sess)->>'canReport'='true','Only the current shipment owner can request review');
  begin
    perform report_tracking_interruption(stranger,sess,broker_case);
    raise exception 'Tracking staff cannot report as the owner';
  exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
  perform report_tracking_interruption(owner_id,sess,broker_case);
  update business_workspace_members set can_view_tracking=false where workspace_id=enterprise and user_id=owner_id;
  perform pg_temp.assert308(tracking_continuity_updates(owner_id)->>'unreadCount'='0','removed Tracking permission hides outstanding owner update');
  perform pg_temp.denied308(owner_id,sess,broker_case);
  begin
    perform report_tracking_interruption(owner_id,sess,broker_case);
    raise exception 'Former owner read access must be rechecked even on replay';
  exception when raise_exception then if sqlerrm<>'NOT_FOUND' then raise;end if;end;

  perform pg_temp.assert308((select count(*)=before_push from native_push_outbox) and (select count(*)=before_mail from email_deliveries),'no outbound deliveries');
  perform pg_temp.assert308(not has_function_privilege('authenticated','tracking_continuity_updates(uuid)','execute') and
    not has_function_privilege('anon','acknowledge_tracking_continuity_update(uuid,uuid,uuid)','execute') and
    not has_function_privilege('service_role','tracking_continuity_update_recipients(uuid)','execute') and
    not has_table_privilege('service_role','tracking_continuity_update_receipts','select'), 'no direct receipt access');
end;
$test$;
rollback;
