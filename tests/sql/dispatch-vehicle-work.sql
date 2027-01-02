-- FEAT-TRK-001 / FEAT-CON-001. Assignment privacy across two verified dispatch teams.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.assert_dispatch(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is not true then raise exception '421: %',reason;end if;end $$;
create function pg_temp.dispatch_denied(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '421: expected denial %',expected;
end $$;


do $test$
#variable_conflict use_variable
declare
 admin_actor uuid;driver uuid:=gen_random_uuid();buyer uuid:=gen_random_uuid();second_buyer uuid:=gen_random_uuid();
 staff uuid:=gen_random_uuid();manager uuid:=gen_random_uuid();viewer uuid:=gen_random_uuid();
 provider uuid:=gen_random_uuid();person uuid;vehicle uuid;workspace uuid;other_team uuid;
 workspace_version bigint;authority_source uuid;areas text[];anchor public.place_catalog%rowtype;
 command jsonb;result jsonb;customer uuid;team uuid;first_id uuid;second_id uuid;membership bigint;
 sid uuid;draft uuid;selected jsonb;role_name text;held uuid;
 trips uuid[]:=array[]::uuid[];jobs uuid[]:=array[]::uuid[]; n integer;report jsonb;
 owner_city text;other_city text;private_route jsonb;page_two jsonb;shared_row jsonb;
 team_row jsonb;reserved_until timestamptz;
begin
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.assert_dispatch(not has_function_privilege(role_name,'loadgistic_tracking.vehicle_on_tracking_hold(uuid)','EXECUTE')
   and has_function_privilege(role_name,'public.dispatch_vehicle_work_page(uuid,uuid,uuid,integer)','EXECUTE')=(role_name='service_role')
   and has_function_privilege(role_name,'public.dispatch_vehicle_work(uuid,uuid,uuid)','EXECUTE')=(role_name='service_role'),'RPC privileges');
 end loop;
 select id into strict admin_actor from profiles where role='ADMIN' and active order by id limit 1;
 foreach person in array array[driver,buyer,second_buyer,staff,manager,viewer] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(person,person||'@example.invalid',now(),now());
 end loop;
 update profiles set role='DRIVER',active=true,drives_truck=true where id=driver;
 update profiles set role='SHIPPER',active=true where id in(buyer,second_buyer,staff,manager,viewer);
 perform public.business_workspace_create(second_buyer,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(second_buyer::text,12)));
 insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,driver,'Synthetic dispatch provider','dispatch421-'||driver,'OWNER_OPERATOR');
 foreach person in array array[driver,buyer,second_buyer,staff,manager,viewer] loop perform accept_content_policy(person,'2026-10-09'); end loop;
 vehicle:=(create_provider_vehicle(driver,'{"make":"Test","model":"Van","plate":"DISPATCH-421","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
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

 foreach customer in array array[buyer,second_buyer] loop
  team:=case when customer=buyer then workspace else other_team end;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=customer;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(customer,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',team,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||team||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(team)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');


  result:=request_account_connection(customer,'PROVIDER_PROFILE',provider);
  perform decide_account_connection(driver,(result->>'id')::uuid,'ACCEPT');
  perform grant_account_capacity_access(driver,(result->>'id')::uuid,vehicle);
  if customer=buyer then first_id:=(result->>'id')::uuid;
  else second_id:=(result->>'id')::uuid; end if;
 end loop;
 select revision into strict membership from business_workspace_members where workspace_id=workspace and user_id=buyer;
 perform pg_temp.assert_dispatch((dispatch_vehicle_work(buyer,workspace,vehicle)-'groups')=
    '{"activeCount":0,"pendingCount":0,"shipments":[]}'::jsonb,'Empty workspace');
 perform pg_temp.assert_dispatch(dispatch_vehicle_work_page(buyer,workspace,vehicle,2)=
   dispatch_vehicle_work(buyer,workspace,vehicle)||'{"page":1}','No work stays on page one');
 foreach n in array array[null,0,-1,10000] loop
  perform pg_temp.dispatch_denied(format('select dispatch_vehicle_work_page(%L,%L,%L,%L)',buyer,workspace,vehicle,n),
    'INVALID_BUSINESS_INPUT');
 end loop;
 foreach person in array array[second_buyer,driver,viewer,staff] loop
  perform pg_temp.dispatch_denied(format('select dispatch_vehicle_work(%L,%L,%L)',person,workspace,vehicle),'BUSINESS_FORBIDDEN');
 end loop;
 perform pg_temp.dispatch_denied(format('select dispatch_vehicle_work(%L,%L,%L)',buyer,workspace,gen_random_uuid()),'NOT_FOUND');
 perform pg_temp.dispatch_denied(format('select dispatch_vehicle_work(%L,%L,null)',buyer,workspace),'NOT_FOUND');

 -- One partner may reserve new work without removing the other share.
 perform publish_provider_capacity(driver,jsonb_build_object('vehicle_id',vehicle,'status','EMPTY','visibility','PRIVATE',
   'sharing_mode','PRIVATE','availability_geometry','ROUTE','accepted_loads','FTL',
   'current_route_places',jsonb_build_array(jsonb_build_object('place_ref','builtin:addis ababa'),jsonb_build_object('place_ref','builtin:adama')),
   'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20));
 select payload into strict shared_row from business_capacity_filtered_page(second_buyer,other_team)
   where payload->>'vehicle_id'=vehicle::text;
 select payload into strict team_row from business_capacity_filtered_page(buyer,workspace)
   where payload->>'vehicle_id'=vehicle::text;
 perform pg_temp.assert_dispatch(not shared_row?'dispatch_unavailable' and not shared_row?'dedicated_until'
  and not team_row?'dedicated_until','No flag or deadline for an available vehicle');
 result:=manage_vehicle_agreements(driver,null,null,first_id,1,jsonb_build_object('action','PROPOSE','vehicleId',vehicle,'days',7));
 selected:=jsonb_build_object('action','ACCEPT','agreementId',result#>>'{items,0,agreement,id}');
 perform pg_temp.assert_dispatch(exists(select from business_capacity_filtered_page(buyer,workspace)
   where payload=team_row),'A proposal alone does not reserve the vehicle');
 perform manage_vehicle_agreements(buyer,workspace,membership,first_id,1,selected);
 select expires_at into strict reserved_until from loadgistic_tracking.vehicle_agreements
  where id=(selected->>'agreementId')::uuid;
 foreach person in array array[buyer,manager,staff] loop
  perform pg_temp.assert_dispatch(exists(select from business_capacity_filtered_page(person,workspace)
    where payload=team_row||jsonb_build_object('dedicated_until',reserved_until)),
    'Authorized team map readers only gain the active reservation deadline');
 end loop;
 foreach person in array array[second_buyer,driver,viewer] loop
  perform pg_temp.dispatch_denied(format('select * from business_capacity_filtered_page(%L,%L)',person,workspace),
    'BUSINESS_FORBIDDEN');
 end loop;
 perform pg_temp.assert_dispatch(exists(select from business_capacity_filtered_page(second_buyer,other_team)
   where payload=shared_row||'{"dispatch_unavailable":true}'::jsonb)
   and exists(select from business_capacity_filtered_page(manager,workspace)
    where payload->>'vehicle_id'=vehicle::text and not payload?'dispatch_unavailable'),
   'Only a generic restriction appears on the other team share. The dedicated dispatcher can still assign');
 perform pg_temp.dispatch_denied(format('select dispatch_vehicle_work(%L,%L,%L)',second_buyer,other_team,vehicle),'NOT_FOUND');
 perform pg_temp.assert_dispatch(dispatch_vehicle_work(buyer,workspace,vehicle)->>'activeCount'='0','Dedicated team');
 begin
  update loadgistic_tracking.vehicle_agreements
   set proposed_at=now()-interval '8 days',accepted_at=now()-interval '7 days 2 hours',expires_at=now()-interval '2 hours'
   where id=(selected->>'agreementId')::uuid;
  perform pg_temp.assert_dispatch(exists(select from business_capacity_filtered_page(buyer,workspace)
    where payload=team_row) and exists(select from business_capacity_filtered_page(second_buyer,other_team)
    where payload=shared_row),'Expired reservations leave neither a deadline nor a restriction');
  raise sqlstate 'Z0438';
 exception when sqlstate 'Z0438' then null;end;
 perform manage_vehicle_agreements(driver,null,null,first_id,1,selected||'{"action":"END"}');
 perform pg_temp.assert_dispatch(exists(select from business_capacity_filtered_page(second_buyer,other_team)
   where payload=shared_row) and exists(select from business_capacity_filtered_page(buyer,workspace)
   where payload=team_row),'Ending the reservation clears its deadline and restores the unchanged share');

 command:=jsonb_build_object('workspaceId',workspace,'cargoDescription','PRIVATE shipment',
   'pickupDate',current_date,'deliveryDate',current_date+1,
   'route',jsonb_build_array(jsonb_build_object('placeRef',areas[1]),jsonb_build_object('placeRef',areas[2])));
 select name into strict owner_city from place_catalog where id=areas[1];
 select name into strict other_city from place_catalog where id=areas[2];
 private_route:=jsonb_build_array(
    jsonb_build_object('placeRef',areas[1],'instructions','PRIVATE instructions','pin',
      jsonb_build_object('label','PRIVATE landmark','latitude',anchor.latitude+0.001,'longitude',anchor.longitude)),
    jsonb_build_object('placeRef',areas[2]));
 selected:=jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',driver);
 -- Four active, one unrelated, two pending with different
 -- expiry and another team's pending request. The last record is a draft.
 for n in 1..9 loop
  customer:=case when n in(5,8) then second_buyer else buyer end;
  team:=case when customer=second_buyer then other_team else workspace end;
  result:=create_tracking_session(customer,command||jsonb_build_object('workspaceId',team,
    'clientRequestId',gen_random_uuid(),'brokerReference','PRIVATE-'||n,'deliveryDate',current_date+n,
    'route',case when n=1 then private_route else command->'route' end));
  sid:=(result->>'id')::uuid;
  trips:=array_append(trips,sid);
  if n=9 then draft:=sid;continue;end if;
  result:=manage_tracking_request(customer,sid,selected||jsonb_build_object('revision',result->'revision'));
  if n=7 then update tracking_sessions set pending_expires_at=clock_timestamp()-interval '1 hour' where id=sid;end if;
  if n>=6 then continue;end if;
  result:=accept_tracking_request(driver,sid,(result->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
  jobs:=array_append(jobs,(result->>'shipmentId')::uuid);
 end loop;
 set constraints dedicated_shipment immediate;

 update provider_shipments set operational_status='TO_PICKUP' where id=jobs[2];
 update provider_shipments set operational_status='ISSUE' where id=jobs[4];
 report:=dispatch_vehicle_work(buyer,workspace,vehicle);
 perform pg_temp.assert_dispatch(report->>'activeCount'='4' and report->>'pendingCount'='1'
   and jsonb_array_length(report->'shipments')=3 and report#>>'{shipments,0,id}'=trips[4]::text
   and report#>>'{shipments,0,status}'='ISSUE' and report#>>'{shipments,1,id}'=trips[1]::text
   and report#>>'{shipments,2,id}'=trips[2]::text and report#>>'{shipments,2,status}'='TO_PICKUP'
   and report#>>'{shipments,1,origin}'=owner_city and report#>>'{shipments,1,destination}'=other_city
   and report#>>'{shipments,1,reference}'=(select reference from tracking_sessions where id=trips[1]),
   'Active count, stable issue-first order, city labels and three-result limit');
 perform pg_temp.assert_dispatch(report::text!~'PRIVATE' and not exists(
   select from jsonb_array_elements(report->'shipments') x
   where x-array['id','reference','origin','destination','status']<>'{}'::jsonb),
   'No private addresses, notes, cargo, contact details or coordinates');
 page_two:=dispatch_vehicle_work_page(buyer,workspace,vehicle,2);
 perform pg_temp.assert_dispatch(dispatch_vehicle_work_page(buyer,workspace,vehicle,1)=report||'{"page":1}'
   and page_two->>'page'='2' and page_two->>'activeCount'='4' and page_two->>'pendingCount'='1'
   and jsonb_array_length(page_two->'shipments')=1 and page_two#>>'{shipments,0,id}'=trips[3]::text
   and page_two::text!~'PRIVATE' and page_two=dispatch_vehicle_work_page(buyer,workspace,vehicle,9999),
   'The fourth job follows the same team-only issue-first preview, including on stale pages');
 begin
  perform accept_tracking_request(driver,trips[6],(select revision from tracking_sessions where id=trips[6]),'{"trackingMode":"STATUS_ONLY"}');
  result:=manage_tracking_request(buyer,draft,selected||jsonb_build_object('revision',(select revision from tracking_sessions where id=draft)));
  perform accept_tracking_request(driver,draft,(result->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
  result:=dispatch_vehicle_work_page(buyer,workspace,vehicle,2);
  perform pg_temp.assert_dispatch(result->>'activeCount'='6' and result->>'pendingCount'='0'
    and result#>>'{shipments,0,id}'=trips[3]::text and result#>>'{shipments,1,id}'=trips[6]::text
    and result#>>'{shipments,2,id}'=draft::text and result=dispatch_vehicle_work_page(buyer,workspace,vehicle,2)
    and dispatch_vehicle_work(buyer,workspace,vehicle)->'shipments'=report->'shipments',
    'Six distinct active jobs on two repeatable pages, with no other office work');
  raise sqlstate 'Z0421';
 exception when sqlstate 'Z0421' then null;end;
 result:=dispatch_vehicle_work(second_buyer,other_team,vehicle);
 perform pg_temp.assert_dispatch(result->>'activeCount'='1' and result->>'pendingCount'='1'
   and result#>>'{shipments,0,id}'=trips[5]::text and dispatch_vehicle_work(manager,workspace,vehicle)=report,'No cross-team records');

 -- Delegation is bound to the exact staff revision and both permissions.
 selected:=jsonb_build_object('userId',staff,'revision',(select revision from business_workspace_members
    where workspace_id=workspace and user_id=staff),'enabled',true,'expectedEnabled',false);
 perform tracking_dispatch_access(buyer,workspace,selected);
 perform pg_temp.assert_dispatch(dispatch_vehicle_work(staff,workspace,vehicle)=report,'Authorized dispatcher');
 perform pg_temp.assert_dispatch(dispatch_vehicle_work_page(staff,workspace,vehicle,2)=page_two,'Authorized dispatcher sees the next page');
 perform tracking_dispatch_access(buyer,workspace,selected||'{"enabled":false,"expectedEnabled":true}');
 perform pg_temp.dispatch_denied(format('select dispatch_vehicle_work_page(%L,%L,%L,2)',staff,workspace,vehicle),'BUSINESS_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select dispatch_vehicle_work(%L,%L,%L)',staff,workspace,vehicle),'BUSINESS_FORBIDDEN');

 -- A restriction on the same vehicle, even for a different team's case,
 -- prevents new assignments without identifying the team or changing trips.
 select payload into strict shared_row from business_capacity_filtered_page(manager,workspace)
   where payload->>'vehicle_id'=vehicle::text;
 insert into tracking_continuity_terms(session_id,revision,state,reporting_window_minutes,handling_note,agreement_text,
   shipment_snapshot,proposer_side,proposed_by,proposed_at,decided_by,decided_at,accepted_at)
 values(trips[5],1,'ACCEPTED',30,'','Synthetic historical terms','{}','OWNER',second_buyer,now(),driver,now(),now());
 insert into tracking_continuity_cases(session_id,terms_revision,shipment_id,vehicle_id,gps_assignment_id,
    gap_started_at,deadline_at,opened_at,review_state,reported_at,reported_by)
 values(trips[5],1,jobs[5],vehicle,gen_random_uuid(),now()-interval '1 hour',now()-interval '30 minutes',
    now(),'ON_HOLD',now(),second_buyer) returning id into held;
 perform pg_temp.assert_dispatch(exists(select from business_capacity_filtered_page(manager,workspace)
   where payload=shared_row||'{"dispatch_unavailable":true}'::jsonb)
   and exists(select from business_capacity_filtered_page(second_buyer,other_team)
    where payload->>'vehicle_id'=vehicle::text and payload@>'{"dispatch_unavailable":true}'),
   'A hold pauses all partners without disclosing the reason');
 perform pg_temp.dispatch_denied(format('select dispatch_vehicle_work(%L,%L,%L)',buyer,workspace,vehicle),'NOT_FOUND');
 perform pg_temp.dispatch_denied(format('select dispatch_vehicle_work_page(%L,%L,%L,2)',buyer,workspace,vehicle),'NOT_FOUND');
 perform pg_temp.assert_dispatch(not exists(select from tracking_request_targets(workspace,'',null) x where x.vehicle_id=vehicle)
  and not exists(select from tracking_request_targets(workspace,null,vehicle))
  and tracking_session_detail(buyer,trips[1])->>'state'='CONNECTED','Hold excludes both target paths only');
 selected:=jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',driver,'revision',
   (select revision from tracking_sessions where id=draft));
 perform pg_temp.dispatch_denied(format('select manage_tracking_request(%L,%L,%L)',buyer,draft,selected),'TRACKING_SESSION_CHANGED');
 perform pg_temp.dispatch_denied(format('update tracking_sessions set requested_vehicle_id=%L,requested_driver_id=%L,requested_label=''Test'' where id=%L',vehicle,driver,draft),'TRACKING_SESSION_CHANGED');
 perform pg_temp.assert_dispatch(manage_tracking_request(buyer,trips[6],'{"action":"SEARCH","query":""}')
   @> '{"acceptancePaused":true,"status":"REQUESTED"}'
   and exists(select from jsonb_array_elements(incoming_tracking_requests_with_terms(driver)) r
    where r->>'id'=trips[6]::text and r->>'acceptancePaused'='true'),
   'an existing offer warns both sides without exposing a review');
 update tracking_continuity_cases set review_state='RESTORED' where id=held;
 perform pg_temp.assert_dispatch(exists(select from business_capacity_filtered_page(manager,workspace)
   where payload=shared_row),'Restoring the vehicle clears the map warning');
 perform pg_temp.assert_dispatch(not (manage_tracking_request(buyer,trips[6],'{"action":"SEARCH","query":""}')?'acceptancePaused')
   and exists(select from jsonb_array_elements(incoming_tracking_requests_with_terms(driver)) r
    where r->>'id'=trips[6]::text and not (r?'acceptancePaused')),
   'existing offer resumes on release');
 perform pg_temp.assert_dispatch(dispatch_vehicle_work(buyer,workspace,vehicle)=report,'Hold release restores assignment checks');

 -- Stale requests do not revive after the underlying grant changes.
 update account_capacity_grants set revoked_at=clock_timestamp(),revoked_by=driver where connection_id=first_id;
 perform pg_temp.assert_dispatch(not exists(select from business_capacity_filtered_page(manager,workspace)
   where payload->>'vehicle_id'=vehicle::text),'A revoked share disappears entirely');
 perform pg_temp.dispatch_denied(format('select dispatch_vehicle_work(%L,%L,%L)',buyer,workspace,vehicle),'NOT_FOUND');
 perform pg_temp.dispatch_denied(format('select dispatch_vehicle_work_page(%L,%L,%L,2)',buyer,workspace,vehicle),'NOT_FOUND');
 perform grant_account_capacity_access(driver,first_id,vehicle);
 perform pg_temp.assert_dispatch(dispatch_vehicle_work(buyer,workspace,vehicle)=report||'{"pendingCount":0}',
   'Old requests remain stale, existing assignments remain with the same team');
 update provider_shipments set operational_status='COMPLETED' where id=jobs[2];
 update provider_shipments set operational_status='CANCELLED' where id=jobs[3];
 perform pg_temp.assert_dispatch(dispatch_vehicle_work(buyer,workspace,vehicle)->>'activeCount'='2','Closed trips excluded');
 perform pg_temp.assert_dispatch(dispatch_vehicle_work_page(buyer,workspace,vehicle,2)=
  dispatch_vehicle_work(buyer,workspace,vehicle)||'{"page":1}','Last page shrinks as work closes');
 update verification_requests set expires_on=current_date-1 where subject_type='BUSINESS_WORKSPACE' and subject_id=workspace;
 perform pg_temp.dispatch_denied(format('select dispatch_vehicle_work(%L,%L,%L)',buyer,workspace,vehicle),'BUSINESS_FORBIDDEN');
end $test$;
rollback;
