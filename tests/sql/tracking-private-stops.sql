-- FEAT-TRK-001 / NR-99. Local synthetic shipments and memberships only.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.require_stop(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is not true then raise exception '401: %',reason;end if;end $$;
create function pg_temp.stop_denied(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '401: expected denial %',expected;
end $$;

do $test$
#variable_conflict use_variable
declare
 admin_actor uuid;driver uuid:=gen_random_uuid();employee uuid:=gen_random_uuid();buyer uuid:=gen_random_uuid();
 second_buyer uuid:=gen_random_uuid();staff uuid:=gen_random_uuid();provider uuid:=gen_random_uuid();person uuid;
 vehicle uuid;workspace uuid;other_team uuid;workspace_version bigint;authority_source uuid;
 areas text[];anchor public.place_catalog%rowtype;command jsonb;city_only jsonb;result jsonb;private_rows jsonb;
 first_point jsonb;last_point jsonb;bad jsonb;reused jsonb;terms jsonb;entry jsonb;
 session_key uuid;another uuid;shipment uuid;saved uuid;
 guest_token text:=encode(gen_random_bytes(32),'hex');guest_code text:=encode(gen_random_bytes(32),'hex');
 role_name text;signature text;
begin
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.require_stop(not has_table_privilege(role_name,'loadgistic_tracking.stop_snapshots','SELECT,INSERT,UPDATE,DELETE')
    and not has_table_privilege(role_name,'loadgistic_tracking.saved_stops','SELECT,INSERT,UPDATE,DELETE')
    and not has_function_privilege(role_name,'loadgistic_tracking.create_session(uuid,jsonb,boolean)','EXECUTE')
    and not has_function_privilege(role_name,'loadgistic_tracking.resolve_stops(uuid,jsonb)','EXECUTE')
    and not has_function_privilege(role_name,'loadgistic_tracking.matches_dispatch(uuid,jsonb)','EXECUTE'),'private privilege');
  foreach signature in array array['public.tracking_session_stops(uuid,uuid,uuid)','public.tracking_shipment_stops(uuid,uuid)',
    'public.tracking_saved_stops(uuid,uuid)','public.remove_tracking_saved_stop(uuid,uuid,uuid)'] loop
   perform pg_temp.require_stop(has_function_privilege(role_name,signature,'EXECUTE')=(role_name='service_role'),'RPC grant');
  end loop;
 end loop;
 select id into strict admin_actor from profiles where role='ADMIN' and active order by id limit 1;
 foreach person in array array[driver,buyer,second_buyer,staff] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(person,person||'@example.invalid',now(),now());
 end loop;
 update profiles set role='DRIVER',active=true,drives_truck=true where id=driver;
 update profiles set role='SHIPPER',active=true where id in(buyer,second_buyer,staff);
 perform public.business_workspace_create(second_buyer,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(second_buyer::text,12)));
 insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,driver,'Synthetic stops provider','stops401-'||driver,'OWNER_OPERATOR');
 foreach person in array array[driver,buyer,second_buyer] loop perform accept_content_policy(person,'2026-10-09'); end loop;
 vehicle:=(create_provider_vehicle(driver,'{"make":"Test","model":"Van","plate":"STOPS-401","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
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
 workspace:=(business_workspace_create(buyer,jsonb_build_object('name','Test shipment owner','handle','stops-'||left(buyer::text,12),'kind','BROKER'))->>'id')::uuid;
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
 result:=business_workspace_command(buyer,workspace,jsonb_build_object('action','INVITE','expectedVersion',workspace_version,'email',staff||'@example.invalid','role','STAFF','capacity',false,'tracking',true));
 perform business_workspace_accept_invitation(staff,(result->>'invitationId')::uuid);
 select array_agg(id order by id) into areas from(select id from place_catalog where latitude is not null and longitude is not null order by id limit 2)c;
 select workspace_id into strict other_team from business_workspace_members where user_id=second_buyer and active;
 select * into strict anchor from place_catalog where id=areas[1];
 city_only:=jsonb_build_object('workspaceId',workspace,'cargoDescription','Synthetic shipment',
  'pickupDate',current_date,'deliveryDate',current_date+1,
  'route',jsonb_build_array(jsonb_build_object('placeRef',areas[1]),jsonb_build_object('placeRef',areas[2])));
 first_point:=jsonb_build_object('placeRef',areas[1],'windowStart','00:00','windowEnd','12:00',
  'instructions','PRIVATE-INSTRUCTIONS-401','pin',jsonb_build_object('label','PRIVATE-PICKUP-401',
  'latitude',anchor.latitude+0.001,'longitude',anchor.longitude,'saveAs','PICKUP'));
 last_point:=jsonb_build_object('placeRef',areas[1],'windowStart','12:00','windowEnd','12:45',
  'pin',jsonb_build_object('label','PRIVATE-DELIVERY-401','latitude',anchor.latitude+0.002,'longitude',anchor.longitude));
 command:=city_only||jsonb_build_object('clientRequestId',gen_random_uuid(),'route',jsonb_build_array(first_point,last_point));

 -- Reject malformed private data without leaving a partial stop or shipment.
 foreach entry in array array[
  last_point-'windowStart',last_point-'windowEnd',last_point||'{"windowEnd":"12:00"}',
  last_point||'{"windowEnd":"24:00"}',last_point||'{"windowEnd":"00:01"}',
  last_point||'{"instructions":"line\nbreak"}',last_point||'{"instructions":" "}',last_point||jsonb_build_object('instructions',repeat('x',301)),
  last_point||jsonb_build_object('savedStopId',gen_random_uuid()),
  jsonb_set(last_point,'{pin,saveAs}','"INVALID"'),jsonb_set(last_point,'{pin,latitude}','-80'),
  jsonb_set(last_point,'{pin,longitude}','181'),jsonb_set(last_point,'{pin,label}','""')
 ] loop
  bad:=jsonb_set(command,'{route,1}',entry);
  perform pg_temp.stop_denied(format('select create_tracking_session(%L,%L::jsonb)',buyer,bad),'INVALID_TRACKING_INPUT');
 end loop;
 foreach entry in array array[last_point-'pin',jsonb_set(last_point,'{pin,latitude}',first_point#>'{pin,latitude}')] loop
  bad:=jsonb_set(command,'{route,1}',entry);
  perform pg_temp.stop_denied(format('select create_tracking_session(%L,%L::jsonb)',buyer,bad),'ROUTE_LOCATIONS_MUST_DIFFER');
 end loop;
 -- Even across an untimed via stop, delivery cannot close at or before
 -- pickup opens on the same day. Failed saves cannot leave a private pin.
 foreach entry in array array[
  jsonb_build_array(last_point,first_point),
  jsonb_build_array(last_point,city_only#>'{route,1}',first_point||'{"windowEnd":"11:59"}'),
  jsonb_build_array(city_only#>'{route,1}',last_point,first_point)
 ] loop
  bad:=command||jsonb_build_object('deliveryDate',current_date,'route',entry);
  perform pg_temp.stop_denied(format('select create_tracking_session(%L,%L::jsonb)',buyer,bad),'TRACKING_STOP_WINDOW_ORDER');
  perform pg_temp.stop_denied(format('select create_tracking_session_with_terms(%L,%L::jsonb)',buyer,
   bad||'{"continuityTerms":{"reportingWindowMinutes":30}}'::jsonb),'TRACKING_STOP_WINDOW_ORDER');
 end loop;
 perform pg_temp.stop_denied(format('select create_tracking_session(%L,%L::jsonb)',staff,command),'BUSINESS_FORBIDDEN');
 perform pg_temp.require_stop(tracking_saved_stops(buyer,workspace)='[]' and
  not exists(select from tracking_sessions where workspace_id=workspace),'partial write');

 -- Identical retry produces one immutable request, saved address and audit row.
 result:=create_tracking_session(buyer,command);session_key:=(result->>'id')::uuid;
 perform pg_temp.require_stop(result->'route'->0=result->'route'->1 and result::text!~'PRIVATE-|windowStart|clientRequestId'
   and create_tracking_session(buyer,command)->>'id'=session_key::text
   and (select count(*)=1 from business_workspace_audit where workspace_id=workspace and action='TRACKING_SESSION_CREATED')
   and (select count(*)=1 from tracking_sessions where workspace_id=workspace),'retry duplicated or exposed stops');
 perform pg_temp.stop_denied(format('select create_tracking_session(%L,%L::jsonb)',buyer,
  jsonb_set(command,'{route,1,pin,label}','"changed"')),'TRACKING_REQUEST_CONFLICT');
 private_rows:=tracking_session_stops(buyer,session_key,workspace);
 perform pg_temp.require_stop(jsonb_array_length(private_rows)=2 and private_rows#>>'{0,label}'='PRIVATE-PICKUP-401'
  and private_rows#>>'{1,windowEnd}'='12:45' and private_rows#>>'{0,windowStart}'='00:00'
  and private_rows#>>'{0,placeLabel}'=result#>>'{route,0,label}' and private_rows#>>'{1,latitude}'=last_point#>>'{pin,latitude}'
  and tracking_session_stops(staff,session_key,workspace)=private_rows,'ordered team snapshot');
 perform pg_temp.stop_denied(format('select tracking_session_stops(%L,%L)',buyer,session_key),'TRACKING_SESSION_NOT_FOUND');
 perform pg_temp.stop_denied(format('select tracking_session_stops(%L,%L,%L)',buyer,session_key,other_team),'TRACKING_SESSION_NOT_FOUND');
 perform pg_temp.stop_denied(format('select tracking_session_stops(%L,%L,%L)',second_buyer,session_key,workspace),'TRACKING_SESSION_NOT_FOUND');
 perform pg_temp.stop_denied(format('select tracking_saved_stops(%L,%L)',second_buyer,workspace),'BUSINESS_FORBIDDEN');
 perform pg_temp.stop_denied(format('select tracking_saved_stops(%L,%L)',staff,workspace),'BUSINESS_FORBIDDEN');
 result:=tracking_saved_stops(buyer,workspace);saved:=(result#>>'{0,id}')::uuid;
 perform pg_temp.require_stop(jsonb_array_length(result)=1 and result#>>'{0,saveAs}'='PICKUP'
  and result#>>'{0,placeLabel}'=private_rows#>>'{0,placeLabel}' and result::text!~'windowStart|instructions','directory entry');
 perform pg_temp.stop_denied(format('select remove_tracking_saved_stop(%L,%L,%L)',staff,workspace,saved),'BUSINESS_FORBIDDEN');
 perform pg_temp.stop_denied(format('select remove_tracking_saved_stop(%L,%L,%L)',second_buyer,other_team,saved),'TRACKING_SAVED_STOP_NOT_FOUND');
 update business_workspace_members set can_view_tracking=false where user_id=staff and workspace_id=workspace;
 perform pg_temp.stop_denied(format('select tracking_session_stops(%L,%L,%L)',staff,session_key,workspace),'TRACKING_SESSION_NOT_FOUND');
 perform pg_temp.stop_denied(format('select tracking_saved_stops(%L,%L)',staff,workspace),'BUSINESS_FORBIDDEN');

 reused:=jsonb_set(command-'clientRequestId','{route,0}',jsonb_build_object('placeRef',areas[1],'savedStopId',saved));
 perform pg_temp.stop_denied(format('select create_tracking_session(%L,%L::jsonb)',second_buyer,
  reused||jsonb_build_object('workspaceId',other_team)),'TRACKING_SAVED_STOP_NOT_FOUND');
 perform pg_temp.stop_denied(format('select create_tracking_session(%L,%L::jsonb)',buyer,
  jsonb_set(reused,'{route,0,placeRef}',to_jsonb(areas[2]))),'TRACKING_SAVED_STOP_NOT_FOUND');
 perform pg_temp.stop_denied(format('select create_tracking_session(%L,%L::jsonb)',buyer,
  jsonb_set(reused,'{route,1}',first_point)),'ROUTE_LOCATIONS_MUST_DIFFER');

 -- Terms are part of the retry identity. A deleted saved stop cannot break a
 -- retry or alter a committed snapshot. Later, fresh requests must fail.
 terms:=reused||jsonb_build_object('clientRequestId',gen_random_uuid(),
  'continuityTerms',jsonb_build_object('reportingWindowMinutes',30));
 result:=create_tracking_session_with_terms(buyer,terms);another:=(result->>'id')::uuid;
 perform pg_temp.require_stop(remove_tracking_saved_stop(buyer,workspace,saved) and result::text!~'PRIVATE-','saved stop removal');
 perform pg_temp.require_stop(create_tracking_session_with_terms(buyer,terms)->>'id'=another::text
  and (select count(*)=1 from tracking_continuity_terms where session_id=another and shipment_snapshot::text!~'PRIVATE-')
  and tracking_session_stops(buyer,another,workspace)#>>'{0,label}'='PRIVATE-PICKUP-401'
  and tracking_saved_stops(buyer,workspace)='[]','snapshot or terms changed on retry');
 perform pg_temp.stop_denied(format('select create_tracking_session_with_terms(%L,%L::jsonb)',buyer,
  jsonb_set(terms,'{continuityTerms,reportingWindowMinutes}','60')),'TRACKING_REQUEST_CONFLICT');
 perform pg_temp.stop_denied(format('select create_tracking_session(%L,%L::jsonb)',buyer,reused),'TRACKING_SAVED_STOP_NOT_FOUND');

 -- The driver's inbox and guest link keep the catalog-only route, even after
 -- acceptance. Only the separate private projection gains access.
 perform issue_tracking_session_link(buyer,session_key,guest_token,guest_code,'{"allowLocation":false}');
 result:=manage_tracking_request(buyer,session_key,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',employee,
   'revision',tracking_session_detail(buyer,session_key)->'revision'));
 perform pg_temp.stop_denied(format('select tracking_session_stops(%L,%L)',driver,session_key),'TRACKING_SESSION_NOT_FOUND');
 perform pg_temp.stop_denied(format('select tracking_session_stops(%L,%L)',employee,session_key),'TRACKING_SESSION_NOT_FOUND');
 perform pg_temp.require_stop(incoming_tracking_requests(employee)::text!~'PRIVATE-' and
  read_tracking_session_link(guest_token,guest_code)::text!~'PRIVATE-','pending disclosure');
 result:=accept_tracking_request(employee,session_key,(result->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
 shipment:=(result->>'shipmentId')::uuid;
 perform pg_temp.require_stop(result->>'state'='CONNECTED' and result::text!~'PRIVATE-'
  and (select origin_place_ref=areas[1] and destination_place_ref=areas[1] and origin_lat=anchor.latitude
    and destination_lat=anchor.latitude from provider_shipments where id=shipment)
  and tracking_route_projection(shipment)=result->'route'
  and tracking_session_detail(driver,session_key)::text!~'PRIVATE-' and read_tracking_session_link(guest_token,guest_code)::text!~'PRIVATE-'
  and tracking_shipment_stops(driver,shipment)=private_rows and tracking_shipment_stops(employee,shipment)=private_rows,
  'accepted route or private visibility');
 perform pg_temp.stop_denied(format('select tracking_shipment_stops(%L,%L)',buyer,shipment),'TRACKING_SESSION_NOT_FOUND');
 perform pg_temp.stop_denied(format('select tracking_shipment_stops(%L,%L)',second_buyer,shipment),'TRACKING_SESSION_NOT_FOUND');
 update driver_permissions set can_manage_tracking=false where user_id=employee;
 perform pg_temp.stop_denied(format('select tracking_shipment_stops(%L,%L)',employee,shipment),'TRACKING_SESSION_NOT_FOUND');
 update driver_permissions set can_manage_tracking=true where user_id=employee;
 update provider_shipments set assigned_driver_user_id=driver where id=shipment;
 perform pg_temp.stop_denied(format('select tracking_shipment_stops(%L,%L)',employee,shipment),'TRACKING_SESSION_NOT_FOUND');
 update provider_shipments set operational_status='COMPLETED' where id=shipment;
 perform pg_temp.require_stop(tracking_shipment_stops(driver,shipment)='[]','completed carrier access');

 -- Legacy A->B and a return via a different middle place stay catalog-only.
 result:=create_tracking_session(buyer,city_only);
 perform pg_temp.require_stop(tracking_session_stops(buyer,(result->>'id')::uuid,workspace)='[]','legacy city route');
 result:=create_tracking_session(buyer,jsonb_set(city_only,'{route,2}',city_only#>'{route,0}'));
 another:=(result->>'id')::uuid;
 result:=manage_tracking_request(buyer,another,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',employee,'revision',result->'revision'));
 result:=accept_tracking_request(driver,another,(result->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
 perform pg_temp.require_stop(result->>'state'='CONNECTED' and jsonb_array_length(result->'route')=3
  and result#>>'{route,0,placeRef}'=result#>>'{route,2,placeRef}' and result#>>'{route,1,placeRef}'=areas[2],
  'round trip acceptance');

 -- Multi-day and undated pickups do not impose a same-day order. Overlapping
 -- windows still allow a pickup before the delivery window closes.
 entry:=first_point#-'{pin,saveAs}';
 bad:=city_only||jsonb_build_object('route',jsonb_build_array(last_point,entry));
 perform create_tracking_session(buyer,bad);
 perform create_tracking_session(buyer,bad-'pickupDate');
 perform create_tracking_session(buyer,city_only||jsonb_build_object('deliveryDate',current_date,
  'route',jsonb_build_array(last_point,entry||'{"windowEnd":"12:15"}')));

 -- Within one city, returning to the same precise pin is a valid round trip
 -- after a different stop. The private snapshot must keep the return.
 result:=create_tracking_session(buyer,city_only||jsonb_build_object('deliveryDate',current_date,
  'route',jsonb_build_array(entry,last_point,entry||'{"windowStart":"13:00","windowEnd":"14:00"}')));
 another:=(result->>'id')::uuid;
 result:=manage_tracking_request(buyer,another,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',employee,'revision',result->'revision'));
 result:=accept_tracking_request(driver,another,(result->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
 private_rows:=tracking_shipment_stops(driver,(result->>'shipmentId')::uuid);
 perform pg_temp.require_stop(result->>'state'='CONNECTED' and jsonb_array_length(private_rows)=3
  and private_rows#>>'{0,latitude}'=private_rows#>>'{2,latitude}' and private_rows#>>'{0,latitude}'<>private_rows#>>'{1,latitude}'
  and private_rows#>>'{2,windowEnd}'='14:00','pinned return trip');

 -- Transporter-initiated city-only commands may not supply internal markers.
 bad:=jsonb_build_object('id',gen_random_uuid(),'code','LGX-401AA101','vehicle_id',vehicle,'origin_place_ref',areas[1],
  'destination_place_ref',areas[1],'cargo_summary','Synthetic delivery','expected_delivery_date',current_date+1,'tracking_mode','STATUS_ONLY');
 perform pg_temp.stop_denied(format('select start_tracking_without_partner(%L,%L::jsonb)',driver,bad),'ROUTE_LOCATIONS_MUST_DIFFER');
 perform pg_temp.stop_denied(format('select start_tracking_without_partner(%L,%L::jsonb)',driver,
   bad||jsonb_build_object('validated_session_id',session_key)),'INVALID_TRACKING_INPUT');
 perform pg_temp.stop_denied(format('select create_tracking_session_shipment(%L,%L::jsonb)',driver,
   bad||jsonb_build_object('validated_session_id',session_key)),'ROUTE_LOCATIONS_MUST_DIFFER');
 result:=start_tracking_without_partner(driver,bad||jsonb_build_object('destination_place_ref',areas[2]));
 perform pg_temp.require_stop(tracking_shipment_stops(driver,(result->>'id')::uuid)='[]','legacy open shipment');

 insert into loadgistic_tracking.saved_stops(workspace_id,place_ref,label,latitude,longitude,save_as)
  select workspace,areas[1],'Bounded fixture '||i,anchor.latitude,anchor.longitude,'PICKUP' from generate_series(1,100)i;
 perform pg_temp.stop_denied(format('select create_tracking_session(%L,%L::jsonb)',buyer,command-'clientRequestId'),'TRACKING_SAVED_STOP_LIMIT');
 perform pg_temp.require_stop(jsonb_array_length(tracking_saved_stops(buyer,workspace))=100,'per-team saved stop cap');
end $test$;
rollback;
