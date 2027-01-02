-- FEAT-CON-001. Disposable dispatch team and two independent transporters.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='60s';
set local lock_timeout='4s';
create function pg_temp.check_shift(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'Fleet shifts: %',reason;end if;end $$;
create function pg_temp.deny_shift(actor uuid,team uuid,vehicle uuid,command jsonb,expected text) returns void language plpgsql as $$
begin
 begin perform manage_fleet_shifts(actor,team,vehicle,command);
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception 'Fleet shifts: expected %',expected;
end $$;

do $test$
declare
 reviewer uuid;dispatcher uuid:=gen_random_uuid();outsider uuid:=gen_random_uuid();staff uuid:=gen_random_uuid();
 owner_id uuid:=gen_random_uuid();solo uuid:=gen_random_uuid();driver uuid:=gen_random_uuid();
 office uuid;other_team uuid;person uuid;provider uuid;truck uuid;source uuid;partner uuid;
 first_vehicle uuid;second_vehicle uuid;first_partner uuid;first_agreement uuid;second_agreement uuid;
 assignment jsonb;other_driver jsonb;membership bigint;details jsonb;grant_row account_capacity_grants;
 doc text;role_name text;phone text:='+2519'||lpad(floor(random()*100000000)::text,8,'0');
 enable jsonb;plan jsonb;bad jsonb;answer jsonb;cancel_one jsonb;board jsonb;notice jsonb;original jsonb;
 first_shift uuid;second_shift uuid;start_time timestamptz:=date_trunc('minute',clock_timestamp())+interval '1 hour';
 places text[];job uuid;shipment uuid;current_revision integer;
 list_cmd constant jsonb:='{"action":"LIST"}';
 conflict constant text:='FLEET_SHIFT_CONFLICT';forbidden constant text:='BUSINESS_FORBIDDEN';
begin
 perform pg_temp.check_shift((select count(*)=2 and bool_and(relrowsecurity) from pg_class
   where oid in ('loadgistic_tracking.fleet_shifts'::regclass,'loadgistic_tracking.fleet_shift_replies'::regclass)),
   'Private plan and reply tables have row security enabled');
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.check_shift(not has_table_privilege(role_name,'loadgistic_tracking.fleet_shifts','SELECT,INSERT,UPDATE,DELETE')
   and not has_table_privilege(role_name,'loadgistic_tracking.fleet_shift_replies','SELECT,INSERT,UPDATE,DELETE')
   and not has_function_privilege(role_name,'loadgistic_tracking.fleet_shift_roster(uuid,uuid,uuid,timestamptz,uuid[])','EXECUTE')
   and not has_function_privilege(role_name,'loadgistic_tracking.fleet_shift_access(uuid,uuid,uuid)','EXECUTE')
   and not has_function_privilege(role_name,'loadgistic_tracking.reset_shift_replies()','EXECUTE')
   and has_function_privilege(role_name,'public.manage_fleet_shifts(uuid,uuid,uuid,jsonb)','EXECUTE')=(role_name='service_role')
   and has_function_privilege(role_name,'public.fleet_shift_alert(uuid,uuid,uuid)','EXECUTE')=(role_name='service_role'),'RPC privileges');
 end loop;
 select id into strict reviewer from profiles where role='ADMIN' and active order by id limit 1;
 foreach person in array array[dispatcher,outsider,staff,owner_id,solo] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(person,person||'@example.invalid',now(),now());
  update profiles set role=(case when person in (owner_id,solo) then 'DRIVER' else 'SHIPPER' end)::user_role,
   active=true,drives_truck=person in (owner_id,solo),first_name='Synthetic' where id=person;
  perform accept_content_policy(person,'2026-10-09');
 end loop;
 foreach person in array array[outsider,dispatcher] loop
  office:=(business_workspace_create(person,jsonb_build_object('name','Dispatch desk','kind','BROKER','handle','shift-'||left(person::text,12)))->>'id')::uuid;
  if person=outsider then other_team:=office;end if;
  foreach doc in array array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'] loop
   source:=submit_managed_verification(person,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',office,
    'verification_type',doc,'document_name','Synthetic '||doc,'storage_path','supabase://verification/verification/shift-'||office||doc||'.pdf',
    'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30));
   perform review_managed_verification(reviewer,source,'APPROVED','Synthetic current business evidence reviewed.');
  end loop;
 end loop;
 details:=business_workspace_command(dispatcher,office,jsonb_build_object('action','INVITE','expectedVersion',
  (select version from business_workspaces where id=office),'email',staff||'@example.invalid','role','STAFF','capacity',true,'tracking',true));
 perform business_workspace_accept_invitation(staff,(details->>'invitationId')::uuid);
 select revision into strict membership from business_workspace_members where workspace_id=office and user_id=dispatcher;
 enable:=jsonb_build_object('userId',staff,'revision',(select revision from business_workspace_members
    where workspace_id=office and user_id=staff),'enabled',true,'expectedEnabled',false);
 perform pg_temp.deny_shift(staff,office,null,list_cmd,forbidden);
 perform tracking_dispatch_access(dispatcher,office,enable);
 perform pg_temp.check_shift(manage_fleet_shifts(staff,office,null,list_cmd)@>'{"vehicles":[],"shifts":[],"canPlan":true}'
  and fleet_shift_alert(staff,office,null) is null,'Empty verified team');
 foreach person in array array[owner_id,solo] loop
  provider:=gen_random_uuid();
  insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
  values(provider,person,'Dispatch carrier','carrier-'||person,'OWNER_OPERATOR');
  truck:=(create_provider_vehicle(person,jsonb_build_object('make','Test','model','Courier',
   'plate','SHIFT-'||left(provider::text,8),'cargo_configuration','Courier motorcycle','use_basis','OWNED'))->>'id')::uuid;
  assignment:=jsonb_build_object('driver_user_id',person,'vehicle_id',truck,'can_manage_tracking',true,'can_manage_capacity',true);
  perform update_fleet_driver_access(person,assignment);
  insert into company_pages(provider_profile_id,published,account_name) values(provider,true,'Dispatch carrier');
  perform set_provider_vehicle_publication(person,truck,'LIVE');
  source:=submit_managed_verification(person,jsonb_build_object('subject_type','VEHICLE','subject_id',truck,
   'verification_type','VEHICLE_OWNERSHIP','document_name','Synthetic title','original_name','title.pdf','mime_type','application/pdf',
   'storage_path','supabase://verification/verification/title-'||truck||'.pdf'));
  perform review_managed_verification(reviewer,source,'APPROVED','Synthetic title reviewed.');
  perform confirm_provider_vehicle_authority(reviewer,source,jsonb_build_object('fact_kind','OWNERSHIP',
   'review_note','Synthetic ownership reviewed.','context_revision',
   managed_provider_authority_review_context(reviewer,array[source])->0->>'contextRevision'));
  if person=owner_id then
   first_vehicle:=truck;
   insert into auth.users(id,email,raw_user_meta_data) values(driver,driver||'@example.invalid','{}');
   perform fleet_register_driver(owner_id,driver,jsonb_build_object('name','Courier driver','email',driver||'@example.invalid','phone',phone));
   update auth.users set email_confirmed_at=now() where id=driver;
   perform accept_content_policy(driver,'2026-10-09');
   other_driver:=assignment;
   assignment:=assignment||jsonb_build_object('driver_user_id',driver,'can_manage_capacity',false);
   perform update_fleet_driver_access(owner_id,assignment);
  else second_vehicle:=truck;end if;
  partner:=(request_account_connection(dispatcher,'PROVIDER_PROFILE',provider)->>'id')::uuid;
  perform decide_account_connection(person,partner,'ACCEPT');
  perform grant_account_capacity_access(person,partner,truck);
  details:=manage_vehicle_agreements(person,null,null,partner,1,jsonb_build_object('action','PROPOSE','vehicleId',truck,'days',7));
  if person=owner_id then
   first_partner:=partner; first_agreement:=(details#>>'{items,0,agreement,id}')::uuid;
   perform pg_temp.check_shift(jsonb_array_length(manage_fleet_shifts(dispatcher,office,null,list_cmd)->'vehicles')=0,
    'A proposal is not an accepted reservation');
  else second_agreement:=(details#>>'{items,0,agreement,id}')::uuid;end if;
  perform manage_vehicle_agreements(dispatcher,office,membership,partner,1,
   jsonb_build_object('action','ACCEPT','agreementId',details#>>'{items,0,agreement,id}'));
 end loop;
 perform pg_temp.deny_shift(outsider,office,null,list_cmd,forbidden);
 perform pg_temp.deny_shift(dispatcher,office,first_vehicle,list_cmd,forbidden);
 perform pg_temp.deny_shift(driver,null,second_vehicle,list_cmd,forbidden);
 perform pg_temp.deny_shift(dispatcher,null,first_vehicle,list_cmd,forbidden);
 plan:=jsonb_build_object('action','PLAN','agreementIds',jsonb_build_array(first_agreement,second_agreement),
   'startsAt',start_time,'endsAt',start_time+interval '2 hours','operation','LOCAL','point','Gate at depot',
   'priority','URGENT','target',8,'note','Use the north gate');
 perform pg_temp.deny_shift(outsider,other_team,null,plan,conflict);
 perform pg_temp.deny_shift(owner_id,null,first_vehicle,plan,forbidden);
 foreach bad in array array['{"target":51}'::jsonb,'{"operation":"TERMINAL"}','{"point":"x"}','{"note":null}',
   '{"agreementIds":[]}','{"priority":"LATER"}','{"operation":"SHARED"}','{"point":"Gate\nSide"}',
   '{"garbage":true}',jsonb_build_object('endsAt',start_time+interval '25 hours'),
   jsonb_build_object('agreementIds',jsonb_build_array(first_agreement,first_agreement))] loop
  perform pg_temp.deny_shift(staff,office,null,plan||bad,'INVALID_BUSINESS_INPUT');
 end loop;
 perform pg_temp.deny_shift(staff,office,null,plan||jsonb_build_object('startsAt',start_time-interval '2 hours'),conflict);
 perform pg_temp.deny_shift(staff,office,null,plan||jsonb_build_object(
  'startsAt',start_time+interval '7 days','endsAt',start_time+interval '7 days 2 hours'),conflict);
 perform pg_temp.deny_shift(staff,office,null,plan||jsonb_build_object('agreementIds',jsonb_build_array(first_agreement,gen_random_uuid())),conflict);
 perform pg_temp.check_shift(jsonb_array_length(manage_fleet_shifts(staff,office,null,list_cmd)->'shifts')=0,
  'No partial batch on invalid input or a missing vehicle');
 board:=manage_fleet_shifts(staff,office,null,plan);
 perform pg_temp.check_shift(jsonb_array_length(board->'vehicles')=2 and jsonb_array_length(board->'shifts')=2
  and board#>>'{shifts,0,batchId}'=board#>>'{shifts,1,batchId}' and board#>>'{shifts,0,canReply}'='false'
  and board#>>'{shifts,0,priority}'='URGENT' and board#>>'{shifts,1,target}'='8','One batch across two transporters');
 original:=manage_fleet_shifts(driver,null,first_vehicle,list_cmd);
 first_shift:=(original#>>'{shifts,0,id}')::uuid;
 second_shift:=(manage_fleet_shifts(solo,null,second_vehicle,list_cmd)#>>'{shifts,0,id}')::uuid;
 perform pg_temp.check_shift(first_shift<>second_shift and jsonb_array_length(original->'shifts')=1
  and original->'vehicles'='[]' and original#>>'{shifts,0,canReply}'='true' and original->>'workspaceId' is null
  and original#>>'{shifts,0,status}'='SENT' and original->>'canPlan'='false'
  and not original::text like '%'||second_vehicle||'%','Drivers see only their own assignment');
 perform pg_temp.check_shift(manage_fleet_shifts(owner_id,null,first_vehicle,list_cmd)#>>'{shifts,0,canReply}'='false'
  and fleet_shift_alert(owner_id,null,first_vehicle) is null and fleet_shift_alert(driver,null,second_vehicle) is null
  and fleet_shift_alert(outsider,office,null) is null and fleet_shift_alert(staff,office,null) is null,'Read-only owner, no leaks');
 notice:=fleet_shift_alert(driver,null,first_vehicle);
 perform pg_temp.check_shift(notice->>'id'=first_shift::text and notice-'id'-'updatedAt'='{}','Only a minimal alert');
 perform pg_temp.deny_shift(staff,office,null,plan,conflict);
 answer:=jsonb_build_object('action','REPLY','shiftId',first_shift,'revision',1,'status','ISSUE','reply','Road closed');
 cancel_one:=jsonb_build_object('action','CANCEL','shiftId',first_shift,'revision',1);
 perform pg_temp.deny_shift(owner_id,null,first_vehicle,answer,forbidden);
 perform pg_temp.deny_shift(dispatcher,office,null,answer,forbidden);
 perform pg_temp.deny_shift(driver,null,first_vehicle,cancel_one,forbidden);
 perform pg_temp.deny_shift(driver,null,first_vehicle,answer||'{"reply":" "}','INVALID_BUSINESS_INPUT');
 perform pg_temp.deny_shift(driver,null,first_vehicle,answer||jsonb_build_object('shiftId',second_shift),conflict);
 perform pg_temp.deny_shift(outsider,other_team,null,cancel_one,conflict);
 board:=manage_fleet_shifts(driver,null,first_vehicle,answer);
 perform pg_temp.check_shift(board#>>'{shifts,0,revision}'='2' and board#>>'{shifts,0,status}'='ISSUE'
  and fleet_shift_alert(driver,null,first_vehicle) is null and fleet_shift_alert(dispatcher,office,null)->>'id'=first_shift::text
  and fleet_shift_alert(outsider,other_team,null) is null and fleet_shift_alert(staff,office,null)->>'id'=first_shift::text
  and manage_fleet_shifts(owner_id,null,first_vehicle,list_cmd)#>>'{shifts,0,reply}'='Road closed','Reply visible to team and manager');
 perform pg_temp.deny_shift(driver,null,first_vehicle,answer,conflict);
 perform pg_temp.deny_shift(staff,office,null,cancel_one,conflict);
 perform tracking_dispatch_access(dispatcher,office,enable||'{"enabled":false,"expectedEnabled":true}');
 perform pg_temp.deny_shift(staff,office,null,list_cmd,forbidden);
 perform pg_temp.check_shift(fleet_shift_alert(staff,office,null) is null,'Lost dispatch rights remove alerts');
 -- Driver changes invalidate old responses and stale edits even upon return.
 perform update_fleet_driver_access(owner_id,other_driver);
 perform pg_temp.deny_shift(driver,null,first_vehicle,list_cmd,forbidden);
 board:=manage_fleet_shifts(owner_id,null,first_vehicle,list_cmd);
 perform pg_temp.check_shift(board#>>'{shifts,0,status}'='SENT' and board#>>'{shifts,0,reply}'=''
  and board#>>'{shifts,0,canReply}'='true' and (board#>>'{shifts,0,revision}')::integer>2
  and fleet_shift_alert(dispatcher,office,null) is null and fleet_shift_alert(owner_id,null,first_vehicle)->>'id'=first_shift::text,
  'Replacement starts fresh');
 perform update_fleet_driver_access(owner_id,other_driver||jsonb_build_object('driver_user_id',driver,'can_manage_capacity',false));
 perform pg_temp.deny_shift(driver,null,first_vehicle,answer||'{"revision":2}',conflict);
 perform pg_temp.check_shift(manage_fleet_shifts(driver,null,first_vehicle,list_cmd)#>>'{shifts,0,status}'='SENT'
  and exists(select from loadgistic_tracking.fleet_shift_replies where shift_id=first_shift and reply='Road closed'),
  'Uninterrupted assignment required. Prior replies stay private.');
 perform manage_fleet_shifts(solo,null,second_vehicle,answer||jsonb_build_object('shiftId',second_shift,'status','READY','reply',''));
 perform pg_temp.check_shift(fleet_shift_alert(solo,null,second_vehicle) is null,'Personal confirmation ends the alert');

 select revision into strict current_revision from loadgistic_tracking.fleet_shifts where id=first_shift;
 answer:=answer||jsonb_build_object('revision',current_revision);
 cancel_one:=cancel_one||jsonb_build_object('revision',current_revision);
 -- Hidden examples are an individual preference. Do not send an alert for a hidden team.
 begin
  update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id in(dispatcher,owner_id,solo);
  perform pg_temp.check_shift(jsonb_array_length(manage_fleet_shifts(dispatcher,office,null,list_cmd)->'vehicles')=2
   and fleet_shift_alert(driver,null,first_vehicle) is not null,'Examples visible within the same scope by default');
  perform set_own_example_visibility(dispatcher,true);
  perform set_own_example_visibility(driver,true);
  board:=manage_fleet_shifts(dispatcher,office,null,list_cmd);
  perform pg_temp.check_shift(jsonb_array_length(board->'vehicles')=0 and board->'shifts'='[]'
    and manage_fleet_shifts(driver,null,first_vehicle,list_cmd)->'shifts'='[]'
    and fleet_shift_alert(driver,null,first_vehicle) is null,'Private examples hidden on both boards');
  perform pg_temp.deny_shift(driver,null,first_vehicle,answer,conflict);
  raise sqlstate 'Z0439';
 exception when sqlstate 'Z0439' then null;end;
 begin
  update verification_requests set expires_on=current_date-1 where subject_type='BUSINESS_WORKSPACE' and subject_id=office;
  perform pg_temp.deny_shift(dispatcher,office,null,list_cmd,forbidden);
  perform pg_temp.check_shift(manage_fleet_shifts(driver,null,first_vehicle,list_cmd)->'shifts'='[]'
    and fleet_shift_alert(driver,null,first_vehicle) is null,'Expired verification hides shift');
  raise sqlstate 'Z0439';
 exception when sqlstate 'Z0439' then null;end;
 begin
  -- A real agreed shipment can coexist. A subsequent tracking hold blocks this vehicle only.
  select array_agg(id order by id) into places from (select id from place_catalog
   where latitude is not null and longitude is not null order by id limit 2)c;
  details:=create_tracking_session(dispatcher,jsonb_build_object('workspaceId',office,'cargoDescription','Parcel',
   'pickupDate',current_date,'deliveryDate',current_date+1,'route',jsonb_build_array(
    jsonb_build_object('placeRef',places[1]),jsonb_build_object('placeRef',places[2]))));
  job:=(details->>'id')::uuid;
  details:=manage_tracking_request(dispatcher,job,jsonb_build_object('action','SELECT','revision',details->'revision',
    'vehicleId',first_vehicle,'driverId',driver));
  details:=accept_tracking_request(driver,job,(details->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
  shipment:=(details->>'shipmentId')::uuid;
  insert into tracking_continuity_terms(session_id,revision,state,reporting_window_minutes,handling_note,agreement_text,
    shipment_snapshot,proposer_side,proposed_by,proposed_at,decided_by,decided_at,accepted_at)
  values(job,1,'ACCEPTED',30,'','Historical test terms','{}','OWNER',dispatcher,now(),driver,now(),now());
  insert into tracking_continuity_cases(session_id,terms_revision,shipment_id,vehicle_id,gps_assignment_id,
    gap_started_at,deadline_at,opened_at,review_state,reported_at,reported_by)
  values(job,1,shipment,first_vehicle,gen_random_uuid(),now()-interval '1 hour',now()-interval '30 minutes',
    now(),'ON_HOLD',now(),dispatcher);
  perform pg_temp.check_shift(jsonb_array_length(manage_fleet_shifts(dispatcher,office,null,list_cmd)->'vehicles')=1
    and fleet_shift_alert(driver,null,first_vehicle) is null,'No hold disclosure through roster or alerts');
  perform pg_temp.deny_shift(driver,null,first_vehicle,answer,conflict);
  raise sqlstate 'Z0439';
 exception when sqlstate 'Z0439' then null;end;
 begin
  select * into strict grant_row from account_capacity_grants where connection_id=first_partner and vehicle_id=first_vehicle and revoked_at is null;
  perform revoke_account_capacity_access(owner_id,grant_row.id,grant_row.revision);
  perform grant_account_capacity_access(owner_id,first_partner,first_vehicle);
  perform pg_temp.check_shift(manage_fleet_shifts(driver,null,first_vehicle,list_cmd)->'shifts'='[]'
    and fleet_shift_alert(driver,null,first_vehicle) is null,'Regrant cannot revive an old shift');
  perform pg_temp.deny_shift(dispatcher,office,null,cancel_one,conflict);
  raise sqlstate 'Z0439';
 exception when sqlstate 'Z0439' then null;end;
 begin
  update loadgistic_tracking.vehicle_agreements set proposed_at=now()-interval '8 days',
   accepted_at=now()-interval '7 days 2 hours',expires_at=now()-interval '2 hours' where id=first_agreement;
  perform pg_temp.check_shift(manage_fleet_shifts(driver,null,first_vehicle,list_cmd)->'shifts'='[]'
   and fleet_shift_alert(driver,null,first_vehicle) is null
   and jsonb_array_length(manage_fleet_shifts(dispatcher,office,null,list_cmd)->'vehicles')=1,
   'Reservation timed out before the outstanding plan');
  perform pg_temp.deny_shift(driver,null,first_vehicle,answer,conflict);
  raise sqlstate 'Z0439';
 exception when sqlstate 'Z0439' then null;end;
 begin
  update loadgistic_tracking.fleet_shifts set starts_at=now()-interval '2 hours',ends_at=now()-interval '1 hour'
   where id=first_shift;
  perform pg_temp.deny_shift(driver,null,first_vehicle,answer,conflict);
  perform pg_temp.check_shift(fleet_shift_alert(driver,null,first_vehicle) is null,'No expired alerts');
  raise sqlstate 'Z0439';
 exception when sqlstate 'Z0439' then null;end;
 -- Cancelling one vehicle must preserve the other member of the batch.
 board:=manage_fleet_shifts(dispatcher,office,null,cancel_one);
 perform pg_temp.check_shift(jsonb_array_length(board->'shifts')=1 and board#>>'{shifts,0,id}'=second_shift::text
  and board#>>'{shifts,0,status}'='READY' and fleet_shift_alert(driver,null,first_vehicle) is null,'Per-vehicle cancellation');
 perform pg_temp.deny_shift(driver,null,first_vehicle,answer,conflict);
 perform pg_temp.deny_shift(dispatcher,office,null,plan,conflict);
 perform pg_temp.check_shift(manage_fleet_shifts(driver,null,first_vehicle,list_cmd)->'shifts'='[]',
  'One overlap cancels the entire new batch');
 plan:=plan||jsonb_build_object('agreementIds',jsonb_build_array(first_agreement),'target',null,'operation','TERMINAL');
 perform manage_fleet_shifts(dispatcher,office,null,plan);
 board:=manage_fleet_shifts(dispatcher,office,null,plan||jsonb_build_object('operation','GENERAL',
  'startsAt',start_time+interval '2 hours','endsAt',start_time+interval '26 hours'));
 perform pg_temp.check_shift(jsonb_array_length(board->'shifts')=3
   and fleet_shift_alert(driver,null,first_vehicle)->>'id'=
     manage_fleet_shifts(driver,null,first_vehicle,list_cmd)#>>'{shifts,0,id}','Adjacent shifts, nearest alert first');
 insert into loadgistic_tracking.fleet_shifts(agreement_id,batch_id,planner,starts_at,ends_at,point,priority,operation,note)
  select first_agreement,gen_random_uuid(),dispatcher,start_time+i*interval '1 hour',start_time+(i+1)*interval '1 hour',
   'Stop','NORMAL','GENERAL','' from generate_series(26,53) i;
 perform pg_temp.deny_shift(dispatcher,office,null,plan||jsonb_build_object('startsAt',start_time+interval '54 hours',
  'endsAt',start_time+interval '55 hours'),conflict);
 perform manage_vehicle_agreements(owner_id,null,null,first_partner,1,jsonb_build_object('action','END','agreementId',first_agreement));
 perform pg_temp.check_shift(manage_fleet_shifts(driver,null,first_vehicle,list_cmd)->'shifts'='[]'
  and fleet_shift_alert(driver,null,first_vehicle) is null
  and jsonb_array_length(manage_fleet_shifts(dispatcher,office,null,list_cmd)->'shifts')=1,
  'Early release ends eligibility and leaves the other transporter unaffected');
end $test$;
rollback;
