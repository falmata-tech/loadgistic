-- Prepend scripts/play-review-enterprise.sql in the same psql session.
begin isolation level serializable;
do $test$
declare
 outsider uuid:=gen_random_uuid(); person uuid; independent uuid:=gen_random_uuid(); fleet uuid:=gen_random_uuid(); driver uuid:=gen_random_uuid();
 profile_id uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); broker uuid; enterprise uuid;
 car uuid; lorry uuid; car_report uuid; fleet_report uuid; saved_at timestamptz; bad jsonb; response jsonb;
 roster jsonb; trucks jsonb; normalized jsonb; denied boolean:=false;
begin
 foreach person in array array[independent,fleet,driver] loop
  insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
   values(person,'review-'||person||'@example.test',now(),'{}','{}');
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
 bad:=jsonb_set(trucks,'{1,driver_id}',to_jsonb(independent));
 begin perform pg_temp.prepare_play_enterprise(roster,bad);exception when others then if sqlerrm<>'PRIVATE_REVIEW_TRUCK_AUTHORITY_CHANGED' then raise;end if;denied:=true;end;
 if not denied or exists(select 1 from public.capacities where id=car_report and availability_geometry<>'RADIUS') then raise exception 'CHANGED_BINDINGS_NOT_ROLLED_BACK';end if;
 denied:=false;bad:=jsonb_set(trucks,'{0,report_updated_at}',to_jsonb(saved_at-interval '1 minute'));
 begin perform pg_temp.prepare_play_enterprise(roster,bad);exception when others then if sqlerrm<>'REVIEW_REPORT_CHANGED' then raise;end if;denied:=true;end;
 if not denied then raise exception 'STALE_REPORT_ACCEPTED';end if;
 response:=pg_temp.prepare_play_enterprise(roster,trucks);enterprise:=(response->>'workspace_id')::uuid;
 if response is distinct from pg_temp.prepare_play_enterprise(roster,trucks) then raise exception 'REPLAY_CHANGED_GRANTS';end if;
 if exists(select 1 from public.business_workspace_selections where actor_user_id=independent)
  or public.business_network_active(broker) or public.business_network_licence_current(broker)
  or public.directory_account_visible('BUSINESS',enterprise)
  or public.business_workspace_permission(driver,enterprise,'CAPACITY')
  or not exists(select 1 from public.capacities where id=car_report and updated_at=saved_at and availability_geometry='ROUTE')
  or exists(select 1 from public.business_workspace_invitations where workspace_id=enterprise) then raise exception 'REVIEW_SCOPE_OR_HISTORY_CHANGED';end if;
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values(outsider,'ordinary-'||outsider||'@example.test',now(),'{}');
 update public.profiles set role='SHIPPER',active=true where id=outsider;
 denied:=false;
 begin perform 1 from public.business_capacity_filtered_page(outsider,enterprise);
 exception when others then if sqlerrm<>'BUSINESS_FORBIDDEN' then raise;end if;denied:=true;end;
 if not denied then raise exception 'ORDINARY_OWNER_READ_REVIEW_ENTERPRISE';end if;
 perform public.business_workspace_select(independent,enterprise);
 if (public.business_workspace_context(independent)->>'selectedWorkspaceId')::uuid is distinct from enterprise or (select count(*) from public.business_capacity_filtered_page(independent,enterprise))<>2 then raise exception 'REVIEW_SWITCHER_OR_COUNT_WRONG';end if;
 raise notice 'Private Enterprise and two exact grant readbacks, historical route repair, replay, selection and mismatched binding rollback passed';
end $test$;
rollback;
