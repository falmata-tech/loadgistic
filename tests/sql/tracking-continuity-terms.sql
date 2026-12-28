-- FEAT-TRK-001. Two independent shipment owners share one vehicle. All actors,
-- hardware and locations here are isolated fixtures. Every write rolls back.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.check_terms(ok boolean, label text) returns void language plpgsql as $$
begin if ok is not true then raise exception '306: %', label; end if; end $$;
create function pg_temp.terms_denied(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '306: expected denial %',expected;
end $$;

do $test$
#variable_conflict use_variable
declare
 admin_actor uuid;driver uuid:=gen_random_uuid();employee uuid:=gen_random_uuid(); buyer uuid:=gen_random_uuid(); second_buyer uuid:=gen_random_uuid();
 guest_actor uuid:=gen_random_uuid();provider uuid:=gen_random_uuid();person uuid;vehicle uuid;workspace uuid;session_id uuid;
 second_session uuid;second_shipment uuid:=gen_random_uuid();gateway uuid:=gen_random_uuid();device uuid;assignment uuid; device_revision text;
 areas text[];command jsonb; native_command jsonb; result jsonb; proposal jsonb; rev bigint; workspace_version bigint; authority_source uuid;
 members_only jsonb; accepted jsonb; count_before bigint; first_accepted_at timestamptz;
 guest_token text:=encode(gen_random_bytes(32),'hex');guest_code text:=encode(gen_random_bytes(32),'hex');
 imei text:='306'||lpad((floor(random()*999999999999)::bigint)::text,12,'0');
begin
 select id into strict admin_actor from profiles where role='ADMIN' and active order by id limit 1;
 foreach person in array array[driver,buyer,second_buyer,guest_actor] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(person,person||'@example.invalid',now(),now());
 end loop;
 update profiles set role='DRIVER',active=true,drives_truck=true where id=driver;
 update profiles set role='SHIPPER',active=true where id in(buyer,second_buyer,guest_actor);
 perform public.business_workspace_create(second_buyer,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(second_buyer::text,12)));
 insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,driver,'Synthetic GPS provider','continuity306-'||driver,'OWNER_OPERATOR');
 foreach person in array array[driver,buyer,second_buyer] loop perform accept_content_policy(person,'2026-10-09'); end loop;
 vehicle:=(create_provider_vehicle(driver,'{"make":"Test","model":"Van","plate":"TERMS-306","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(driver,jsonb_build_object('driver_user_id',driver,'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',true));
 insert into company_pages(provider_profile_id,published,account_name) values(provider,true,'Synthetic GPS provider');
 perform set_provider_vehicle_publication(driver,vehicle,'LIVE');
 authority_source:=submit_managed_verification(driver,jsonb_build_object(
  'subject_type','VEHICLE','subject_id',vehicle,'verification_type','VEHICLE_OWNERSHIP',
  'document_name','Synthetic GPS test vehicle title','original_name','title.pdf','mime_type','application/pdf',
  'storage_path','supabase://verification/verification/gps-terms-title-'||vehicle||'.pdf'));
 perform review_managed_verification(admin_actor,authority_source,'APPROVED','Synthetic GPS testing ownership evidence.');
 perform confirm_provider_vehicle_authority(admin_actor,authority_source,jsonb_build_object(
  'fact_kind','OWNERSHIP','review_note','Confirmed the synthetic provider owns the test vehicle.',
  'context_revision',managed_provider_authority_review_context(admin_actor,array[authority_source])->0->>'contextRevision'));
 insert into auth.users(id,email,raw_user_meta_data) values(employee,employee||'@example.invalid','{}');
 perform fleet_register_driver(driver,employee,jsonb_build_object('name','Local driver','email',employee||'@example.invalid','phone','+251900000001'));
 update auth.users set email_confirmed_at=now() where id=employee;
 perform accept_content_policy(employee,'2026-10-09');
 perform update_fleet_driver_access(driver,jsonb_build_object('driver_user_id',employee,'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',false));
 workspace:=(business_workspace_create(buyer,jsonb_build_object('name','Test shipment owner','handle','terms-'||left(buyer::text,12),'kind','BROKER'))->>'id')::uuid;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=buyer;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(buyer,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 result:=request_account_connection(buyer,'PROVIDER_PROFILE',provider);
 perform decide_account_connection(driver,(result->>'id')::uuid,'ACCEPT');
 perform grant_account_capacity_access(driver,(result->>'id')::uuid,vehicle);
 select version into workspace_version from business_workspaces where id=workspace;
 result:=business_workspace_command(buyer,workspace,jsonb_build_object('action','INVITE','expectedVersion',workspace_version,'email',guest_actor||'@example.invalid','role','STAFF','capacity',false,'tracking',true));
 perform business_workspace_accept_invitation(guest_actor,(result->>'invitationId')::uuid);
 select array_agg(id order by id) into areas from(select id from place_catalog where latitude is not null and longitude is not null order by id limit 2)c;
 command:=jsonb_build_object('workspaceId',workspace,'route',jsonb_build_array(jsonb_build_object('placeRef',areas[1]),jsonb_build_object('placeRef',areas[2])),
  'cargoDescription','Test handling','pickupDate',current_date,'deliveryDate',current_date+2);
 select count(*) into count_before from tracking_sessions;
 perform pg_temp.terms_denied(format('select create_tracking_session_with_terms(%L,%L::jsonb)',buyer,command||'{"continuityTerms":{"reportingWindowMinutes":29}}'),'INVALID_TRACKING_INPUT');
 perform pg_temp.check_terms(count_before=(select count(*) from tracking_sessions),'Invalid term committed the accompanying shipment request');

 result:=create_tracking_session_with_terms(buyer,command||'{"continuityTerms":{"reportingWindowMinutes":30,"handlingNote":"Check the seal at handover"}}');
 session_id:=(result->>'id')::uuid;
 perform pg_temp.check_terms(result#>>'{continuityTerms,proposed,reportingWindowMinutes}'='30' and result#>'{continuityTerms,accepted}'='null'::jsonb,'Owner proposal should be pending');
 perform pg_temp.check_terms(not tracking_session_detail(buyer,session_id)?'continuityTerms' and not tracking_session_terms_detail(guest_actor,session_id)?'continuityTerms','Legacy detail and ordinary workspace colleague must omit terms');
 perform issue_tracking_session_link(buyer,session_id,guest_token,guest_code,'{"allowLocation":false}');
 perform pg_temp.check_terms(not read_tracking_session_link(guest_token,guest_code)?'continuityTerms','Guest link exposed terms');
 result:=tracking_session_detail(buyer,session_id);
 result:=manage_tracking_request(buyer,session_id,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',employee,'revision',result->'revision'));
 rev:=(result->>'revision')::bigint;
 select item into members_only from jsonb_array_elements(incoming_tracking_requests_with_terms(driver)) item where item->>'id'=session_id::text;
 perform pg_temp.check_terms(members_only#>>'{continuityTerms,canDecide}'='true' and members_only#>>'{continuityTerms,proposed,handlingNote}'='Check the seal at handover'
  and not (incoming_tracking_requests(driver)->0)?'continuityTerms' and incoming_tracking_requests_with_terms(second_buyer)='[]'::jsonb,'Scoped inbox or legacy field negotiation');
 proposal:=jsonb_build_object('action','PROPOSE_TERMS','revision',rev,'continuityTerms',jsonb_build_object('reportingWindowMinutes',45,'handlingNote','Seal and count'));
 perform pg_temp.terms_denied(format('select manage_tracking_continuity_terms(%L,%L,%L::jsonb)',driver,session_id,proposal),'FORBIDDEN');
 perform pg_temp.terms_denied(format('select manage_tracking_continuity_terms(%L,%L,%L::jsonb)',guest_actor,session_id,proposal),'FORBIDDEN');
 result:=manage_tracking_continuity_terms(buyer,session_id,proposal);rev:=(result->>'revision')::bigint;
 perform pg_temp.terms_denied(format('select manage_tracking_continuity_terms(%L,%L,%L::jsonb)',buyer,session_id,proposal),'TRACKING_SESSION_CHANGED');
 foreach accepted in array array['{"trackingMode":"LOCATION_AND_STATUS"}'::jsonb,'{"trackingMode":"LOCATION_AND_STATUS","termsRevision":1}'::jsonb,'{"trackingMode":"STATUS_ONLY","termsRevision":2}'::jsonb] loop
  perform pg_temp.terms_denied(format('select accept_tracking_request(%L,%L,%L,%L::jsonb)',driver,session_id,rev,accepted),'TRACKING_TERMS_ACCEPTANCE_REQUIRED');
 end loop;
 accepted:='{"trackingMode":"LOCATION_AND_STATUS","termsRevision":2}';
 perform pg_temp.terms_denied(format('select accept_tracking_request(%L,%L,%L,%L::jsonb)',second_buyer,session_id,rev,accepted),'TRACKING_ACCESS_DENIED');
 perform pg_temp.terms_denied(format('select accept_tracking_request(%L,%L,%L,%L::jsonb)',driver,session_id,rev,accepted),'TRACKING_GPS_REQUIRED');
 perform pg_temp.check_terms((select state='PENDING_PROVIDER' and shipment_id is null and revision=rev from tracking_sessions where id=session_id) and
  not exists(select from tracking_continuity_terms t where t.session_id=session_id and t.state='ACCEPTED'),'Denied attempts modified the pending agreement');

 -- A simulated assignment can power an ordinary demonstration, including its
 -- original LOCATION_AND_STATUS consent. It can never satisfy a monitored GPS
 -- agreement. Stage the inert simulator directly; its service enrolment is
 -- separately tested and this fixture uses no delivery-capable email identity.
 begin
  perform register_telematics_gateway(admin_actor,gateway,'Simulation fixture',encode(gen_random_bytes(32),'hex'),true);
  insert into telematics_devices(gateway_id,gateway_device_id,imei,protocol,protocol_device_id,provider_profile_id,label,model_profile,synthetic)
   values(gateway,306,imei,'gt06',imei,provider,'Rollback-only simulator','SYNTHETIC_GT06',true) returning id,revision into device,device_revision;
  perform assign_telematics_device(driver,jsonb_build_object('deviceId',device,'vehicleId',vehicle,'expectedRevision',device_revision));
  perform select_telematics_location_source(driver,jsonb_build_object('vehicleId',vehicle,'source','GPS','precisionKm',10,'expectedRevision','1970-01-01T00:00:00Z'));
  perform pg_temp.terms_denied(format('select accept_tracking_request(%L,%L,%L,%L::jsonb)',driver,session_id,rev,accepted),'TRACKING_GPS_REQUIRED');
  perform pg_temp.check_terms((select state='PENDING_PROVIDER' and shipment_id is null and revision=rev from tracking_sessions where id=session_id) and
   not exists(select from tracking_continuity_terms t where t.session_id=session_id and t.state='ACCEPTED'),'Simulator activated monitoring');
  result:=create_tracking_session(buyer,command);
  second_session:=(result->>'id')::uuid;
  result:=manage_tracking_request(buyer,second_session,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',employee,'revision',result->'revision'));
  result:=accept_tracking_request(driver,second_session,(result->>'revision')::bigint,'{"trackingMode":"LOCATION_AND_STATUS"}');
  perform pg_temp.check_terms((select p.tracking_location_source='GPS' and a.device_id=device from provider_shipments p
   join telematics_device_assignments a on a.id=p.tracking_gps_assignment_id where p.id=(result->>'shipmentId')::uuid) and
   tracking_session_terms_detail(buyer,second_session)#>>'{continuityTerms,canPropose}'='false','Ordinary simulated GPS changed or unsupported monitored terms offered');
  raise exception using errcode='ZX306',message='End isolated simulated fixture';
 exception when sqlstate 'ZX306' then null;
 end;

 perform register_telematics_gateway(admin_actor,gateway,'Synthetic GPS terms test',encode(gen_random_bytes(32),'hex'),false);
 result:=provision_telematics_device(admin_actor,jsonb_build_object('gatewayId',gateway,'gatewayDeviceId',306,'imei',imei,'protocol','gt06','protocolDeviceId',imei,'ownerProviderProfileId',provider,'label','Rollback test hardware','synthetic',false,'modelProfile','UNVERIFIED'));
 device:=(result->>'id')::uuid;
 result:=assign_telematics_device(driver,jsonb_build_object('deviceId',device,'vehicleId',vehicle,'expectedRevision',result->>'revision'));
 device_revision:=result->>'revision';
 select id into strict assignment from telematics_device_assignments where device_id=device and ended_at is null;
 perform select_telematics_location_source(driver,jsonb_build_object('vehicleId',vehicle,'source','GPS','precisionKm',10,'expectedRevision','1970-01-01T00:00:00Z'));
 result:=accept_tracking_request(driver,session_id,rev,accepted);rev:=(result->>'revision')::bigint;
 perform pg_temp.check_terms(result#>>'{continuityTerms,accepted,revision}'='2' and result#>>'{continuityTerms,accepted,reportingWindowMinutes}'='45' and
  result#>'{continuityTerms,proposed}'='null'::jsonb,'Exact current revision did not become effective');
 select t.accepted_at into strict first_accepted_at from tracking_continuity_terms t where t.session_id=session_id and t.revision=2 and t.decided_by=driver;
 perform pg_temp.check_terms(tracking_customer_access(driver,session_id,null,true)='{"canEnd":false,"ended":true}'::jsonb,
  'A transporter manager must be able to stop customer access');
 result:=tracking_session_terms_detail(buyer,session_id);rev:=(result->>'revision')::bigint;
 perform pg_temp.check_terms(read_tracking_session_link(guest_token,guest_code) is null
  and result->>'state'='CONNECTED' and result#>>'{continuityTerms,accepted,revision}'='2'
  and result#>>'{continuityTerms,accepted,reportingWindowMinutes}'='45','Customer cutoff changed the active agreement');
 perform pg_temp.terms_denied(format('select assign_telematics_device(%L,%L::jsonb)',driver,jsonb_build_object('deviceId',device,'expectedRevision',device_revision)),'GPS_DEVICE_HAS_ACTIVE_TRACKING');
 proposal:=jsonb_build_object('action','PROPOSE_TERMS','revision',rev,'continuityTerms',jsonb_build_object('reportingWindowMinutes',75));
 result:=manage_tracking_continuity_terms(buyer,session_id,proposal);rev:=(result->>'revision')::bigint;
 perform pg_temp.check_terms((result#>>'{continuityTerms,accepted,acceptedAt}')::timestamptz=first_accepted_at and result#>>'{continuityTerms,proposed,revision}'='3','New proposal replaced an effective agreement');
 result:=manage_tracking_continuity_terms(driver,session_id,jsonb_build_object('action','DECLINE_TERMS','revision',rev,'termsRevision',3));
 perform pg_temp.check_terms(result#>'{continuityTerms,proposed}'='null'::jsonb and (result#>>'{continuityTerms,accepted,acceptedAt}')::timestamptz=first_accepted_at
  and result#>>'{continuityTerms,lastDecline,revision}'='3' and exists(select from tracking_continuity_terms t where t.session_id=session_id and t.revision=3 and t.state='DECLINED' and t.decided_by=driver),'Decline must preserve earlier agreement');
 -- Provider-originated shipment: selecting GPS is separate from mutually accepting terms.
 native_command:=jsonb_build_object('id',second_shipment,'code','LGX-'||upper(substr(replace(second_shipment::text,'-',''),1,8)),
  'vehicle_id',vehicle,'origin_place_ref',areas[1],'destination_place_ref',areas[2],'cargo_summary','Second test shipment',
  'customer_email',second_buyer||'@example.invalid','customer_email_digest',encode(gen_random_bytes(32),'hex'),'tracking_mode','LOCATION_AND_STATUS',
  'expected_delivery_date',current_date+2,'tracking_code_hash',encode(gen_random_bytes(32),'hex'),'review_code_hash',encode(gen_random_bytes(32),'hex'));
 perform create_provider_tracking_with_recipients(driver,native_command);
 select s.id,s.revision into strict second_session,rev from tracking_sessions s where s.shipment_id=second_shipment;
 perform pg_temp.check_terms((select tracking_gps_assignment_id=assignment from provider_shipments where id=second_shipment) and
   not exists(select from tracking_continuity_terms t where t.session_id=second_session),'Provider-originated tracking implicitly signed a term or omitted GPS pin');
 proposal:=jsonb_build_object('action','PROPOSE_TERMS','revision',rev,'continuityTerms',jsonb_build_object('reportingWindowMinutes',90));
 perform pg_temp.terms_denied(format('select manage_tracking_continuity_terms(%L,%L,%L::jsonb)',buyer,second_session,proposal),'FORBIDDEN');
 result:=manage_tracking_continuity_terms(driver,second_session,proposal);
 perform pg_temp.check_terms(result#>>'{continuityTerms,proposed,proposedBySide}'='PROVIDER' and tracking_session_terms_detail(second_buyer,second_session)#>>'{continuityTerms,canDecide}'='true','Provider proposal did not reach its actual buyer');
 accepted:=jsonb_build_object('action','ACCEPT_TERMS','revision',result->'revision','termsRevision',1);
 perform pg_temp.terms_denied(format('select manage_tracking_continuity_terms(%L,%L,%L::jsonb)',driver,second_session,accepted),'FORBIDDEN');
 perform pg_temp.check_terms(tracking_session_terms_detail(employee,second_session)#>>'{continuityTerms,canPropose}'='true' and tracking_session_terms_detail(employee,second_session)#>>'{continuityTerms,canDecide}'='false','Assigned driver cannot countersign the fleet proposal');
 perform pg_temp.terms_denied(format('select manage_tracking_continuity_terms(%L,%L,%L::jsonb)',employee,second_session,accepted),'FORBIDDEN');
 result:=manage_tracking_continuity_terms(second_buyer,second_session,accepted);
 perform pg_temp.check_terms(result#>>'{continuityTerms,accepted,reportingWindowMinutes}'='90' and
  tracking_session_terms_detail(buyer,session_id)#>>'{continuityTerms,accepted,reportingWindowMinutes}'='45','Two agreements on one GPS vehicle merged timers');
 perform pg_temp.terms_denied(format('select tracking_session_terms_detail(%L,%L)',second_buyer,session_id),'NOT_FOUND');
 perform pg_temp.terms_denied(format('select tracking_session_terms_detail(%L,%L)',buyer,second_session),'NOT_FOUND');
 -- A later mutual amendment gets its own timestamp. Replaying the old revision
 -- cannot silently amend or cancel the independent agreement on the same vehicle.
 result:=tracking_session_terms_detail(buyer,session_id);
 proposal:=jsonb_build_object('action','PROPOSE_TERMS','revision',result->'revision','continuityTerms',jsonb_build_object('reportingWindowMinutes',120));
 result:=manage_tracking_continuity_terms(buyer,session_id,proposal);
 accepted:=jsonb_build_object('action','ACCEPT_TERMS','revision',result->'revision','termsRevision',4);
 perform pg_temp.terms_denied(format('select manage_tracking_continuity_terms(%L,%L,%L::jsonb)',driver,session_id,accepted||'{"termsRevision":3}'),'TRACKING_SESSION_CHANGED');
 result:=manage_tracking_continuity_terms(employee,session_id,accepted);
 perform pg_temp.check_terms(result#>>'{continuityTerms,accepted,revision}'='4' and
  (result#>>'{continuityTerms,accepted,acceptedAt}')::timestamptz>first_accepted_at and
  exists(select from tracking_continuity_terms t where t.session_id=session_id and t.revision=2 and t.state='SUPERSEDED' and t.accepted_at=first_accepted_at)
  and tracking_session_terms_detail(second_buyer,second_session)#>>'{continuityTerms,accepted,reportingWindowMinutes}'='90','Historical acceptance or independent shipment changed');
 perform pg_temp.terms_denied(format('select manage_tracking_continuity_terms(%L,%L,%L::jsonb)',employee,session_id,accepted),'TRACKING_SESSION_CHANGED');
 perform pg_temp.check_terms(not has_table_privilege('authenticated','public.tracking_continuity_terms','select') and
  not has_function_privilege('service_role','accept_tracking_request_pre306(uuid,uuid,bigint,jsonb)','execute') and
  not has_function_privilege('anon','tracking_session_terms_detail(uuid,uuid)','execute'),'Direct role access bypasses consent');
end $test$;
rollback;
