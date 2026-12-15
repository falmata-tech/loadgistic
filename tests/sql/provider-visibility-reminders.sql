-- Disposable actors, verified account email is loopback only, and every write rolls back.
begin;
set constraints all immediate;
create function pg_temp.check_reminder(ok boolean,scenario text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'REMINDER_REGRESSION %',scenario;end if;end $$;
do $regression$
declare
 owner_id uuid:=gen_random_uuid();customer uuid:=gen_random_uuid();employee uuid:=gen_random_uuid();provider uuid:=gen_random_uuid();
 vehicle uuid;workspace uuid;connection uuid;claim record;signal uuid;command jsonb;access jsonb;snapshot jsonb;
 reviewer uuid;ownership_request uuid;
begin
 perform pg_temp.check_reminder(not has_function_privilege('authenticated','public.provider_visibility_snapshot(uuid,boolean,boolean)','execute')
  and not has_function_privilege('anon','public.read_provider_reminder_recipient(uuid,uuid)','execute'),'server only');
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
  (owner_id,'reminder-'||owner_id||'@127.0.0.1',now(),'{}'),
  (employee,'reminder-driver-'||employee||'@example.invalid',now(),'{}'),
  (customer,'reminder-customer-'||customer||'@example.invalid',now(),'{}');
 update public.profiles set active=true,role='DRIVER',drives_truck=true where id=owner_id;
 update public.profiles set active=true,role='SHIPPER' where id=customer;
 insert into public.provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,owner_id,'Reminder test provider','reminder-'||owner_id,'SELF_MANAGED_DRIVER');
 insert into public.company_pages(provider_profile_id,published,directory_listed) values(provider,true,false);
 perform public.accept_content_policy(owner_id,'2026-10-09');
 snapshot:=public.provider_visibility_snapshot(owner_id);
 perform pg_temp.check_reminder(snapshot#>>'{items,0,approvalKind}'='DIRECTORY_BASE' and snapshot->>'reminderEmail'='false','automatic directory listing missing a map pin');
 update public.provider_profiles set city_lat=9.1,city_lng=38.8 where id=provider;
 perform pg_temp.check_reminder(public.provider_visibility_snapshot(owner_id)->'items'='[]','directory fixed');
 perform pg_temp.check_reminder(not (public.provider_visibility_snapshot(customer)?'reminderEmail'),'non-provider preferences hidden');
 vehicle:=(public.create_provider_vehicle(owner_id,jsonb_build_object('make','Isuzu','model','Reminder','plate','REM-'||substr(owner_id::text,1,8),
  'cargo_configuration','Mini Box Truck','use_basis','OWNED'))->>'id')::uuid;
 access:=jsonb_build_object('driver_user_id',owner_id,'vehicle_id',vehicle,'can_manage_capacity',true,'can_manage_tracking',true);
 perform public.update_fleet_driver_access(owner_id,access);
 perform public.set_provider_vehicle_publication(owner_id,vehicle,'LIVE');
 command:=jsonb_build_object('vehicle_id',vehicle,'status','PARTIAL','available_percent',45,'accepted_loads','PTL',
  'availability_geometry','ROUTE','current_route_places','[{"place_ref":"builtin:addis ababa"},{"place_ref":"builtin:adama"}]'::jsonb,
  'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',10,'sharing_mode','PRIVATE');
 signal:=public.publish_provider_capacity(owner_id,command);
 -- Only the fixture clock is backdated. Production's provenance trigger remains enforced.
 set local session_replication_role='replica';
 update public.capacities set available_percent_reported_at=now()-interval '4 days' where id=signal;
 set local session_replication_role='origin';
 perform pg_temp.check_reminder(public.provider_visibility_snapshot(owner_id)->'items'='[]','unshared truck stays quiet');
 workspace:=(public.business_workspace_create(customer,jsonb_build_object('name','Test shipper','handle','reminder-'||customer,'kind','BROKER'))->>'id')::uuid;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=customer;
 select p.id into strict reviewer from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1;
 perform public.review_managed_verification(reviewer,
  public.submit_managed_verification(customer,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 connection:=(public.request_account_connection(customer,'PROVIDER_PROFILE',provider)->>'id')::uuid;
 perform public.decide_account_connection(owner_id,connection,'ACCEPT');
 perform public.grant_account_capacity_access(owner_id,connection,vehicle);
 -- A first report is actionable as soon as a truck is intentionally shared.
 delete from public.capacities where id=signal;
 perform pg_temp.check_reminder(public.provider_visibility_snapshot(owner_id)#>>'{items,0,approvalKind}'='MISSING_REPORT','shared vehicle missing first report');
 signal:=public.publish_provider_capacity(owner_id,command);
 set local session_replication_role='replica';
 update public.capacities set available_percent_reported_at=now()-interval '4 days' where id=signal;
 set local session_replication_role='origin';
 snapshot:=public.provider_visibility_snapshot(owner_id);
 perform pg_temp.check_reminder(snapshot#>>'{items,0,approvalKind}'='STALE_SPACE' and snapshot#>>'{items,0,id}'=vehicle::text,'self-managed stale private estimate');
 perform pg_temp.check_reminder(public.provider_visibility_snapshot(owner_id)=snapshot,'stable reminder identity and no duplicates');
 perform pg_temp.check_reminder(public.provider_visibility_snapshot(customer)->'items'='[]','no broker disclosure');
 perform pg_temp.check_reminder(public.provider_reminder_email_recipient(owner_id) is null,'default no email');
 perform public.provider_visibility_snapshot(owner_id,true,true);
 perform pg_temp.check_reminder(public.provider_reminder_email_recipient(owner_id) is null,'recent visit suppresses email');
 update public.provider_reminder_preferences set last_active_at=now()-interval '9 days' where actor_id=owner_id;
 update auth.users set last_sign_in_at=now()-interval '9 days' where id=owner_id;
 perform pg_temp.check_reminder(public.provider_reminder_email_recipient(owner_id) is null,'newly granted truck gets an in-app reminder first');
 update public.account_capacity_grants set created_at=now()-interval '6 days' where connection_id=connection;
 select * into strict claim from public.claim_provider_reminder_emails(25) c where c.actor_id=owner_id;
 perform pg_temp.check_reminder(public.read_provider_reminder_recipient(owner_id,claim.lease_id) is not null
  and not exists(select 1 from public.claim_provider_reminder_emails(25) c where c.actor_id=owner_id),'lease deduplication');
 perform public.provider_visibility_snapshot(owner_id,true,false);
 perform pg_temp.check_reminder(public.read_provider_reminder_recipient(owner_id,claim.lease_id) is null,'opt out while queued');
 perform public.provider_visibility_snapshot(owner_id,true,true);
 update public.provider_reminder_preferences set last_active_at=now()-interval '9 days' where actor_id=owner_id;
 select * into strict claim from public.claim_provider_reminder_emails(25) c where c.actor_id=owner_id;
 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id=owner_id;
 perform pg_temp.check_reminder(public.read_provider_reminder_recipient(owner_id,claim.lease_id) is null,'demo recipient excluded');
 update auth.users set raw_app_meta_data='{}' where id=owner_id;
 perform pg_temp.check_reminder(public.finish_provider_reminder_email(owner_id,claim.lease_id,true)
  and not public.finish_provider_reminder_email(owner_id,claim.lease_id,true),'exact leased send');
 perform pg_temp.check_reminder(public.provider_reminder_email_recipient(owner_id) is null,'one email per absence');
 signal:=public.publish_provider_capacity(owner_id,command||'{"confirm_space":true}'::jsonb);
 perform pg_temp.check_reminder(public.provider_visibility_snapshot(owner_id)->'items'='[]','space confirmed');
 set local session_replication_role='replica';
 update public.capacities set journey_start_at=now()-interval '3 days',journey_end_at=now()-interval '2 days' where id=signal;
 set local session_replication_role='origin';
 perform pg_temp.check_reminder(public.provider_visibility_snapshot(owner_id)#>>'{items,0,approvalKind}'='ENDED_PLAN','ended route needs a current plan');
 -- Reproduce a stored pre-269 offer without accepting an invalid current write.
 set local session_replication_role='replica';
 update public.capacities set current_route_points_json='[]',updated_at=clock_timestamp() where id=signal;
 set local session_replication_role='origin';
 perform pg_temp.check_reminder(public.provider_visibility_snapshot(owner_id)#>>'{items,0,approvalKind}'='MISSING_PLAN','legacy route missing');
 -- The employee scenario needs an owner-operator's reviewed vehicle.
 update public.provider_profiles set transporter_account_type='OWNER_OPERATOR' where id=provider;
 perform public.fleet_register_driver(owner_id,employee,jsonb_build_object('name','Test fleet driver','email','reminder-driver-'||employee||'@example.invalid','phone','+251900000121'));
 perform public.accept_content_policy(employee,'2026-10-09');
 access:=jsonb_build_object('driver_user_id',employee,'vehicle_id',vehicle,'can_manage_capacity',false,'can_manage_tracking',true);
 perform public.update_fleet_driver_access(owner_id,access);
 perform public.refresh_provider_capacity_location(employee,jsonb_build_object('vehicle_id',vehicle,'approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',10));
 signal:=public.publish_provider_capacity(owner_id,command||'{"location_source":"PRESERVE_DRIVER"}'::jsonb);
 -- Only the fixture clock is backdated. Production's provenance trigger remains enforced.
 set local session_replication_role='replica';
 update public.capacities set available_percent_reported_at=now()-interval '4 days' where id=signal;
 set local session_replication_role='origin';
 perform pg_temp.check_reminder(not public.provider_vehicle_discovery_allows(vehicle)
  and public.provider_visibility_snapshot(owner_id)->'items'='[]'
  and public.provider_visibility_snapshot(employee)->'items'='[]','unreviewed vehicle is not actionable for the owner or employee');
 ownership_request:=public.submit_managed_verification(owner_id,jsonb_build_object(
  'subject_type','VEHICLE','subject_id',vehicle,'verification_type','VEHICLE_OWNERSHIP',
  'document_name','Synthetic ownership','storage_path','supabase://verification/verification/reminder-'||vehicle||'.pdf',
  'original_name','synthetic.pdf','mime_type','application/pdf'));
 perform public.review_managed_verification(reviewer,ownership_request,'APPROVED','Synthetic ownership document reviewed.');
 perform public.confirm_provider_vehicle_authority(reviewer,ownership_request,jsonb_build_object(
  'fact_kind','OWNERSHIP','review_note','Matched ownership to the exact reminder vehicle.',
  'context_revision',public.managed_provider_authority_review_context(reviewer,array[ownership_request])->0->>'contextRevision'));
 perform pg_temp.check_reminder(public.provider_vehicle_discovery_allows(vehicle),'reviewed ownership resumes external eligibility');
 perform pg_temp.check_reminder(public.provider_visibility_snapshot(owner_id)#>>'{items,0,approvalKind}'='STALE_SPACE'
  and public.provider_visibility_snapshot(employee)->'items'='[]','restricted driver delegates to real fleet owner');
 perform public.update_fleet_driver_access(owner_id,access||'{"can_manage_capacity":true}');
 perform pg_temp.check_reminder(public.provider_visibility_snapshot(employee)#>>'{items,0,approvalKind}'='STALE_SPACE'
  and public.provider_visibility_snapshot(owner_id)->'items'='[]','capacity driver handles own authorized truck');
 update public.account_capacity_grants set revoked_at=now() where connection_id=connection;
 perform pg_temp.check_reminder(public.provider_visibility_snapshot(employee)->'items'='[]','revocation removes a live reminder');
 perform public.grant_account_capacity_access(owner_id,connection,vehicle);
 perform pg_temp.check_reminder(public.provider_visibility_snapshot(employee)#>>'{items,0,approvalKind}'='STALE_SPACE','new active grant restores the action');
 signal:=public.publish_provider_capacity(owner_id,jsonb_build_object('vehicle_id',vehicle,'status','OFF_DUTY'));
 perform pg_temp.check_reminder(public.provider_visibility_snapshot(employee)->'items'='[]','explicit Off Duty stays quiet');
 raise notice 'PASS automatic directory listing, private grants, current authority, stale/missing routes, resolution, consent, inactive email leases';
end $regression$;
rollback;
