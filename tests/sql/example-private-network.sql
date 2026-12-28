-- Rollback-only proof of the example/public, licence and shared-load boundaries.
begin;
-- A historical unbound owner starts without evidence of a registered team.
-- Seed that pre-394 grant via the private, postgres-only historical implementation.
set local search_path=public,extensions,pg_temp;
set local statement_timeout='30s';

create function pg_temp.require(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'PRIVATE_NETWORK_ASSERT: %',label;end if;end $$;

create function pg_temp.vehicle(actor uuid,example boolean) returns uuid language plpgsql as $$
declare profile uuid:=gen_random_uuid(); truck uuid;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data)
 values(actor,actor||'@example.invalid',now(),case when example then '{"fixture_source":"loadgistic"}'::jsonb else '{}'::jsonb end);
 update public.profiles set role='DRIVER',active=true,drives_truck=true where id=actor;
 insert into public.provider_profiles(id,user_id,business_name,handle) values(profile,actor,'Synthetic network vehicle','network-'||substr(actor::text,1,12));
 insert into public.company_pages(provider_profile_id,published,account_name) values(profile,true,'Synthetic network vehicle');
 perform public.accept_content_policy(actor,'2026-10-09');
 truck:=(public.create_provider_vehicle(actor,jsonb_build_object('make','Isuzu','model','Network test','plate','NET-'||substr(actor::text,1,8),
  'cargo_configuration','Mini Box Truck','use_basis','OWNED'))->>'id')::uuid;
 perform public.update_fleet_driver_access(actor,jsonb_build_object('driver_user_id',actor,'vehicle_id',truck,'can_manage_capacity',true,'can_manage_tracking',true));
 perform public.set_provider_vehicle_publication(actor,truck,'LIVE');
 perform public.publish_provider_capacity(actor,jsonb_build_object('vehicle_id',truck,'status','PARTIAL','available_percent',40,
  'visibility','OPEN','sharing_mode','BOTH','availability_geometry','ROUTE','accepted_loads','PTL',
  'current_route_places','[{"place_ref":"builtin:addis ababa"},{"place_ref":"builtin:adama"}]'::jsonb,
  'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20));
 return truck;
end $$;

do $test$
declare real_actor uuid:=gen_random_uuid();example_actor uuid:=gen_random_uuid(); real_truck uuid;example_truck uuid;
 broker uuid:=gen_random_uuid();enterprise uuid:=gen_random_uuid();broker_workspace uuid;enterprise_workspace uuid;
 admin uuid;request_id uuid;other_broker uuid;connection uuid;shared_payload jsonb;shipment uuid:=gen_random_uuid(); public_rows jsonb;session uuid;
 plan jsonb; legs jsonb; reverse_leg jsonb; route_query jsonb;
 owner_digest text:=encode(gen_random_bytes(32),'hex'); sharing jsonb; result jsonb;
 second_session uuid; second_load uuid; original_offer uuid; original_event uuid; new_event uuid; enterprise_review uuid;
 example_provider uuid; example_connection uuid; example_grant uuid;
begin
 real_truck:=pg_temp.vehicle(real_actor,false);
 example_truck:=pg_temp.vehicle(example_actor,true);
 perform pg_temp.require(public.capacity_sharing_mode(real_truck)='PRIVATE','ordinary publisher saved private');
 perform pg_temp.require(public.capacity_sharing_mode(example_truck)='BOTH','trusted example retains operator policy');

 -- Simulate a legacy public-only record which predates the policy.
 update auth.users set raw_user_meta_data='{"fixture_source":"loadgistic"}' where id=real_actor;
 update public.vehicle_capacity_sharing set mode='PUBLIC' where vehicle_id=real_truck;
 update public.capacities set visibility='OPEN' where vehicle_id=real_truck;
 perform public.publish_provider_capacity(real_actor,jsonb_build_object('vehicle_id',real_truck,'status','PARTIAL','available_percent',40,'visibility','OPEN',
  'accepted_loads','PTL','availability_geometry','ROUTE','current_route_places','[{"place_ref":"builtin:addis ababa"},{"place_ref":"builtin:adama"}]'::jsonb,
  'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20));
 perform pg_temp.require(public.capacity_sharing_mode(real_truck)='UNSHARED','ordinary legacy visibility cannot expose an unshared real vehicle');
 select coalesce(jsonb_agg(payload->>'vehicle_id'),'[]') into public_rows
 from public.public_capacity_page(jsonb_build_object('vehicle_ids',jsonb_build_array(real_truck,example_truck)));
 perform pg_temp.require(public_rows=jsonb_build_array(example_truck::text),'public page has only the trusted example');
 perform pg_temp.require(not public.capacity_public_policy_allows(real_truck),'real direct vehicle projection denied');
 perform pg_temp.require(public.partial_load_owner_context(real_truck)='UNCONFIRMED','partial offer must not infer other loads');

 insert into auth.users(id,email,email_confirmed_at) values(broker,broker||'@example.invalid',now()),(enterprise,enterprise||'@example.invalid',now());
 update public.profiles set role='SHIPPER',active=true,first_name='Test',last_name='Manager' where id in(broker,enterprise);
 broker_workspace:=(public.business_workspace_create(broker,jsonb_build_object('name','Test broker','kind','BROKER','handle','net-broker-'||substr(broker::text,1,8)))->>'id')::uuid;
 other_broker:=(public.business_workspace_create(broker,jsonb_build_object('name','Other broker','kind','BROKER','handle','net-other-'||substr(broker::text,1,8)))->>'id')::uuid;
 enterprise_workspace:=(public.business_workspace_create(enterprise,jsonb_build_object('name','Test enterprise','kind','BROKER','handle','net-enterprise-'||substr(enterprise::text,1,8)))->>'id')::uuid;
 perform pg_temp.require(not has_function_privilege('anon','public.partner_workspace_context(uuid)','execute')
   and not has_function_privilege('authenticated','public.partner_workspace_context(uuid)','execute')
   and has_function_privilege('service_role','public.partner_workspace_context(uuid)','execute'),'scope is server-only');
 perform pg_temp.require((select count(*)=2 and bool_and(w->'example'='false'::jsonb)
  from jsonb_array_elements(public.partner_workspace_context(broker)->'workspaces') w),'real workspace across memberships');
 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id=broker;
 perform pg_temp.require((select count(*)=2 and bool_and(w->'example'='true'::jsonb)
  from jsonb_array_elements(public.partner_workspace_context(broker)->'workspaces') w),'demo owner across memberships');
 update auth.users set raw_app_meta_data='{}' where id=broker;
 -- Preserve the pre-350 enterprise licence/shared-load and broker-count assertions.
 -- Only this newly returned owned fixture is restored, before document snapshots.
 update public.business_workspaces b set kind='SHIPPER'
  where b.id=enterprise_workspace and b.handle='net-enterprise-'||substr(enterprise::text,1,8)
   and public.business_workspace_permission(enterprise,b.id,'OWNER');
 if not found then raise exception 'HISTORICAL_BUSINESS_FIXTURE_NOT_RESTORED';end if;
 perform pg_temp.require(not public.business_workspace_permission(broker,broker_workspace,'CAPACITY'),'unreviewed broker has no capacity');
 perform pg_temp.require(public.business_workspace_permission(broker,broker_workspace,'TRACKING'),'unreviewed broker keeps existing Tracking');
 perform pg_temp.require(not public.business_workspace_permission(enterprise,enterprise_workspace,'CAPACITY'),'unreviewed enterprise has no capacity');
 begin
  perform public.account_directory_page(real_actor,'',0,12);
  raise exception 'DIRECTORY_EXPOSED_TO_PROVIDER';
 exception when raise_exception then if sqlerrm<>'DIRECTORY_FORBIDDEN' then raise;end if;
 end;
 begin
  perform public.account_directory_page(broker,'',0,12);
  raise exception 'DIRECTORY_EXPOSED_TO_PENDING_BROKER';
 exception when raise_exception then if sqlerrm<>'DIRECTORY_FORBIDDEN' then raise;end if;
 end;
 select id into strict admin from public.profiles where active and role='ADMIN' limit 1;
 request_id:=public.submit_managed_verification(broker,jsonb_build_object('subject_type','BUSINESS_WORKSPACE',
  'subject_id',broker_workspace,'verification_type','BUSINESS_LICENSE','document_name','Synthetic freight broker licence',
  'storage_path','supabase://verification/verification/licence-'||broker||'.pdf',
  'original_name','synthetic-licence.pdf','mime_type','application/pdf','expires_on',current_date+5));
 perform public.review_managed_verification(admin,request_id,'APPROVED','Synthetic test verified freight brokerage authority.');
 -- Eligible fixture: current owner ID, business license and address evidence.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=broker;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(broker,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',broker_workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||broker_workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(broker_workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 -- Eligible fixture: current owner ID, business license and address evidence.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=enterprise;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(enterprise,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',enterprise_workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||enterprise_workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(enterprise_workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 perform pg_temp.require(public.business_workspace_permission(broker,broker_workspace,'CAPACITY'),'reviewed broker can use private capacity');
 perform pg_temp.require(not public.business_workspace_permission(broker,other_broker,'CAPACITY'),'licence cannot cross workspaces');

 perform loadgistic_tracking.create_provider_tracking_with_recipients(real_actor,jsonb_build_object(
  'id',shipment,'code','LGX-'||upper(substr(shipment::text,1,8)),'vehicle_id',real_truck,
  'origin_place_ref','builtin:addis ababa','destination_place_ref','builtin:adama',
  'cargo_summary','Synthetic confidential cargo','customer_email',broker||'@example.invalid',
  'customer_email_digest',owner_digest,'tracking_mode','STATUS_ONLY',
  'expected_delivery_date',(current_date+2)::text,'tracking_code_hash',encode(gen_random_bytes(32),'hex'),
  'review_code_hash',encode(gen_random_bytes(32),'hex')));
 perform public.update_provider_tracking_status(real_actor,shipment,jsonb_build_object('next_status','LOADING',
  'proof',jsonb_build_object('path','supabase://shipment-proof/'||shipment||'/loading.jpg','original_name','loading.jpg','mime_type','image/jpeg')));
 perform pg_temp.require(public.partial_load_owner_context(real_truck)='UNVERIFIED','live load without proven workspace warns');
 -- Use the same attach command as the web and mobile team-sharing endpoint.
 sharing:=public.tracking_owner_sharing_command(shipment,owner_digest,clock_timestamp()-interval '1 second',
  jsonb_build_object('action','ATTACH_BUSINESS','expectedRevision',0,'workspaceId',broker_workspace),broker);
 perform pg_temp.require(public.partial_load_owner_context(real_truck)='VERIFIED','active tracked load has currently reviewed owner');
 perform pg_temp.require(public.partial_load_owner_context(real_truck,shipment)='UNCONFIRMED','agreement excludes its own load');
 select id into strict session from public.tracking_sessions where shipment_id=shipment;
 perform pg_temp.require(public.provider_tracking_detail(real_actor,shipment::text)->>'partial_load_owners'='UNCONFIRMED',
  'assigned driver receives warning and current shipment is excluded');
 perform pg_temp.require(public.tracking_session_detail(broker,session)->>'partialLoadOwners'='UNCONFIRMED',
  'signed-in shipment owner receives warning and current shipment is excluded');
 perform pg_temp.require(not (public.provider_guest_tracking(shipment,'SHIPPER') ? 'partial_load_owners'),
  'guest Tracking receives no load-owner state');
 perform public.business_workspace_select(broker,broker_workspace);
 connection:=(public.request_account_connection(broker,'PROVIDER_PROFILE',
   (select provider_profile_id from public.vehicles where id=real_truck))->>'id')::uuid;
 perform public.decide_account_connection(real_actor,connection,'ACCEPT');
 perform public.set_provider_capacity_sharing(real_actor,real_truck,'PRIVATE',null,null);
 perform public.grant_account_capacity_access(real_actor,connection,real_truck);
 perform pg_temp.require(public.transporter_public_history(null,(select provider_profile_id from public.vehicles where id=real_truck))->>'brokers'='1','only the accepted licensed brokerage counts');
 select payload into strict shared_payload from public.business_capacity_filtered_page(broker,broker_workspace)
 where payload->>'vehicle_id'=real_truck::text;
 perform pg_temp.require(shared_payload->>'partial_load_owners'='VERIFIED'
  and not shared_payload::text like '%Synthetic confidential cargo%','private capacity returns only aggregate context');
 perform pg_temp.require(public.business_shared_partial_load_context(enterprise_workspace,real_truck) is null,'no vehicle grant leaks load-owner state');

 -- Public examples remain browseable but never enter the customer picker.
 select provider_profile_id into example_provider from public.vehicles where id=example_truck;
 begin
  perform public.request_account_connection(broker,'PROVIDER_PROFILE',example_provider);
  raise exception 'EXAMPLE_CONNECTION_ALLOWED';
 exception when raise_exception then if sqlerrm<>'DIRECTORY_INVALID_TARGET' then raise;end if;end;
 perform pg_temp.require((select count(*)=1 and min(total_count)=1 from public.account_directory_page(broker,'Synthetic network vehicle',0,12)),
  'example directory result and count excluded from actionable account search');
 -- Simulate a partner reclassified after an earlier legitimate agreement.
 update auth.users set raw_app_meta_data='{}' where id=example_actor;
 example_connection:=(public.request_account_connection(broker,'PROVIDER_PROFILE',example_provider)->>'id')::uuid;
 perform public.decide_account_connection(example_actor,example_connection,'ACCEPT');
 example_grant:=(public.grant_account_capacity_access(example_actor,example_connection,example_truck)->>'id')::uuid;
 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id=example_actor;
 begin
  perform public.grant_account_capacity_access(example_actor,example_connection,example_truck);
  raise exception 'MIXED_EXAMPLE_SHARE_ALLOWED';
 exception when raise_exception then if sqlerrm<>'DIRECTORY_FORBIDDEN' then raise;end if;end;
 perform pg_temp.require((select count(*)=1 from public.business_capacity_provider_options(broker,broker_workspace))
  and not exists(select from public.tracking_request_targets(broker_workspace,'',example_truck)),
  'reclassified partner unavailable for dispatch even when examples are visible');
 perform pg_temp.require(public.set_own_example_visibility(broker,true),'hide examples saved');
 perform pg_temp.require((select count(*)=1 and min(total_count)=1 from public.account_directory_page(broker,'Synthetic network vehicle',0,12)),
  'example account removed before latest directory pagination');
 perform pg_temp.require((select count(*)=1 from public.account_connection_list(broker) where payload->>'status'='ACCEPTED'
  and payload->>'id'=connection::text),'real partner stays visible');
 perform pg_temp.require(not exists(select 1 from public.account_connection_list(broker) where payload->>'id'=example_connection::text),
  'example partner hidden from the list');
 perform pg_temp.require((select count(*)=1 from public.business_capacity_filtered_page(broker,broker_workspace)
  where payload->>'vehicle_id'=real_truck::text) and not exists(select 1 from public.business_capacity_filtered_page(broker,broker_workspace)
  where payload->>'vehicle_id'=example_truck::text),'only real capacity remains visible');
 perform pg_temp.require((select count(*)=1 from public.business_capacity_provider_options(broker,broker_workspace)),
  'provider picker only offers visible capacity');
 perform pg_temp.require((public.business_capacity_search(broker,broker_workspace,'Synthetic network vehicle')->>'total')::int=1,
  'dispatch search count excludes example providers');
 perform pg_temp.require(not public.account_capacity_grant_valid(example_grant)
  and exists(select from public.account_capacity_grants where id=example_grant)
  and public.tracking_session_detail(broker,session) is not null
  and not loadgistic_identity.hides_examples(enterprise),
  'historical share and existing Tracking retained without authorizing dispatch');
 perform pg_temp.require(not public.set_own_example_visibility(broker,false),'show examples saved');
 perform pg_temp.require(not loadgistic_identity.hides_examples(broker),'show examples can be restored');
 perform pg_temp.require(exists(select 1 from public.account_connection_list(broker)
  where payload->>'id'=example_connection::text),'example connection restored without a new request');

 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id=enterprise;
 perform pg_temp.require(loadgistic_identity.is_example_subject('BUSINESS',enterprise_workspace),'verified example business owner label');
 insert into public.business_workspace_members(workspace_id,user_id,role) values(enterprise_workspace,broker,'OWNER');
 perform pg_temp.require(not loadgistic_identity.is_example_subject('BUSINESS',enterprise_workspace),'real co-owner prevents example business label');
 delete from public.business_workspace_members where workspace_id=enterprise_workspace and user_id=broker;
 update auth.users set raw_app_meta_data='{}' where id=enterprise;
 perform pg_temp.require(not has_function_privilege('authenticated','public.set_own_example_visibility(uuid,boolean)','EXECUTE')
  and not has_table_privilege('authenticated','loadgistic_identity.hidden_example_preferences','SELECT'),'SQL clients cannot inspect or mutate another preference');


 -- A dated return can be searched independently of the truck's current outbound space.
 plan:=public.vehicle_trip_workspace(real_actor,real_truck);
 reverse_leg:=jsonb_build_object('points','[{"placeRef":"builtin:adama"},{"placeRef":"builtin:addis ababa"}]'::jsonb,
   'starts',date_trunc('minute',now())+interval '33 days','ends',date_trunc('minute',now())+interval '34 days','inquiries',true);
 begin perform public.vehicle_trip_workspace(real_actor,real_truck,plan||jsonb_build_object('legs',jsonb_build_array(reverse_leg,reverse_leg)));raise exception 'SECOND_FUTURE_ROUTE_ALLOWED';
 exception when raise_exception then if sqlerrm<>'PLANNED_ROUTE_LIMIT' then raise;end if;end;
 legs:=jsonb_build_array(reverse_leg);
 result:=public.vehicle_trip_workspace(real_actor,real_truck,plan||jsonb_build_object('legs',legs));
 perform pg_temp.require(result->>'revision'='1' and jsonb_array_length(result->'legs')=1,'driver saves one independent planned route');
 begin perform public.vehicle_trip_workspace(real_actor,real_truck,plan||jsonb_build_object('legs',legs));raise exception 'STALE_WRITE';
 exception when raise_exception then if sqlerrm<>'TRIP_PLAN_CHANGED' then raise;end if;end;
 begin perform public.vehicle_trip_workspace(example_actor,real_truck);raise exception 'TRIP_DISCLOSED';
 exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 begin perform public.vehicle_trip_workspace(real_actor,real_truck,result||jsonb_build_object('legs',jsonb_build_array(reverse_leg||jsonb_build_object('ends',reverse_leg->>'starts'))));raise exception 'INVALID_SINGLE_ROUTE_WINDOW';
 exception when raise_exception then if sqlerrm<>'INVALID_TRIP_ORDER' then raise;end if;end;
 route_query:=jsonb_build_object('depart_after',to_char(now()+interval '32 days','YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'arrive_by',to_char(now()+interval '35 days','YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'origin_lat',8.54,'origin_lng',39.27,'destination_lat',9.03,'destination_lng',38.74,'origin_radius_km',15,'destination_radius_km',15);
 select payload into strict shared_payload from public.business_capacity_filtered_page(broker,broker_workspace,null,null,100,route_query)
 where payload->>'vehicle_id'=real_truck::text;
 perform pg_temp.require(shared_payload->'planned_legs'->0->>'inquiries'='true' and shared_payload->>'available_percent'='40','matching return retains separate current space and future inquiry intent');
 perform pg_temp.require(not public.capacity_payload_matches(shared_payload,route_query||'{"origin_lat":9.03,"origin_lng":38.74,"destination_lat":8.54,"destination_lng":39.27}'),'outbound route cannot borrow the return date');
 perform pg_temp.require(not exists(select 1 from public.public_capacity_page('{}') where payload?'planned_legs'),'public preview does not disclose private itineraries');
 legs:=jsonb_build_array(reverse_leg||'{"starts":"","ends":""}'::jsonb);
 result:=public.vehicle_trip_workspace(real_actor,real_truck,result||jsonb_build_object('legs',legs));
 perform pg_temp.require(jsonb_array_length(public.vehicle_visible_trip_legs(real_truck))=1,'an undated single plan remains supported');
 perform pg_temp.require(jsonb_array_length(public.provider_capacity_workspace(real_actor)->'capacities'->0->'planned_legs')=1,'driver Home receives the same single plan');
 begin
  perform public.set_provider_assigned_vehicle_duty(real_actor,jsonb_build_object('vehicle_id',real_truck,'on_duty',false));
  perform pg_temp.require(public.vehicle_visible_trip_legs(real_truck)='[]','Off Duty retires all routes');
  raise exception 'ROLLBACK_TEST_DUTY';
 exception when raise_exception then if sqlerrm<>'ROLLBACK_TEST_DUTY' then raise;end if;end;
 -- A single future estimate can change; it never changes current loaded space.
 begin
  legs:=jsonb_build_array(reverse_leg||'{"reserved":100}'::jsonb);
  plan:=public.vehicle_trip_workspace(real_actor,real_truck,result||jsonb_build_object('legs',legs));
  select payload into strict shared_payload from public.business_capacity_filtered_page(broker,broker_workspace,null,null,100,route_query||'{"route_scope":"PLANNED","status":"FULL"}')
   where payload->>'vehicle_id'=real_truck::text;
  perform pg_temp.require(shared_payload->'matched_routes'=jsonb_build_array(plan->'legs'->0->>'route_id') and shared_payload->>'available_percent'='40','fully reserved future route leaves current space unchanged');
  perform pg_temp.require(public.private_route_space_matches(shared_payload,route_query||'{"route_scope":"PLANNED","min_available_percent":75}')='[]','fully reserved future space cannot satisfy an available-space filter');
  plan:=public.vehicle_trip_workspace(real_actor,real_truck,plan||jsonb_build_object(
   'legs',jsonb_build_array(reverse_leg||jsonb_build_object('route_id',plan->'legs'->0->'route_id','reserved',20))));
  select payload into strict shared_payload from public.business_capacity_filtered_page(broker,broker_workspace,null,null,100,route_query||'{"route_scope":"PLANNED","min_available_percent":75}')
   where payload->>'vehicle_id'=real_truck::text;
  perform pg_temp.require(shared_payload->'matched_routes'=jsonb_build_array(plan->'legs'->0->>'route_id'),'an explicit sufficient future estimate matches');
  plan:=public.vehicle_trip_workspace(real_actor,real_truck,plan||jsonb_build_object('legs',jsonb_build_array(reverse_leg||jsonb_build_object('route_id',plan->'legs'->0->'route_id','reserved',null))));
  select payload into strict shared_payload from public.business_capacity_filtered_page(broker,broker_workspace,null,null,100,route_query||'{"route_scope":"PLANNED"}') where payload->>'vehicle_id'=real_truck::text;
  perform pg_temp.require(public.private_route_space_matches(shared_payload,'{"route_scope":"PLANNED","freshness":"UPDATE_NEEDED"}')=jsonb_build_array(plan->'legs'->0->>'route_id'),'unreported planned space requires an update');
  plan:=public.vehicle_trip_workspace(real_actor,real_truck,plan||jsonb_build_object('legs',jsonb_build_array(reverse_leg||jsonb_build_object('route_id',plan->'legs'->0->'route_id','reserved',100))));
  select payload into strict shared_payload from public.business_capacity_filtered_page(broker,broker_workspace,null,null,100,route_query||'{"route_scope":"PLANNED","status":"FULL"}') where payload->>'vehicle_id'=real_truck::text;
  perform pg_temp.require(public.private_route_space_matches(shared_payload||jsonb_build_object('available_percent_reported_at',now()-interval '2 days'),'{"route_scope":"CURRENT","freshness":"FRESH"}')='[]','current partial freshness follows the estimate');
  perform pg_temp.require(public.private_route_space_matches(shared_payload,'{"route_scope":"CURRENT","status":"FULL"}')='[]','future full never implies current full');
  select id into original_offer from public.capacities where vehicle_id=real_truck order by updated_at desc,id desc limit 1;
  result:=public.start_vehicle_planned_route(real_actor,real_truck,plan||jsonb_build_object('route_id',plan->'legs'->0->>'route_id','available_percent',0));
  perform pg_temp.require(result->>'current_id'=plan->'legs'->0->>'route_id' and jsonb_array_length(result->'legs')=0,'starting preserves trip identity and consumes the single future route');
  perform pg_temp.require((select market_status='FULL' and available_percent=0 from public.capacities where vehicle_id=real_truck order by updated_at desc,id desc limit 1),'explicitly confirmed full on started route');
  begin perform public.start_vehicle_planned_route(real_actor,real_truck,plan||jsonb_build_object('route_id',plan->'legs'->0->>'route_id','available_percent',50));
   raise exception 'STALE_START';exception when raise_exception then if sqlerrm<>'TRIP_PLAN_CHANGED' then raise;end if;end;
  begin perform public.publish_provider_capacity(real_actor,jsonb_build_object('vehicle_id',real_truck,'expected_report_id',original_offer,'status','OFF_DUTY'));
   raise exception 'STALE_EDITOR_REPLACED_STARTED_ROUTE';exception when raise_exception then if sqlerrm<>'CAPACITY_REPORT_CHANGED' then raise;end if;end;
  raise exception 'ROLLBACK_TEST_START';
 exception when raise_exception then if sqlerrm<>'ROLLBACK_TEST_START' then raise;end if;end;
 plan:=public.vehicle_trip_workspace(real_actor,real_truck);
 perform public.vehicle_trip_workspace(real_actor,real_truck,plan||'{"legs":[]}');
 -- A targeted agreement shows the pre-existing load until its own freight is loaded.
 select id into strict original_offer from public.capacities where vehicle_id=real_truck order by updated_at desc,id desc limit 1;
 select event_id into strict original_event from public.capacity_review_tasks where vehicle_id=real_truck;
 perform public.accept_content_policy(enterprise,'2026-10-09');
 perform public.business_workspace_select(enterprise,enterprise_workspace);
 connection:=(public.request_account_connection(enterprise,'PROVIDER_PROFILE',
  (select provider_profile_id from public.vehicles where id=real_truck))->>'id')::uuid;
 perform public.decide_account_connection(real_actor,connection,'ACCEPT');
 perform public.grant_account_capacity_access(real_actor,connection,real_truck);
 perform pg_temp.require(public.transporter_public_history(null,(select provider_profile_id from public.vehicles where id=real_truck))->>'brokers'='1','only the accepted licensed brokerage counts');
 result:=public.create_tracking_session(enterprise,jsonb_build_object('workspaceId',enterprise_workspace,
  'route',jsonb_build_array(jsonb_build_object('placeRef','builtin:addis ababa'),jsonb_build_object('placeRef','builtin:adama')),
  'cargoDescription','Second synthetic load','deliveryDate',current_date+2));
 second_session:=(result->>'id')::uuid;
 result:=public.manage_tracking_request(enterprise,second_session,jsonb_build_object('action','SEARCH','query',
  (select platform_number from public.vehicles where id=real_truck)));
 perform pg_temp.require(result->'items'->0->>'partialLoadOwners'='VERIFIED','private request search uses first load');
 result:=public.manage_tracking_request(enterprise,second_session,jsonb_build_object('action','SELECT','vehicleId',real_truck,
  'driverId',real_actor,'revision',result->'revision'));
 perform pg_temp.require(result->>'selectedPartialLoadOwners'='VERIFIED'
  and public.incoming_tracking_requests(real_actor)->0->>'partialLoadOwners'='VERIFIED','both sides see the same selected truck');
 result:=public.accept_tracking_request(real_actor,second_session,(result->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
 second_load:=(result->>'shipmentId')::uuid;
 -- Evidence can lapse after acceptance; existing Tracking must continue while shared-load trust warns.
 update public.verification_requests set expires_on=current_date-1 where subject_type='BUSINESS_WORKSPACE' and subject_id=enterprise_workspace and verification_type='BUSINESS_LICENSE';
 perform pg_temp.require(result->>'partialLoadOwners'='VERIFIED' and
  public.partial_load_owner_context(real_truck,shipment)='UNCONFIRMED','accepting tracking does not put cargo aboard');
 perform pg_temp.require((select event_id=original_event from public.capacity_review_tasks where vehicle_id=real_truck),'acceptance preserves existing review');
 perform public.update_provider_tracking_status(real_actor,second_load,'{"next_status":"TO_PICKUP"}');
 perform public.update_provider_tracking_status(real_actor,second_load,'{"next_status":"ISSUE","note":"Synthetic delay before pickup"}');
 perform pg_temp.require(public.partial_load_owner_context(real_truck,shipment)='UNCONFIRMED','issue before pickup is not a load aboard');
 perform public.update_provider_tracking_status(real_actor,second_load,jsonb_build_object('next_status','LOADING',
  'proof',jsonb_build_object('path','supabase://shipment-proof/'||second_load||'/loading.jpg','original_name','loading.jpg','mime_type','image/jpeg')));
 select event_id into strict new_event from public.capacity_review_tasks where vehicle_id=real_truck;
 perform pg_temp.require(original_event<>new_event and public.partial_load_owner_context(real_truck,shipment)='UNVERIFIED'
  and public.partial_load_owner_context(real_truck,second_load)='VERIFIED','broker sees unverified enterprise load and enterprise sees verified broker load');
 perform pg_temp.require((select id=original_offer and available_percent=40 from public.capacities
  where vehicle_id=real_truck order by updated_at desc,id desc limit 1),'tracking did not invent a new capacity estimate');

 perform pg_temp.require(public.partial_load_owner_context(real_truck)='UNVERIFIED' and
  public.business_tracking_detail(broker,broker_workspace,shipment)->'shipment'->>'partial_load_owners'='UNVERIFIED' and
  public.provider_tracking_detail(real_actor,shipment::text)->>'partial_load_owners'='UNVERIFIED','mixed loads warn map, team and driver');
 enterprise_review:=public.submit_managed_verification(enterprise,jsonb_build_object('subject_type','BUSINESS_WORKSPACE',
  'subject_id',enterprise_workspace,'verification_type','BUSINESS_LICENSE','document_name','Synthetic enterprise licence',
  'storage_path','supabase://verification/verification/licence-'||enterprise||'.pdf',
  'original_name','synthetic-enterprise.pdf','mime_type','application/pdf','expires_on',current_date+5));
 perform public.review_managed_verification(admin,enterprise_review,'APPROVED','Checked the synthetic enterprise licence.');
 perform pg_temp.require(public.partial_load_owner_context(real_truck)='VERIFIED','both distinct shipment owners currently reviewed');
 -- Some existing client paths linked the session to the team as a second step.
 perform public.link_tracking_shipment(broker,shipment,broker_workspace);
 sharing:=public.tracking_owner_sharing_command(shipment,owner_digest,clock_timestamp()-interval '1 second',
  jsonb_build_object('action','DETACH_BUSINESS','expectedRevision',sharing->'revision'));
 perform pg_temp.require(public.partial_load_owner_context(real_truck)='UNVERIFIED' and
  public.tracking_session_detail(enterprise,second_session)->>'partialLoadOwners'='UNVERIFIED' and
  public.partial_load_owner_context(real_truck,shipment)='VERIFIED','detached owner removes assurance only for their load');
 sharing:=public.tracking_owner_sharing_command(shipment,owner_digest,clock_timestamp()-interval '1 second',
  jsonb_build_object('action','ATTACH_BUSINESS','expectedRevision',sharing->'revision','workspaceId',broker_workspace),broker);
 perform pg_temp.require(public.partial_load_owner_context(real_truck)='VERIFIED','reattachment restores current evidence');
 perform public.update_provider_tracking_status(real_actor,second_load,'{"next_status":"ISSUE","note":"Synthetic delay during loading"}');
 perform pg_temp.require(public.partial_load_owner_context(real_truck,shipment)='VERIFIED','issue after loading still counts aboard');
 perform public.update_provider_tracking_status(real_actor,second_load,'{"next_status":"IN_TRANSIT"}');
 perform public.update_provider_tracking_status(real_actor,second_load,jsonb_build_object('next_status','UNLOADING',
  'proof',jsonb_build_object('path','supabase://shipment-proof/'||second_load||'/unloading.jpg','original_name','unloading.jpg','mime_type','image/jpeg')));
 perform public.approve_tracking_session_handover(enterprise,second_session);
 perform pg_temp.require(public.transporter_public_history(null,(select provider_profile_id from public.vehicles where id=real_truck))->>'deliveries'='1','approved completed agreement counts exactly once');
 perform pg_temp.require(public.partial_load_owner_context(real_truck,shipment)='UNCONFIRMED' and
  public.tracking_session_detail(enterprise,second_session)->>'partialLoadOwners' is null,'completed load leaves other-load context');
 update public.verification_requests set expires_on=current_date-1 where id=request_id;
 perform pg_temp.require(not public.business_workspace_permission(broker,broker_workspace,'CAPACITY'),'expired broker licence denies capacity');
 perform pg_temp.require(public.partial_load_owner_context(real_truck)='UNVERIFIED','licence expiry removes load-owner assurance');
 perform public.recover_provider_tracking(admin,shipment,jsonb_build_object('action','CANCEL','confirm','CANCEL',
  'reason','Synthetic cancellation for integration audit','revision',(select updated_at from public.provider_shipments where id=shipment)));
 perform pg_temp.require(public.partial_load_owner_context(real_truck)='UNCONFIRMED'
  and public.provider_tracking_detail(real_actor,shipment::text)->>'partial_load_owners' is null,
  'cancelled load leaves private network context and closed driver record');
 perform pg_temp.require((select id=original_offer and available_percent=40 from public.capacities
  where vehicle_id=real_truck order by updated_at desc,id desc limit 1),
  'handover and cancellation cannot publish new space on behalf of a transporter');
 if has_function_privilege('anon','public.partial_load_owner_context(uuid,uuid)','EXECUTE')
  or has_function_privilege('authenticated','public.business_network_licence_current(uuid)','EXECUTE') then raise exception 'PRIVATE_NETWORK_HELPER_EXPOSED';end if;
 raise notice 'PASS: example-only Capacity, private network licence scope and partial-load privacy';
end
$test$;

-- A signed-out sample is approved for one itinerary revision on an eligible truck.
do $preview$
declare actor uuid:=gen_random_uuid(); truck uuid; initial jsonb; trip jsonb; signed_out jsonb;
  opts jsonb; phase jsonb;
begin
 truck:=pg_temp.vehicle(actor,true);
 opts:=jsonb_build_object('vehicle_ids',jsonb_build_array(truck),'example_itineraries',true,'route_scope','PLANNED','status','FULL');
 phase:=jsonb_build_object('points',jsonb_build_array(jsonb_build_object('place_ref','builtin:adama'),jsonb_build_object('place_ref','builtin:addis ababa')),
  'inquiries',false,'reserved',100,'starts',now()+interval '2 days','ends',now()+interval '3 days');
 initial:=public.vehicle_trip_workspace(actor,truck);
 trip:=public.vehicle_trip_workspace(actor,truck,initial||jsonb_build_object('legs',jsonb_build_array(phase)));
 perform pg_temp.require(not exists(select 1 from public.public_capacity_page(opts)),'a privately written itinerary never opts itself in');
 insert into public.example_capacity_route_previews(vehicle_id,provider_profile_id,assignment_id,driver_id,plan_revision,legs)
 select truck,v.provider_profile_id,(trip->>'assignment')::uuid,actor,(trip->>'revision')::int,trip->'legs' from public.vehicles v where v.id=truck;
 select payload into strict signed_out from public.public_capacity_page(opts);
 perform pg_temp.require(signed_out->>'status'='PARTIAL' and signed_out->'matched_routes'=jsonb_build_array(trip->'legs'->0->'route_id'),'planned full does not change the marker');
 perform pg_temp.require(not exists(select 1 from public.public_capacity_page(opts||'{"route_scope":"CURRENT"}')),'fully reserved future route does not match current full');
 select payload into strict signed_out from public.public_capacity_page(jsonb_build_object('vehicle_ids',jsonb_build_array(truck)));
 perform pg_temp.require(not signed_out?'planned_legs','unmarked legacy/public profile API query omits itineraries');

 -- Move the marked example's current trip to Full. The separately approved future trip remains searchable.
 perform public.publish_provider_capacity(actor,jsonb_build_object('vehicle_id',truck,'status','FULL','accepted_loads','PTL',
  'availability_geometry','ROUTE','current_route_places','[{"place_ref":"builtin:addis ababa"},{"place_ref":"builtin:adama"}]'::jsonb,
  'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20));
 select payload into strict signed_out from public.public_capacity_page(opts);
 perform pg_temp.require(signed_out->>'status'='FULL' and signed_out->'matched_routes'=jsonb_build_array(trip->'legs'->0->'route_id'),'a full truck keeps separately approved planned trips');
 perform pg_temp.require(not exists(select 1 from public.public_capacity_page(jsonb_build_object('vehicle_ids',jsonb_build_array(truck)))),'unmarked legacy feed keeps its available-only policy');
 perform public.set_provider_capacity_sharing(actor,truck,'PRIVATE');
 perform pg_temp.require(not exists(select 1 from public.public_capacity_page(opts)),'revoking public example access removes the sample immediately');
 perform public.set_provider_capacity_sharing(actor,truck,'BOTH');
 perform public.vehicle_trip_workspace(actor,truck,trip||jsonb_build_object('legs',jsonb_build_array(phase||jsonb_build_object('route_id',trip->'legs'->0->'route_id','reserved',55))));
 perform pg_temp.require(not exists(select 1 from public.public_capacity_page(opts||'{"status":"PARTIAL"}')),'a newer driver edit invalidates the approved revision');
 update auth.users set raw_app_meta_data=raw_app_meta_data-'fixture_source' where id=actor;
 perform pg_temp.require(not exists(select 1 from public.public_capacity_page(opts)),'a removed operator marker removes the sample');
 perform pg_temp.require(not has_table_privilege('anon','public.example_capacity_route_previews','SELECT') and not has_table_privilege('authenticated','public.example_capacity_route_previews','INSERT')
  and not has_function_privilege('service_role','public.authored_example_route_snapshots()','EXECUTE'),'example registry has no direct client write or read');
 raise notice 'PASS: approved public sample revision, current versus future estimates, sharing revocation and role isolation';
end $preview$;
rollback;
