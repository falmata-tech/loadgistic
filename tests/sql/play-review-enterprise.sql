-- Prepend scripts/play-review-enterprise.sql and scripts/example-network-trip.sql
-- in the same psql session.
begin isolation level serializable;
-- Only this historical-row fixture needs the existing local admin connection.
-- This does not grant an application actor extra permissions.
do $fixture_authority$
begin
 if current_user<>'supabase_admin' or current_setting('is_superuser')<>'on'
  then raise exception 'LOCAL_SUPABASE_ADMIN_REQUIRED_FOR_LEGACY_PLAY_FIXTURE';end if;
end $fixture_authority$;
select jsonb_build_object('fixtureRole',current_user,'fixtureDatabase',current_database(),'scope','local rollback-only Play fixture') as fixture_authority;
do $test$
declare
 outsider uuid:=gen_random_uuid(); person uuid; independent uuid:=gen_random_uuid(); fleet uuid:=gen_random_uuid(); driver uuid:=gen_random_uuid();
 profile_id uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); broker uuid; enterprise uuid;
 car uuid; lorry uuid; car_report uuid; fleet_report uuid; saved_at timestamptz; bad jsonb; response jsonb;
 roster jsonb; trucks jsonb; normalized jsonb; denied boolean:=false;
 reviewer uuid:=gen_random_uuid();verification jsonb;bad_verification jsonb;
 reviewer_vehicle record; upcoming jsonb; current_report_before jsonb;
begin
 foreach person in array array[independent,fleet,driver,reviewer] loop
  insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
   values(person,'review-'||person||'@example.test',now(),'{}','{}');
  if person=reviewer then update public.profiles set role='ADMIN',active=true where id=person;continue;end if;
  if person=driver then continue;end if;
  update public.profiles set role='DRIVER',active=true,drives_truck=true,first_name='Test' where id=person;
  perform public.accept_content_policy(person,'2026-10-09');
 end loop;
 update public.profiles set role='TRANSPORTER',drives_truck=false where id=fleet;
 insert into public.provider_profiles(id,user_id,business_name,handle,review_workspace,public_visibility)
  values(profile_id,independent,'Test independent','review-'||independent,true,'PRIVATE');
 insert into public.app_review_accounts(user_id,provider_profile_id,expected_role) values(independent,profile_id,'DRIVER');
 insert into public.organizations(id,name,handle,type,public_visibility) values(org,'Test fleet','review-'||org,'TRANSPORT_COMPANY','PRIVATE');
 insert into public.organization_members(user_id,organization_id,membership_role) values(fleet,org,'OWNER');
 perform public.fleet_register_driver(fleet,driver,jsonb_build_object('email','review-'||driver||'@example.test','name','Test driver','phone','+251900000147'));
 perform public.accept_content_policy(driver,'2026-10-09');
 insert into public.app_review_accounts(user_id,organization_id,expected_role) values(fleet,org,'TRANSPORTER'),(driver,org,'DRIVER');
 update public.organizations set review_workspace=true where id=org;
 insert into public.company_pages(organization_id,provider_profile_id,headline,published,directory_listed)
  values(org,null,'Private fleet reviewer profile',true,false),(null,profile_id,'Private independent reviewer profile',true,false);
 broker:=(public.business_workspace_create(independent,jsonb_build_object('name','Test broker','handle','broker-'||independent,'kind','BROKER'))->>'id')::uuid;
 perform public.business_workspace_select(independent,null);
 car:=(public.create_provider_vehicle(independent,jsonb_build_object('make','Test','model','Car','plate','REV-'||left(independent::text,7),'cargo_configuration','Pickup truck','use_basis','OWNED'))->>'id')::uuid;
 lorry:=(public.create_provider_vehicle(fleet,jsonb_build_object('make','Test','model','Truck','plate','REV-'||left(fleet::text,7),'cargo_configuration','Mini Box Truck','use_basis','OWNED'))->>'id')::uuid;
 perform public.update_fleet_driver_access(independent,jsonb_build_object('driver_user_id',independent,'vehicle_id',car,'can_manage_capacity',true,'can_manage_tracking',true));
 perform public.update_fleet_driver_access(fleet,jsonb_build_object('driver_user_id',driver,'vehicle_id',lorry,'can_manage_capacity',true,'can_manage_tracking',true));
 update public.vehicles set publication_status='LIVE' where id in(car,lorry);
 normalized:='{"status":"EMPTY","accepted_loads":"FTL","visibility":"PRIVATE","sharing_mode":"PRIVATE","availability_geometry":"ROUTE","current_route_places":[{"place_ref":"builtin:adama"},{"place_ref":"builtin:addis ababa"}],"location_source":"DEVICE_OBSCURED","approximate_lat":9.03,"approximate_lng":38.74,"location_precision_km":20}';
 car_report:=public.publish_provider_capacity(independent,normalized||jsonb_build_object('vehicle_id',car));
 fleet_report:=public.publish_provider_capacity(driver,normalized||jsonb_build_object('vehicle_id',lorry));
 if not public.provider_vehicle_discovery_allows(lorry) or not public.provider_vehicle_discovery_allows(car)
  or public.public_provider_vehicle_visible(lorry) or public.public_provider_vehicle_visible(car)
  or exists(select 1 from public.example_market_vehicle_ids() e where e.vehicle_id in(car,lorry))
  or exists(select 1 from public.current_provider_vehicle_authority_rows a where a.vehicle_id in(car,lorry))
 then raise exception 'PRIVATE_PLAY_FIXTURE_MUST_STAY_PRIVATE_WITHOUT_AUTHORITY_BADGES';end if;
 update public.app_review_accounts set enabled=false where user_id=driver;
 if public.provider_vehicle_discovery_allows(lorry) then raise exception 'DISABLED_PLAY_DRIVER_RETAINED_REVIEW_ELIGIBILITY';end if;
 update public.app_review_accounts set enabled=true where user_id=driver;
 -- Simulate this exact historical pre-269 row without changing any shared table trigger.
 perform set_config('session_replication_role','replica',true);
 update public.capacities set availability_geometry='RADIUS',current_route_points_json='[]' where id=car_report returning updated_at into saved_at;
 perform set_config('session_replication_role','origin',true);
 roster:=jsonb_build_array(jsonb_build_object('workspace_id',broker,'user_id',independent,'role','OWNER','can_view_capacity',true,'can_view_tracking',true,'selection_id',null));
 trucks:=jsonb_build_array(
  jsonb_build_object('vehicle_id',car,'controller_id',independent,'driver_id',independent,'organization_id',null,'provider_profile_id',profile_id,
   'assignment_id',(select id from public.driver_vehicle_assignments where vehicle_id=car and active),'report_id',car_report,'report_updated_at',saved_at,
   'provider_can_publish',true,'published_pages',1,'status','EMPTY','availability_geometry','RADIUS','stops',0),
  jsonb_build_object('vehicle_id',lorry,'controller_id',fleet,'driver_id',driver,'organization_id',org,'provider_profile_id',null,
   'assignment_id',(select id from public.driver_vehicle_assignments where vehicle_id=lorry and active),'report_id',fleet_report,
   'report_updated_at',(select updated_at from public.capacities where id=fleet_report),
   'provider_can_publish',true,'published_pages',1,'status','EMPTY','availability_geometry','ROUTE','stops',2));
 select jsonb_build_object('reviewerId',reviewer,'documents',jsonb_agg(jsonb_build_object('type',asset.kind,
  'storagePath','supabase://verification/'||o.name,'objectId',o.id,'updatedAt',o.updated_at,'size',(o.metadata->>'size')::bigint,'mimeType',o.metadata->>'mimetype') order by asset.kind)) into verification
 from(values('IDENTITY','verification/example-network/v1/owner-id.jpg'),('BUSINESS_LICENSE','verification/example-network/v1/enterprise-licence.jpg'),('BUSINESS_ADDRESS','verification/example-network/v1/business-location.jpg')) asset(kind,path)
 join storage.objects o on o.bucket_id='verification' and o.name=asset.path;
 if jsonb_array_length(verification->'documents') is distinct from 3 then raise exception 'MANAGED_BUSINESS_JPEG_ASSETS_REQUIRED';end if;
 bad_verification:=jsonb_set(verification,'{reviewerId}',to_jsonb(driver));
 begin perform pg_temp.prepare_play_enterprise(roster,trucks,bad_verification);exception when others then if sqlerrm<>'EXPLICIT_REVIEW_TRUST_ACTOR_REQUIRED' then raise;end if;denied:=true;end;
 if not denied then raise exception 'UNAUTHORIZED_REVIEWER_ACCEPTED';end if;
 denied:=false;bad_verification:=jsonb_set(verification,'{documents,0,objectId}',to_jsonb(gen_random_uuid()));
 begin perform pg_temp.prepare_play_enterprise(roster,trucks,bad_verification);exception when others then if sqlerrm<>'REVIEW_DOCUMENT_OBJECT_CHANGED' then raise;end if;denied:=true;end;
 if not denied then raise exception 'ABSENT_DOCUMENT_OBJECT_ACCEPTED';end if;
 denied:=false;bad:=jsonb_set(trucks,'{1,driver_id}',to_jsonb(independent));
 begin perform pg_temp.prepare_play_enterprise(roster,bad,verification);exception when others then if sqlerrm<>'PRIVATE_REVIEW_TRUCK_AUTHORITY_CHANGED' then raise;end if;denied:=true;end;
 if not denied or exists(select 1 from public.capacities where id=car_report and availability_geometry<>'RADIUS') then raise exception 'CHANGED_BINDINGS_NOT_ROLLED_BACK';end if;
 denied:=false;bad:=jsonb_set(trucks,'{0,report_updated_at}',to_jsonb(saved_at-interval '1 minute'));
 begin perform pg_temp.prepare_play_enterprise(roster,bad,verification);exception when others then if sqlerrm<>'REVIEW_REPORT_CHANGED' then raise;end if;denied:=true;end;
 if not denied then raise exception 'STALE_REPORT_ACCEPTED';end if;
 -- The real legacy review owner has a displayed historical name but no
 -- structured first name. Require the normal self-account command first.
 update public.profiles set first_name=null where id=independent;
 denied:=false;
 begin perform pg_temp.prepare_play_enterprise(roster,trucks,verification);
 exception when others then if sqlerrm<>'REVIEW_ENTERPRISE_OWNER_NAME_REQUIRED' then raise;end if;denied:=true;end;
 if not denied then raise exception 'MISSING_OWNER_IDENTITY_ACCEPTED';end if;
 perform public.update_own_account_details(independent,jsonb_build_object('firstName','Test','lastName','',
  'phone',coalesce((select phone from public.profiles where id=independent),'')));
 if (select first_name from public.profiles where id=independent) is distinct from 'Test'
  then raise exception 'NORMAL_OWNER_NAME_COMMAND_FAILED';end if;
 -- This sealed historical operator script may replay an existing enterprise,
 -- but its retired SHIPPER-creation branch must now fail atomically under 350.
 denied:=false;
 begin perform pg_temp.prepare_play_enterprise(roster,trucks,verification);
 exception when others then if sqlerrm<>'LOGISTICS_PROVIDER_SIGNUP_ONLY' then raise;end if;denied:=true;end;
 if not denied or exists(select 1 from public.business_workspaces where handle='review-enterprise-'||replace(broker::text,'-',''))
  or not exists(select 1 from public.capacities where id=car_report and updated_at=saved_at and availability_geometry='RADIUS')
  then raise exception 'RETIRED_REVIEW_PROVISIONING_NOT_ATOMIC';end if;
 -- Reconstruct only this disposable pre-350 target and its two historical
 -- private grants. The sealed script itself and production signup stay unchanged.
 enterprise:=(public.business_workspace_create(independent,jsonb_build_object('kind','BROKER',
  'name','Private review Enterprise','handle','review-enterprise-'||replace(broker::text,'-','')))->>'id')::uuid;
 update public.business_workspaces b set kind='SHIPPER'
  where b.id=enterprise and b.kind='BROKER' and b.handle='review-enterprise-'||replace(broker::text,'-','')
   and public.business_workspace_permission(independent,b.id,'OWNER');
 if not found then raise exception 'EXACT_HISTORICAL_REVIEW_TARGET_REQUIRED';end if;
 insert into public.business_capacity_grants(vehicle_id,workspace_id,created_by)
  values(car,enterprise,independent),(lorry,enterprise,fleet);
 perform public.business_workspace_select(independent,null);
 response:=pg_temp.prepare_play_enterprise(roster,trucks,verification);enterprise:=(response->>'workspace_id')::uuid;
 if response is distinct from pg_temp.prepare_play_enterprise(roster,trucks,verification) then raise exception 'REPLAY_CHANGED_GRANTS';end if;
 if not public.business_network_active(enterprise) or public.business_network_active(broker)
  or (select count(*) from public.verification_requests where subject_type='BUSINESS_WORKSPACE' and subject_id=enterprise and status='APPROVED')<>3 then raise exception 'REVIEW_DOCUMENT_GATE_CHANGED';end if;
 if exists(select 1 from public.business_workspace_selections where actor_user_id=independent)
  or public.business_network_active(broker) or public.business_network_licence_current(broker)
  or public.directory_account_visible('BUSINESS',enterprise)
  or public.business_workspace_permission(driver,enterprise,'CAPACITY')
  or not exists(select 1 from public.capacities where id=car_report and updated_at=saved_at and availability_geometry='ROUTE')
  or exists(select 1 from public.business_workspace_invitations where workspace_id=enterprise) then raise exception 'REVIEW_SCOPE_OR_HISTORY_CHANGED';end if;
 -- Real hosted reviewers have already received a newer three-stop current
 -- route. The setup must preserve that normal command's complete saved report.
 car_report:=public.publish_provider_capacity(independent,normalized||jsonb_build_object('vehicle_id',car,
  'current_route_places','[{"place_ref":"builtin:addis ababa"},{"place_ref":"builtin:bishoftu"},{"place_ref":"builtin:adama"}]'::jsonb));
 select updated_at,to_jsonb(c) into saved_at,current_report_before from public.capacities c where id=car_report;
 trucks:=jsonb_set(jsonb_set(jsonb_set(jsonb_set(trucks,'{0,report_id}',to_jsonb(car_report)),
  '{0,report_updated_at}',to_jsonb(saved_at)),'{0,availability_geometry}','"ROUTE"'),'{0,stops}','3');
 foreach bad in array array[jsonb_set(trucks,'{0,stops}','2'),jsonb_set(trucks,'{0,stops}','null')] loop
  denied:=false;
  begin perform pg_temp.prepare_play_enterprise(roster,bad,verification);
  exception when others then if sqlerrm<>'REVIEW_FLEET_ROUTE_CHANGED' then raise;end if;denied:=true;end;
  if not denied then raise exception 'CHANGED_CURRENT_STOP_COUNT_ACCEPTED';end if;
 end loop;
 if response is distinct from pg_temp.prepare_play_enterprise(roster,trucks,verification)
  or current_report_before is distinct from(select to_jsonb(c) from public.capacities c where id=car_report)
  or (select count(*) from public.verification_requests where subject_type='BUSINESS_WORKSPACE' and subject_id=enterprise)<>3
  then raise exception 'CURRENT_INDEPENDENT_ROUTE_OR_REPLAY_CHANGED';end if;
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values(outsider,'ordinary-'||outsider||'@example.test',now(),'{}');
 update public.profiles set role='SHIPPER',active=true where id=outsider;
 denied:=false;
 begin perform 1 from public.business_capacity_filtered_page(outsider,enterprise);
 exception when others then if sqlerrm<>'BUSINESS_FORBIDDEN' then raise;end if;denied:=true;end;
 if not denied then raise exception 'ORDINARY_OWNER_READ_REVIEW_ENTERPRISE';end if;
 perform public.business_workspace_select(independent,enterprise);
 if (public.business_workspace_context(independent)->>'selectedWorkspaceId')::uuid is distinct from enterprise or (select count(*) from public.business_capacity_filtered_page(independent,enterprise))<>2 then raise exception 'REVIEW_SWITCHER_OR_COUNT_WRONG';end if;
 for reviewer_vehicle in select * from jsonb_to_recordset(trucks) as r(vehicle_id uuid,controller_id uuid,driver_id uuid,
  organization_id uuid,provider_profile_id uuid,assignment_id uuid,report_id uuid)
 loop
  upcoming:=pg_temp.write_example_network_trip(jsonb_build_object(
   'vehicle',case when reviewer_vehicle.organization_id is null then 'review-independent' else 'review-fleet' end,
   'preview',false,'ids',jsonb_build_object(
    'vehicle',reviewer_vehicle.vehicle_id,'organization',reviewer_vehicle.organization_id,
    'profile',reviewer_vehicle.provider_profile_id,'owner',reviewer_vehicle.controller_id,'driver',reviewer_vehicle.driver_id),
   'plans','[{"stops":["builtin:addis ababa","builtin:sebeta"],"day":2,"reserved":30,"inquiries":true}]'::jsonb
  ),current_date,reviewer_vehicle.assignment_id,reviewer_vehicle.report_id);
  if jsonb_array_length(upcoming->'legs')<>1 or exists(select 1 from public.example_capacity_route_previews s
   where s.vehicle_id=reviewer_vehicle.vehicle_id) then raise exception 'REVIEW_UPCOMING_ROUTE_BOUNDARY';end if;
 end loop;
 if (select count(*) from public.business_capacity_filtered_page(independent,enterprise) c
  where jsonb_array_length(c.payload->'planned_legs')=1)<>2 then raise exception 'PRIVATE_REVIEW_UPCOMING_PROJECTION';end if;
 raise notice 'PASS: two private reviewer grants each expose one upcoming route with no public preview';
 -- A legacy review workspace can keep its identity and exact grants when the
 -- workspace becomes a Logistics provider. Its licence needs the new context.
 roster:=(select jsonb_agg(to_jsonb(g) order by g.id) from public.business_capacity_grants g where g.workspace_id=enterprise);
 update public.business_workspaces w set kind='BROKER',version=w.version+1 where w.id=enterprise;
 insert into loadgistic_identity.logistics_provider_registrations(workspace_id) values(enterprise);
 if public.business_network_active(enterprise) then raise exception 'PRIVATE_REVIEW_REUSED_LEGACY_LICENCE';end if;
 normalized:=(select value from jsonb_array_elements(verification->'documents') where value->>'type'='BUSINESS_LICENSE');
 person:=public.submit_managed_verification(independent,jsonb_build_object(
  'subject_type','BUSINESS_WORKSPACE','subject_id',enterprise,'verification_type','BUSINESS_LICENSE',
  'document_name','Fictional Logistics review fixture','storage_path',normalized->>'storagePath',
  'original_name','synthetic-logistics-review.jpg','mime_type','image/jpeg','expires_on',current_date+30));
 perform public.review_managed_verification(reviewer,person,'APPROVED','Fictional local reviewer licence evidence.');
 if not public.business_logistics_provider_registration(enterprise) or not public.business_network_active(enterprise)
  or public.directory_account_visible('BUSINESS',enterprise)
  or (select count(*) from public.business_capacity_filtered_page(independent,enterprise))<>2
  or (select jsonb_agg(to_jsonb(g) order by g.id) from public.business_capacity_grants g where g.workspace_id=enterprise) is distinct from roster
 then raise exception 'PRIVATE_REVIEW_LOGISTICS_CONTINUITY_CHANGED';end if;
 raise notice 'PASS: Logistics review context changes while private capacity grants remain intact';
end $test$;
rollback;
