-- FEAT-CON-001 / FEAT-ENT-001. Test the service RPCs, including direct calls
-- to forbidden actions that a correctly gated client never offers.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.assert_dispatch(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is not true then raise exception '411: %',reason;end if;end $$;
create function pg_temp.dispatch_denied(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
 raise exception '411: expected denial %',expected;
end $$;

do $test$
#variable_conflict use_variable
declare
 admin_actor uuid;driver uuid:=gen_random_uuid();buyer uuid:=gen_random_uuid();second_buyer uuid:=gen_random_uuid();
 staff uuid:=gen_random_uuid();manager uuid:=gen_random_uuid();viewer uuid:=gen_random_uuid();
 provider uuid:=gen_random_uuid();person uuid;vehicle uuid;workspace uuid;other_team uuid;customer uuid;team uuid;work jsonb;
 workspace_version bigint;authority_source uuid;
 signal_command jsonb;signal_id uuid;signal_row jsonb;signal_fields jsonb;invalid jsonb;depot_group uuid;
 result jsonb;g uuid;second uuid;membership uuid;partner uuid;role_name text;group_filter jsonb;
begin
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.assert_dispatch(not has_table_privilege(role_name,'loadgistic_tracking.capacity_operations','SELECT,INSERT,UPDATE,DELETE')
   and not has_function_privilege(role_name,'loadgistic_tracking.report_operations(uuid)','EXECUTE'),'Readiness is private to the existing projections');
  perform pg_temp.assert_dispatch(not has_table_privilege(role_name,'loadgistic_tracking.dispatch_groups','SELECT,INSERT,UPDATE,DELETE')
   and not has_table_privilege(role_name,'loadgistic_tracking.dispatch_group_members','SELECT,INSERT,UPDATE,DELETE')
   and not has_function_privilege(role_name,'loadgistic_tracking.write_dispatch_group(uuid,uuid,jsonb)','EXECUTE')
   and not has_function_privilege(role_name,'loadgistic_tracking.visible_dispatch_members(uuid,uuid,text)','EXECUTE')
   and has_function_privilege(role_name,'public.dispatch_transporter_search(text,jsonb,integer,uuid,uuid)','EXECUTE')=(role_name='service_role')
   and has_function_privilege(role_name,'public.business_dispatch_groups(uuid,uuid,jsonb)','EXECUTE')=(role_name='service_role'),'RPC grants');
 end loop;
 select id into strict admin_actor from profiles where role='ADMIN' and active order by id limit 1;
 foreach person in array array[driver,buyer,second_buyer,staff,manager,viewer] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(person,person||'@example.invalid',now(),now());
 end loop;
 update profiles set role='DRIVER',active=true,drives_truck=true where id=driver;
 update profiles set role='SHIPPER',active=true where id in(buyer,second_buyer,staff,manager,viewer);
 perform public.business_workspace_create(second_buyer,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(second_buyer::text,12)));
 insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,driver,'Synthetic dispatch provider','dispatch411-'||driver,'OWNER_OPERATOR');
 foreach person in array array[driver,buyer,second_buyer,staff,manager,viewer] loop perform accept_content_policy(person,'2026-10-09'); end loop;
 vehicle:=(create_provider_vehicle(driver,'{"make":"Test","model":"Van","plate":"DISPATCH-411","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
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
 select workspace_id into strict other_team from business_workspace_members where user_id=second_buyer and active;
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

 end loop;
 result:=request_account_connection(second_buyer,'PROVIDER_PROFILE',provider);
 perform decide_account_connection(driver,(result->>'id')::uuid,'ACCEPT');
 perform grant_account_capacity_access(driver,(result->>'id')::uuid,vehicle);
 result:=business_dispatch_groups(second_buyer,other_team,jsonb_build_object('action','CREATE','name','Private group',
   'operation','TERMINAL','withOperation',true,'vehicleIds',jsonb_build_array(vehicle)));
 perform pg_temp.assert_dispatch(result#>>'{groups,0,operation}'='TERMINAL','Second team can organize its share');
 depot_group:=(result#>>'{groups,0,id}')::uuid;
 result:=request_account_connection(buyer,'PROVIDER_PROFILE',provider);
 perform decide_account_connection(driver,(result->>'id')::uuid,'ACCEPT');
 partner:=(result->>'id')::uuid;
 perform grant_account_capacity_access(driver,partner,vehicle);
 select id into strict membership from account_capacity_grants where vehicle_id=vehicle and connection_id=partner and revoked_at is null;
 signal_command:=jsonb_build_object('vehicle_id',vehicle,'status','EMPTY','visibility','PRIVATE','sharing_mode','PRIVATE','availability_geometry','ROUTE','accepted_loads','FTL',
   'current_route_places',jsonb_build_array(jsonb_build_object('place_ref','builtin:addis ababa'),jsonb_build_object('place_ref','builtin:adama')),
   'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20);
 signal_id:=publish_provider_capacity(driver,signal_command||'{"pickup_slots":0,"depot_stage":"WAITING"}');
 select payload into strict signal_row from business_capacity_filtered_page(buyer,workspace) where payload->>'vehicle_id'=vehicle::text;
 signal_fields:=jsonb_build_object('pickup_slots',0,'depot_stage','WAITING','operations_until',signal_row->'operations_until');
 perform pg_temp.assert_dispatch(signal_row@>signal_fields and not signal_row?'dispatch_operation'
   and (signal_row->>'operations_until')::timestamptz=(signal_row->>'updated_at')::timestamptz+interval '2 hours'
   and provider_capacity_workspace(driver)#>'{capacities,0}' @> signal_fields
   and dispatch_vehicle_work(buyer,workspace,vehicle)->'signals'=signal_fields
   and dispatch_vehicle_work_page(buyer,workspace,vehicle,1)->'signals'=signal_fields,
   'Owner, authorized team, and assignment have the same current report including explicit zero');
 perform pg_temp.assert_dispatch(exists(select from business_capacity_filtered_page(second_buyer,other_team,null,null,12,jsonb_build_object('dispatch_group',depot_group))
      where payload->>'dispatch_operation'='TERMINAL' and payload@>signal_fields)
   and not exists(select from business_capacity_filtered_page(buyer,workspace,null,null,12,jsonb_build_object('dispatch_group',depot_group))),
   'Each team gets only its actual selected group');
 foreach invalid in array array['{"pickup_slots":-1}'::jsonb,'{"pickup_slots":51}','{"pickup_slots":2.5}','{"pickup_slots":"2"}',
    '{"pickup_slots":null}','{"depot_stage":false}','{"depot_stage":"Maybe"}','{"operations_until":"2030-01-01"}',
    '{"status":"FULL","pickup_slots":1}','{"status":"OFF_DUTY","depot_stage":"DEPARTED"}'] loop
  perform pg_temp.dispatch_denied(format('select publish_provider_capacity(%L,%L)',driver,signal_command||invalid),'INVALID_CAPACITY_INPUT');
 end loop;
 perform pg_temp.assert_dispatch(provider_capacity_workspace(driver)#>>'{capacities,0,id}'=signal_id::text,'Invalid readiness does not save a partial report');

 foreach person in array array[manager,staff,viewer] loop
  select version into workspace_version from business_workspaces where id=workspace;
  result:=business_workspace_command(buyer,workspace,jsonb_build_object('action','INVITE','expectedVersion',workspace_version,
   'email',person||'@example.invalid','role',case when person=manager then 'ADMIN' else 'STAFF' end,
   'capacity',person<>viewer,'tracking',true));
  perform business_workspace_accept_invitation(person,(result->>'invitationId')::uuid);
 end loop;

 result:=business_dispatch_groups(buyer,workspace,'{"action":"LIST"}');
 perform pg_temp.assert_dispatch(result->>'canManage'='true' and result#>>'{vehicles,0,id}'=vehicle::text
   and jsonb_array_length(result->'groups')=0,'Active grant is visible');
 foreach person in array array[viewer,second_buyer,driver] loop
  perform pg_temp.dispatch_denied(format('select business_dispatch_groups(%L,%L,%L)',person,workspace,'{"action":"LIST"}'),'BUSINESS_FORBIDDEN');
 end loop;
 perform pg_temp.dispatch_denied(format('select business_dispatch_groups(%L,%L,%L)',staff,workspace,
   '{"action":"CREATE","name":"Lanes","vehicleIds":[]}'),'BUSINESS_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select business_dispatch_groups(%L,%L,%L)',buyer,workspace,
   jsonb_build_object('action','CREATE','name','Wrong vehicle','vehicleIds',jsonb_build_array(gen_random_uuid()))),'DISPATCH_GROUP_CONFLICT');
 perform pg_temp.dispatch_denied(format('select business_dispatch_groups(%L,%L,%L)',buyer,workspace,
   jsonb_build_object('action','CREATE','name','Duplicate','vehicleIds',jsonb_build_array(vehicle,vehicle))),'INVALID_BUSINESS_INPUT');
 result:=business_dispatch_groups(manager,workspace,jsonb_build_object('action','CREATE','name','Addis','vehicleIds',jsonb_build_array(vehicle)));
 g:=(result#>>'{groups,0,id}')::uuid;
 perform pg_temp.assert_dispatch(not ((result#>'{groups,0}')?'operation') and
  business_dispatch_groups(staff,workspace,'{"action":"LIST","withOperation":true}')#>>'{groups,0,operation}'='GENERAL',
  'A previous client can create a general group and gets the original strict shape');
 perform pg_temp.dispatch_denied(format('select business_dispatch_groups(%L,%L,%L)',buyer,workspace,
   '{"action":"LIST","withOperation":"true"}'),'INVALID_BUSINESS_INPUT');
 perform pg_temp.dispatch_denied(format('select business_dispatch_groups(%L,%L,%L)',buyer,workspace,
   '{"action":"CREATE","operation":"UNKNOWN","name":"Invalid","vehicleIds":[]}'),'INVALID_BUSINESS_INPUT');
 perform pg_temp.dispatch_denied(format('select business_dispatch_groups(%L,%L,%L)',buyer,workspace,
   jsonb_build_object('action','RENAME','groupId',g,'revision',1,'name','Unexpected','operation',null)),'INVALID_BUSINESS_INPUT');
 perform pg_temp.dispatch_denied(format('select business_dispatch_groups(%L,%L,%L)',buyer,workspace,
   jsonb_build_object('action','DELETE','groupId',g,'revision',1,'operation','LOCAL')),'INVALID_BUSINESS_INPUT');
 work:=dispatch_vehicle_work(buyer,workspace,vehicle);
 perform pg_temp.assert_dispatch(work->'groups'=jsonb_build_array(jsonb_build_object('id',g,'operation','GENERAL')),
   'Assignment preview omits group names, rosters and other teams sharing this vehicle');
 perform pg_temp.assert_dispatch(result#>>'{groups,0,vehicleIds,0}'=vehicle::text and result#>>'{groups,0,revision}'='1','Admin group');
 result:=business_dispatch_groups(staff,workspace,'{"action":"LIST","page":2,"q":"elsewhere"}');
 perform pg_temp.assert_dispatch(result->>'canManage'='false' and result#>>'{groups,0,id}'=g::text
   and result#>>'{vehicles,0,id}'=vehicle::text,'Capacity staff see members even outside the search page');
 perform pg_temp.assert_dispatch(exists(select from business_capacity_filtered_page(staff,workspace,null,null,12,
   jsonb_build_object('dispatch_group',g)) where payload->>'vehicle_id'=vehicle::text and payload->>'dispatch_operation'='GENERAL'
      and payload@>signal_fields),'Selected before map paging');
 perform pg_temp.assert_dispatch(not exists(select from business_capacity_filtered_page(staff,workspace,null,null,12,
   jsonb_build_object('dispatch_group',gen_random_uuid()))),'Missing group cannot broaden results');
 group_filter:=jsonb_build_object('dispatch_group',g,'q','dispatch411-'||driver);
 work:=dispatch_transporter_search('GROUP',group_filter,1,staff,workspace);
 perform pg_temp.assert_dispatch(work#>>'{items,0,handle}'='dispatch411-'||driver
   and work#>>'{items,0,matching_trucks}'='1' and work->>'total'='1'
   and not (work#>'{items,0}' ?| array['vehicle_id','location_lat','current_route_origin','contact_phone'])
   and work=business_capacity_search_v2(staff,workspace,'dispatch411-'||driver,1),
   'Selected group search matches approved profiles and preserves the previous projection');
 perform pg_temp.assert_dispatch(dispatch_transporter_search('GROUP',group_filter,2,staff,workspace)->'items'='[]'
   and dispatch_transporter_search('GROUP',group_filter,1,second_buyer,other_team)->>'total'='0'
   and dispatch_transporter_search('DEMO',group_filter-'dispatch_group',1)->>'total'='0',
   'Pagination, another team with a share of this vehicle and guest rosters remain separate');
 perform pg_temp.dispatch_denied(format('select dispatch_transporter_search(''GROUP'',%L,1,%L,%L)',group_filter,viewer,workspace),'BUSINESS_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select dispatch_transporter_search(''GROUP'',%L,1,%L,%L)',group_filter,staff,other_team),'BUSINESS_FORBIDDEN');
 perform pg_temp.dispatch_denied(format('select dispatch_transporter_search(''GROUP'',''{}'',1,%L,%L)',staff,workspace),'INVALID_BUSINESS_INPUT');
 perform pg_temp.dispatch_denied(format('select dispatch_transporter_search(''DEMO'',%L,1)',group_filter),'INVALID_SEARCH');
 perform broker_lane_command(staff,workspace,jsonb_build_object('action','SAVE','name','Morning','privateMarket',true,
   'filters',jsonb_build_object('dispatchGroup',g)));
 perform pg_temp.dispatch_denied(format('select broker_lane_command(%L,%L,%L)',staff,workspace,
   jsonb_build_object('action','SAVE','name','Morning','privateMarket',true,'filters',jsonb_build_object('dispatchGroup',gen_random_uuid()))),'INVALID_BUSINESS_INPUT');

 result:=business_dispatch_groups(manager,workspace,jsonb_build_object('action','RENAME','groupId',g,'revision',1,'name','Bole','operation','LOCAL','withOperation',true));
 perform pg_temp.assert_dispatch(result#>>'{groups,0,operation}'='LOCAL','Manager edits operation and name at one revision');
 perform pg_temp.dispatch_denied(format('select business_dispatch_groups(%L,%L,%L)',buyer,workspace,
   jsonb_build_object('action','DELETE','groupId',g,'revision',1)),'DISPATCH_GROUP_CONFLICT');
 perform pg_temp.dispatch_denied(format('select business_dispatch_groups(%L,%L,%L)',buyer,workspace,
   '{"action":"CREATE","name":"BOLE","vehicleIds":[]}'),'DISPATCH_GROUP_CONFLICT');
 result:=business_dispatch_groups(buyer,workspace,jsonb_build_object('action','REMOVE','groupId',g,'revision',2,'vehicleId',vehicle));
 perform pg_temp.assert_dispatch(result#>'{groups,0,vehicleIds}'='[]'::jsonb
   and not exists(select from business_capacity_filtered_page(buyer,workspace,null,null,12,jsonb_build_object('dispatch_group',g)))
   and exists(select from business_capacity_filtered_page(buyer,workspace)),'Empty group does not affect ordinary access');
 perform pg_temp.assert_dispatch(dispatch_vehicle_work(buyer,workspace,vehicle)->'groups'='[]'::jsonb,'Removed group no longer suggested');
 perform pg_temp.assert_dispatch(dispatch_transporter_search('GROUP',group_filter,1,staff,workspace)->>'total'='0'
   and business_capacity_search_v2(staff,workspace,'dispatch411-'||driver,1)->>'total'='1',
   'Group removal immediately narrows group search without changing full team search');
 result:=business_dispatch_groups(buyer,workspace,jsonb_build_object('action','ADD','groupId',g,'revision',3,'vehicleId',vehicle));
 result:=business_dispatch_groups(buyer,workspace,jsonb_build_object('action','CREATE','name','Road','operation','FULL','vehicleIds',jsonb_build_array(vehicle)));
 second:=(result#>>'{groups,1,id}')::uuid;
 perform pg_temp.assert_dispatch(result#>>'{groups,1,vehicleIds,0}'=vehicle::text and result#>>'{groups,0,vehicleIds,0}'=vehicle::text,'Overlapping groups');
 perform pg_temp.assert_dispatch(not ((result#>'{groups,1}')?'operation'),'Opt-in required even on create with an operation');
 result:=business_dispatch_groups(buyer,workspace,jsonb_build_object('action','RENAME','groupId',second,
   'revision',1,'name','Road 2','withOperation',true));
 perform pg_temp.assert_dispatch(result#>>'{groups,1,operation}'='FULL','Old rename preserves operation');
 result:=business_dispatch_groups(manager,workspace,jsonb_build_object('action','RENAME','groupId',second,
   'revision',2,'name','Road 2','operation','SHARED','withOperation',false));
 perform pg_temp.assert_dispatch(not ((result#>'{groups,1}')?'operation'),'Explicit opt-out retains original response');
 work:=dispatch_vehicle_work(buyer,workspace,vehicle);
 perform pg_temp.assert_dispatch(jsonb_array_length(work->'groups')=2 and work->'groups' @> jsonb_build_array(
    jsonb_build_object('id',g,'operation','LOCAL'),jsonb_build_object('id',second,'operation','SHARED')),
   'Only current memberships from this workspace, including overlapping groups');
 perform pg_temp.assert_dispatch(exists(select from business_capacity_filtered_page(staff,workspace,null,null,12,jsonb_build_object('dispatch_group',g))
      where payload->>'dispatch_operation'='LOCAL' and payload@>signal_fields)
   and exists(select from business_capacity_filtered_page(staff,workspace,null,null,12,jsonb_build_object('dispatch_group',second))
      where payload->>'dispatch_operation'='SHARED' and payload@>signal_fields),
   'One vehicle can be in two groups with different operations and the same reading');
 update loadgistic_tracking.capacity_operations set operations_until=now()-interval '1 hour' where capacity_id=signal_id;
 perform pg_temp.assert_dispatch(not (provider_capacity_workspace(driver)#>'{capacities,0}')?'pickup_slots'
   and not (dispatch_vehicle_work(buyer,workspace,vehicle)?'signals')
   and exists(select from business_capacity_filtered_page(staff,workspace) where not payload ?| array['operations_until','pickup_slots','depot_stage']),
   'Expired readings never accompany a still-visible current report');
 signal_id:=publish_provider_capacity(driver,signal_command||'{"pickup_slots":50}');
 work:=dispatch_vehicle_work(buyer,workspace,vehicle);
 perform pg_temp.assert_dispatch(work#>>'{signals,pickup_slots}'='50' and not ((work->'signals')?'depot_stage'),'Independent slots');
 signal_id:=publish_provider_capacity(driver,signal_command);
 perform pg_temp.assert_dispatch(not dispatch_vehicle_work(buyer,workspace,vehicle)?'signals','No carryover on the next report');
 signal_id:=publish_provider_capacity(driver,signal_command||'{"depot_stage":"TO_DEPOT"}');
 perform pg_temp.assert_dispatch(dispatch_vehicle_work(buyer,workspace,vehicle)#>>'{signals,depot_stage}'='TO_DEPOT',
  'Depot stage without a slot count');
 perform business_dispatch_groups(manager,workspace,jsonb_build_object('action','DELETE','groupId',second,'revision',3));
 perform pg_temp.assert_dispatch(public.account_capacity_grant_valid(membership),'Deleting a group does not change sharing');

 update account_capacity_grants set revoked_at=clock_timestamp() where id=membership;
 perform pg_temp.assert_dispatch(not exists(select from business_capacity_filtered_page(buyer,workspace))
   and dispatch_vehicle_work(second_buyer,other_team,vehicle)#>>'{signals,depot_stage}'='TO_DEPOT',
   'Withdrawing one grant stops that team without changing another');
 perform pg_temp.assert_dispatch(dispatch_transporter_search('GROUP',group_filter,1,staff,workspace)->>'total'='0',
   'A withdrawn share disappears from group search');
 result:=business_dispatch_groups(staff,workspace,'{"action":"LIST"}');
 perform pg_temp.assert_dispatch(result#>'{groups,0,vehicleIds}'='[]'::jsonb and result#>>'{groups,0,revision}'='5'
   and result->'vehicles'='[]'::jsonb,'Grant removal invalidates member and pending edits');
 perform pg_temp.dispatch_denied(format('select dispatch_vehicle_work(%L,%L,%L)',buyer,workspace,vehicle),'NOT_FOUND');
 perform grant_account_capacity_access(driver,partner,vehicle);
 perform pg_temp.assert_dispatch(dispatch_transporter_search('GROUP',group_filter,1,staff,workspace)->>'total'='0',
   'A new grant does not silently restore prior group search results');
 perform pg_temp.assert_dispatch(dispatch_vehicle_work(buyer,workspace,vehicle)->'groups'='[]'::jsonb,
   'Regrant does not restore access to an earlier group');
 result:=business_dispatch_groups(buyer,workspace,'{"action":"LIST"}');
 perform pg_temp.assert_dispatch(result#>'{groups,0,vehicleIds}'='[]'::jsonb and result#>>'{vehicles,0,id}'=vehicle::text,
   'Regrant never auto-enrolls in old groups');
 perform business_dispatch_groups(buyer,workspace,jsonb_build_object('action','ADD','groupId',g,'revision',5,'vehicleId',vehicle));
 perform decide_account_connection(driver,partner,'REVOKE');
 perform pg_temp.assert_dispatch(not exists(select from loadgistic_tracking.dispatch_group_members where group_id=g),'Disconnect removes membership');
 update driver_vehicle_assignments set active=false where vehicle_id=vehicle and driver_user_id=driver;
 update driver_vehicle_assignments set active=true where vehicle_id=vehicle and driver_user_id=driver;
 perform pg_temp.assert_dispatch(not (provider_capacity_workspace(driver)#>'{capacities,0}')?'operations_until'
   and not dispatch_vehicle_work(second_buyer,other_team,vehicle)?'signals','A returning driver must report fresh readings');
end $test$;
rollback;
