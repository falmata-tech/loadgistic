-- FEAT-CON-001. Real local partners and tracking decisions, all rolled back.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.assert_dispatch(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is not true then raise exception '404: %',reason;end if;end $$;
create function pg_temp.dispatch_denied(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '404: expected denial %',expected;
end $$;


do $test$
#variable_conflict use_variable
declare
 admin_actor uuid;driver uuid:=gen_random_uuid();buyer uuid:=gen_random_uuid();second_buyer uuid:=gen_random_uuid();
 staff uuid:=gen_random_uuid();manager uuid:=gen_random_uuid();viewer uuid:=gen_random_uuid();
 provider uuid:=gen_random_uuid();person uuid;vehicle uuid;workspace uuid;other_team uuid;
 workspace_version bigint;authority_source uuid;areas text[];anchor public.place_catalog%rowtype;
 command jsonb;result jsonb;customer uuid;team uuid;first_id uuid;second_id uuid;membership bigint;other_membership bigint;
 job uuid:=gen_random_uuid();order_id uuid;offer jsonb;reply jsonb;temp jsonb;request_revision bigint;role_name text;
 hired uuid:=gen_random_uuid();alternate uuid;recovery jsonb;office_job uuid:=gen_random_uuid();transfer jsonb;
begin
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.assert_dispatch(not has_table_privilege(role_name,'loadgistic_tracking.vehicle_agreements','SELECT,INSERT,UPDATE,DELETE')
    and not has_function_privilege(role_name,'loadgistic_tracking.pending_dispatch_notice(uuid,uuid)','EXECUTE')
    and not has_function_privilege(role_name,'loadgistic_tracking.dispatch_available(uuid,uuid)','EXECUTE')
    and has_function_privilege(role_name,'public.manage_vehicle_agreements(uuid,uuid,bigint,uuid,integer,jsonb)','EXECUTE')=(role_name='service_role'),'RPC privileges');
 end loop;
 select id into strict admin_actor from profiles where role='ADMIN' and active order by id limit 1;
 foreach person in array array[driver,buyer,second_buyer,staff,manager,viewer] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(person,person||'@example.invalid',now(),now());
 end loop;
 update profiles set role='DRIVER',active=true,drives_truck=true where id=driver;
 update profiles set role='SHIPPER',active=true where id in(buyer,second_buyer,staff,manager,viewer);
 perform public.business_workspace_create(second_buyer,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(second_buyer::text,12)));
 insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,driver,'Synthetic dispatch provider','dispatch404-'||driver,'OWNER_OPERATOR');
 foreach person in array array[driver,buyer,second_buyer,staff,manager,viewer] loop perform accept_content_policy(person,'2026-10-09'); end loop;
 vehicle:=(create_provider_vehicle(driver,'{"make":"Test","model":"Van","plate":"DISPATCH-404","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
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
 select revision into strict other_membership from business_workspace_members where workspace_id=other_team and user_id=second_buyer;
 result:=manage_vehicle_agreements(buyer,workspace,membership,first_id,1,'{}');
 perform pg_temp.assert_dispatch(result#>>'{items,0,vehicleId}'=vehicle::text and result->>'total'='1','eligible vehicle');
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements(%L,%L,%L,%L,1,''{}'')',second_buyer,other_team,other_membership,first_id),'DIRECTORY_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements(%L,%L,%L,%L,1,''{}'')',buyer,workspace,membership+1,first_id),'DIRECTORY_REVISION_CONFLICT');
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements(%L,%L,%L,%L,1,''{}'')',staff,workspace,
  (select revision from business_workspace_members where workspace_id=workspace and user_id=staff),first_id),'DIRECTORY_FORBIDDEN');
 offer:=jsonb_build_object('action','PROPOSE','vehicleId',vehicle,'days',7);
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements(%L,%L,%L,%L,1,%L)',buyer,workspace,membership,first_id,offer||'{"days":365}'),'DIRECTORY_INVALID_INPUT');
 result:=manage_vehicle_agreements(buyer,workspace,membership,first_id,1,offer);
 perform pg_temp.assert_dispatch(result#>>'{items,0,agreement,status}'='OUTGOING','outgoing');
 reply:=jsonb_build_object('action','ACCEPT','agreementId',result#>>'{items,0,agreement,id}');
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements(%L,%L,%L,%L,1,%L)',buyer,workspace,membership,first_id,reply),'DIRECTORY_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements(%L,null,null,%L,1,%L)',driver,first_id,offer),'AGREEMENT_CONFLICT');
 result:=manage_vehicle_agreements(driver,null,null,first_id,1,'{}');
 perform pg_temp.assert_dispatch(result#>>'{items,0,agreement,status}'='INCOMING','incoming');
 perform pg_temp.assert_dispatch(exists(select from jsonb_array_elements(workspace_partner_agreements_page(driver,null,null,1,false)->'items') entry
  where entry->>'id'=first_id::text and entry->>'agreementStatus'='INCOMING'),'partner review cue');
 perform pg_temp.assert_dispatch(not exists(select from jsonb_array_elements(workspace_partner_agreements_page(staff,workspace,
   (select revision from business_workspace_members where workspace_id=workspace and user_id=staff),1,false)->'items') entry
  where entry?'agreementStatus'),'read only staff');
 perform manage_vehicle_agreements(driver,null,null,first_id,1,reply||'{"action":"DECLINE"}');
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements(%L,null,null,%L,1,%L)',driver,first_id,reply),'AGREEMENT_CONFLICT');

 -- Simulate the response deadline without waiting 48 hours.
 result:=manage_vehicle_agreements(driver,null,null,first_id,1,offer);
 reply:=jsonb_build_object('action','ACCEPT','agreementId',result#>>'{items,0,agreement,id}');
 update loadgistic_tracking.vehicle_agreements set proposed_at=now()-interval '49 hours',expires_at=now()-interval '1 hour'
   where id=(reply->>'agreementId')::uuid;
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements(%L,%L,%L,%L,1,%L)',buyer,workspace,membership,first_id,reply),'AGREEMENT_CONFLICT');
 -- The second team selects a vehicle before it becomes dedicated elsewhere.
 command:=jsonb_build_object('workspaceId',other_team,'clientRequestId',gen_random_uuid(),'cargoDescription','Second team','dispatchOperation','SHARED',
  'pickupDate',current_date,'deliveryDate',current_date+1,'route',jsonb_build_array(
   jsonb_build_object('placeRef',areas[1]),jsonb_build_object('placeRef',areas[2])));
 result:=create_tracking_session(second_buyer,command);
 order_id:=(result->>'id')::uuid;
 result:=manage_tracking_request(second_buyer,order_id,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',driver,'revision',result->'revision'));
 request_revision:=(result->>'revision')::bigint;
 perform pg_temp.assert_dispatch(not (result?'acceptancePaused'),'available on initial request');
 perform manage_vehicle_agreements(second_buyer,other_team,other_membership,second_id,1,offer);
 result:=manage_vehicle_agreements(driver,null,null,first_id,1,offer);
 reply:=jsonb_build_object('action','ACCEPT','agreementId',result#>>'{items,0,agreement,id}');
 result:=manage_vehicle_agreements(buyer,workspace,membership,first_id,1,reply);
 perform pg_temp.assert_dispatch(result#>>'{items,0,agreement,status}'='ACTIVE' and result#>>'{items,0,agreement,days}'='7','active');
 result:=manage_tracking_request(second_buyer,order_id,'{"action":"SEARCH","query":""}');
 perform pg_temp.assert_dispatch(result @> '{"acceptancePaused":true,"status":"REQUESTED"}'
   and result->>'selected' is not null and not (result::text like '%'||workspace::text||'%'),
   'office can change or withdraw the prior selection without learning who reserved it');
 select item into strict result from jsonb_array_elements(incoming_tracking_requests_with_terms(driver)) item
  where item->>'id'=order_id::text;
 perform pg_temp.assert_dispatch(result @> '{"acceptancePaused":true,"dispatchOperation":"SHARED"}'
   and not (result::text like '%'||workspace::text||'%'),'driver sees pause without another team identity');
 begin
  perform decline_tracking_request(driver,order_id,request_revision);
  perform pg_temp.assert_dispatch(not exists(select from jsonb_array_elements(incoming_tracking_requests_with_terms(driver)) item
   where item->>'id'=order_id::text),'driver can decline during reservation');
  raise sqlstate 'Z0429';
 exception when sqlstate 'Z0429' then null;
 end;
 begin
  result:=manage_tracking_request(second_buyer,order_id,jsonb_build_object('action','WITHDRAW','revision',request_revision));
  perform pg_temp.assert_dispatch(result->>'status'='WITHDRAWN' and not (result?'acceptancePaused'),
    'office can withdraw during reservation');
  raise sqlstate 'Z0429';
 exception when sqlstate 'Z0429' then null;
 end;
 perform pg_temp.assert_dispatch(manage_vehicle_agreements(driver,null,null,second_id,1,'{}')#>>'{items,0,agreement}' is null,'rival offer');
 perform pg_temp.assert_dispatch(not exists(select from tracking_request_targets(other_team,'',vehicle))
   and exists(select from tracking_request_targets(workspace,'',vehicle))
   and loadgistic_identity.dispatch_vehicle_grant(other_team,vehicle) is not null,'target vs sharing');
 begin
  result:=create_tracking_session(second_buyer,command||jsonb_build_object('clientRequestId',gen_random_uuid()));
  perform pg_temp.dispatch_denied(format('select manage_tracking_request(%L,%L,%L)',second_buyer,result->>'id',
   jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',driver,'revision',result->'revision')),
   'TRACKING_SESSION_CHANGED');
  raise sqlstate 'Z0436';
 exception when sqlstate 'Z0436' then null;end;
 begin
  result:=create_tracking_session(buyer,command||jsonb_build_object('workspaceId',workspace,'clientRequestId',gen_random_uuid(),'dispatchOperation','TERMINAL'));
  result:=manage_tracking_request(buyer,(result->>'id')::uuid,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',driver,'revision',result->'revision'));
  perform pg_temp.assert_dispatch(not (result?'acceptancePaused')
   and exists(select from jsonb_array_elements(incoming_tracking_requests_with_terms(driver)) item
    where item->>'dispatchOperation'='TERMINAL' and not (item?'acceptancePaused')),
   'the dedicated team can still offer work while a rival offer waits');
  raise sqlstate 'Z0429';
 exception when sqlstate 'Z0429' then null;
 end;
 perform pg_temp.dispatch_denied(format('select accept_tracking_request(%L,%L,%L,%L)',driver,order_id,request_revision,'{"trackingMode":"STATUS_ONLY"}'),'VEHICLE_DEDICATED');

 temp:=jsonb_build_object('id',job,'code','LGX-'||upper(left(job::text,8)),'vehicle_id',vehicle,
  'origin_place_ref',areas[1],'destination_place_ref',areas[2],'cargo_summary','Direct delivery',
  'expected_delivery_date',current_date+2,'tracking_mode','STATUS_ONLY');
 begin
  perform start_tracking_without_partner(driver,temp);
  set constraints dedicated_shipment immediate;
  raise exception 'direct delivery accepted';
 exception when raise_exception then if sqlerrm<>'VEHICLE_DEDICATED' then raise;end if;end;
 perform pg_temp.assert_dispatch(not exists(select from provider_shipments where id=job),'direct partial write');
 -- On a transporter-initiated job, check the final office after the recipient is bound.
 foreach customer in array array[buyer,second_buyer] loop
  team:=case when customer=buyer then workspace else other_team end;
  begin
   perform create_provider_tracking_with_recipients(driver,temp||jsonb_build_object(
     'recipient_workspace_id',team,'customer_email',customer||'@example.invalid',
     'customer_email_digest',encode(gen_random_bytes(32),'hex'),'additional_recipients','[]'::jsonb,
     'tracking_code_hash',encode(gen_random_bytes(32),'hex'),'review_code_hash',encode(gen_random_bytes(32),'hex')));
   set constraints dedicated_shipment immediate;
   perform pg_temp.assert_dispatch(team=workspace and exists(select from tracking_sessions
     where shipment_id=job and registered_workspace_id=workspace),'Only the dedicated office gets the job');
   raise sqlstate 'Z0436';
  exception when sqlstate 'Z0436' then null;
   when raise_exception then if team<>other_team or sqlerrm<>'VEHICLE_DEDICATED' then raise;end if;
  end;
 end loop;
 perform pg_temp.assert_dispatch(not exists(select from provider_shipments where id=job),'No partial registered job');
 begin
  update loadgistic_tracking.vehicle_agreements
    set proposed_at=now()-interval '8 days',accepted_at=now()-interval '7 days 2 hours',expires_at=now()-interval '2 hours'
    where id=(reply->>'agreementId')::uuid;
  perform pg_temp.assert_dispatch(exists(select from tracking_request_targets(other_team,'',vehicle)),
    'An expired agreement immediately stops restricting other work');
  raise sqlstate 'Z0436';
 exception when sqlstate 'Z0436' then null;end;
 begin
  perform decide_account_connection(driver,first_id,'REVOKE');
  perform pg_temp.assert_dispatch(exists(select from tracking_request_targets(other_team,'',vehicle)),
    'Disconnecting the dedicated partner restores independent assignments');
  raise sqlstate 'Z0436';
 exception when sqlstate 'Z0436' then null;end;

 -- Recovery is a fresh assignment to a different vehicle. Check the offered
 -- list and the authoritative write on a stale selection independently.
 begin
  insert into auth.users(id,email,raw_user_meta_data) values(hired,hired||'@example.invalid','{}');
  perform fleet_register_driver(driver,hired,jsonb_build_object('name','Hired driver','email',hired||'@example.invalid',
   'phone','+2519'||lpad(floor(random()*100000000)::text,8,'0')));
  update auth.users set email_confirmed_at=now() where id=hired;
  perform accept_content_policy(hired,'2026-10-09');
  alternate:=(create_provider_vehicle(driver,'{"make":"Test","model":"Van","plate":"DISPATCH-ALT","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
  perform update_fleet_driver_access(driver,jsonb_build_object('driver_user_id',hired,'vehicle_id',alternate,'can_manage_tracking',true,'can_manage_capacity',true));
  perform start_tracking_without_partner(driver,temp||jsonb_build_object('vehicle_id',alternate));
  set constraints dedicated_shipment immediate;
  recovery:=tracking_recovery_context(driver,job);
  perform pg_temp.assert_dispatch(recovery->>'assigned_vehicle_id'=alternate::text
    and not exists(select from jsonb_array_elements(recovery->'vehicles') item where item->>'id'=vehicle::text),
    'A standalone trip cannot move to a reserved vehicle');
  perform pg_temp.dispatch_denied(format('select recover_provider_tracking(%L,%L,%L)',driver,job,
    jsonb_build_object('action','REASSIGN','vehicle_id',vehicle,'revision',recovery->>'revision','reason','Vehicle change')),
    'VEHICLE_DEDICATED');
  perform pg_temp.assert_dispatch((select assigned_vehicle_id=alternate from provider_shipments where id=job),
    'The original assignment survives a failed transfer');
  -- A job belonging to the dedicated office may move to the reserved vehicle.
  set constraints dedicated_shipment deferred;
  perform create_provider_tracking_with_recipients(driver,temp||jsonb_build_object(
    'id',office_job,'code','LGX-'||upper(left(office_job::text,8)),'vehicle_id',alternate,
    'recipient_workspace_id',workspace,'customer_email',buyer||'@example.invalid',
    'customer_email_digest',encode(gen_random_bytes(32),'hex'),'additional_recipients','[]'::jsonb,
    'tracking_code_hash',encode(gen_random_bytes(32),'hex'),'review_code_hash',encode(gen_random_bytes(32),'hex')));
  set constraints dedicated_shipment immediate;
  recovery:=tracking_recovery_context(driver,office_job);
  perform pg_temp.assert_dispatch(exists(select from jsonb_array_elements(recovery->'vehicles') item
    where item->>'id'=vehicle::text),'A transfer for the dedicated team is still available');
  transfer:=jsonb_build_object('action','REASSIGN','vehicle_id',vehicle,'revision',recovery->>'revision','reason','Vehicle change');
  perform recover_provider_tracking(driver,office_job,transfer);
  perform pg_temp.assert_dispatch((select assigned_vehicle_id=vehicle from provider_shipments where id=office_job),
    'The authorized office job moves to the dedicated vehicle');
  perform manage_vehicle_agreements(driver,null,null,first_id,1,reply||'{"action":"END"}');
  perform pg_temp.assert_dispatch(exists(select from jsonb_array_elements(tracking_recovery_context(driver,job)->'vehicles') item
    where item->>'id'=vehicle::text),'Released vehicle returns to recovery options');
  -- A later review hold prevents additional transfers, even after release.
  insert into tracking_continuity_terms(session_id,revision,state,reporting_window_minutes,handling_note,
    agreement_text,shipment_snapshot,proposer_side,proposed_by,proposed_at,decided_by,decided_at,accepted_at)
   select id,1,'ACCEPTED',30,'','Synthetic historical terms','{}','OWNER',buyer,now(),driver,now(),now()
   from tracking_sessions where shipment_id=office_job;
  insert into tracking_continuity_cases(session_id,terms_revision,shipment_id,vehicle_id,gps_assignment_id,
    gap_started_at,deadline_at,opened_at,review_state,reported_at,reported_by)
   select id,1,office_job,vehicle,gen_random_uuid(),now()-interval '1 hour',now()-interval '30 minutes',now(),
    'ON_HOLD',now(),buyer from tracking_sessions where shipment_id=office_job;
  perform pg_temp.assert_dispatch(not exists(select from jsonb_array_elements(tracking_recovery_context(driver,job)->'vehicles') item
    where item->>'id'=vehicle::text) and exists(select from jsonb_array_elements(tracking_recovery_context(driver,office_job)->'vehicles') item
    where item->>'id'=vehicle::text),'Review holds exclude new transfers and preserve the current vehicle');
  perform pg_temp.dispatch_denied(format('select recover_provider_tracking(%L,%L,%L)',driver,job,
    transfer||jsonb_build_object('revision',tracking_recovery_context(driver,job)->>'revision')),
    'VEHICLE_TRACKING_REVIEW_HOLD');
  raise sqlstate 'Z0436';
 exception when sqlstate 'Z0436' then null;end;
 result:=manage_vehicle_agreements(driver,null,null,first_id,1,reply||'{"action":"END"}');
 perform pg_temp.assert_dispatch(result#>>'{items,0,agreement}' is null and exists(select from tracking_request_targets(other_team,'',vehicle)),'end');
 perform pg_temp.assert_dispatch(not (manage_tracking_request(second_buyer,order_id,'{"action":"SEARCH","query":""}')?'acceptancePaused')
   and exists(select from jsonb_array_elements(incoming_tracking_requests_with_terms(driver)) item
    where item->>'id'=order_id::text and not (item?'acceptancePaused') and item->>'dispatchOperation'='SHARED'),
   'release restores an otherwise valid pending offer at the same revision');
 perform accept_tracking_request(driver,order_id,request_revision,'{"trackingMode":"STATUS_ONLY"}');
 set constraints dedicated_shipment immediate;
 result:=manage_vehicle_agreements(driver,null,null,first_id,1,offer);
 reply:=jsonb_build_object('action','ACCEPT','agreementId',result#>>'{items,0,agreement,id}');
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements(%L,%L,%L,%L,1,%L)',buyer,workspace,membership,first_id,reply),'AGREEMENT_CONFLICT');
 perform manage_vehicle_agreements(driver,null,null,first_id,1,reply||'{"action":"CANCEL"}');
 result:=manage_vehicle_agreements(driver,null,null,second_id,1,offer);
 reply:=jsonb_build_object('action','ACCEPT','agreementId',result#>>'{items,0,agreement,id}');
 perform manage_vehicle_agreements(second_buyer,other_team,other_membership,second_id,1,reply);
 update account_capacity_grants set revoked_at=now(),revoked_by=driver where connection_id=second_id;
 perform pg_temp.assert_dispatch(exists(select from loadgistic_tracking.vehicle_agreements a where a.connection_id=second_id and a.reason='REVOKED')
  and exists(select from tracking_sessions where id=order_id and state='CONNECTED'),'revocation preserves agreed work');
end $test$;
rollback;
