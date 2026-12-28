-- FEAT-GPS-001 / ADR-080. Own synthetic identities/devices; every write rolls back.
begin;
do $catalog$
declare nearby jsonb;far jsonb;
begin
 -- A controlled catalog edge keeps the distance test independent of expanded coverage.
 insert into public.place_catalog(id,name,normalized_name,place_type,latitude,longitude,source,country_name,country_code)
 values('test312:catalog-edge','Catalog edge fixture','catalog edge fixture','town',0,-30,'TEST','Ethiopia','ET');
 nearby:=public.provider_capacity_nearest_place(0,-29.78);
 far:=public.provider_capacity_nearest_place(0,-29.76);
 if nearby->>'place_ref' is distinct from 'test312:catalog-edge'
  or nearby->>'place_label' is distinct from 'Catalog edge fixture, Ethiopia'
  or far->>'place_ref' is not null or far->>'place_label' is distinct from 'current device area'
  or public.provider_capacity_nearest_place(91,0) is not null
 then raise exception 'CATALOG_DISTANCE_OR_FALLBACK_CHANGED';end if;
 if not has_function_privilege('service_role','provider_capacity_nearest_place(double precision,double precision)','EXECUTE')
  or has_function_privilege('anon','provider_capacity_nearest_place(double precision,double precision)','EXECUTE')
  or has_function_privilege('authenticated','provider_capacity_nearest_place(double precision,double precision)','EXECUTE')
  or has_function_privilege('service_role','apply_telematics_capacity_location(uuid)','EXECUTE')
 then raise exception 'CATALOG_LOCATION_PRIVILEGES_CHANGED';end if;
end $catalog$;
create function pg_temp.gps_denied(statement text,expected text) returns void language plpgsql as $$
declare denied boolean:=false;before_state jsonb;
begin
 select jsonb_build_object('devices',(select jsonb_agg(to_jsonb(d) order by id) from telematics_devices d),
  'positions',(select jsonb_agg(to_jsonb(p) order by id) from telematics_positions p),
  'commands',(select jsonb_agg(to_jsonb(c) order by id) from telematics_commands c),
  'audit',(select count(*) from audit_logs)) into before_state;
 begin execute statement;exception when others then if sqlerrm<>expected then raise;end if;denied:=true;end;
 if not denied then raise exception 'TELEMATICS_DENIAL_MISSING: %',expected;end if;
 if before_state is distinct from jsonb_build_object('devices',(select jsonb_agg(to_jsonb(d) order by id) from telematics_devices d),
  'positions',(select jsonb_agg(to_jsonb(p) order by id) from telematics_positions p),
  'commands',(select jsonb_agg(to_jsonb(c) order by id) from telematics_commands c),'audit',(select count(*) from audit_logs))
  then raise exception 'TELEMATICS_DENIAL_MUTATED_STATE: %',expected;end if;
end $$;
do $test$
declare owner_id uuid:=gen_random_uuid();other_owner uuid:=gen_random_uuid();employee uuid:=gen_random_uuid();admin_id uuid:=gen_random_uuid();
 org_id uuid:=gen_random_uuid();other_org uuid:=gen_random_uuid();gateway_id uuid:=gen_random_uuid();real_gateway uuid:=gen_random_uuid();
 digest text:=encode(extensions.digest(gen_random_uuid()::text,'sha256'),'hex');real_digest text:=encode(extensions.digest(gen_random_uuid()::text,'sha256'),'hex');
 truck uuid;other_truck uuid;replacement uuid;device uuid;real_device uuid;revision text;selection_revision text;capacity_id uuid;ownership_request uuid;
 result jsonb;command jsonb;fix jsonb;rows jsonb;job jsonb;step jsonb;engine_command jsonb;published jsonb;old_assignment uuid;nearby_place jsonb;
 stamp timestamptz;nonce uuid:=gen_random_uuid();location_time timestamptz;broker_actor uuid:=gen_random_uuid();broker_workspace uuid;connection_id uuid;
begin
 insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_app_meta_data,raw_user_meta_data) values
  (owner_id,'falmatad97+gps-owner-'||owner_id||'@gmail.com',now(),now(),'{"fixture_source":"loadgistic"}','{"fixture_key":"user-transporter"}'),
  (other_owner,'falmatad97+gps-other-'||other_owner||'@gmail.com',now(),now(),'{"fixture_source":"loadgistic"}','{"fixture_key":"user-transporter"}'),
  (employee,'gps-employee-'||employee||'@loadgistic.local',now(),now(),'{"fixture_source":"loadgistic"}','{}'),
  (admin_id,'gps-admin-'||admin_id||'@loadgistic.local',now(),now(),'{"fixture_source":"loadgistic"}','{}'),
  (broker_actor,'gps-broker-'||broker_actor||'@example.invalid',now(),now(),'{"fixture_source":"loadgistic"}','{}');
 update profiles set role='TRANSPORTER',active=true,drives_truck=true where id=owner_id;
 update profiles set role='TRANSPORTER',active=true,drives_truck=false where id=other_owner;
 update profiles set role='ADMIN',active=true where id=admin_id;
 update profiles set role='SHIPPER',active=true where id=broker_actor;
 insert into organizations(id,name,handle,type,city,city_place_ref,public_visibility) values
  (org_id,'Synthetic GPS owner','gps-'||org_id,'TRANSPORT_COMPANY','Addis Ababa',(select id from place_catalog where normalized_name='addis ababa' limit 1),'PUBLIC'),
  (other_org,'Synthetic other GPS owner','gps-'||other_org,'TRANSPORT_COMPANY','Addis Ababa',(select id from place_catalog where normalized_name='addis ababa' limit 1),'PUBLIC');
 insert into organization_members(user_id,organization_id,membership_role) values(owner_id,org_id,'OWNER'),(other_owner,other_org,'OWNER');
 insert into company_pages(organization_id,published,base_region_code,contact_phone,show_contact_phone)
 values(org_id,true,'ADDIS_ABABA','+251900000151',true);
 broker_workspace:=(business_workspace_create(broker_actor,jsonb_build_object('name','GPS broker','handle','gps-broker-'||left(broker_actor::text,12),'kind','BROKER'))->>'id')::uuid;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=broker_actor;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(broker_actor,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',broker_workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||broker_workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(broker_workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 perform accept_content_policy(owner_id,'2026-10-09');perform accept_content_policy(other_owner,'2026-10-09');
 perform fleet_accept_invitation(employee,fleet_invite_driver(owner_id,jsonb_build_object('email','gps-employee-'||employee||'@loadgistic.local','name','Synthetic GPS employee','phone','+251900000152')));
 truck:=(create_provider_vehicle(owner_id,'{"make":"Synthetic","model":"GPS truck","plate":"GPS-151-ONE","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 replacement:=(create_provider_vehicle(owner_id,'{"make":"Synthetic","model":"Replacement GPS truck","plate":"GPS-151-TWO","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 other_truck:=(create_provider_vehicle(other_owner,'{"make":"Synthetic","model":"Other GPS truck","plate":"GPS-151-OTHER","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(owner_id,jsonb_build_object('driver_user_id',owner_id,'vehicle_id',truck,'can_manage_capacity',true,'can_manage_tracking',true));
 perform set_provider_vehicle_publication(owner_id,truck,'LIVE');
 command:=jsonb_build_object('vehicle_id',truck,'status','EMPTY','accepted_loads','BOTH','availability_geometry','ROUTE','visibility','OPEN','sharing_mode','BOTH',
  'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.76,'location_precision_km',20,
  'current_route_places',jsonb_build_array(jsonb_build_object('place_ref',(select id from place_catalog where name='Sebeta' limit 1)),jsonb_build_object('place_ref',(select id from place_catalog where name='Alem Gena' limit 1))));
 capacity_id:=publish_provider_capacity(owner_id,command);
 if provider_vehicle_discovery_allows(truck)
  or exists(select 1 from public_capacity_page(jsonb_build_object('capacity_id',capacity_id)))
 then raise exception 'UNREVIEWED_GPS_VEHICLE_VISIBLE';end if;
 ownership_request:=public.submit_managed_verification(owner_id,jsonb_build_object(
  'subject_type','VEHICLE','subject_id',truck,'verification_type','VEHICLE_OWNERSHIP',
  'document_name','Synthetic ownership','storage_path','supabase://verification/verification/telematics-'||truck||'.pdf',
  'original_name','synthetic.pdf','mime_type','application/pdf'));
 perform public.review_managed_verification(admin_id,ownership_request,'APPROVED','Synthetic ownership document reviewed.');
 perform public.confirm_provider_vehicle_authority(admin_id,ownership_request,jsonb_build_object(
  'fact_kind','OWNERSHIP','review_note','Matched ownership to the exact GPS vehicle.',
  'context_revision',public.managed_provider_authority_review_context(admin_id,array[ownership_request])->0->>'contextRevision'));
 if not provider_vehicle_discovery_allows(truck) then raise exception 'REVIEWED_GPS_VEHICLE_REMAINS_PRIVATE';end if;
 perform register_telematics_gateway(admin_id,gateway_id,'Synthetic test gateway',digest,true);
 perform register_telematics_gateway(admin_id,real_gateway,'Unverified real test gateway',real_digest,false);
 command:=jsonb_build_object('gatewayId',gateway_id,'gatewayDeviceId',151,'imei','990000000000151','protocol','gt06','protocolDeviceId','990000000000151',
  'ownerOrganizationId',org_id,'label','Synthetic test GPS','synthetic',true,'modelProfile','SYNTHETIC_GT06');
 perform pg_temp.gps_denied(format('select provision_telematics_device(%L,%L::jsonb)',owner_id,command),'FORBIDDEN');
 update auth.users set raw_app_meta_data='{}' where id=owner_id;
 perform pg_temp.gps_denied(format('select provision_telematics_device(%L,%L::jsonb)',admin_id,command),'DEVICE_OWNER_INVALID');
 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}',raw_user_meta_data='{"fixture_key":"unknown-customer"}' where id=owner_id;
 perform pg_temp.gps_denied(format('select provision_telematics_device(%L,%L::jsonb)',admin_id,command),'DEVICE_OWNER_INVALID');
 update auth.users set raw_user_meta_data='{"fixture_key":"user-transporter"}',email='gps-denied-'||owner_id||'@example.invalid' where id=owner_id;
 perform pg_temp.gps_denied(format('select provision_telematics_device(%L,%L::jsonb)',admin_id,command),'DEVICE_OWNER_INVALID');
 update auth.users set email='falmatad97+gps-owner-'||owner_id||'@gmail.com' where id=owner_id;
 result:=provision_telematics_device(admin_id,command);device:=(result->>'id')::uuid;revision:=result->>'revision';
 perform pg_temp.gps_denied(format('select provision_telematics_device(%L,%L::jsonb)',admin_id,command),'DEVICE_BINDING_CONFLICT');
 -- Keep the unreported control device first so array order cannot silently
 -- turn the reporting-device alarm assertion into a random UUID choice.
 result:=provision_telematics_device(admin_id,command||jsonb_build_object('label','A unreported control GPS','gatewayId',real_gateway,'gatewayDeviceId',152,'imei','990000000000152','protocolDeviceId','990000000000152','synthetic',false,'modelProfile','UNVERIFIED'));
 real_device:=(result->>'id')::uuid;
 command:=jsonb_build_object('deviceId',device,'vehicleId',truck,'expectedRevision',revision);
 perform pg_temp.gps_denied(format('select assign_telematics_device(%L,%L::jsonb)',other_owner,command),'NOT_FOUND');
 perform pg_temp.gps_denied(format('select assign_telematics_device(%L,%L::jsonb)',employee,command),'FORBIDDEN');
 perform pg_temp.gps_denied(format('select assign_telematics_device(%L,%L::jsonb)',owner_id,command||jsonb_build_object('vehicleId',other_truck)),'NOT_FOUND');
 result:=assign_telematics_device(owner_id,command);revision:=result->>'revision';
 perform pg_temp.gps_denied(format('select assign_telematics_device(%L,%L::jsonb)',owner_id,command),'TELEMATICS_CHANGED');
 select id into old_assignment from telematics_device_assignments where device_id=device and ended_at is null;
 result:=select_telematics_location_source(owner_id,jsonb_build_object('vehicleId',truck,'source','GPS','precisionKm',20,'expectedRevision','1970-01-01T00:00:00Z'));
 selection_revision:=result->>'revision';
 select payload into published from public_capacity_page(jsonb_build_object('capacity_id',capacity_id));
 if published->>'location_source' is distinct from 'DEVICE_OBSCURED' then raise exception 'PENDING_GPS_RELABELLED_PHONE';end if;
 stamp:=clock_timestamp();fix:=jsonb_build_object('eventKey','test:first','gatewayDeviceId',151,'protocol','gt06','protocolDeviceId','990000000000151',
  'observedAt',stamp,'receivedAt',stamp,'valid',true,'latitude',9.031,'longitude',38.748,'speedKph',0,'course',0,'attributes',jsonb_build_object('ignition',false,'battery',80,'alarm','vibration'));
 result:=ingest_telematics_position(digest,fix);
 if result->>'outcome' is distinct from 'ACCEPTED' then raise exception 'GPS_FIX_NOT_APPLIED';end if;
 if ingest_telematics_position(digest,fix)->>'outcome' is distinct from 'DUPLICATE' then raise exception 'GPS_REPLAY_NOT_IDEMPOTENT';end if;
 perform pg_temp.gps_denied(format('select ingest_telematics_position(%L,%L::jsonb)',digest,fix||'{"latitude":9.1}'),'TELEMETRY_EVENT_CONFLICT');
 perform pg_temp.gps_denied(format('select ingest_telematics_position(%L,%L::jsonb)',digest,fix||'{"gatewayDeviceId":999}'),'TELEMETRY_BINDING_DENIED');
 perform pg_temp.gps_denied(format('select ingest_telematics_position(%L,%L::jsonb)',digest,fix||jsonb_build_object('observedAt',stamp+interval '3 minutes')),'TELEMETRY_TIME_INVALID');
 result:=ingest_telematics_position(digest,fix||jsonb_build_object('eventKey','test:late','observedAt',stamp-interval '1 minute'));
 if result->>'outcome' is distinct from 'HISTORICAL' then raise exception 'LATE_FIX_APPLIED';end if;
 select payload into published from public_capacity_page(jsonb_build_object('capacity_id',capacity_id));
 if published->>'location_source' is distinct from 'TELEMATICS' or published::text like '%990000000000151%' or published ? 'speedKph' or published ? 'attributes'
  or exists(select 1 from capacities where id=capacity_id and location_lat=9.031 and location_lng=38.748) then raise exception 'PUBLIC_GPS_PRIVACY_BROKEN';end if;
 select provider_capacity_nearest_place(c.location_lat,c.location_lng) into nearby_place from capacities c where c.id=capacity_id;
 if nearby_place->>'place_ref' is null or not exists(select 1 from capacities c where c.id=capacity_id
  and c.location_place_ref=nearby_place->>'place_ref' and c.location_area='Around '||(nearby_place->>'place_label'))
  or published->>'location_area' is distinct from 'Around '||(nearby_place->>'place_label')
 then raise exception 'GPS_NAMED_LOCATION_MISSING';end if;
 select item into rows from jsonb_array_elements(telematics_workspace(owner_id,1)->'devices') item where item->>'id'=device::text;
 if rows->'position'->>'alarm' is distinct from 'vibration' then raise exception 'PRIVATE_ALARM_MISSING';end if;
 connection_id:=(request_account_connection(broker_actor,'ORGANIZATION',org_id)->>'id')::uuid;
 perform decide_account_connection(owner_id,connection_id,'ACCEPT');
 perform grant_account_capacity_access(owner_id,connection_id,truck);
 select payload into rows from account_capacity_filtered_page(broker_actor,repeat('d',64),null,null,100,'{}') r where r.payload->>'vehicle_id'=truck::text;
 if rows is null or rows->>'location_source' is distinct from 'TELEMATICS' or rows::text like '%990000000000151%'
  or rows ? 'manualPoint' or rows ? 'speedKph' or rows ? 'attributes'
  or(rows->>'location_lat'='9.031' and rows->>'location_lng'='38.748')
  or rows->>'location_area' is distinct from 'Around '||(nearby_place->>'place_label') then raise exception 'RECIPIENT_GPS_PROVENANCE_OR_PRIVACY';end if;
 if (account_capacity_search_results(broker_actor,repeat('d',64),'{}',1)->>'total')::integer<1 then raise exception 'RECIPIENT_SEARCH_GPS_SOURCE_MISSING';end if;
 if exists(select 1 from account_capacity_filtered_page(other_owner,repeat('e',64),null,null,100,'{}') r where r.payload->>'vehicle_id'=truck::text)
  then raise exception 'UNAUTHORIZED_GPS_RECIPIENT_VISIBLE';end if;
 perform pg_temp.gps_denied(format('select telematics_workspace(%L,1)',employee),'FORBIDDEN');
 if jsonb_array_length(telematics_workspace(other_owner,1)->'devices')<>0 then raise exception 'CROSS_OWNER_DEVICE_VISIBLE';end if;
 command:=jsonb_build_object('deviceId',real_device,'command','LOCATE','idempotencyKey',gen_random_uuid());
 perform pg_temp.gps_denied(format('select request_telematics_command(%L,%L::jsonb)',owner_id,command),'DEVICE_COMMAND_UNSUPPORTED');
 perform pg_temp.gps_denied(format('select request_telematics_command(%L,%L::jsonb)',owner_id,command||'{"command":"ENGINE_CUT"}'),'ENGINE_CONTROL_UNAVAILABLE');
 command:=jsonb_build_object('deviceId',device,'command','LOCATE','idempotencyKey',gen_random_uuid());
 result:=request_telematics_command(owner_id,command);
 if request_telematics_command(owner_id,command)->>'id' is distinct from result->>'id' then raise exception 'COMMAND_REPLAY_DUPLICATED';end if;
 perform pg_temp.gps_denied(format('select request_telematics_command(%L,%L::jsonb)',owner_id,command||'{"command":"REBOOT"}'),'COMMAND_CHANGED');
 rows:=claim_telematics_commands(digest);if jsonb_array_length(rows)<>1 then raise exception 'COMMAND_NOT_CLAIMED';end if;job:=rows->0;
 result:=record_telematics_command_result(digest,jsonb_build_object('commandId',job->>'id','leaseId',job->>'leaseId','state','DISPATCHED'));
 if result->>'state' is distinct from 'DISPATCHED' then raise exception 'HTTP_DISPATCH_CALLED_ACK';end if;
 result:=record_telematics_command_result(digest,jsonb_build_object('commandId',job->>'id','leaseId',job->>'leaseId','state','ACKNOWLEDGED','correlated',true,'eventKey','test:ack'));
 if result->>'state' is distinct from 'ACKNOWLEDGED' then raise exception 'CORRELATED_ACK_MISSING';end if;
 step:=authorize_synthetic_engine_command(owner_id,jsonb_build_object('deviceId',device,'vehicleId',truck,'command','ENGINE_CUT'));
 engine_command:=jsonb_build_object('deviceId',device,'command','ENGINE_CUT','confirmed',true,'stepUpId',step->>'id','idempotencyKey',gen_random_uuid());
 perform request_telematics_command(owner_id,engine_command);
 perform pg_temp.gps_denied(format('select request_telematics_command(%L,%L::jsonb)',owner_id,engine_command||jsonb_build_object('idempotencyKey',gen_random_uuid())),'ENGINE_STEP_UP_REQUIRED');
 result:=assign_telematics_device(owner_id,jsonb_build_object('deviceId',device,'vehicleId',replacement,'expectedRevision',revision));
 if exists(select 1 from telematics_commands c where c.device_id=device and c.command='ENGINE_CUT' and c.state<>'FAILED') then raise exception 'MOVED_ENGINE_COMMAND_STILL_PENDING';end if;
 if public.telematics_effective_location(replacement) is not null then raise exception 'OLD_FIX_FOLLOWED_MOVED_DEVICE';end if;
 result:=ingest_telematics_position(digest,fix||jsonb_build_object('eventKey','test:old-epoch'));
 if exists(select 1 from telematics_positions where event_key='test:old-epoch' and vehicle_id is not null) then raise exception 'OLD_EPOCH_FIX_REASSIGNED';end if;
 perform pg_temp.gps_denied(format('select select_telematics_location_source(%L,%L::jsonb)',owner_id,
  jsonb_build_object('vehicleId',truck,'source','MANUAL','precisionKm',20,'manualLatitude',51.5,'manualLongitude',-0.1,'expectedRevision',selection_revision)),'INVALID_TELEMATICS_INPUT');
 -- Retained pre-policy history is seeded directly in this rollback fixture.
 stamp:=clock_timestamp();
 insert into telematics_location_sources(vehicle_id,source,precision_km,selected_by,selected_at,revision,manual_latitude,manual_longitude)
 values(truck,'MANUAL',20,owner_id,stamp,stamp,51.5,-0.1)
 on conflict(vehicle_id) do update set source=excluded.source,precision_km=excluded.precision_km,
  selected_by=excluded.selected_by,selected_at=excluded.selected_at,revision=excluded.revision,
  manual_latitude=excluded.manual_latitude,manual_longitude=excluded.manual_longitude;
 fix:=telematics_effective_location(truck);
 update capacities set location_lat=(fix->>'latitude')::double precision,location_lng=(fix->>'longitude')::double precision,
  location_precision_km=(fix->>'precisionKm')::integer,location_source='MANUAL_ADMIN',location_updated_at=stamp where id=capacity_id;
 select item->'selection' into rows from jsonb_array_elements(telematics_workspace(owner_id,1)->'vehicles') item where item->>'id'=truck::text;
 if rows->>'source' is not null or rows ? 'manualPoint' or rows ? 'driverSelectedManual'
  or (rows->>'revision')::timestamptz<>stamp or rows->>'canChangeLocationSource'<>'true'
  then raise exception 'RETIRED_PRIVATE_SOURCE_OR_POINT_EXPOSED';end if;
 if not exists(select 1 from telematics_location_sources s where s.vehicle_id=truck and s.source='MANUAL' and s.manual_latitude=51.5 and s.manual_longitude=-0.1 and s.revision=stamp) then raise exception 'SAVED_MANUAL_HISTORY_CHANGED';end if;
 if exists(select 1 from jsonb_array_elements(telematics_workspace(other_owner,1)->'vehicles') item where item->>'id'=truck::text)
  then raise exception 'SAVED_MANUAL_POINT_CROSS_OWNER';end if;
 select payload into published from public_capacity_page(jsonb_build_object('capacity_id',capacity_id));
 if published->>'location_source' is not null or published->>'location_lat' is not null or published->>'location_lng' is not null or published->>'location_area' is not null
  or published::text like '%manualPoint%' or published::text like '%manual_latitude%'
  then raise exception 'SAVED_MANUAL_POINT_PUBLIC_LEAK';end if;
 select location_updated_at into location_time from capacities where id=capacity_id;
 perform pg_temp.gps_denied(format('select refresh_provider_capacity_location(%L,%L::jsonb)',owner_id,
  jsonb_build_object('vehicle_id',truck,'location_source','DEVICE_OBSCURED','approximate_lat',8.5,'approximate_lng',39.2,'location_precision_km',20)),'PHONE_LOCATION_UNAVAILABLE');
 if not exists(select 1 from capacities where id=capacity_id and location_source='MANUAL_ADMIN' and location_updated_at=location_time)
  then raise exception 'UNSELECTED_PHONE_OVERWROTE_MANUAL';end if;
 perform authorize_telematics_gateway_request(digest,nonce,repeat('a',64),clock_timestamp());
 perform pg_temp.gps_denied(format('select authorize_telematics_gateway_request(%L,%L,%L,clock_timestamp())',digest,nonce,repeat('a',64)),'GATEWAY_UNAVAILABLE');
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'telematics_%' and c.relkind='r' and not c.relrowsecurity)
  or has_function_privilege('authenticated','public.ingest_telematics_position(text,jsonb)','execute')
  or has_table_privilege('authenticated','public.telematics_positions','select') then raise exception 'TELEMATICS_PRIVATE_ACL_BROKEN';end if;
end $test$;
rollback;
