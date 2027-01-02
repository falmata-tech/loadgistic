-- FEAT-CON-001. Real local permission decisions, simulated hardware and time. All writes roll back.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.assert_dispatch(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is not true then raise exception '406: %',reason;end if;end $$;
create function pg_temp.dispatch_denied(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '406: expected denial %',expected;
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
 gateway uuid:=gen_random_uuid();device uuid;assignment uuid;person_id uuid;offer_id uuid;case_key uuid;
 imei text:='406'||lpad((floor(random()*999999999999)::bigint)::text,12,'0');
 params jsonb; gps jsonb:='{"schedule":"WEEKDAYS","start":"22:00","end":"06:00","minutes":30}';
 friday timestamptz:=((date_trunc('week',now() at time zone 'Africa/Addis_Ababa')+interval '11 days 22 hours') at time zone 'Africa/Addis_Ababa');
begin
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.assert_dispatch(not has_table_privilege(role_name,'loadgistic_tracking.agreement_gps_cases','SELECT,INSERT,UPDATE,DELETE')
    and has_function_privilege(role_name,'public.partner_tasks_with_agreements(uuid,uuid,bigint)','EXECUTE')=(role_name='service_role')
    and not has_table_privilege(role_name,'loadgistic_tracking.agreement_case_reviews','SELECT,INSERT,UPDATE,DELETE')
    and has_function_privilege(role_name,'public.agreement_interruption_queue(uuid,integer)','EXECUTE')=(role_name='service_role')
    and has_function_privilege(role_name,'public.review_agreement_interruption(uuid,uuid,integer,text,text)','EXECUTE')=(role_name='service_role')
    and not has_function_privilege(role_name,'loadgistic_tracking.recovered_agreement_gaps(timestamptz,integer)','EXECUTE')
    and not has_function_privilege(role_name,'loadgistic_tracking.evaluate_agreement_continuity(timestamptz,integer)','EXECUTE')
    and not has_function_privilege(role_name,'public.evaluate_agreement_continuity(timestamptz,integer)','EXECUTE')
    and not has_function_privilege(role_name,'loadgistic_tracking.manage_vehicle_agreements(uuid,uuid,bigint,uuid,integer,jsonb)','EXECUTE')
    and has_function_privilege(role_name,'public.sweep_agreement_continuity(integer)','EXECUTE')=(role_name='service_role')
    and has_function_privilege(role_name,'public.manage_vehicle_agreements_v2(uuid,uuid,bigint,uuid,integer,jsonb,boolean)','EXECUTE')=(role_name='service_role'),'RPC privileges');
 end loop;
 select id into strict admin_actor from profiles where role='ADMIN' and active order by id limit 1;
 foreach person in array array[driver,buyer,second_buyer,staff,manager,viewer] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(person,person||'@example.invalid',now(),now());
 end loop;
 update profiles set role='DRIVER',active=true,drives_truck=true where id=driver;
 update profiles set role='SHIPPER',active=true where id in(buyer,second_buyer,staff,manager,viewer);
 perform public.business_workspace_create(second_buyer,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(second_buyer::text,12)));
 insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,driver,'Synthetic dispatch provider','dispatch406-'||driver,'OWNER_OPERATOR');
 foreach person in array array[driver,buyer,second_buyer,staff,manager,viewer] loop perform accept_content_policy(person,'2026-10-09'); end loop;
 vehicle:=(create_provider_vehicle(driver,'{"make":"Test","model":"Van","plate":"DISPATCH-406","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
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
 offer:=jsonb_build_object('action','PROPOSE','vehicleId',vehicle,'days',30,'gps',gps);
 -- Feature gates, malformed hours, and a phone-only vehicle all fail closed.
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements_v2(%L,%L,%L,%L,1,%L,false)',buyer,workspace,membership,first_id,offer),'AGREEMENT_GPS_DISABLED');
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements_v2(%L,%L,%L,%L,1,%L,true)',buyer,workspace,membership,first_id,offer),'AGREEMENT_GPS_REQUIRED');
 foreach params in array array['{"schedule":"WEEKEND"}','{"start":"24:01"}','{"minutes":15}','{"end":"22:15"}','{"end":"22:00"}','{"end":"22:30"}','{"track":true}']::jsonb[] loop
  perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements_v2(%L,%L,%L,%L,1,%L,true)',buyer,workspace,membership,first_id,
   offer||jsonb_build_object('gps',gps||params)),'DIRECTORY_INVALID_INPUT');
 end loop;
 perform register_telematics_gateway(admin_actor,gateway,'Hardware fixture',encode(gen_random_bytes(32),'hex'),false);
 result:=provision_telematics_device(admin_actor,jsonb_build_object('gatewayId',gateway,'gatewayDeviceId',406,'imei',imei,'protocol','gt06',
   'protocolDeviceId',imei,'ownerProviderProfileId',provider,'label','Rollback test hardware','synthetic',false,'modelProfile','UNVERIFIED'));
 device:=(result->>'id')::uuid;
 result:=assign_telematics_device(driver,jsonb_build_object('deviceId',device,'vehicleId',vehicle,'expectedRevision',result->>'revision'));
 select id into strict assignment from telematics_device_assignments where device_id=device and ended_at is null;
 perform select_telematics_location_source(driver,jsonb_build_object('vehicleId',vehicle,'source','GPS','precisionKm',10,'expectedRevision','1970-01-01T00:00:00Z'));
 result:=manage_vehicle_agreements_v2(buyer,workspace,membership,first_id,1,offer,true);
 offer_id:=(result#>>'{items,0,agreement,id}')::uuid;
 perform pg_temp.assert_dispatch(result#>'{items,0,agreement,gps}'=gps and result#>>'{items,0,gpsReady}'='true','exact proposed terms');
 perform pg_temp.assert_dispatch(partner_tasks_with_agreements(driver,null,null)#>>'{0,kind}'='VEHICLE_OFFER'
    and partner_tasks_with_agreements(buyer,workspace,membership)='[]'::jsonb,'only receiving party gets a proposal alert');
 reply:=jsonb_build_object('action','ACCEPT','agreementId',offer_id);
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements(%L,null,null,%L,1,%L)',driver,first_id,reply),'AGREEMENT_CONFLICT');
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements_v2(%L,null,null,%L,1,%L,true)',driver,first_id,
  reply||jsonb_build_object('gps',gps||'{"minutes":120}')),'AGREEMENT_CONFLICT');
 reply:=reply||jsonb_build_object('gps',gps);
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements_v2(%L,null,null,%L,1,%L,false)',driver,first_id,reply),'AGREEMENT_GPS_DISABLED');
 result:=manage_vehicle_agreements_v2(driver,null,null,first_id,1,reply,true);
 perform pg_temp.assert_dispatch(result#>>'{items,0,agreement,status}'='ACTIVE' and result#>'{items,0,agreement,gps}'=gps,'bilateral acceptance');
 -- Friday overnight. Check a late acceptance and isolate invalid or delayed fixes.
 update loadgistic_tracking.vehicle_agreements set accepted_at=friday+interval '1 hour',expires_at=friday+interval '10 days' where id=offer_id;
 insert into telematics_positions(gateway_id,event_key,payload_digest,device_id,assignment_id,vehicle_id,
  observed_at,received_at,valid,latitude,longitude,speed_kph,synthetic_transport)
 values(gateway,'406:early',repeat('a',64),device,assignment,vehicle,friday,friday,true,9,38,20,'PROTOCOL'),
       (gateway,'406:invalid',repeat('b',64),device,assignment,vehicle,friday+interval '70 minutes',friday+interval '71 minutes',false,9,38,20,'PROTOCOL'),
       (gateway,'406:simulator',repeat('c',64),device,assignment,vehicle,friday+interval '80 minutes',friday+interval '81 minutes',true,9,38,20,'NETLIFY_DEMO'),
       (gateway,'406:late',repeat('d',64),device,assignment,vehicle,friday+interval '80 minutes',friday+interval '3 hours',true,9,38,20,'PROTOCOL');
 perform evaluate_agreement_continuity(friday+interval '89 minutes',50);
 perform pg_temp.assert_dispatch(not exists(select from loadgistic_tracking.agreement_gps_cases where agreement_id=offer_id),'before deadline');
 perform evaluate_agreement_continuity(friday+interval '90 minutes',50);
 perform evaluate_agreement_continuity(friday+interval '95 minutes',50);
 select id into strict case_key from loadgistic_tracking.agreement_gps_cases where agreement_id=offer_id;
 temp:=partner_tasks_with_agreements(driver,null,null);
 perform pg_temp.assert_dispatch(temp#>>'{0,kind}'='SHIFT_REVIEW' and temp#>>'{0,id}'=case_key::text
   and (temp->0)-'{kind,id,updatedAt}'::text[]='{}'::jsonb and partner_tasks_with_agreements(buyer,workspace,membership)=temp
   and partner_tasks_with_agreements(staff,workspace,(select revision from business_workspace_members where workspace_id=workspace and user_id=staff))='[]'::jsonb,
   'ongoing gap alerts both managers privately without a position or note');
 result:=manage_vehicle_agreements_v2(driver,null,null,first_id,1,'{}',false);
 perform pg_temp.assert_dispatch(result#>>'{items,0,agreement,gpsStatus}'='REVIEW'
  and result#>>'{items,0,agreement,gpsCase,id}'=case_key::text
  and result::text!~*'latitude|longitude|driver|imei|assignmentId|deviceId','no location in review');
 insert into telematics_positions(gateway_id,event_key,payload_digest,device_id,assignment_id,vehicle_id,
  observed_at,received_at,valid,latitude,longitude,speed_kph,synthetic_transport)
 values(gateway,'406:real',repeat('e',64),device,assignment,vehicle,friday+interval '123 minutes',friday+interval '124 minutes',true,9,38,20,'PROTOCOL');
 perform evaluate_agreement_continuity(friday+interval '126 minutes',50);
 result:=manage_vehicle_agreements_v2(buyer,workspace,membership,first_id,1,'{}',false);
 perform pg_temp.assert_dispatch(result#>>'{items,0,agreement,gpsStatus}'='RECOVERED' and result#>>'{items,0,agreement,gpsCase,state}'='RECORDED','recovery does not trigger investigation');
 perform pg_temp.assert_dispatch(not exists(select from jsonb_array_elements(agreement_interruption_queue(admin_actor,1)) item where item->>'id'=case_key::text)
   and partner_tasks_with_agreements(buyer,workspace,membership)='[]'::jsonb,'stored gap stays out of staff queue and recovered task list');
 perform pg_temp.assert_dispatch(exists(select from jsonb_array_elements(workspace_partner_agreements_page(driver,null,null,1,false)->'items') entry
   where entry->>'id'=first_id::text and entry->>'agreementStatus'='ACTIVE'),'no investigation badge before request');
 perform pg_temp.dispatch_denied(format('select review_agreement_interruption(%L,%L,2,''ESCALATED'',''No referral yet'')',admin_actor,case_key),'AGREEMENT_CASE_CHANGED');
 command:=jsonb_build_object('action','REPORT','agreementId',offer_id,'caseId',case_key);
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements_v2(%L,%L,%L,%L,1,%L,true)',staff,workspace,
   (select revision from business_workspace_members where workspace_id=workspace and user_id=staff),first_id,command),'DIRECTORY_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select manage_vehicle_agreements_v2(%L,null,null,%L,1,%L,true)',driver,first_id,
   command||jsonb_build_object('caseId',gen_random_uuid())),'AGREEMENT_CONFLICT');
 result:=manage_vehicle_agreements_v2(buyer,workspace,membership,first_id,1,command,false);
 perform pg_temp.assert_dispatch(result#>>'{items,0,agreement,gpsCase,state}'='OPEN','explicit review available with monitor paused');
 perform manage_vehicle_agreements_v2(driver,null,null,first_id,1,command,true);
 perform pg_temp.assert_dispatch((select requested_by=buyer and requested_at is not null and version=3
   from loadgistic_tracking.agreement_gps_cases where id=case_key),'repeat request preserves the initial referral');
 perform pg_temp.assert_dispatch(exists(select from jsonb_array_elements(workspace_partner_agreements_page(driver,null,null,1,false)->'items') entry
   where entry->>'id'=first_id::text and entry->>'agreementStatus'='REVIEW' and not entry?'gpsCase'),'private transporter review cue');
 perform pg_temp.assert_dispatch(exists(select from jsonb_array_elements(workspace_partner_agreements_page(buyer,workspace,membership,1,false)->'items') entry
   where entry->>'id'=first_id::text and entry->>'agreementStatus'='REVIEW'),'private team review cue');
 perform pg_temp.assert_dispatch(not exists(select from jsonb_array_elements(workspace_partner_agreements_page(staff,workspace,
   (select revision from business_workspace_members where workspace_id=workspace and user_id=staff),1,false)->'items') entry
   where entry?'agreementStatus'),'no private review cue for read-only staff');
 -- FEAT-TRK-001. A missed report and later recovery remain separate facts.
 perform pg_temp.dispatch_denied(format('select agreement_interruption_queue(%L,1)',driver),'FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select review_agreement_interruption(%L,%L,2,''RESOLVED'',''Test note'')',buyer,case_key),'FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select review_agreement_interruption(%L,%L,1,''RESOLVED'',''Test note'')',admin_actor,case_key),'AGREEMENT_CASE_CHANGED');
 perform pg_temp.dispatch_denied(format('select review_agreement_interruption(%L,%L,2,''RESOLVED'',''ok'')',admin_actor,case_key),'INVALID_REVIEW');
 select value into strict temp from jsonb_array_elements(agreement_interruption_queue(admin_actor,1)) where value->>'id'=case_key::text;
 perform pg_temp.assert_dispatch(temp->>'recovered' is not null and temp->>'version'='3' and temp->>'source'='GPS' and temp->>'requestedAt' is not null
  and temp::text!~*'latitude|longitude|imei|assignmentId|deviceId','sanitized queue and version after recovery');
 perform pg_temp.assert_dispatch(review_agreement_interruption(admin_actor,case_key,3,'ESCALATED','Check scheduled maintenance.')=4,'investigate');
 perform pg_temp.dispatch_denied(format('select review_agreement_interruption(%L,%L,2,''RESOLVED'',''Stale note'')',admin_actor,case_key),'AGREEMENT_CASE_CHANGED');
 perform pg_temp.assert_dispatch(review_agreement_interruption(admin_actor,case_key,4,'RESOLVED','Device power confirmed.')=5,'resolve');
 perform pg_temp.assert_dispatch(exists(select from jsonb_array_elements(workspace_partner_agreements_page(driver,null,null,1,false)->'items') entry
   where entry->>'id'=first_id::text and entry->>'agreementStatus'='ACTIVE'),'resolved case clears cue');
 perform pg_temp.assert_dispatch(review_agreement_interruption(admin_actor,case_key,5,'ESCALATED','New information submitted.')=6,'reopen');
 perform pg_temp.assert_dispatch((select count(*)=3 from loadgistic_tracking.agreement_case_reviews where case_id=case_key),'review trail');
 result:=manage_vehicle_agreements_v2(driver,null,null,first_id,1,'{}',false);
 perform pg_temp.assert_dispatch(result#>>'{items,0,agreement,gpsCase,state}'='ESCALATED'
  and result::text not like '%submitted.%','only decision, no internal notes to carrier');
 perform evaluate_agreement_continuity(friday+interval '154 minutes',50);
 perform evaluate_agreement_continuity(friday+interval '8 hours',50);
 perform evaluate_agreement_continuity(friday+interval '28 hours',50);
 perform evaluate_agreement_continuity(friday+interval '52 hours',50);
 perform pg_temp.assert_dispatch((select count(*)=2 and count(tracking_ended_at)=1 and count(recovered_at)=1
  from loadgistic_tracking.agreement_gps_cases where agreement_id=offer_id),'dedup, overnight, weekends');
 -- FEAT-CON-001. On Monday a report on the deadline is timely. The
 -- next one is two minutes late; the worker arrives only after recovery.
 insert into telematics_positions(gateway_id,event_key,payload_digest,device_id,assignment_id,vehicle_id,
  observed_at,received_at,valid,latitude,longitude,speed_kph,synthetic_transport)
 values(gateway,'409:timely',repeat('a',64),device,assignment,vehicle,friday+interval '72 hours 30 minutes',friday+interval '72 hours 30 minutes',true,9,38,20,'PROTOCOL'),
       (gateway,'409:excluded',repeat('b',64),device,assignment,vehicle,friday+interval '72 hours 54 minutes',friday+interval '72 hours 55 minutes',true,9,38,20,'NETLIFY_DEMO'),
       (gateway,'409:recover',repeat('c',64),device,assignment,vehicle,friday+interval '73 hours 2 minutes',friday+interval '73 hours 3 minutes',true,9,38,20,'PROTOCOL'),
       (gateway,'409:later',repeat('d',64),device,assignment,vehicle,friday+interval '73 hours 4 minutes',friday+interval '73 hours 5 minutes',true,9,38,20,'PROTOCOL');
 perform evaluate_agreement_continuity(friday+interval '72 hours 34 minutes',50);
 perform pg_temp.assert_dispatch((select count(*) from loadgistic_tracking.agreement_gps_cases where agreement_id=offer_id)=2,'on-time fix avoids review');
 perform evaluate_agreement_continuity(friday+interval '73 hours 6 minutes',50);
 perform evaluate_agreement_continuity(friday+interval '73 hours 8 minutes',50);
 perform pg_temp.assert_dispatch((select count(*)=1 from loadgistic_tracking.agreement_gps_cases where agreement_id=offer_id
  and gap_started_at=friday+interval '72 hours 30 minutes' and deadline_at=friday+interval '73 hours'
  and recovered_at=friday+interval '73 hours 2 minutes' and review_state='RECORDED'),'one record of in-shift late fix with first recovery');
 perform manage_vehicle_agreements_v2(driver,null,null,first_id,1,jsonb_build_object('action','END','agreementId',offer_id),false);
 perform evaluate_agreement_continuity(friday+interval '76 hours',50);
 perform pg_temp.assert_dispatch((select count(*) from loadgistic_tracking.agreement_gps_cases where agreement_id=offer_id)=3,'closed agreement');
end $test$;
rollback;
