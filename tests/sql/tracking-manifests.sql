-- FEAT-MNF-001 / NR-99, NR-100, NR-60. Local synthetic shipments and memberships only.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.check_run(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is not true then raise exception '405: %',reason;end if;end $$;
create function pg_temp.denied(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '405: expected denial %',expected;
end $$;

do $test$
#variable_conflict use_variable
declare
 admin_actor uuid;driver uuid:=gen_random_uuid();employee uuid:=gen_random_uuid();buyer uuid:=gen_random_uuid();
 second_buyer uuid:=gen_random_uuid();staff uuid:=gen_random_uuid();provider uuid:=gen_random_uuid();person uuid;
 vehicle uuid;workspace uuid;license uuid;workspace_version bigint;authority_source uuid;
 areas text[];anchor public.place_catalog%rowtype;command jsonb;city_only jsonb;result jsonb;approval uuid;challenge uuid;
 first_point jsonb;last_point jsonb;scope jsonb;driver_scope jsonb;create_run jsonb;edit jsonb;run uuid;pending uuid;
 session_key uuid;another uuid;shipment uuid;shipment_two uuid;foreign_vehicle uuid;
 guest_token text:=encode(gen_random_bytes(32),'hex');guest_code text:=encode(gen_random_bytes(32),'hex');
 role_name text;member_revision bigint;enable_dispatch jsonb;incident jsonb;
begin
 foreach role_name in array array['anon','authenticated','service_role'] loop
   perform pg_temp.check_run(not has_table_privilege(role_name,'loadgistic_tracking.manifests','SELECT,INSERT,UPDATE,DELETE')
    and not has_table_privilege(role_name,'loadgistic_tracking.manifest_stops','SELECT,INSERT,UPDATE,DELETE')
    and not has_table_privilege(role_name,'loadgistic_tracking.manifest_events','SELECT,INSERT,UPDATE,DELETE')
    and not has_function_privilege(role_name,'loadgistic_tracking.write_manifest(uuid,uuid,jsonb)','EXECUTE')
    and not has_function_privilege(role_name,'loadgistic_tracking.manifest_delivery(uuid,uuid,boolean)','EXECUTE')
    and not has_function_privilege(role_name,'loadgistic_tracking.current_unload(uuid)','EXECUTE')
    and has_function_privilege(role_name,'public.tracking_manifests(uuid,jsonb,jsonb)','EXECUTE')=(role_name='service_role'),'RPC grants');
 end loop;
 select id into strict admin_actor from profiles where role='ADMIN' and active order by id limit 1;
 foreach person in array array[driver,buyer,second_buyer,staff] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(person,person||'@example.invalid',now(),now());
 end loop;
 update profiles set role='DRIVER',active=true,drives_truck=true where id=driver;
 update profiles set role='SHIPPER',active=true where id in(buyer,second_buyer,staff);
 perform public.business_workspace_create(second_buyer,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(second_buyer::text,12)));
 insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,driver,'Synthetic stops provider','runs405-'||driver,'OWNER_OPERATOR');
 foreach person in array array[driver,buyer,second_buyer,staff] loop perform accept_content_policy(person,'2026-10-09'); end loop;
 vehicle:=(create_provider_vehicle(driver,'{"make":"Test","model":"Van","plate":"RUNS-405","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(driver,jsonb_build_object('driver_user_id',driver,'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',true));
 insert into company_pages(provider_profile_id,published,account_name) values(provider,true,'Synthetic stops provider');
 perform set_provider_vehicle_publication(driver,vehicle,'LIVE');
 authority_source:=submit_managed_verification(driver,jsonb_build_object(
  'subject_type','VEHICLE','subject_id',vehicle,'verification_type','VEHICLE_OWNERSHIP',
  'document_name','Synthetic stops test vehicle title','original_name','title.pdf','mime_type','application/pdf',
  'storage_path','supabase://verification/verification/gps-stops-title-'||vehicle||'.pdf'));
 perform review_managed_verification(admin_actor,authority_source,'APPROVED','Synthetic stops testing ownership evidence.');
 perform confirm_provider_vehicle_authority(admin_actor,authority_source,jsonb_build_object(
  'fact_kind','OWNERSHIP','review_note','Confirmed the synthetic provider owns the test vehicle.',
  'context_revision',managed_provider_authority_review_context(admin_actor,array[authority_source])->0->>'contextRevision'));
 insert into auth.users(id,email,raw_user_meta_data) values(employee,employee||'@example.invalid','{}');
 perform fleet_register_driver(driver,employee,jsonb_build_object('name','Local driver','email',employee||'@example.invalid','phone','+251900000401'));
 update auth.users set email_confirmed_at=now() where id=employee;
 perform accept_content_policy(employee,'2026-10-09');
 perform update_fleet_driver_access(driver,jsonb_build_object('driver_user_id',employee,'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',false));
 workspace:=(business_workspace_create(buyer,jsonb_build_object('name','Test shipment owner','handle','runs-'||left(buyer::text,12),'kind','BROKER'))->>'id')::uuid;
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
 result:=business_workspace_command(buyer,workspace,jsonb_build_object('action','INVITE','expectedVersion',workspace_version,'email',staff||'@example.invalid','role','STAFF','capacity',true,'tracking',true));
 perform business_workspace_accept_invitation(staff,(result->>'invitationId')::uuid);
 select array_agg(id order by id) into areas from(select id from place_catalog where latitude is not null and longitude is not null order by id limit 2)c;

 select * into strict anchor from place_catalog where id=areas[1];
 city_only:=jsonb_build_object('workspaceId',workspace,'cargoDescription','Synthetic shipment',
  'pickupDate',current_date,'deliveryDate',current_date+1,
  'route',jsonb_build_array(jsonb_build_object('placeRef',areas[1]),jsonb_build_object('placeRef',areas[2])));
 first_point:=jsonb_build_object('placeRef',areas[1],'windowStart','00:00','windowEnd','12:00',
  'instructions','PRIVATE-INSTRUCTIONS-405','pin',jsonb_build_object('label','PRIVATE-PICKUP-405',
  'latitude',anchor.latitude+0.001,'longitude',anchor.longitude,'saveAs','PICKUP'));
 last_point:=jsonb_build_object('placeRef',areas[1],'windowStart','12:00','windowEnd','12:45',
  'pin',jsonb_build_object('label','PRIVATE-DELIVERY-405','latitude',anchor.latitude+0.002,'longitude',anchor.longitude));
 command:=city_only||jsonb_build_object('clientRequestId',gen_random_uuid(),'route',jsonb_build_array(first_point,last_point));

 scope:=jsonb_build_object('workspaceId',workspace);
 result:=create_tracking_session(buyer,command||'{"brokerReference":"PRIVATE-CODE"}');
 session_key:=(result->>'id')::uuid;
 perform issue_tracking_session_link(buyer,session_key,guest_token,guest_code,'{"allowLocation":false}');
 result:=tracking_session_detail(buyer,session_key);
 result:=manage_tracking_request(buyer,session_key,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',employee,'revision',result->'revision'));
 result:=accept_tracking_request(employee,session_key,(result->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
 shipment:=(result->>'shipmentId')::uuid;
 driver_scope:=jsonb_build_object('shipmentId',shipment);

 result:=create_tracking_session(buyer,city_only);
 another:=(result->>'id')::uuid;
 result:=manage_tracking_request(buyer,another,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',employee,'revision',result->'revision'));
 result:=accept_tracking_request(employee,another,(result->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
 shipment_two:=(result->>'shipmentId')::uuid;
 pending:=(create_tracking_session(buyer,city_only)->>'id')::uuid;
 result:=tracking_manifests(buyer,scope,'{}');
 perform pg_temp.check_run(result->>'canManage'='true' and jsonb_array_length(result->'candidates')=2
  and result::text like '%"PIN"%' and result::text like '%"CITY"%' and result::text!~'PRIVATE-INSTRUCTIONS','candidate boundaries');
 perform pg_temp.check_run(tracking_manifests(buyer,scope||'{"candidatePage":2}','{}')->'candidates'='[]','paging');
 create_run:=jsonb_build_object('action','CREATE','title','North run','stops',jsonb_build_array(
  jsonb_build_object('sessionId',another,'recipient','RECEIVER-A'),jsonb_build_object('sessionId',session_key,'recipient','RECEIVER-B')));
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',staff,scope,create_run),'BUSINESS_FORBIDDEN');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',second_buyer,scope,'{}'),'BUSINESS_FORBIDDEN');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',buyer,driver_scope,'{}'),'TRACKING_SESSION_NOT_FOUND');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',buyer,scope||driver_scope,'{}'),'INVALID_TRACKING_INPUT');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',buyer,scope,jsonb_set(create_run,'{stops,0,sessionId}',to_jsonb(pending))),'TRACKING_SESSION_CHANGED');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',buyer,scope,jsonb_set(create_run,'{stops,0,sessionId}',to_jsonb(session_key))),'INVALID_TRACKING_INPUT');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',buyer,scope,jsonb_set(create_run,'{stops,0,recipient}','""')),'INVALID_TRACKING_INPUT');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',buyer,scope,create_run||'{"memberId":"any"}'),'INVALID_TRACKING_INPUT');
 foreign_vehicle:=(create_provider_vehicle(driver,'{"make":"Test","model":"Van","plate":"RUNS-405-B","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 update provider_shipments set assigned_vehicle_id=foreign_vehicle where id=shipment_two;
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',buyer,scope,create_run),'TRACKING_SESSION_CHANGED');
 update provider_shipments set assigned_vehicle_id=vehicle where id=shipment_two;
 select revision into member_revision from business_workspace_members where workspace_id=workspace and user_id=staff;
 enable_dispatch:=jsonb_build_object('userId',staff,'revision',member_revision,'enabled',true,'expectedEnabled',false);
 perform tracking_dispatch_access(buyer,workspace,enable_dispatch);

 license:=loadgistic_identity.approved_business_request(workspace,'BUSINESS_LICENSE');
 update verification_requests set expires_on=current_date-1 where id=license;
 foreach person in array array[buyer,staff] loop
  result:=tracking_manifests(person,scope,'{}');
  perform pg_temp.check_run(result->>'canManage'='false' and result->'candidates'='[]','unverified access suspended');
  perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',person,scope,create_run),'BUSINESS_FORBIDDEN');
 end loop;
 update verification_requests set expires_on=current_date+30 where id=license;
 result:=tracking_manifests(staff,scope,create_run);
 run:=(result#>>'{manifests,0,id}')::uuid;
 perform pg_temp.check_run(result#>>'{manifests,0,stops,0,recipient}'='RECEIVER-A' and result#>>'{manifests,0,stops,1,delivery}'='PRIVATE-DELIVERY-405'
  and result->'candidates'='[]' and result#>>'{manifests,0,revision}'='1','ordered grouping');
 perform pg_temp.check_run(result#>>'{manifests,0,stops,1,reference}'=(select s.reference from tracking_sessions s where s.id=session_key)
  and result#>>'{manifests,0,stops,1,reference}' like 'LGT-%'
  and result#>>'{manifests,0,stops,1,brokerReference}'='PRIVATE-CODE','office keeps its own references');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',buyer,scope,create_run),'TRACKING_SESSION_CHANGED');
 perform pg_temp.check_run(read_tracking_session_link(guest_token,guest_code)::text!~'RECEIVER|PRIVATE-|North run|manifest','guest isolation');
 perform pg_temp.check_run(tracking_manifests(employee,driver_scope,'{}')#>>'{manifests,0,stops,1,recipient}'='RECEIVER-B'
  and tracking_manifests(employee,driver_scope,'{}')::text!~'PRIVATE-CODE|PRIVATE-INSTRUCTIONS'
  and tracking_manifests(driver,driver_scope,'{}')->>'canManage'='false','assigned access');
 foreach person in array array[employee,driver] loop
  result:=tracking_manifests(person,driver_scope,'{}');
  perform pg_temp.check_run(result#>>'{manifests,0,stops,1,reference}'=(select p.code from provider_shipments p where p.id=shipment)
   and result#>>'{manifests,0,stops,0,reference}'=(select p.code from provider_shipments p where p.id=shipment_two)
   and result#>>'{manifests,0,stops,1,reference}' like 'LGX-%'
   and result#>>'{manifests,0,stops,1,brokerReference}'=''
   and result::text!~'PRIVATE-CODE|LGT-','transporter and driver see their own job references');
 end loop;
 update provider_shipments set assigned_driver_user_id=driver where id=shipment_two;
 perform pg_temp.check_run(tracking_manifests(employee,driver_scope,'{}')::text!~'RECEIVER-A','driver replacement');
 update provider_shipments set assigned_driver_user_id=employee where id=shipment_two;
 update driver_permissions set can_manage_tracking=false where user_id=employee;
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',employee,driver_scope,'{}'),'TRACKING_SESSION_NOT_FOUND');
 update driver_permissions set can_manage_tracking=true where user_id=employee;
 edit:=jsonb_build_object('manifestId',run,'revision',1,'action','DISSOLVE');
 result:=tracking_manifests(staff,scope,edit);
 perform pg_temp.check_run(result->'manifests'='[]' and jsonb_array_length(result->'candidates')=2
  and (select count(*)=2 from loadgistic_tracking.manifest_events e where e.manifest_id=run)
  and read_tracking_session_link(guest_token,guest_code) is not null,'ungroup retains shipments and link');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',staff,scope,edit),'TRACKING_SESSION_CHANGED');
 perform tracking_dispatch_access(buyer,workspace,enable_dispatch||'{"enabled":false,"expectedEnabled":true}');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',staff,scope,create_run),'BUSINESS_FORBIDDEN');
 result:=tracking_manifests(buyer,scope,create_run);
 run:=(result#>>'{manifests,0,id}')::uuid;
 incident:=jsonb_build_object('manifestId',run,'revision',1,'action','PLAN','sessionId',another,'plan','RETRY');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',buyer,scope,incident),'TRACKING_SESSION_CHANGED');
 perform update_provider_tracking_status(employee,shipment_two,'{"next_status":"ISSUE","note":"Receiving closed"}');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',buyer,scope,incident),'TRACKING_SESSION_CHANGED');
 result:=tracking_manifests(buyer,scope,incident||'{"revision":2}');
 perform pg_temp.check_run(result#>>'{manifests,0,stops,0,plan}'='RETRY' and result#>>'{manifests,0,stops,0,status}'='ISSUE','retry is an instruction');
 result:=tracking_manifests(buyer,scope,incident||'{"revision":3,"plan":"RETURN"}');
 perform pg_temp.check_run(tracking_manifests(employee,driver_scope,'{}')#>>'{manifests,0,stops,0,plan}'='RETURN','return instruction');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',staff,scope,incident||'{"revision":4}'),'BUSINESS_FORBIDDEN');

 -- Two parallel loading challenges cannot share a camera capture. Only
 -- the isolated SQL proof references are synthetic; use the real writer.
 foreach person in array array[shipment,shipment_two] loop
  challenge:=tracking_proof_begin_capture(employee,person,'LOADING');
  perform pg_temp.denied(format('select update_provider_tracking_status_with_capture(%L,%L,%L)',employee,
   case when person=shipment then shipment_two else shipment end,jsonb_build_object('next_status','LOADING','capture_id',challenge)),
   'TRACKING_PROOF_CAPTURE_EXPIRED');
  perform update_provider_tracking_status_with_capture(employee,person,jsonb_build_object(
    'next_status','LOADING','capture_id',challenge,
    'proof',jsonb_build_object('path','supabase://shipment-proof/'||challenge||'.jpg','original_name','load.jpg','mime_type','image/jpeg')));
  perform update_provider_tracking_status(employee,person,'{"next_status":"IN_TRANSIT"}');
 end loop;
 challenge:=tracking_proof_begin_capture(employee,shipment,'UNLOADING');
 perform update_provider_tracking_status_with_capture(employee,shipment,jsonb_build_object(
  'next_status','UNLOADING','capture_id',challenge,
  'proof',jsonb_build_object('path','supabase://shipment-proof/'||challenge||'.jpg','original_name','unload.jpg','mime_type','image/jpeg')));
 update provider_shipments set operational_status='UNLOADING' where id=shipment_two;
 result:=tracking_manifests(buyer,scope,'{}');
 perform pg_temp.check_run(result#>>'{manifests,0,stops,1,hasProof}'='true'
    and result#>>'{manifests,0,stops,0,hasProof}'='false' and result::text!~'supabase://','proof isolation');
 perform pg_temp.denied(format('select approve_tracking_session_handover(%L,%L)',buyer,another),'TRACKING_HANDOVER_PROOF_REQUIRED');
 perform pg_temp.check_run(tracking_manifests(staff,scope,'{}')#>>'{manifests,0,stops,1,hasProof}'='false','ordinary staff proof metadata');
 -- An old unloading image after a failed attempt cannot authorize approval.
 perform update_provider_tracking_status(employee,shipment,'{"next_status":"ISSUE","note":"Original receiver unavailable"}');
 update provider_shipments set operational_status='UNLOADING' where id=shipment;
 perform pg_temp.denied(format('select approve_tracking_session_handover(%L,%L)',buyer,session_key),'TRACKING_HANDOVER_PROOF_REQUIRED');
 update provider_shipments set operational_status='ISSUE' where id=shipment;
 challenge:=tracking_proof_begin_capture(employee,shipment,'UNLOADING');
 perform update_provider_tracking_status_with_capture(employee,shipment,jsonb_build_object(
  'next_status','UNLOADING','capture_id',challenge,
  'proof',jsonb_build_object('path','supabase://shipment-proof/'||challenge||'.jpg','original_name','retry.jpg','mime_type','image/jpeg')));
 perform approve_tracking_session_handover(buyer,session_key);
 perform pg_temp.check_run(tracking_manifests(employee,driver_scope,'{}')->'manifests'='[]'
   and tracking_manifests(buyer,scope,'{}')#>>'{manifests,0,stops,1,status}'='COMPLETED'
   and (select operational_status='UNLOADING' from provider_shipments where id=shipment_two),'independent handover');
 perform pg_temp.denied(format('select tracking_manifests(%L,%L,%L)',buyer,scope,jsonb_build_object(
  'action','DISSOLVE','manifestId',run,'revision',(select revision from loadgistic_tracking.manifests where id=run))),'TRACKING_SESSION_CHANGED');
 -- Exercise real appeal approval in a nested transaction, then restore
 -- the open shipment for a separate reassignment check.
 begin
  update provider_shipments set operational_status='IN_TRANSIT' where id=shipment_two;
  challenge:=tracking_proof_begin_capture(employee,shipment_two,'UNLOADING');
  perform update_provider_tracking_status_with_capture(employee,shipment_two,jsonb_build_object(
   'next_status','UNLOADING','capture_id',challenge,
   'proof',jsonb_build_object('path','supabase://shipment-proof/'||challenge||'.jpg','original_name','unload.jpg','mime_type','image/jpeg')));
  approval:=submit_provider_tracking_appeal(employee,shipment_two,'Request synthetic delivery review.');
  perform resolve_provider_tracking_appeal(admin_actor,approval,'APPROVED','Synthetic handover evidence reviewed.');
  perform pg_temp.check_run((select operational_status='COMPLETED' and handover_approval_kind='STAFF' from provider_shipments where id=shipment_two),'separate staff approval');
  raise sqlstate 'Z0405';
 exception when sqlstate 'Z0405' then null;
 end;
 update provider_shipments set assigned_vehicle_id=foreign_vehicle where id=shipment_two;
 perform pg_temp.check_run(tracking_manifests(buyer,scope,'{}')->'manifests'='[]'
   and (select count(*)=1 from loadgistic_tracking.manifest_events where manifest_id=run and action='VEHICLE_CHANGED')
   and (select handover_approved_at is not null from provider_shipments where id=shipment),'vehicle reassignment preserves earlier delivery');
end $test$;
rollback;
