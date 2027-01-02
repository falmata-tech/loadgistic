-- FEAT-TRK-001 / FEAT-ENT-001. Test the service RPCs, including direct calls
-- to forbidden actions that a correctly gated client never offers.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.assert_dispatch(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is not true then raise exception '402: %',reason;end if;end $$;
create function pg_temp.dispatch_denied(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '402: expected denial %',expected;
end $$;

do $test$
#variable_conflict use_variable
declare
 admin_actor uuid;driver uuid:=gen_random_uuid();buyer uuid:=gen_random_uuid();second_buyer uuid:=gen_random_uuid();
 staff uuid:=gen_random_uuid();manager uuid:=gen_random_uuid();viewer uuid:=gen_random_uuid();
 provider uuid:=gen_random_uuid();person uuid;vehicle uuid;workspace uuid;other_team uuid;
 workspace_version bigint;authority_source uuid;areas text[];anchor public.place_catalog%rowtype;
 command jsonb;result jsonb;enable jsonb;disable jsonb;target jsonb;session_key uuid;another uuid;
 member_revision bigint;vehicle_number text;saved uuid;license uuid;role_name text;
begin
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.assert_dispatch(not has_table_privilege(role_name,'loadgistic_tracking.dispatch_delegations','SELECT,INSERT,UPDATE,DELETE')
    and not has_function_privilege(role_name,'loadgistic_tracking.can_dispatch(uuid,uuid)','EXECUTE')
    and not has_function_privilege(role_name,'loadgistic_tracking.clear_dispatch_delegation()','EXECUTE')
    and has_function_privilege(role_name,'public.tracking_dispatch_access(uuid,uuid,jsonb)','EXECUTE')=(role_name='service_role'),'RPC privileges');
 end loop;
 select id into strict admin_actor from profiles where role='ADMIN' and active order by id limit 1;
 foreach person in array array[driver,buyer,second_buyer,staff,manager,viewer] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(person,person||'@example.invalid',now(),now());
 end loop;
 update profiles set role='DRIVER',active=true,drives_truck=true where id=driver;
 update profiles set role='SHIPPER',active=true where id in(buyer,second_buyer,staff,manager,viewer);
 perform public.business_workspace_create(second_buyer,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(second_buyer::text,12)));
 insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,driver,'Synthetic dispatch provider','dispatch402-'||driver,'OWNER_OPERATOR');
 foreach person in array array[driver,buyer,second_buyer,staff,manager,viewer] loop perform accept_content_policy(person,'2026-10-09'); end loop;
 vehicle:=(create_provider_vehicle(driver,'{"make":"Test","model":"Van","plate":"DISPATCH-402","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(driver,jsonb_build_object('driver_user_id',driver,'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',true));
 insert into company_pages(provider_profile_id,published,account_name) values(provider,true,'Synthetic dispatch provider');
 perform set_provider_vehicle_publication(driver,vehicle,'LIVE');
 authority_source:=submit_managed_verification(driver,jsonb_build_object(
  'subject_type','VEHICLE','subject_id',vehicle,'verification_type','VEHICLE_OWNERSHIP',
  'document_name','Synthetic dispatch test vehicle title','original_name','title.pdf','mime_type','application/pdf',
  'storage_path','supabase://verification/verification/gps-dispatch-title-'||vehicle||'.pdf'));
 perform review_managed_verification(admin_actor,authority_source,'APPROVED','Synthetic dispatch testing ownership evidence.');
 perform confirm_provider_vehicle_authority(admin_actor,authority_source,jsonb_build_object(
  'fact_kind','OWNERSHIP','review_note','Confirmed the synthetic provider owns the test vehicle.',
  'context_revision',managed_provider_authority_review_context(admin_actor,array[authority_source])->0->>'contextRevision'));
 workspace:=(business_workspace_create(buyer,jsonb_build_object('name','Test shipment owner','handle','dispatch-'||left(buyer::text,12),'kind','BROKER'))->>'id')::uuid;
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
 select array_agg(id order by id) into areas from(select id from place_catalog where latitude is not null and longitude is not null order by id limit 2)c;
 select workspace_id into strict other_team from business_workspace_members where user_id=second_buyer and active;
 select * into strict anchor from place_catalog where id=areas[1];
 foreach person in array array[manager,staff,viewer] loop
  select version into workspace_version from business_workspaces where id=workspace;
  result:=business_workspace_command(buyer,workspace,jsonb_build_object('action','INVITE','expectedVersion',workspace_version,
   'email',person||'@example.invalid','role',case when person=manager then 'ADMIN' else 'STAFF' end,
   'capacity',person<>viewer,'tracking',true));
  perform business_workspace_accept_invitation(person,(result->>'invitationId')::uuid);
 end loop;
 select revision into strict member_revision from business_workspace_members where workspace_id=workspace and user_id=staff;
 enable:=jsonb_build_object('userId',staff,'revision',member_revision,'enabled',true,'expectedEnabled',false);
 disable:=enable||'{"enabled":false,"expectedEnabled":true}';
 command:=jsonb_build_object('workspaceId',workspace,'clientRequestId',gen_random_uuid(),'cargoDescription','Office delivery',
  'pickupDate',current_date,'deliveryDate',current_date+1,'route',jsonb_build_array(
   jsonb_build_object('placeRef',areas[1],'pin',jsonb_build_object('label','Office gate','latitude',anchor.latitude,
    'longitude',anchor.longitude,'saveAs','PICKUP')),jsonb_build_object('placeRef',areas[2])));

 -- Off by default. Do not return the manager roster to regular staff.
 result:=tracking_dispatch_access(buyer,workspace,'{}');
 perform pg_temp.assert_dispatch(result->>'canDispatch'='true' and jsonb_array_length(result->'members')=1
   and result#>>'{members,0,userId}'=staff::text and result#>>'{members,0,enabled}'='false'
   and tracking_dispatch_access(staff,workspace,'{}')='{"canDispatch":false,"members":[]}'::jsonb,'initial role scope');
 perform pg_temp.dispatch_denied(format('select create_tracking_session(%L,%L::jsonb)',staff,command),'BUSINESS_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select tracking_dispatch_access(%L,%L,%L::jsonb)',staff,workspace,enable),'BUSINESS_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select tracking_dispatch_access(%L,%L,%L::jsonb)',manager,workspace,
  enable||jsonb_build_object('userId',manager)),'BUSINESS_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select tracking_dispatch_access(%L,%L,%L::jsonb)',buyer,workspace,
  enable||jsonb_build_object('userId',manager)),'BUSINESS_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select tracking_dispatch_access(%L,%L,%L::jsonb)',buyer,workspace,
  enable||jsonb_build_object('userId',viewer)),'BUSINESS_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select tracking_dispatch_access(%L,%L,%L::jsonb)',second_buyer,workspace,enable),'BUSINESS_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select tracking_dispatch_access(%L,%L,%L::jsonb)',buyer,workspace,enable-'expectedEnabled'),'INVALID_BUSINESS_INPUT');
 perform pg_temp.dispatch_denied(format('select tracking_dispatch_access(%L,%L,%L::jsonb)',buyer,workspace,
  enable||'{"role":"ADMIN"}'),'INVALID_BUSINESS_INPUT');

 -- An authorized admin may delegate. Replayed edits must conflict.
 result:=tracking_dispatch_access(manager,workspace,enable);
 perform pg_temp.assert_dispatch(result#>>'{members,0,enabled}'='true'
  and tracking_dispatch_access(staff,workspace,'{}')='{"canDispatch":true,"members":[]}'::jsonb
  and not business_workspace_permission(staff,workspace,'TEAM'),'grant returned wrong scope');
 perform pg_temp.dispatch_denied(format('select tracking_dispatch_access(%L,%L,%L::jsonb)',buyer,workspace,enable),'BUSINESS_REVISION_CONFLICT');
 perform pg_temp.dispatch_denied(format('select create_tracking_session_with_terms(%L,%L::jsonb)',staff,
  command||'{"continuityTerms":{"reportingWindowMinutes":30}}'),'BUSINESS_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select create_tracking_session(%L,%L::jsonb)',staff,
  command||jsonb_build_object('workspaceId',other_team)),'BUSINESS_FORBIDDEN');
 result:=create_tracking_session(staff,command);
 session_key:=(result->>'id')::uuid;
 perform pg_temp.assert_dispatch(result#>>'{capabilities,canManageRequest}'='true'
  and result#>>'{capabilities,canIssueLink}'='false' and result#>>'{capabilities,canManageTeam}'='false'
  and tracking_session_stops(staff,session_key,workspace)#>>'{0,label}'='Office gate'
  and not (select tracking229_can_manage(staff,s) from tracking_sessions s where id=session_key),
  'pending request grant delegated broader management');
 saved:=(tracking_saved_stops(staff,workspace)#>>'{0,id}')::uuid;
 perform pg_temp.assert_dispatch(saved is not null,'private pickup was not saved');
 perform pg_temp.dispatch_denied(format('select remove_tracking_saved_stop(%L,%L,%L)',staff,workspace,saved),'BUSINESS_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select issue_tracking_session_link(%L,%L,%L,%L,%L::jsonb)',staff,session_key,
  repeat('f',64),repeat('d',64),'{"allowLocation":false}'),'FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select manage_tracking_continuity_terms(%L,%L,%L::jsonb)',staff,session_key,
  jsonb_build_object('action','PROPOSE_TERMS','revision',result->'revision','continuityTerms',jsonb_build_object('reportingWindowMinutes',30))),'FORBIDDEN');

 -- Search and select only the partner's shared vehicle and current driver.
 select platform_number into strict vehicle_number from vehicles where id=vehicle;
 result:=manage_tracking_request(staff,session_key,jsonb_build_object('action','SEARCH','query',vehicle_number));
 perform pg_temp.assert_dispatch(result#>>'{items,0,vehicleId}'=vehicle::text and result#>>'{items,0,driverId}'=driver::text,'exact search');
 target:=jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',driver);
 result:=manage_tracking_request(staff,session_key,target||jsonb_build_object('revision',result->'revision'));
 result:=manage_tracking_request(staff,session_key,jsonb_build_object('action','WITHDRAW','revision',result->'revision'));
 perform pg_temp.assert_dispatch(result->>'status'='WITHDRAWN','withdrawal');
 result:=manage_tracking_request(staff,session_key,target||jsonb_build_object('revision',result->'revision'));
 perform accept_tracking_request(driver,session_key,(result->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
 result:=tracking_session_detail(staff,session_key);
 perform pg_temp.assert_dispatch(result->>'state'='CONNECTED' and result#>>'{capabilities,canManageRequest}'='false'
  and result#>>'{capabilities,canReadProof}'='false' and result#>>'{capabilities,canApprove}'='false'
  and result#>>'{capabilities,canIssueLink}'='false' and result#>>'{capabilities,canRevokeLink}'='false'
  and result#>>'{capabilities,canManageTeam}'='false','accepted shipment capabilities');

 -- Team expiry suspends new staff dispatch and keeps read access to the
 -- individual pending shipment. Revocation must still work during a lapse.
 result:=create_tracking_session(buyer,command);another:=(result->>'id')::uuid;
 perform pg_temp.assert_dispatch(another<>session_key and result#>>'{capabilities,canManageRequest}'='true',
   'request ID collided across actors');
 license:=loadgistic_identity.approved_business_request(workspace,'BUSINESS_LICENSE');
 update verification_requests set expires_on=current_date-1 where id=license;
 perform pg_temp.assert_dispatch(not business_network_active(workspace)
   and tracking_dispatch_access(staff,workspace,'{}')->>'canDispatch'='false'
   and tracking_session_detail(staff,another)#>>'{capabilities,canManageRequest}'='false'
   and tracking_session_stops(staff,another,workspace)#>>'{0,label}'='Office gate','lapsed verification');
 perform pg_temp.dispatch_denied(format('select manage_tracking_request(%L,%L,%L::jsonb)',staff,another,
   target||jsonb_build_object('revision',result->'revision')),'FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select create_tracking_session(%L,%L::jsonb)',staff,command-'clientRequestId'),'BUSINESS_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select tracking_saved_stops(%L,%L)',staff,workspace),'BUSINESS_FORBIDDEN');
 perform tracking_dispatch_access(buyer,workspace,disable);
 perform pg_temp.dispatch_denied(format('select tracking_dispatch_access(%L,%L,%L::jsonb)',manager,workspace,disable),'BUSINESS_REVISION_CONFLICT');
 perform pg_temp.dispatch_denied(format('select tracking_dispatch_access(%L,%L,%L::jsonb)',buyer,workspace,enable),'BUSINESS_FORBIDDEN');
 update verification_requests set expires_on=current_date+30 where id=license;
 perform pg_temp.assert_dispatch(tracking_dispatch_access(staff,workspace,'{}')->>'canDispatch'='false','revival after revoke');

 -- The ordinary membership editor invalidates the grant even when both
 -- permissions remain unchanged. The old manager form must fail closed.
 perform tracking_dispatch_access(buyer,workspace,enable);
 select version into workspace_version from business_workspaces where id=workspace;
 perform business_workspace_command(buyer,workspace,jsonb_build_object('action','UPDATE_MEMBER','userId',staff,
  'role','STAFF','capacity',true,'tracking',true,'active',true,'expectedVersion',workspace_version));
 perform pg_temp.assert_dispatch(not exists(select from loadgistic_tracking.dispatch_delegations where workspace_id=workspace and user_id=staff)
  and tracking_dispatch_access(staff,workspace,'{}')->>'canDispatch'='false','membership revision retained old rights');
 perform pg_temp.dispatch_denied(format('select tracking_dispatch_access(%L,%L,%L::jsonb)',buyer,workspace,enable),'BUSINESS_REVISION_CONFLICT');
 perform pg_temp.dispatch_denied(format('select create_tracking_session(%L,%L::jsonb)',staff,command),'BUSINESS_FORBIDDEN');
 perform pg_temp.assert_dispatch((select count(*)=3 from business_workspace_audit where workspace_id=workspace
   and action in('DISPATCH_GRANTED','DISPATCH_REVOKED') and subject_id=staff),'grant audit count');
end $test$;
rollback;
