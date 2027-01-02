-- FEAT-TRK-001. A fleet's agreement protects only the consenting parties'
-- shipment. A manager always retains the right to remove driver permissions.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.assert419(ok boolean,label text) returns void language plpgsql as $$
begin if ok is not true then raise exception '419: %',label;end if;end $$;
create function pg_temp.hidden419(statement text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when raise_exception then if sqlerrm='NOT_FOUND' then return;end if;raise;end;
 raise exception '419: expected an inaccessible record';
end $$;

do $test$
declare
 admin_id uuid;
 manager uuid:=gen_random_uuid();driver uuid:=gen_random_uuid();owner_id uuid:=gen_random_uuid();
 stranger uuid:=gen_random_uuid();org uuid:=gen_random_uuid();gateway uuid:=gen_random_uuid();
 managed uuid:=gen_random_uuid();employee uuid:=gen_random_uuid();phone uuid:=gen_random_uuid();
 ordinary uuid:=gen_random_uuid();vehicle uuid;load_id uuid;sess uuid;actor uuid;place_ids text[];
 imei text:='419'||lpad(floor(random()*999999999999)::bigint::text,12,'0');
 token text:=encode(gen_random_bytes(32),'hex');
 result jsonb;permission jsonb;event jsonb;masked jsonb;receipt timestamptz;role_name text;
begin
 select id into strict admin_id from profiles where role='ADMIN' and active order by id limit 1;
 foreach actor in array array[manager,driver,owner_id,stranger] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(actor,actor||'@example.invalid',now(),now());
  update profiles set role=(case when id=manager then 'TRANSPORTER' when id=driver then 'DRIVER' else 'SHIPPER' end)::user_role,
    active=true where id=actor;
  perform accept_content_policy(actor,'2026-10-09');
 end loop;
 insert into organizations(id,name,handle,type) values(org,'Fleet consent test','consent419-'||manager,'TRANSPORT_COMPANY');
 insert into organization_members(user_id,organization_id,membership_role) values(manager,org,'OWNER'),(driver,org,'DRIVER');
 insert into drivers(user_id,organization_id,name,active) values(driver,org,'Assigned driver',true);
 vehicle:=(create_provider_vehicle(manager,'{"make":"Test","model":"Van","plate":"PRIVATE-419","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 permission:=jsonb_build_object('driver_user_id',driver,'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',true);
 perform update_fleet_driver_access(manager,permission);
 perform register_telematics_gateway(admin_id,gateway,'Consent test',token,false);
 result:=provision_telematics_device(admin_id,jsonb_build_object('gatewayId',gateway,'gatewayDeviceId',419,
   'imei',imei,'protocol','gt06','protocolDeviceId',imei,'ownerOrganizationId',org,'label','Consent hardware','synthetic',false,'modelProfile','UNVERIFIED'));
 perform assign_telematics_device(manager,jsonb_build_object('deviceId',result->>'id','vehicleId',vehicle,'expectedRevision',result->>'revision'));
 select array_agg(id order by id) into place_ids from (select id from place_catalog where latitude is not null order by id limit 2) places;

 -- The first shipment stays on phone. The three after it all use the same
 -- physical tracker, but their agreements are independent.
 foreach load_id in array array[phone,managed,employee,ordinary] loop
  perform loadgistic_tracking.create_provider_tracking_with_recipients(manager,jsonb_build_object(
    'id',load_id,'vehicle_id',vehicle,'origin_place_ref',place_ids[1],'destination_place_ref',place_ids[2],
    'cargo_summary','Local consent fixture','tracking_mode','LOCATION_AND_STATUS','expected_delivery_date',current_date+2,
    'code','LGX-'||upper(substr(replace(load_id::text,'-',''),1,8)),'customer_email',owner_id||'@example.invalid',
    'customer_email_digest',encode(gen_random_bytes(32),'hex'),'tracking_code_hash',encode(gen_random_bytes(32),'hex'),
    'review_code_hash',encode(gen_random_bytes(32),'hex')));
  if load_id=phone then
   insert into provider_shipment_events(shipment_id,status,event_type,location_area,location_lat,location_lng,
     location_precision_km,location_source,created_by,created_at)
    values(phone,'CREATED','LOCATION','Phone only',-50,-30,10,'DEVICE_OBSCURED',driver,clock_timestamp());
   perform select_telematics_location_source(manager,jsonb_build_object('vehicleId',vehicle,'source','GPS',
     'precisionKm',10,'expectedRevision','1970-01-01T00:00:00Z'));
  end if;
 end loop;
 event:=jsonb_build_object('gatewayDeviceId',419,'protocol','gt06','protocolDeviceId',imei,
   'valid',true,'latitude',9.031,'longitude',38.748,'speedKph',20,'course',90,'attributes','{}'::jsonb);
 receipt:=clock_timestamp();
 perform ingest_telematics_position(token,event||jsonb_build_object('eventKey','419:before','observedAt',receipt,'receivedAt',receipt));
 foreach load_id in array array[employee,managed] loop
  select id into strict sess from tracking_sessions where shipment_id=load_id;
  select manage_tracking_continuity_terms(owner_id,sess,jsonb_build_object('action','PROPOSE_TERMS','revision',s.revision,
    'continuityTerms',jsonb_build_object('reportingWindowMinutes',30))) into result from tracking_sessions s where s.id=sess;
  perform manage_tracking_continuity_terms(case when load_id=managed then manager else driver end,sess,
    jsonb_build_object('action','ACCEPT_TERMS','revision',result->'revision','termsRevision',result#>'{continuityTerms,proposed,revision}'));
 end loop;
 perform pg_temp.assert419(tracking_selected_location(phone)->>'location_source'='DEVICE_OBSCURED'
   and tracking_session_detail(driver,sess)#>>'{shipment,current_location,location_source}'='TELEMATICS'
   and tracking_selected_location(employee)->>'location_source'='TELEMATICS'
   and tracking_selected_location(ordinary)->>'location_source'='TELEMATICS','Baseline access before revocation');
 perform update_fleet_driver_access(manager,permission||'{"can_manage_tracking":false}');
 perform pg_temp.assert419(tracking_selected_location(managed) is null,'No pre-agreement fix on the independent path');
 receipt:=clock_timestamp();
 perform ingest_telematics_position(token,event||jsonb_build_object('eventKey','419:after','observedAt',receipt,'receivedAt',receipt));
 masked:=tracking_session_detail(owner_id,sess)#>'{shipment,current_location}';
 perform pg_temp.assert419(masked->>'location_source'='TELEMATICS' and masked->>'location_precision_km'='10'
  and masked->>'location_lat'<>'9.031' and masked->>'location_lng'<>'38.748'
  and masked=provider_tracking_detail(manager,managed::text)->'latest_location'
  and not (masked ?| array['imei','deviceId','assignmentId','driverId','gatewayId']),
  'Shipment owner and fleet manager still see the masked vehicle position');
 perform pg_temp.assert419(tracking_selected_location(phone) is null and tracking_selected_location(employee) is null
  and tracking_selected_location(ordinary) is null,'Permission removal applies to phone, driver-signed and unagreed loads');
 perform pg_temp.hidden419(format('select tracking_session_detail(%L,%L)',driver,sess));
 perform pg_temp.hidden419(format('select tracking_session_detail(%L,%L)',stranger,sess));
 perform pg_temp.hidden419(format('select tracking_continuity_session_case(%L,%L)',driver,sess));
 perform pg_temp.assert419(provider_tracking_detail(driver,managed::text) is null
   and provider_guest_tracking(managed,'SHIPPER')->'current_location'='null'::jsonb
   and (select not tracking229_can_manage(driver,s) and not tracking229_can_locate(driver,s)
     and not tracking229_can_read_proof(driver,s)
     and tracking229_shipment_projection(s,false)->'current_location'='null'::jsonb
    from tracking_sessions s where s.id=sess),
   'Driver has no alternate shipment, proof or location access. A role or status-only link cannot expose GPS');

 update tracking_continuity_terms set device_alerts=false where session_id=sess;
 perform pg_temp.assert419(tracking_selected_location(managed) is null,'No retroactive expansion to older terms');
 update tracking_continuity_terms set device_alerts=true where session_id=sess;
 update tracking_sessions set provider_location_consent=false where id=sess;
 perform pg_temp.assert419(tracking_selected_location(managed) is null,'No position without location consent');
 update tracking_sessions set provider_location_consent=true where id=sess;
 update profiles set active=false where id=manager;
 perform pg_temp.assert419(tracking_selected_location(managed) is null,'Fleet signer must still be authorized');
 update profiles set active=true where id=manager;
 update drivers set active=false where user_id=driver;
 perform pg_temp.assert419(tracking_selected_location(managed) is null,'Current driver assignment required');
 update drivers set active=true where user_id=driver;
 perform pg_temp.assert419(tracking_selected_location(managed)=masked,'Assignment and both parties are active');
 update provider_shipments set guest_expires_at=clock_timestamp()-interval '1 minute' where id=managed;
 perform pg_temp.assert419(tracking_selected_location(managed) is null,'Expired sharing does not continue');
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.assert419(not has_function_privilege(role_name,'public.tracking_selected_location(uuid)','EXECUTE')
    and not has_function_privilege(role_name,
      'loadgistic_tracking.fleet_accepted_trip_gps(public.provider_shipments,public.tracking_sessions,public.tracking_continuity_terms)','EXECUTE'),
    'Internal predicates and private resolver remain private');
 end loop;
end $test$;
rollback;
