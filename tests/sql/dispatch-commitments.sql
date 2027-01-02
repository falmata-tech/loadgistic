-- FEAT-TRK-001. Synthetic isolated jobs. No pre-existing order changes.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
set local lock_timeout='4s';
create function pg_temp.expect_shift(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'Dispatch shift: %',reason;end if;end $$;
create function pg_temp.deny_shift(query text,expected text) returns void language plpgsql as $$
begin
 begin execute query;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception 'Dispatch shift: expected %',expected;
end $$;
create function pg_temp.proof(actor uuid,job uuid,stage text) returns void language plpgsql as $$
declare capture uuid:=public.tracking_proof_begin_capture(actor,job,stage);
begin
 perform public.update_provider_tracking_status_with_capture(actor,job,jsonb_build_object(
   'next_status',stage,'capture_id',capture,'proof',jsonb_build_object(
    'path','supabase://shipment-proof/'||capture||'.jpg','original_name','capture.jpg','mime_type','image/jpeg')));
end $$;

do $shift$
#variable_conflict use_variable
declare
 reviewer uuid;owner_id uuid:=gen_random_uuid();provider uuid:=gen_random_uuid();truck uuid;
 dispatcher uuid:=gen_random_uuid();outsider uuid:=gen_random_uuid();driver uuid:=gen_random_uuid();
 partner uuid;office uuid;person uuid;doc text;source uuid;places text[];body jsonb;target jsonb;
 next_driver jsonb;accepted jsonb:='{"trackingMode":"STATUS_ONLY"}';details jsonb;request uuid;
 changes jsonb;before_rev bigint;
 office_scope jsonb; phone text:='+2519'||lpad(floor(random()*100000000)::text,8,'0');
 primary_order uuid; first_job uuid;
 remaining uuid; incoming jsonb;new_job uuid:=gen_random_uuid();
begin
 perform pg_temp.expect_shift(
   lower_inf(loadgistic_tracking.trip_interval(null,current_date+3,null))
   and upper(loadgistic_tracking.trip_interval(null,current_date+3,null))=(current_date+4)::timestamp
   and upper_inf(loadgistic_tracking.trip_interval(current_date-3,current_date-2,null))
   and upper_inf(loadgistic_tracking.trip_interval(current_date,null,null)),
   'uncertain start and unfinished overdue jobs remain protected');
 select id into strict reviewer from profiles where role='ADMIN' and active order by id limit 1;
 foreach person in array array[owner_id,dispatcher,outsider] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(person,person||'@example.invalid',now(),now());
  update profiles set role=(case when person=owner_id then 'DRIVER' else 'SHIPPER' end)::user_role,
   active=true,drives_truck=person=owner_id,first_name='Synthetic' where id=person;
  perform accept_content_policy(person,'2026-10-09');
 end loop;
 insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,owner_id,'Dispatch shift carrier','carrier-'||owner_id,'OWNER_OPERATOR');
 truck:=(create_provider_vehicle(owner_id,jsonb_build_object('make','Test','model','Courier',
  'plate','SHIFT-'||left(provider::text,8),'cargo_configuration','Courier car','use_basis','OWNED'))->>'id')::uuid;
 next_driver:=jsonb_build_object('driver_user_id',owner_id,'vehicle_id',truck,'can_manage_tracking',true,'can_manage_capacity',true);
 perform update_fleet_driver_access(owner_id,next_driver);
 insert into company_pages(provider_profile_id,published,account_name) values(provider,true,'Dispatch shift carrier');
 perform set_provider_vehicle_publication(owner_id,truck,'LIVE');
 source:=submit_managed_verification(owner_id,jsonb_build_object('subject_type','VEHICLE','subject_id',truck,
  'verification_type','VEHICLE_OWNERSHIP','document_name','Synthetic title','original_name','title.pdf','mime_type','application/pdf',
  'storage_path','supabase://verification/verification/title-'||truck||'.pdf'));
 perform review_managed_verification(reviewer,source,'APPROVED','Synthetic title reviewed.');
 perform confirm_provider_vehicle_authority(reviewer,source,jsonb_build_object('fact_kind','OWNERSHIP',
  'review_note','Synthetic ownership reviewed.','context_revision',
  managed_provider_authority_review_context(reviewer,array[source])->0->>'contextRevision'));
 insert into auth.users(id,email,raw_user_meta_data) values(driver,driver||'@example.invalid','{}');
 perform fleet_register_driver(owner_id,driver,jsonb_build_object('name','Courier driver','email',driver||'@example.invalid','phone',phone));
 update auth.users set email_confirmed_at=now() where id=driver;
 perform accept_content_policy(driver,'2026-10-09');
 changes:=next_driver||jsonb_build_object('driver_user_id',driver,'can_manage_capacity',false);
 perform update_fleet_driver_access(owner_id,changes);
 foreach person in array array[outsider,dispatcher] loop
  office:=(business_workspace_create(person,jsonb_build_object('name','Dispatch desk','kind','BROKER','handle','office-'||left(person::text,12)))->>'id')::uuid;
 end loop;
 foreach doc in array array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'] loop
  source:=submit_managed_verification(dispatcher,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',office,
   'verification_type',doc,'document_name','Synthetic '||doc,'storage_path','supabase://verification/verification/shift-'||office||doc||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30));
  perform review_managed_verification(reviewer,source,'APPROVED','Synthetic current business evidence reviewed.');
 end loop;
 partner:=(request_account_connection(dispatcher,'PROVIDER_PROFILE',provider)->>'id')::uuid;
 perform decide_account_connection(owner_id,partner,'ACCEPT');
 perform grant_account_capacity_access(owner_id,partner,truck);
 places:=array['builtin:addis ababa','builtin:adama','builtin:dire dawa'];
 office_scope:=jsonb_build_object('workspaceId',office);
 body:=office_scope||jsonb_build_object('cargoDescription','Parcel','pickupDate',current_date,'deliveryDate',current_date+1,
  'route',jsonb_build_array(jsonb_build_object('placeRef',places[1]),jsonb_build_object('placeRef',places[2])));
 target:=jsonb_build_object('action','SELECT','vehicleId',truck,'driverId',driver);

 foreach doc in array array['anon','authenticated','service_role'] loop
   perform pg_temp.expect_shift(not has_table_privilege(doc,'loadgistic_tracking.vehicle_use_terms','SELECT,INSERT,UPDATE,DELETE')
    and not has_table_privilege(doc,'loadgistic_tracking.handovers','SELECT,INSERT,UPDATE,DELETE')
    and not has_table_privilege(doc,'loadgistic_tracking.handover_events','SELECT,INSERT,UPDATE,DELETE')
    and not has_function_privilege(doc,'loadgistic_tracking.use_conflict(uuid,uuid,uuid,date,date)','EXECUTE')
    and has_function_privilege(doc,'public.record_dispatch_handover(uuid,uuid,uuid,jsonb)','EXECUTE')=(doc='service_role')
    and has_function_privilege(doc,'public.tracking_session_dispatch_detail(uuid,uuid)','EXECUTE')=(doc='service_role'),
    'service-only detail, receipt and private state');
 end loop;
 body:=body||jsonb_build_object('pickupDate',current_date+1,'deliveryDate',current_date+1,
   'route',jsonb_build_array(
      jsonb_build_object('placeRef',places[1],'windowStart','08:00','windowEnd','09:00'),
      jsonb_build_object('placeRef',places[2],'windowStart','11:00','windowEnd','12:00')));
 -- A proposal may be superseded by a conflicting acceptance. Recheck the live vehicle.
 details:=create_tracking_session(dispatcher,body||'{"vehicleUse":"SHARED"}');
 remaining:=(details->>'id')::uuid;
 details:=manage_tracking_request(dispatcher,remaining,target||jsonb_build_object('revision',details->'revision'));
 before_rev:=(details->>'revision')::bigint;
 perform pg_temp.deny_shift(format('select create_tracking_session(%L,%L)',dispatcher,
     body||'{"vehicleUse":"EXCLUSIVE","pickupDate":""}'),'INVALID_TRACKING_INPUT');
 perform pg_temp.deny_shift(format('select create_tracking_session(%L,%L)',dispatcher,
     body||'{"vehicleUse":"SHARED","relatedSessionId":null}'),'INVALID_TRACKING_INPUT');

 -- A parcel and a courier vehicle do not imply a local-only shipment.
 changes:=body||jsonb_build_object('dispatchOperation','GENERAL','vehicleUse','EXCLUSIVE','clientRequestId',gen_random_uuid());
 details:=create_tracking_session(dispatcher,changes);
 primary_order:=(details->>'id')::uuid;
 perform pg_temp.expect_shift(create_tracking_session(dispatcher,changes)->>'id'=primary_order::text,'retry receipt');
 perform pg_temp.deny_shift(format('select create_tracking_session(%L,%L)',dispatcher,changes||'{"vehicleUse":"SHARED"}'),
   'TRACKING_REQUEST_CONFLICT');
 details:=manage_tracking_request(dispatcher,primary_order,target||jsonb_build_object('revision',details->'revision'));
 incoming:=incoming_tracking_requests_with_terms(driver);
 perform pg_temp.expect_shift(incoming @> '[{"vehicleUse":"EXCLUSIVE"},{"vehicleUse":"SHARED"}]'::jsonb,
   'driver sees the exact proposed term');
 perform pg_temp.deny_shift(format('select accept_tracking_request(%L,%L,%L,%L)',driver,primary_order,
  details->>'revision',accepted),'TRACKING_USE_CONFIRMATION_REQUIRED');
 perform pg_temp.deny_shift(format('select accept_tracking_request(%L,%L,%L,%L)',driver,primary_order,
  details->>'revision',accepted||'{"vehicleUse":"SHARED"}'),'TRACKING_USE_CONFIRMATION_REQUIRED');
 details:=accept_tracking_request(driver,primary_order,(details->>'revision')::bigint,accepted||'{"vehicleUse":"EXCLUSIVE"}');
 first_job:=(details->>'shipmentId')::uuid;
 details:=tracking_session_dispatch_detail(dispatcher,primary_order);
 perform pg_temp.expect_shift(details->>'vehicleUse'='EXCLUSIVE' and details->>'assignedVehicleId'=truck::text
   and details->>'canAddDelivery'='true' and driver_tracking_summary_with_brief(driver,truck,1)#>>'{items,0,vehicleUse}'='EXCLUSIVE',
   'active agreement appears on both sides');
 perform pg_temp.expect_shift(details->>'dispatchOperation'='GENERAL'
   and driver_tracking_summary_with_brief(driver,truck,1)#>>'{items,0,dispatchOperation}'='GENERAL',
   'intercity parcel keeps the direct assignment for the office and driver');
 perform pg_temp.expect_shift(not (tracking_session_terms_detail(dispatcher,primary_order)?'vehicleUse'),'legacy detail unchanged');
 perform pg_temp.deny_shift(format('select tracking_session_dispatch_detail(%L,%L)',outsider,primary_order),'NOT_FOUND');
 incoming:=incoming_tracking_requests_with_terms(driver);
 perform pg_temp.expect_shift(incoming @> '[{"vehicleUse":"SHARED","acceptancePaused":true}]'::jsonb,
   'pending conflicting invitation paused');
 perform pg_temp.deny_shift(format('select accept_tracking_request(%L,%L,%L,%L)',driver,remaining,before_rev,
    accepted||'{"vehicleUse":"SHARED"}'),'TRACKING_USE_CONFLICT');
 perform decline_tracking_request(driver,remaining,before_rev);
 details:=create_tracking_session(dispatcher,body);
 perform pg_temp.deny_shift(format('select manage_tracking_request(%L,%L,%L)',dispatcher,details->>'id',
    target||jsonb_build_object('revision',details->'revision')),'TRACKING_USE_CONFLICT');

 -- A separate unrelated vehicle assignment, including one without an
 -- office, has exactly the same conflict behavior at transaction commit.
 begin
  perform start_tracking_without_partner(driver,jsonb_build_object('id',new_job,'code','LGX-'||upper(left(new_job::text,8)),
    'vehicle_id',truck,'origin_place_ref',places[1],'destination_place_ref',places[2],'cargo_summary','Other client',
    'expected_delivery_date',current_date+1,'tracking_mode','STATUS_ONLY'));
  set constraints guard_assigned_use immediate;
  raise exception 'accepted independent overlap';
 exception when raise_exception then if sqlerrm<>'TRACKING_USE_CONFLICT' then raise;end if;end;
 perform pg_temp.expect_shift(not exists(select from provider_shipments where id=new_job),'conflicting work rolled back');
 begin
  changes:=jsonb_set(jsonb_set(body,'{route,0,windowStart}','"12:00"'),'{route,0,windowEnd}','"13:00"');
  changes:=jsonb_set(jsonb_set(changes,'{route,1,windowStart}','"16:00"'),'{route,1,windowEnd}','"17:00"');
  details:=create_tracking_session(dispatcher,changes||'{"vehicleUse":"SHARED"}');
  request:=(details->>'id')::uuid;
  details:=manage_tracking_request(dispatcher,request,target||jsonb_build_object('revision',details->'revision'));
  perform accept_tracking_request(driver,request,(details->>'revision')::bigint,accepted||'{"vehicleUse":"SHARED"}');
  set constraints guard_assigned_use immediate;
  raise sqlstate 'Z0432';
 exception when sqlstate 'Z0432' then null;end;

 -- Keep the three phases under one rollback and the same per-statement
 -- budget. Reuse only the synthetic identities and the original request.
 create temporary table dispatch_fixture on commit drop as
  select reviewer as reviewer, owner_id as owner_id, dispatcher as dispatcher, outsider as outsider,
    driver as driver, truck as truck, office as office, places as places, body as body, target as target,
    accepted as accepted, primary_order as primary_order, first_job as first_job;
end $shift$;

do $related$
#variable_conflict use_variable
declare
 owner_id uuid; dispatcher uuid; driver uuid; truck uuid; office uuid; places text[];
 body jsonb; target jsonb; accepted jsonb; primary_order uuid; first_job uuid;
 second_order uuid; second_job uuid; proposal uuid; proposed_rev bigint; changes jsonb; details jsonb;
begin
 select f.owner_id,f.dispatcher,f.driver,f.truck,f.office,f.places,f.body,f.target,f.accepted,f.primary_order,f.first_job
 into strict owner_id,dispatcher,driver,truck,office,places,body,target,accepted,primary_order,first_job
 from pg_temp.dispatch_fixture f;
 -- The same customer's linked recipient has an independent proof lifecycle.
 changes:=body||jsonb_build_object('vehicleUse','EXCLUSIVE','relatedSessionId',primary_order);
 perform pg_temp.deny_shift(format('select create_tracking_session(%L,%L)',dispatcher,
   jsonb_set(changes,'{route,0,windowStart}','"07:00"')),'TRACKING_RELATED_CHANGED');
 details:=create_tracking_session(dispatcher,changes);
 second_order:=(details->>'id')::uuid;
 perform pg_temp.expect_shift(not exists(select from tracking_request_targets(office,'unrelated-text',truck))
    and exists(select from tracking_request_targets(office,'Dispatch shift',truck)),
    'related target narrows candidates before the search limit and respects the search text');
 details:=manage_tracking_request(dispatcher,second_order,target||jsonb_build_object('revision',details->'revision'));
 details:=accept_tracking_request(driver,second_order,(details->>'revision')::bigint,accepted||'{"vehicleUse":"EXCLUSIVE"}');
 second_job:=(details->>'shipmentId')::uuid;
 set constraints guard_assigned_use immediate;
 set constraints guard_assigned_use deferred;
 perform pg_temp.expect_shift(tracking_session_dispatch_detail(dispatcher,second_order)->>'relatedSessionId'=primary_order::text,'family kept');
 perform pg_temp.expect_shift(not (tracking_session_dispatch_detail(owner_id,second_order)?'relatedSessionId'),
    'linked delivery identifiers stay in the dispatch office');
 details:=create_tracking_session(dispatcher,changes);
 proposal:=(details->>'id')::uuid;
 details:=manage_tracking_request(dispatcher,proposal,target||jsonb_build_object('revision',details->'revision'));
 proposed_rev:=(details->>'revision')::bigint;
 changes:=body||jsonb_build_object('handoverFromId',primary_order,
    'route',jsonb_build_array(jsonb_build_object('placeRef',places[2]),jsonb_build_object('placeRef',places[1])));
 perform pg_temp.deny_shift(format('select create_tracking_session(%L,%L)',dispatcher,changes),'TRACKING_HANDOVER_CHANGED');
 perform pg_temp.proof(driver,first_job,'LOADING');
 perform update_provider_tracking_status(driver,first_job,'{"next_status":"IN_TRANSIT"}');
 perform pg_temp.proof(driver,first_job,'UNLOADING');
 perform approve_tracking_session_handover(dispatcher,primary_order);
 perform pg_temp.deny_shift(format('select accept_tracking_request(%L,%L,%L,%L)',driver,proposal,proposed_rev,
   accepted||'{"vehicleUse":"EXCLUSIVE"}'),'TRACKING_RELATED_CHANGED');
 details:=manage_tracking_request(dispatcher,proposal,'{"action":"SEARCH","query":"Dispatch shift"}');
 perform pg_temp.expect_shift(details->>'acceptancePaused'='true' and details->'items'='[]'::jsonb,
   'a stale proposal cannot attach to a different vehicle');
 perform decline_tracking_request(driver,proposal,proposed_rev);
 perform pg_temp.expect_shift(tracking_session_dispatch_detail(dispatcher,primary_order)->>'canAddHandover'='true','separate office handover');
 details:=create_tracking_session(dispatcher,body);
 perform pg_temp.deny_shift(format('select manage_tracking_request(%L,%L,%L)',dispatcher,details->>'id',
   target||jsonb_build_object('revision',details->'revision')),'TRACKING_USE_CONFLICT');
 perform pg_temp.proof(driver,second_job,'LOADING');
 perform update_provider_tracking_status(driver,second_job,'{"next_status":"IN_TRANSIT"}');
 perform pg_temp.proof(driver,second_job,'UNLOADING');
 perform approve_tracking_session_handover(dispatcher,second_order);
end $related$;

do $handover$
#variable_conflict use_variable
declare
 reviewer uuid; owner_id uuid; dispatcher uuid; outsider uuid; driver uuid; truck uuid; office uuid; places text[];
 body jsonb; target jsonb; accepted jsonb; primary_order uuid; first_job uuid;
 changes jsonb; details jsonb; before_rev bigint; leg uuid; next_leg uuid; leg_job uuid; original_ref text;
 token text:=encode(gen_random_bytes(32),'hex'); passcode text:=encode(gen_random_bytes(32),'hex');
 depot jsonb; recipient jsonb;
 pending_use jsonb:='{"state":"ISSUE","note":"Four bags missing"}';
 received jsonb:='{"state":"RECEIVED","note":"Warehouse confirms all 20 bags"}';
begin
 select * into strict reviewer,owner_id,dispatcher,outsider,driver,truck,office,places,body,target,accepted,primary_order,first_job
 from pg_temp.dispatch_fixture;
 perform pg_temp.deny_shift(format('select create_tracking_session(%L,%L)',dispatcher,
    body||jsonb_build_object('handoverFromId',primary_order)),'TRACKING_HANDOVER_CHANGED');
 select jsonb_build_object('placeRef',id,'pin',jsonb_build_object('label','Depot','latitude',latitude,'longitude',longitude)),
        jsonb_build_object('placeRef',id,'pin',jsonb_build_object('label','Shop','latitude',latitude+0.01,'longitude',longitude))
   into strict depot,recipient from place_catalog where id=places[3];
 changes:=body||jsonb_build_object('handoverFromId',primary_order,'dispatchOperation','TERMINAL',
    'pickupDate',current_date+2,'deliveryDate',current_date+2,
    'route',jsonb_build_array(jsonb_build_object('placeRef',places[2]),depot));
 details:=create_tracking_session(dispatcher,changes);
 leg:=(details->>'id')::uuid;
 perform pg_temp.expect_shift(tracking_session_dispatch_detail(dispatcher,leg)->>'handoverState'='WAITING'
   and tracking_session_dispatch_detail(dispatcher,primary_order)->>'onwardSessionId'=leg::text,'links are private and reversible');
 perform pg_temp.deny_shift(format('select create_tracking_session(%L,%L)',dispatcher,changes),'TRACKING_HANDOVER_CHANGED');
 target:=target||jsonb_build_object('revision',details->'revision');
 perform pg_temp.deny_shift(format('select manage_tracking_request(%L,%L,%L)',dispatcher,leg,target),'TRACKING_HANDOVER_REQUIRED');
 perform pg_temp.deny_shift(format('select record_dispatch_handover(%L,%L,%L,%L)',outsider,office,leg,received),'BUSINESS_FORBIDDEN');
 perform record_dispatch_handover(dispatcher,office,leg,pending_use);
 -- The previous customer's link can expire while a terminal discrepancy
 -- is being investigated. This must not strand a valid office receipt.
 begin
  update provider_shipments set guest_expires_at=clock_timestamp()-interval '1 second' where id=first_job;
  perform pg_temp.expect_shift(not (select tracking229_source_active(s) from tracking_sessions s where s.id=primary_order)
    and tracking_session_dispatch_detail(dispatcher,leg)->>'canRecordHandover'='true','active office receipt');
  perform pg_temp.expect_shift(tracking_session_dispatch_detail(dispatcher,primary_order)->>'onwardSessionId'=leg::text
     and not (tracking_session_dispatch_detail(owner_id,primary_order)?'onwardSessionId'),
     'guest expiry keeps onward navigation private to the office');
  perform pg_temp.expect_shift(record_dispatch_handover(dispatcher,office,leg,received)=received,
     'receipt remains available on an existing live transfer');
  perform pg_temp.expect_shift(not (select tracking229_source_active(s) from tracking_sessions s where s.id=primary_order),
    'receipt cannot reactivate guest access');
  raise sqlstate 'Z0433';
 exception when sqlstate 'Z0433' then null;end;
 perform pg_temp.deny_shift(format('select manage_tracking_request(%L,%L,%L)',dispatcher,leg,target),'TRACKING_HANDOVER_REQUIRED');
 perform pg_temp.expect_shift(record_dispatch_handover(dispatcher,office,leg,received)=received
  and record_dispatch_handover(dispatcher,office,leg,received)=received,'idempotent receipt');
 perform pg_temp.expect_shift((select count(*)=2 from loadgistic_tracking.handover_events where session_id=leg),'immutable discrepancy and receipt');
 perform pg_temp.deny_shift(format('select record_dispatch_handover(%L,%L,%L,%L)',dispatcher,office,leg,pending_use),'TRACKING_HANDOVER_CHANGED');
 details:=manage_tracking_request(dispatcher,leg,target);
 perform decline_tracking_request(driver,leg,(details->>'revision')::bigint);
 details:=manage_tracking_request(dispatcher,leg,'{"action":"SEARCH","query":"Dispatch shift"}');
 perform pg_temp.expect_shift(details->>'status'='DECLINED' and
    tracking_session_dispatch_detail(dispatcher,leg)->>'handoverState'='RECEIVED','decline preserves terminal receipt');
 details:=manage_tracking_request(dispatcher,leg,target||jsonb_build_object('revision',details->'revision'));
 before_rev:=(details->>'revision')::bigint;
 details:=manage_tracking_request(dispatcher,leg,jsonb_build_object('action','WITHDRAW','revision',before_rev));
 perform pg_temp.deny_shift(format('select accept_tracking_request(%L,%L,%L,%L)',driver,leg,before_rev,accepted),
   'TRACKING_ACCESS_DENIED');
 details:=manage_tracking_request(dispatcher,leg,target||jsonb_build_object('revision',details->'revision'));
 details:=accept_tracking_request(driver,leg,(details->>'revision')::bigint,accepted);
 leg_job:=(details->>'shipmentId')::uuid;
 original_ref:=details->>'reference';
 begin
  perform recover_provider_tracking(reviewer,leg_job,jsonb_build_object('action','CANCEL','confirm','CANCEL',
   'revision',tracking_recovery_context(reviewer,leg_job)->>'revision','reason','Synthetic onward leg cancelled'));
  perform pg_temp.expect_shift(tracking_session_dispatch_detail(dispatcher,primary_order)->>'canAddHandover'='true',
    'cancelled carrier job frees the earlier receipt for another leg');
  details:=create_tracking_session(dispatcher,changes);
  perform pg_temp.expect_shift(tracking_session_dispatch_detail(dispatcher,(details->>'id')::uuid)->>'handoverState'='WAITING',
    'replacement needs a new receipt');
  raise sqlstate 'Z0433';
 exception when sqlstate 'Z0433' then null;end;
 perform issue_tracking_session_link(dispatcher,leg,token,passcode,'{"allowLocation":false}');
 perform pg_temp.expect_shift(read_tracking_session_link(token,passcode)::text!~'handoverNote|priorReference|priorCargo|handoverFromId|onwardSessionId|relatedSessionId|vehicleUse|Warehouse confirms',
   'customer never sees private handover or vehicle terms');
 perform pg_temp.proof(driver,leg_job,'LOADING');
 perform update_provider_tracking_status(driver,leg_job,'{"next_status":"IN_TRANSIT"}');
 perform pg_temp.proof(driver,leg_job,'UNLOADING');
 perform approve_tracking_session_handover(dispatcher,leg);
 changes:=body||jsonb_build_object('handoverFromId',leg,'dispatchOperation','LOCAL',
    'pickupDate',current_date+3,'deliveryDate',current_date+3,
    'route',jsonb_build_array(depot,recipient));
 perform pg_temp.deny_shift(format('select create_tracking_session(%L,%L)',dispatcher,
   jsonb_set(changes,'{route}',jsonb_build_array(recipient,depot))),'TRACKING_HANDOVER_CHANGED');
 details:=create_tracking_session(dispatcher,changes);
 next_leg:=(details->>'id')::uuid;
 details:=tracking_session_dispatch_detail(dispatcher,leg);
 perform pg_temp.expect_shift(details->>'reference'=original_ref and details->>'shipmentId'=leg_job::text
  and details->>'dispatchOperation'='TERMINAL'
  and tracking_session_dispatch_detail(dispatcher,next_leg)->>'dispatchOperation'='LOCAL'
  and details->>'handoverFromId'=primary_order::text and details->>'onwardSessionId'=next_leg::text
  and details->>'canAddHandover'='false','middle shipment retains identity and both private links');
 perform pg_temp.expect_shift(read_tracking_session_link(token,passcode) is null,
   'completed leg closes customer access even with an onward shipment');
 update tracking_sessions set pending_expires_at=clock_timestamp()-interval '1 second' where id=next_leg;
 perform pg_temp.deny_shift(format('select record_dispatch_handover(%L,%L,%L,%L)',dispatcher,office,next_leg,received),
   'TRACKING_SESSION_NOT_FOUND');
 details:=create_tracking_session(dispatcher,changes);
 perform pg_temp.expect_shift(details->>'id'<>next_leg::text and
  tracking_session_dispatch_detail(dispatcher,leg)->>'onwardSessionId'=details->>'id',
  'expired proposal can be replaced and never masks the active leg');
 next_leg:=(details->>'id')::uuid;
 before_rev:=(details->>'revision')::bigint;
 update provider_shipments set guest_expires_at=clock_timestamp()-interval '1 second' where id=leg_job;
 details:=tracking_session_dispatch_detail(dispatcher,leg);
 perform pg_temp.expect_shift(details->>'handoverFromId'=primary_order::text and details->>'onwardSessionId'=next_leg::text
   and details->>'handoverState'='RECEIVED' and details->>'canAddHandover'='false'
   and details->>'canRecordHandover'='false' and not (details ?| array['handoverNote','priorCargo','vehicleUse'])
   and read_tracking_session_link(token,passcode) is null,'historical continuity never reopens actions or customer access');
 perform pg_temp.deny_shift(format('select tracking_session_dispatch_detail(%L,%L)',outsider,leg),'NOT_FOUND');
 -- The depot and customer are in the same city. Expiry of the inbound
 -- customer's link does not stop the driver completing the last mile.
 perform record_dispatch_handover(dispatcher,office,next_leg,received);
 details:=manage_tracking_request(dispatcher,next_leg,target||jsonb_build_object('revision',before_rev));
 details:=accept_tracking_request(driver,next_leg,(details->>'revision')::bigint,accepted);
 perform pg_temp.expect_shift(driver_tracking_summary_with_brief(driver,truck,1)#>>'{items,0,dispatchOperation}'='LOCAL',
   'intercity parcel is now a local delivery for the driver');
 perform pg_temp.proof(driver,(details->>'shipmentId')::uuid,'LOADING');
 perform update_provider_tracking_status(driver,(details->>'shipmentId')::uuid,'{"next_status":"IN_TRANSIT"}');
 perform pg_temp.proof(driver,(details->>'shipmentId')::uuid,'UNLOADING');
 perform approve_tracking_session_handover(dispatcher,next_leg);
 set constraints guard_assigned_use immediate;
 raise notice 'PASS independent vehicle commitments, overlap, linked delivery, release, handover, roles and private receipts';
end $handover$;
rollback;
