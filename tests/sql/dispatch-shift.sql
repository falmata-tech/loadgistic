-- FEAT-TRK-001 / FEAT-MNF-001 / FEAT-CON-001. One vehicle, one shift,
-- two independent drops. All created identities and events are disposable.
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
 changes jsonb;before_rev bigint;grant_row account_capacity_grants;orders uuid[];jobs uuid[];run uuid;
 office_scope jsonb;driver_scope jsonb;failure jsonb;token text:=encode(gen_random_bytes(32),'hex');
 passcode text:=encode(gen_random_bytes(32),'hex');phone text:='+2519'||lpad(floor(random()*100000000)::text,8,'0');
 gateway uuid:=gen_random_uuid();device uuid;assignment uuid;agreement uuid;membership bigint;incident uuid;
 imei text:='425'||lpad(floor(random()*1000000000000)::bigint::text,12,'0');
 terms jsonb:='{"schedule":"WEEKDAYS","start":"22:00","end":"06:00","minutes":30}';
 friday timestamptz:=(date_trunc('week',now() at time zone 'Africa/Addis_Ababa')+interval '11 days 22 hours') at time zone 'Africa/Addis_Ababa';
begin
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
  'plate','SHIFT-'||left(provider::text,8),'cargo_configuration','Courier motorcycle','use_basis','OWNED'))->>'id')::uuid;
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
 select array_agg(id order by id) into places from (select id from place_catalog
  where latitude is not null and longitude is not null order by id limit 2)c;
 office_scope:=jsonb_build_object('workspaceId',office);
 body:=office_scope||jsonb_build_object('cargoDescription','Parcel','pickupDate',current_date,'deliveryDate',current_date+1,
  'route',jsonb_build_array(jsonb_build_object('placeRef',places[1]),jsonb_build_object('placeRef',places[2])));
 target:=jsonb_build_object('action','SELECT','vehicleId',truck,'driverId',driver);

 -- Replaying an old acceptance must never take the place of a new offer.
 begin
  details:=create_tracking_session(dispatcher,body||'{"dispatchOperation":"SHARED"}');
  request:=(details->>'id')::uuid;
  target:=target||jsonb_build_object('revision',details->'revision');
  perform pg_temp.deny_shift(format('select manage_tracking_request(%L,%L,%L)',outsider,request,target),'FORBIDDEN');
  details:=manage_tracking_request(dispatcher,request,target);
  before_rev:=(details->>'revision')::bigint;
  perform pg_temp.deny_shift(format('select manage_tracking_request(%L,%L,%L)',dispatcher,request,target),'TRACKING_SESSION_CHANGED');
  select * into strict grant_row from account_capacity_grants where connection_id=partner and vehicle_id=truck and revoked_at is null;
  perform revoke_account_capacity_access(owner_id,grant_row.id,grant_row.revision);
  perform grant_account_capacity_access(owner_id,partner,truck);
  perform pg_temp.deny_shift(format('select accept_tracking_request(%L,%L,%L,%L)',driver,request,before_rev,accepted),'TRACKING_ACCESS_DENIED');
  perform pg_temp.expect_shift(dispatch_vehicle_work(dispatcher,office,truck)->>'pendingCount'='0','revoked then regranted');
  raise sqlstate 'Z0425';
 exception when sqlstate 'Z0425' then null;
 end;
 begin
  details:=create_tracking_session(dispatcher,body||'{"dispatchOperation":"TERMINAL"}');
  request:=(details->>'id')::uuid;
  target:=target||jsonb_build_object('revision',details->'revision');
  perform update_fleet_driver_access(owner_id,next_driver);
  perform pg_temp.deny_shift(format('select manage_tracking_request(%L,%L,%L)',dispatcher,request,target),'TRACKING_SESSION_CHANGED');
  perform update_fleet_driver_access(owner_id,changes);
  details:=manage_tracking_request(dispatcher,request,target);
  before_rev:=(details->>'revision')::bigint;
  perform update_fleet_driver_access(owner_id,next_driver);
  foreach person in array array[owner_id,driver,outsider] loop
   perform pg_temp.deny_shift(format('select accept_tracking_request(%L,%L,%L,%L)',person,request,before_rev,accepted),'TRACKING_ACCESS_DENIED');
  end loop;
  perform pg_temp.expect_shift(dispatch_vehicle_work(dispatcher,office,truck)->>'pendingCount'='0','replacement cannot inherit work');
  perform update_fleet_driver_access(owner_id,changes);
  perform pg_temp.expect_shift(not (select tracking_request_eligible(driver,s) from tracking_sessions s where s.id=request),
   'returning driver needs a new offer');
  perform pg_temp.deny_shift(format('select accept_tracking_request(%L,%L,%L,%L)',driver,request,before_rev,accepted),'TRACKING_ACCESS_DENIED');
  perform pg_temp.expect_shift(dispatch_vehicle_work(dispatcher,office,truck)->>'pendingCount'='0','old offer stays retired');
  perform pg_temp.expect_shift(not exists(select from jsonb_array_elements(incoming_tracking_requests_with_terms(driver)) r
   where r->>'id'=request::text),'reassignment removes the stale delivery brief from the driver inbox');
  details:=manage_tracking_request(dispatcher,request,target||jsonb_build_object('revision',before_rev));
  perform pg_temp.expect_shift(dispatch_vehicle_work(dispatcher,office,truck)->>'pendingCount'='1','fresh offer is visible');
  perform pg_temp.expect_shift(exists(select from jsonb_array_elements(incoming_tracking_requests_with_terms(driver)) r
   where r->>'id'=request::text and r->>'dispatchOperation'='TERMINAL' and not (r?'acceptancePaused')),
   'fresh selection on the same order retains the depot job and its original operation');
  perform accept_tracking_request(driver,request,(details->>'revision')::bigint,accepted);
  details:=driver_tracking_summary_with_brief(driver,truck,1);
  perform pg_temp.expect_shift(details#>>'{items,0,dispatchOperation}'='TERMINAL'
    and not ((details#>'{items,0}') ?| array['pickupWindow','deliveryWindow']),
    'a depot shipment without booked times retains its operation without adding a time window');
  raise sqlstate 'Z0425';
 exception when sqlstate 'Z0425' then null;
 end;

 -- Two parcels within the same city must be distinguishable without
 -- exposing the precise pins or delivery instructions from the driver home.
 perform pg_temp.deny_shift(format('select create_tracking_session(%L,%L)',dispatcher,
   body||jsonb_build_object('dispatchOperation','INVALID')),'INVALID_TRACKING_INPUT');
 for n in 1..2 loop
  select body||jsonb_build_object('dispatchOperation','LOCAL','route',jsonb_build_array(
   jsonb_build_object('placeRef',id,'windowStart','07:30','windowEnd','08:30','pin',jsonb_build_object('label','Depot','latitude',latitude,'longitude',longitude)),
   jsonb_build_object('placeRef',id,'windowStart','12:00','windowEnd','13:30','instructions','Only show in details',
    'pin',jsonb_build_object('label','Shop '||n,'latitude',latitude+0.001*n,'longitude',longitude))))
  into body from place_catalog where id=places[1];
  body:=body||jsonb_build_object('clientRequestId',gen_random_uuid(),'brokerReference','Parcel-'||n);
  details:=create_tracking_session(dispatcher,body);
  perform pg_temp.expect_shift(details->>'dispatchOperation'='LOCAL','office can confirm the operation before offering');
  perform pg_temp.expect_shift(create_tracking_session(dispatcher,body)->>'id'=details->>'id','receipt matches the same job');
  perform pg_temp.deny_shift(format('select create_tracking_session(%L,%L)',dispatcher,body||'{"dispatchOperation":"FULL"}'),
    'TRACKING_REQUEST_CONFLICT');
  request:=(details->>'id')::uuid;
  orders:=array_append(orders,request);
  details:=manage_tracking_request(dispatcher,request,target||jsonb_build_object('revision',details->'revision'));
  before_rev:=(details->>'revision')::bigint;
  details:=incoming_tracking_requests_with_terms(driver);
  perform pg_temp.expect_shift(details @> '[{"dispatchOperation":"LOCAL","pickupWindow":{"start":"07:30","end":"08:30"},
    "deliveryWindow":{"start":"12:00","end":"13:30"}}]'::jsonb
    and details::text !~ 'Only show in details|Shop 1|Shop 2|Depot|windowStart|savedStopId',
    'driver gets agreed times before acceptance without directions');
  details:=accept_tracking_request(driver,request,before_rev,accepted);
  jobs:=array_append(jobs,(details->>'shipmentId')::uuid);
  perform pg_temp.deny_shift(format('select accept_tracking_request(%L,%L,%L,%L)',driver,request,before_rev,accepted),'TRACKING_ACCESS_DENIED');
 end loop;
 details:=driver_tracking_summary(driver,truck,1);
 perform pg_temp.expect_shift(details::text !~ 'dispatchOperation|pickupWindow|deliveryWindow',
   'installed clients keep the original projection');
 details:=driver_tracking_summary_with_brief(driver,truck,1);
 perform pg_temp.expect_shift(jsonb_array_length(details->'items')=2 and not exists(
   select from jsonb_array_elements(details->'items') row
   where not (row @> '{"dispatchOperation":"LOCAL","pickupWindow":{"start":"07:30","end":"08:30"},
     "deliveryWindow":{"start":"12:00","end":"13:30"}}')
    or row::text ~ 'Only show in details|savedStopId|windowStart|instructions|recipient|latitude|longitude'),
   'acceptance retains each job brief on driver home without exposing private directions');
 foreach person in array array[owner_id,dispatcher,outsider] loop
  perform pg_temp.expect_shift(driver_tracking_summary_with_brief(person,truck,1)->'items'='[]'::jsonb,
   'only the assigned driver sees the active brief here');
 end loop;
 perform pg_temp.expect_shift(details->'items' @> '[{"origin":"Depot","destination":"Shop 1"},{"origin":"Depot","destination":"Shop 2"}]'::jsonb
   and details::text !~ 'Only show in details|latitude|longitude' and
   driver_tracking_summary(outsider,truck,1)->>'activeCount'='0','matched driver sees only the local stop names');
 perform pg_temp.expect_shift(dispatch_vehicle_work(dispatcher,office,truck)::text !~ 'Only show in details|Shop 1|Shop 2|Depot',
   'office capacity projection remains city-level');
 details:=provider_tracking_history(driver,1,'')->'shipments';
 perform pg_temp.expect_shift(details @> '[{"origin":"Depot","destination":"Shop 1"},{"origin":"Depot","destination":"Shop 2"}]'::jsonb
   and details::text !~ 'Only show in details|latitude|longitude', 'active driver history is consistent with home');
 perform pg_temp.deny_shift(format('select provider_tracking_history(%L,1,%L)',outsider,''),'FORBIDDEN');
 set constraints dedicated_shipment immediate;
 perform issue_tracking_session_link(dispatcher,orders[1],token,passcode,'{"allowLocation":false}');
 driver_scope:=jsonb_build_object('shipmentId',jobs[1]);
 details:=tracking_manifests(dispatcher,office_scope,jsonb_build_object('action','CREATE','title','Courier shift',
  'stops',jsonb_build_array(jsonb_build_object('sessionId',orders[1],'recipient','Gate A'),jsonb_build_object('sessionId',orders[2],'recipient','Gate B'))));
 run:=(details#>>'{manifests,0,id}')::uuid;
 perform pg_temp.deny_shift(format('select tracking_manifests(%L,%L,%L)',outsider,office_scope,'{}'),'BUSINESS_FORBIDDEN');
 perform pg_temp.deny_shift(format('select tracking_manifests(%L,%L,%L)',outsider,driver_scope,'{}'),'TRACKING_SESSION_NOT_FOUND');
 foreach request in array jobs loop
  perform pg_temp.proof(driver,request,'LOADING');
  perform update_provider_tracking_status(driver,request,'{"next_status":"IN_TRANSIT"}');
 end loop;
 perform pg_temp.expect_shift(read_tracking_session_link(token,passcode)::text!~'Gate B|Parcel-2|Courier shift','customer sees one stop only');
 perform pg_temp.proof(driver,jobs[1],'UNLOADING');
 details:=tracking_manifests(dispatcher,office_scope,'{}');
 failure:=jsonb_build_object('action','PLAN','plan','RETRY','manifestId',run,'sessionId',orders[1],
  'revision',details#>'{manifests,0,revision}');
 perform update_provider_tracking_status(driver,jobs[1],'{"next_status":"ISSUE","note":"Receiver unavailable"}');
 perform pg_temp.deny_shift(format('select tracking_manifests(%L,%L,%L)',dispatcher,office_scope,failure),'TRACKING_SESSION_CHANGED');
 details:=tracking_manifests(dispatcher,office_scope,'{}');
 failure:=failure||jsonb_build_object('revision',details#>'{manifests,0,revision}');
 perform tracking_manifests(dispatcher,office_scope,failure);
 perform pg_temp.deny_shift(format('select tracking_manifests(%L,%L,%L)',dispatcher,office_scope,failure),'TRACKING_SESSION_CHANGED');
 details:=tracking_manifests(driver,driver_scope,'{}');
 perform pg_temp.expect_shift(details#>>'{manifests,0,stops,0,plan}'='RETRY'
  and details#>>'{manifests,0,stops,0,hasProof}'='false'
  and details#>>'{manifests,0,stops,1,status}'='IN_TRANSIT','failed handover invalidates only its own evidence');
 perform pg_temp.expect_shift(driver_tracking_summary(driver,truck,1)#>>'{items,0,id}'=jobs[1]::text
  and dispatch_vehicle_work(dispatcher,office,truck)#>>'{shipments,0,id}'=orders[1]::text,'both inboxes prioritize the retry');
 perform pg_temp.proof(driver,jobs[1],'UNLOADING');
 perform approve_tracking_session_handover(dispatcher,orders[1]);
 details:=driver_tracking_summary_with_brief(driver,truck,1);
 perform pg_temp.expect_shift(jsonb_array_length(details->'items')=1
   and details#>>'{items,0,id}'=jobs[2]::text and details#>>'{items,0,deliveryWindow,end}'='13:30',
   'completion retires only the completed brief');
 details:=provider_tracking_history(driver,1,'')->'shipments';
 perform pg_temp.expect_shift(details::text !~ 'Shop 1' and details::text ~ 'Shop 2',
   'a completed drop loses its private stop label independently');
 details:=tracking_manifests(driver,jsonb_build_object('shipmentId',jobs[2]),'{}');
 perform pg_temp.expect_shift(jsonb_array_length(details#>'{manifests,0,stops}')=1 and details::text not like '%Gate A%'
  and details#>>'{manifests,0,stops,0,recipient}'='Gate B' and details#>>'{manifests,0,stops,0,hasProof}'='false'
  and driver_tracking_summary(driver,truck,1)->>'activeCount'='1'
  and dispatch_vehicle_work(dispatcher,office,truck)->>'activeCount'='1','second stop retains its own driver and proof state');
 perform pg_temp.expect_shift(read_tracking_session_link(token,passcode) is null,'completed handover closes this customer link');

 -- A dedicated vehicle still has a second delivery in progress. Work-hour
 -- interruptions are one per active agreement, never one per attached load.
 select revision into strict membership from business_workspace_members where workspace_id=office and user_id=dispatcher;
 perform register_telematics_gateway(reviewer,gateway,'Shift fixture',encode(gen_random_bytes(32),'hex'),false);
 details:=provision_telematics_device(reviewer,jsonb_build_object('gatewayId',gateway,'gatewayDeviceId',425,'imei',imei,'protocol','gt06',
  'protocolDeviceId',imei,'ownerProviderProfileId',provider,'label','Shift GPS','synthetic',false,'modelProfile','UNVERIFIED'));
 device:=(details->>'id')::uuid;
 perform assign_telematics_device(owner_id,jsonb_build_object('deviceId',device,'vehicleId',truck,'expectedRevision',details->>'revision'));
 select id into strict assignment from telematics_device_assignments where vehicle_id=truck and device_id=device and ended_at is null;
 perform select_telematics_location_source(owner_id,jsonb_build_object('vehicleId',truck,'source','GPS','precisionKm',10,'expectedRevision','1970-01-01T00:00:00Z'));
 details:=manage_vehicle_agreements_v2(dispatcher,office,membership,partner,1,jsonb_build_object('action','PROPOSE','vehicleId',truck,'days',30,'gps',terms),true);
 agreement:=(details#>>'{items,0,agreement,id}')::uuid;
 perform manage_vehicle_agreements_v2(owner_id,null,null,partner,1,jsonb_build_object('action','ACCEPT','agreementId',agreement,'gps',terms),true);
 update loadgistic_tracking.vehicle_agreements set accepted_at=friday,expires_at=friday+interval '10 days' where id=agreement;
 insert into telematics_positions(gateway_id,event_key,payload_digest,device_id,assignment_id,vehicle_id,observed_at,received_at,
    valid,latitude,longitude,speed_kph,synthetic_transport)
 select gateway,'shift-'||device||n,repeat('a',64),device,assignment,truck,
   friday+make_interval(mins=>observed),friday+make_interval(mins=>received),true,9,38,20,'PROTOCOL'
 from (values(1,30,30),(2,30,31),(3,14,59),(4,63,63),(5,63,64)) p(n,observed,received);
 perform evaluate_agreement_continuity(friday+interval '30 minutes',50);
 perform evaluate_agreement_continuity(friday+interval '59 minutes 59 seconds',50);
 perform pg_temp.expect_shift(not exists(select from loadgistic_tracking.agreement_gps_cases where agreement_id=agreement),
   'on-time report, including delayed duplicate');
 perform evaluate_agreement_continuity(friday+interval '64 minutes',50);
 perform evaluate_agreement_continuity(friday+interval '65 minutes',50);
 select id into strict incident from loadgistic_tracking.agreement_gps_cases where agreement_id=agreement
   and gap_started_at=friday+interval '30 minutes' and deadline_at=friday+interval '60 minutes' and recovered_at=friday+interval '63 minutes';
 perform pg_temp.expect_shift((select count(*)=1 and bool_and(requested_at is null)
   from loadgistic_tracking.agreement_gps_cases where agreement_id=agreement),'one private gap after repeated sweeps');
 perform evaluate_agreement_continuity(friday+interval '8 hours',50);
 perform pg_temp.expect_shift((select count(*)=1 from loadgistic_tracking.agreement_gps_cases where agreement_id=agreement)
   and (select operational_status='IN_TRANSIT' from provider_shipments where id=jobs[2]),'shift boundary does not close an active load');
end $shift$;
rollback;
