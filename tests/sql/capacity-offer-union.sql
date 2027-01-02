-- FEAT-CAP-001 / FEAT-GEO-001: one vehicle, complete current/Preferred offers,
-- Preferred areas and retired Planned areas, older private visibility and unchanged tenant scope.
begin;
set local statement_timeout='30s';
do $offers$
declare
  current_route jsonb:='[{"lat":9.006,"lng":38.732},{"lat":8.517,"lng":39.261}]';
  addis_area jsonb:='[{"lat":9.060,"lng":38.500},{"lat":8.919,"lng":38.600},{"lat":8.750,"lng":38.990},{"lat":9.180,"lng":38.750}]';
  eastern_area jsonb:='[{"lat":9.10,"lng":41.80},{"lat":9.10,"lng":42.90},{"lat":9.60,"lng":42.90},{"lat":9.60,"lng":41.80}]';
  item jsonb;query jsonb;
begin
  item:=jsonb_build_object('recurring_corridors','[
   {"geometry":"ROUTE","route_points":[{"lat":9,"lng":38},{"lat":9,"lng":39}]},
   {"geometry":"ROUTE","route_points":[{"lat":9,"lng":42},{"lat":9,"lng":43}]}
  ]'::jsonb);
  query:='{"route_scope":"PREFERRED","geometry":"ROUTE","origin_lat":9,"origin_lng":38.5,
   "destination_lat":9,"destination_lng":42.5,"origin_radius_km":5,"destination_radius_km":5}';
  if public.private_preferred_coverage_matches(item,query)<>'[]' then raise exception 'SPLIT_PREFERRED_OFFERS_MATCHED';end if;
  if jsonb_array_length(public.private_preferred_coverage_matches(item,query||'{"destination_lng":38.6}'))<>1
   then raise exception 'PREFERRED_NESTED_SEGMENT_NOT_FOUND';end if;
  if exists(select from unnest(array['anon','authenticated','service_role']) caller
   where has_function_privilege(caller,'public.private_preferred_coverage_matches(jsonb,jsonb)','execute'))
   then raise exception 'PREFERRED_INTERNAL_MATCHER_EXPOSED';end if;
  item:=jsonb_build_object('status','PARTIAL','availability_geometry','RADIUS',
    'capacity_area_boundary',addis_area,'current_route_points','[]'::jsonb,
    'recurring_corridors',jsonb_build_array(jsonb_build_object('geometry','ROUTE','route_points',current_route)),
    'updated_at',now(),'accepts_full_load',false,'accepts_partial_load',true);
  query:='{"origin_lat":9.006,"origin_lng":38.732,"destination_lat":8.919,"destination_lng":38.600,"origin_radius_km":5,"destination_radius_km":5}';
  if public.capacity_payload_matches(item,query) then raise exception 'RETIRED_PLANNED_AREA_MATCHED';end if;
  if public.capacity_payload_matches(item,query||'{"geometry":"RADIUS"}') then raise exception 'RETIRED_AREA_GEOMETRY_MATCHED';end if;
  if public.capacity_payload_matches(item,query||'{"load_type":"FTL"}') then raise exception 'FULL_LOAD_FILTER_BYPASSED';end if;
  item:=item||jsonb_build_object('availability_geometry','ROUTE','current_route_points',current_route,
    'capacity_area_boundary','[]'::jsonb,'recurring_corridors',jsonb_build_array(jsonb_build_object('geometry','RADIUS','area_boundary',eastern_area)));
  query:='{"origin_lat":9.35,"origin_lng":42.10,"destination_lat":9.35,"destination_lng":42.80,"origin_radius_km":5,"destination_radius_km":5}';
  if public.capacity_payload_matches(item,query) then raise exception 'PARTIAL_PREFERRED_AREA_MATCHED';end if;
  if public.capacity_payload_matches(item,'{"origin_lat":9.006,"origin_lng":38.732,"destination_lat":9.35,"destination_lng":42.8,"origin_radius_km":5,"destination_radius_km":5}') then
    raise exception 'SPLIT_CURRENT_PREFERRED_ENDPOINTS_MATCHED';end if;
  if not public.capacity_payload_matches(item,'{"area_lat":9.006,"area_lng":38.732,"area_radius_km":5}')
    then raise exception 'CURRENT_ROUTE_ENDPOINT_AREA_QUERY_MISSING';end if;
  if public.capacity_payload_matches(item,'{"area_lat":9.006,"area_lng":38.732,"area_radius_km":5,"geometry":"RADIUS"}')
    then raise exception 'EXPLICIT_AREA_GEOMETRY_BYPASSED';end if;
  item:=item||jsonb_build_object('availability_geometry','RADIUS','capacity_area_boundary',addis_area,
    'current_route_points','[]'::jsonb,'recurring_corridors',jsonb_build_array(jsonb_build_object('geometry','ROUTE','route_points',current_route)));
  if public.capacity_payload_matches(item,'{"area_lat":8.517,"area_lng":39.261,"area_radius_km":5}')
    then raise exception 'PREFERRED_ROUTE_ENDPOINT_FALSE_POSITIVE';end if;
  if public.capacity_payload_matches(item,'{"area_lat":8.517,"area_lng":39.261,"area_radius_km":5,"geometry":"RADIUS"}')
    then raise exception 'PREFERRED_ROUTE_IGNORED_EXPLICIT_GEOMETRY';end if;
  if public.capacity_payload_matches(item,'{"area_lat":8.517,"area_lng":39.261,"area_radius_km":5,"geometry":"ROUTE"}')
    then raise exception 'EXPLICIT_ROUTE_WITH_ONLY_PREFERRED_MATCHED';end if;
  item:=item||jsonb_build_object('status','EMPTY');
  if public.capacity_payload_matches(item,'{"area_lat":8.517,"area_lng":39.261,"area_radius_km":5}')
    then raise exception 'EMPTY_PREFERRED_ROUTE_FALSE_POSITIVE';end if;
  item:=item||jsonb_build_object('availability_geometry','ROUTE','current_route_points',current_route,
    'capacity_area_boundary','[]'::jsonb,'recurring_corridors','[]'::jsonb);
  if not public.capacity_payload_matches(item,'{"area_lat":9.006,"area_lng":38.732,"area_radius_km":5}')
    then raise exception 'EMPTY_CURRENT_ROUTE_AREA_QUERY_MISSING';end if;
  if public.capacity_payload_matches(item,'{"area_lat":14,"area_lng":47,"area_radius_km":5}')
    then raise exception 'DISTANT_ROUTE_AREA_QUERY_BROADENED';end if;
end $offers$;


-- Actual public dispatcher must expose the same complete account projection.
create function pg_temp.assert_public_profile_offer217(query jsonb,expected integer,label text,newly_matching boolean default false)
returns void language plpgsql as $$
declare direct_result jsonb;dispatched_result jsonb;old_result jsonb;baseline jsonb;
begin
 direct_result:=public.capacity_search_results_public_fast(query,1);
 dispatched_result:=public.capacity_search_results(query,'PUBLIC',null,null,1);
 old_result:=public.capacity_search_results_public_fast_pre_offer217(query,1);
 if direct_result is distinct from dispatched_result
  then raise exception 'PROFILE217_DISPATCH_PROJECTION_DRIFT: %',label;end if;
 if (direct_result->>'total')::integer is distinct from expected
  or jsonb_array_length(direct_result->'items') is distinct from expected
  or expected=1 and ((direct_result->'items'->0->>'matching_trucks')::integer is distinct from 1
   or direct_result->'items'->0->>'kind' is distinct from 'COMPANY'
   or direct_result->'items'->0->>'capacity_id' is not null)
  then raise exception 'PROFILE217_COMPLETE_OFFER_OR_FILTER_FAILED: %',label;end if;
 if newly_matching and expected=1 then
  baseline:=public.capacity_search_results_public_fast_pre_offer217(
   jsonb_build_object('capacity_id',query->>'capacity_id','q',query->>'q'),1);
  if (old_result->>'total')::integer is distinct from 0 or expected<>1 or direct_result is distinct from baseline
   then raise exception 'PROFILE217_INTENDED_DELTA_OR_ACCOUNT_JSON_DRIFT: %',label;end if;
 elsif not newly_matching and direct_result is distinct from old_result then
  raise exception 'PROFILE217_UNAFFECTED_ACCOUNT_JSON_DRIFT: %',label;
 end if;
end $$;
create temporary table profile217_metadata on commit drop as
select oid,md5(prosrc) as source,proowner,prosecdef,provolatile,proconfig,proacl from pg_proc
where oid=any(array[
 'public.capacity_search_public_profile_rows(jsonb,timestamptz,uuid,integer)'::regprocedure,
 'public.capacity_search_results_public_fast(jsonb,integer)'::regprocedure,
 'public.capacity_search_results(jsonb,text,text,uuid,integer)'::regprocedure,
 'public.capacity_search_matches(jsonb,jsonb)'::regprocedure,
 'public.capacity_published_source_matches(jsonb,jsonb)'::regprocedure,
 'public.capacity_search_metadata(jsonb)'::regprocedure,
 'public.capacity_search_metadata_pre_social167(jsonb)'::regprocedure,
 'public.capacity_viewport_matches(jsonb,jsonb)'::regprocedure]);

--22 dispatcher/fast/reference checks share this bounded correctness statement.
--This aggregate budget does not alter the separate5s canonical query gate.
set local statement_timeout='120s';
do $published$
<<fixture>>
declare
 owner_id uuid:=gen_random_uuid();driver_id uuid:=gen_random_uuid();broker_id uuid:=gen_random_uuid();foreign_id uuid:=gen_random_uuid();
 organization_id uuid:=gen_random_uuid();vehicle_id uuid;workspace_id uuid;connection_id uuid;grant_id uuid;capacity_id uuid;route_id uuid;
 reviewer uuid;source_id uuid;
 digest text:=encode(gen_random_bytes(32),'hex');query jsonb;profile_query jsonb;preferred_query jsonb;preferred_payload jsonb;
 area_places jsonb;route_places jsonb;route_first jsonb;local_route_first jsonb;local_route_last jsonb;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values
 (owner_id,'offer-owner-'||owner_id||'@example.invalid',now(),'{"fixture_source":"loadgistic"}','{}'),
 (driver_id,'offer-driver-'||driver_id||'@example.invalid',now(),'{"fixture_source":"loadgistic"}','{}'),
 (broker_id,'offer-broker-'||broker_id||'@example.invalid',now(),'{"fixture_source":"loadgistic"}','{}'),
 (foreign_id,'offer-foreign-'||foreign_id||'@example.invalid',now(),'{"fixture_source":"loadgistic"}','{}');
 update profiles set role='TRANSPORTER',active=true,drives_truck=false where id=owner_id;
 update profiles set role='SHIPPER',active=true where id in(broker_id,foreign_id);
 insert into organizations(id,name,handle,type) values(organization_id,'Synthetic offer fleet','offer-'||organization_id,'TRANSPORT_COMPANY');
 insert into organization_members(user_id,organization_id,membership_role) values(owner_id,organization_id,'OWNER');
 insert into company_pages(organization_id,published) values(organization_id,true);
 perform accept_content_policy(owner_id,'2026-10-09');
 perform fleet_register_driver(owner_id,driver_id,jsonb_build_object('name','Synthetic offer driver','email','offer-driver-'||driver_id||'@example.invalid','phone','+251900000001'));
 perform accept_content_policy(driver_id,'2026-10-09');
 vehicle_id:=(create_provider_vehicle(owner_id,'{"make":"Isuzu","model":"Synthetic offers","plate":"OFFER-211","cargo_configuration":"Mini Box Truck","use_basis":"PERMISSION"}')->>'id')::uuid;
 perform update_fleet_driver_access(owner_id,jsonb_build_object('driver_user_id',driver_id,'vehicle_id',vehicle_id,'can_manage_capacity',true,'can_manage_tracking',true));
 update driver_vehicle_assignments assignment set assigned_at=now()-interval '3 days'
  where assignment.vehicle_id=fixture.vehicle_id and assignment.driver_user_id=fixture.driver_id and assignment.active;
 perform set_provider_vehicle_publication(owner_id,vehicle_id,'LIVE');
 perform refresh_provider_capacity_location(driver_id,jsonb_build_object('vehicle_id',vehicle_id,'approximate_lat',9.006,'approximate_lng',38.732,'location_precision_km',20));
 workspace_id:=(business_workspace_create(broker_id,jsonb_build_object('name','Synthetic offer broker','handle','offer-broker-'||left(broker_id::text,12),'kind','BROKER'))->>'id')::uuid;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=broker_id;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(broker_id,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace_id,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||workspace_id||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(workspace_id)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 connection_id:=(request_account_connection(broker_id,'ORGANIZATION',organization_id)->>'id')::uuid;
 perform decide_account_connection(owner_id,connection_id,'ACCEPT');
 begin
  perform grant_account_capacity_access(owner_id,connection_id,vehicle_id);
  raise exception 'UNREVIEWED_OFFER_TRUCK_SHARED';
 exception when raise_exception then if sqlerrm<>'PROVIDER_VERIFICATION_REQUIRED' then raise;end if;end;
 select id into strict reviewer from profiles where role='ADMIN' and active limit 1;
 -- Permission makes the fixture eligible while the ownership-document filter
 -- still correctly excludes it in the matching assertions below.
 source_id:=submit_managed_verification(owner_id,jsonb_build_object('subject_type','VEHICLE','subject_id',vehicle_id,
  'verification_type','VEHICLE_AUTHORIZATION','document_name','Synthetic offer truck permission',
  'storage_path','supabase://verification/verification/offer-'||vehicle_id||'-permission.pdf',
  'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30));
 perform review_managed_verification(reviewer,source_id,'APPROVED','Synthetic offer permission document checked.');
 perform confirm_provider_vehicle_authority(reviewer,source_id,jsonb_build_object('fact_kind','PERMISSION',
  'review_note','Synthetic exact offer truck permission checked.','expires_on',current_date+30,
  'context_revision',managed_provider_authority_review_context(reviewer,array[source_id])->0->>'contextRevision'));
 grant_id:=(grant_account_capacity_access(owner_id,connection_id,vehicle_id)->>'id')::uuid;
 area_places:='[{"place_ref":"builtin:holeta"},{"place_ref":"builtin:sebeta"},{"place_ref":"builtin:bishoftu"},{"place_ref":"builtin:sululta"}]';
 route_places:='[{"place_ref":"builtin:harar"},{"place_ref":"builtin:jigjiga"}]';
 begin
  perform publish_provider_capacity(owner_id,jsonb_build_object('vehicle_id',vehicle_id,'status','PARTIAL','available_percent',45,'accepted_loads','PTL',
   'availability_geometry','RADIUS','capacity_area_center_place_ref','builtin:addis ababa',
   'location_source','PRESERVE_DRIVER','sharing_mode','BOTH'));
  raise exception 'RETIRED_PLANNED_AREA_ACCEPTED';
 exception when others then if sqlerrm<>'PLANNED_ROUTE_REQUIRED' then raise;end if;end;
 -- An explicit, time-limited local offer has no directional route or planned photo.
 capacity_id:=publish_provider_capacity(owner_id,jsonb_build_object('vehicle_id',vehicle_id,'status','PARTIAL','available_percent',45,
  'accepted_loads','PTL','availability_geometry','RADIUS','capacity_area_center_place_ref','builtin:addis ababa',
  'work_radius_km',10,'capacity_area_hours',1,'location_source','PRESERVE_DRIVER','sharing_mode','BOTH','pickup_slots',0));
 query:=jsonb_build_object('capacity_id',capacity_id);
 if (select count(*) from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query))<>1 then raise exception 'LOCAL_OFFER_PRIVATE';end if;
 if not exists(select from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query)
   where payload->'pickup_slots'='0'::jsonb and payload->>'operations_until'=payload->>'capacity_area_until'
   and not payload?'depot_stage') then raise exception 'SHIFT_NOT_SHORTENING_READINESS';end if;
 select payload into strict preferred_payload from public.business_capacity_rows(broker_id,workspace_id,null,null,100,query);
 if preferred_payload->>'availability_geometry' is distinct from 'RADIUS' or preferred_payload->>'capacity_area_center_place_ref' is distinct from 'builtin:addis ababa'
  or preferred_payload->>'work_radius_km' is distinct from '10' or preferred_payload->'current_route_points' is distinct from '[]'::jsonb
  or preferred_payload->>'current_route_id' is not null or preferred_payload->>'capacity_area_until' is null then raise exception 'LOCAL_OFFER_MISSING';end if;
 if not public.capacity_payload_matches(preferred_payload,'{"origin_lat":9.02,"origin_lng":38.74,"destination_lat":9.04,"destination_lng":38.77,"min_available_percent":45}')
  or public.capacity_payload_matches(preferred_payload,'{"origin_lat":9.02,"origin_lng":38.74,"destination_lat":8.8,"destination_lng":38.77}')
  or public.capacity_payload_matches(preferred_payload,'{"min_available_percent":46}')
  or public.capacity_payload_matches(preferred_payload,'{"route_scope":"PLANNED"}')
  or public.capacity_payload_matches(preferred_payload,jsonb_build_object('depart_after',now()))
  or public.capacity_payload_matches(preferred_payload||jsonb_build_object('capacity_area_until',now()-interval '1 hour'),'{}')
  then raise exception 'LOCAL_OFFER_MATCHING';end if;
 if exists(select from public.public_capacity_page(query,null,null,100)) then raise exception 'LOCAL_OFFER_NOT_PUBLIC';end if;
 perform set_provider_assigned_vehicle_duty(driver_id,jsonb_build_object('vehicle_id',vehicle_id,'on_duty',false));
 capacity_id:=set_provider_assigned_vehicle_duty(driver_id,jsonb_build_object('vehicle_id',vehicle_id,'on_duty',true,
   'location_source','DEVICE_OBSCURED','approximate_lat',9.01,'approximate_lng',38.73,'location_precision_km',5));
 if not exists(select from capacities c where c.id=capacity_id and c.capacity_area_until=(preferred_payload->>'capacity_area_until')::timestamptz
   and c.expires_at=c.capacity_area_until and c.work_radius_km=10 and c.available_percent=45 and c.current_route_points_json='[]')
 then raise exception 'LOCAL_OFFER_DUTY_RENEWED';end if;
 if (provider_capacity_workspace(owner_id)#>'{capacities,0}')?'operations_until' then raise exception 'READINESS_RENEWED_ON_DUTY';end if;
 begin
  perform publish_provider_capacity(owner_id,jsonb_build_object('vehicle_id',vehicle_id,'status','EMPTY','accepted_loads','BOTH','availability_geometry','RADIUS',
  'capacity_area_center_place_ref','builtin:addis ababa','work_radius_km',10,'capacity_area_hours',24,'location_source','PRESERVE_DRIVER'));
  raise exception 'UNBOUNDED_LOCAL_AVAILABILITY';
 exception when others then if sqlerrm<>'INVALID_LOCAL_AVAILABILITY' then raise;end if;end;

 capacity_id:=publish_provider_capacity(owner_id,jsonb_build_object('vehicle_id',vehicle_id,'status','PARTIAL','available_percent',45,'accepted_loads','PTL',
   'availability_geometry','ROUTE','pickup_slots',4,'depot_stage','READY',
   'current_route_places','[{"place_ref":"builtin:addis ababa"},{"place_ref":"builtin:sebeta"}]'::jsonb,
   'location_source','PRESERVE_DRIVER','sharing_mode','BOTH'));
 if (select availability_geometry from capacities where id=capacity_id) is distinct from 'ROUTE' then raise exception 'PARTIAL_ROUTE_PUBLICATION_NOT_SAVED';end if;
 route_id:=add_provider_regular_capacity(owner_id,jsonb_build_object('vehicle_id',vehicle_id,'expected_driver_id',driver_id,
   'geometry','ROUTE','route_places',route_places));
 select current_route_points_json->0,current_route_points_json->1 into local_route_first,local_route_last from capacities where id=capacity_id;
 query:=jsonb_build_object('capacity_id',capacity_id,'status','PARTIAL','geometry','ROUTE',
   'origin_lat',(local_route_first->>'lat')::float8,'origin_lng',(local_route_first->>'lng')::float8,
   'destination_lat',(local_route_last->>'lat')::float8,'destination_lng',(local_route_last->>'lng')::float8,
   'origin_radius_km',5,'destination_radius_km',5);
 if (select count(*) from public_capacity_page(query,null,null,14))<>1 then raise exception 'PARTIAL_ROUTE_PUBLIC_PAGE';end if;
 if (select count(*) from capacity_search_public_rows(query,null,null,14))<>1 then raise exception 'PARTIAL_ROUTE_PUBLIC_SEARCH';end if;
 if (select count(*) from public_capacity_clusters(query||'{"viewport":[38.4,8.7,39.1,9.3]}'::jsonb))<>1
   then raise exception 'PARTIAL_ROUTE_CLUSTER';end if;
 if (select count(*) from account_capacity_filtered_page(broker_id,digest,null,null,100,query))<>1 then raise exception 'PARTIAL_ROUTE_ACCOUNT_PAGE';end if;
 if (select count(*) from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query))<>1 then raise exception 'PARTIAL_ROUTE_BUSINESS_PAGE';end if;
 if exists(select from public_capacity_page(query,null,null,14) r where to_jsonb(r)::text ~ '"(depot_stage|pickup_slots|operations_until)"')
   or exists(select from capacity_search_public_rows(query,null,null,14) r where to_jsonb(r)::text ~ '"(depot_stage|pickup_slots|operations_until)"')
   or exists(select from account_capacity_filtered_page(broker_id,digest,null,null,100,query) r where to_jsonb(r)::text ~ '"(depot_stage|pickup_slots|operations_until)"')
   or not exists(select from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query)
     where payload@>'{"pickup_slots":4,"depot_stage":"READY"}' and payload?'operations_until')
   then raise exception 'READINESS_PRIVATE_TEAM_SCOPE';end if;
 profile_query:=query||jsonb_build_object('q','offer-'||organization_id);
 perform pg_temp.assert_public_profile_offer217(profile_query,1,'PARTIAL_PLANNED_ROUTE');
 perform pg_temp.assert_public_profile_offer217(profile_query||'{"status":"EMPTY"}',0,'STATUS_AND');
 perform pg_temp.assert_public_profile_offer217(profile_query||'{"load_type":"FTL"}',0,'LOAD_AND');
 perform pg_temp.assert_public_profile_offer217(profile_query||'{"vehicle_category":"Pickup truck"}',0,'TYPE_AND');
 perform pg_temp.assert_public_profile_offer217(profile_query||'{"location_source":"GPS"}',0,'SOURCE_AND');
 perform pg_temp.assert_public_profile_offer217(profile_query||'{"owner_docs":"IDENTITY"}',0,'OWNER_DOCUMENT_AND');
 perform pg_temp.assert_public_profile_offer217(profile_query||'{"driver_docs":"DRIVER_IDENTITY"}',0,'DRIVER_DOCUMENT_AND');
 perform pg_temp.assert_public_profile_offer217(profile_query||'{"truck_docs":"VEHICLE_OWNERSHIP"}',0,'TRUCK_DOCUMENT_AND');
 perform pg_temp.assert_public_profile_offer217(profile_query||jsonb_build_object('blocked_handles',jsonb_build_array('offer-'||organization_id)),0,'BLOCKED_AND');
 perform pg_temp.assert_public_profile_offer217(profile_query||'{"q":"no-matching-account217"}',0,'TEXT_AND');
 select route_points_json->0 into route_first from profile_routes where id=route_id;
 if route_first is null then raise exception 'PREFERRED_ROUTE_FIXTURE_NOT_PUBLISHED';end if;
 query:=jsonb_build_object('capacity_id',capacity_id,'status','PARTIAL',
   'area_lat',(route_first->>'lat')::double precision,'area_lng',(route_first->>'lng')::double precision,'area_radius_km',5);
 if (select count(*) from public_capacity_page(query,null,null,14))<>0
   or (select count(*) from capacity_search_public_rows(query,null,null,14))<>0
   or (select coalesce(sum((payload->>'count')::integer),0) from public_capacity_clusters(query||'{"viewport":[38,8,44,11]}'::jsonb))<>0
   or (select count(*) from account_capacity_filtered_page(broker_id,digest,null,null,100,query))<>0
   or (select count(*) from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query))<>0
 then raise exception 'PREFERRED_ROUTE_AREA_QUERY_AUDIENCE_PARITY';end if;
 perform pg_temp.assert_public_profile_offer217(query||jsonb_build_object('q','offer-'||organization_id),0,'PARTIAL_PREFERRED_ROUTE_AREA',true);
 query:=jsonb_build_object('capacity_id',capacity_id,'status','PARTIAL','direction_mode','DIRECT',
   'origin_lat',9.350,'origin_lng',42.800,'destination_lat',9.296,'destination_lng',42.115,
   'origin_radius_km',5,'destination_radius_km',5);
 if (select count(*) from public_capacity_page(query,null,null,14))<>0
   or (select count(*) from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query))<>0
 then raise exception 'PREFERRED_REVERSE_ROUTE_NOT_DISCOVERABLE';end if;
 perform pg_temp.assert_public_profile_offer217(query||jsonb_build_object('q','offer-'||organization_id),0,'PREFERRED_REVERSE_DIRECTION',true);
 preferred_query:=(query-'status')||'{"route_scope":"PREFERRED","geometry":"ROUTE"}';
 select p.payload into strict preferred_payload from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,preferred_query) p;
 if preferred_payload->'matched_preferred' is distinct from 'true'::jsonb
  or preferred_payload->'current_signal_geometry_visible' is distinct from 'false'::jsonb
  or preferred_payload->'current_route_points' is distinct from '[]'::jsonb
  or preferred_payload->'planned_legs' is distinct from '[]'::jsonb
  or preferred_payload->>'available_percent' is not null or preferred_payload->>'location_lat' is not null
  or preferred_payload ?| array['partial_load_owners','depot_stage','pickup_slots','operations_until']
  or preferred_payload#>>'{recurring_corridors,0,id}' is distinct from route_id::text
 then raise exception 'PREFERRED_ROUTE_PROJECTION_INCLUDES_TRIP_OR_LOSES_COVERAGE';end if;
 if exists(select from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,preferred_query||'{"viewport":[38,8,39,10]}'))
  or exists(select from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,preferred_query||'{"min_available_percent":1}'))
  or exists(select from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,preferred_query||'{"depart_after":"2026-12-04T12:00:00Z"}'))
 then raise exception 'PREFERRED_ROUTE_USED_UNRELATED_VIEWPORT_OR_ACCEPTED_TRIP_FILTER';end if;
 if not exists(select from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,
  preferred_query||'{"origin_lat":9.320,"origin_lng":42.45,"viewport":[41.9,9.1,42.9,9.6]}'))
 then raise exception 'PREFERRED_ROUTE_LOST_INTERMEDIATE_SEGMENT';end if;
 query:=jsonb_build_object('capacity_id',capacity_id,'origin_lat',9.006,'origin_lng',38.732,
   'destination_lat',9.296,'destination_lng',42.115,'origin_radius_km',5,'destination_radius_km',5);
 if exists(select 1 from public_capacity_page(query,null,null,14))
   or exists(select 1 from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query))
 then raise exception 'CURRENT_PREFERRED_ENDPOINTS_SPLIT';end if;
 perform pg_temp.assert_public_profile_offer217(query||jsonb_build_object('q','offer-'||organization_id),0,'NO_CROSS_OFFER_ENDPOINTS');
 -- Current and Preferred offers remain one vehicle even when both cover the same place.
 route_id:=replace_provider_regular_capacity(owner_id,route_id,jsonb_build_object('vehicle_id',vehicle_id,'expected_driver_id',driver_id,
   'geometry','RADIUS','area_center_place_ref','builtin:addis ababa','area_boundary_places',area_places));
 preferred_query:=jsonb_build_object('capacity_id',capacity_id,'route_scope','PREFERRED','geometry','RADIUS',
  'area_lat',9.006,'area_lng',38.732,'area_radius_km',5);
 select p.payload into strict preferred_payload from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,preferred_query) p;
 if preferred_payload#>>'{recurring_corridors,0,id}' is distinct from route_id::text
  or preferred_payload#>>'{recurring_corridors,0,geometry}' is distinct from 'RADIUS'
  or exists(select from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,preferred_query||'{"area_lat":9.35,"area_lng":42.80}'))
 then raise exception 'PREFERRED_AREA_WRONG_BOUNDARY_OR_DISTANCE';end if;
 query:=jsonb_build_object('capacity_id',capacity_id,'status','PARTIAL',
   'origin_lat',9.006,'origin_lng',38.732,'destination_lat',8.919,'destination_lng',38.600,
   'origin_radius_km',5,'destination_radius_km',5);
 if (select count(*) from public_capacity_page(query,null,null,14))<>1
   or (select count(*) from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query))<>1
 then raise exception 'DUPLICATED_MATCHING_VEHICLE';end if;
 perform pg_temp.assert_public_profile_offer217(query||jsonb_build_object('q','offer-'||organization_id),1,'DUPLICATE_OFFERS_COUNT_ONCE');
 capacity_id:=publish_provider_capacity(owner_id,jsonb_build_object('vehicle_id',vehicle_id,'status','PARTIAL','available_percent',45,'accepted_loads','PTL',
   'availability_geometry','ROUTE','current_route_places',route_places,'location_source','PRESERVE_DRIVER','sharing_mode','BOTH'));
 select current_route_points_json->0 into route_first from capacities where id=capacity_id;
 if route_first is null then raise exception 'CURRENT_ROUTE_FIXTURE_NOT_PUBLISHED';end if;
 query:=jsonb_build_object('capacity_id',capacity_id,'status','PARTIAL',
   'area_lat',(route_first->>'lat')::double precision,'area_lng',(route_first->>'lng')::double precision,'area_radius_km',5);
 if (select count(*) from public_capacity_page(query,null,null,14))<>1
   or (select count(*) from capacity_search_public_rows(query,null,null,14))<>1
   or (select coalesce(sum((payload->>'count')::integer),0) from public_capacity_clusters(query||'{"viewport":[38,8,44,11]}'::jsonb))<>1
   or (select count(*) from account_capacity_filtered_page(broker_id,digest,null,null,100,query))<>1
   or (select count(*) from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query))<>1
 then raise exception 'CURRENT_ROUTE_AREA_QUERY_AUDIENCE_PARITY';end if;
 perform pg_temp.assert_public_profile_offer217(query||jsonb_build_object('q','offer-'||organization_id),1,'PARTIAL_PLANNED_ROUTE_AREA',true);
 if exists(select 1 from public_capacity_page(query||'{"geometry":"RADIUS"}'::jsonb,null,null,14))
   or exists(select 1 from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query||'{"geometry":"RADIUS"}'::jsonb))
 then raise exception 'AREA_QUERY_BYPASSED_LEGACY_GEOMETRY';end if;
 perform pg_temp.assert_public_profile_offer217(query||jsonb_build_object('q','offer-'||organization_id,'geometry','RADIUS'),0,'EXPLICIT_GEOMETRY_AND');
 update capacities set visibility='PRIVATE' where id=capacity_id;
 if exists(select 1 from public_capacity_page(query,null,null,14))
   or exists(select 1 from capacity_search_public_rows(query,null,null,14))
   or exists(select 1 from public_capacity_clusters(query||'{"viewport":[38,8,44,11]}'::jsonb))
   or (select count(*) from account_capacity_filtered_page(broker_id,digest,null,null,100,query))<>1
   or (select count(*) from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query))<>1
 then raise exception 'HIDDEN_CURRENT_ROUTE_LEAKED_OR_PRIVATE_ROUTE_LOST';end if;
 perform pg_temp.assert_public_profile_offer217(query||jsonb_build_object('q','offer-'||organization_id),0,'PRIVATE_DENIED');
 update capacities set visibility='OPEN' where id=capacity_id;
 capacity_id:=publish_provider_capacity(owner_id,jsonb_build_object('vehicle_id',vehicle_id,'status','EMPTY','accepted_loads','BOTH',
   'availability_geometry','ROUTE','current_route_places',route_places,'location_source','PRESERVE_DRIVER','sharing_mode','BOTH'));
 query:=jsonb_build_object('capacity_id',capacity_id,'status','EMPTY',
   'area_lat',(route_first->>'lat')::double precision,'area_lng',(route_first->>'lng')::double precision,'area_radius_km',5);
 if (select count(*) from public_capacity_page(query,null,null,14))<>1
   or (select count(*) from capacity_search_public_rows(query,null,null,14))<>1
   or (select count(*) from account_capacity_filtered_page(broker_id,digest,null,null,100,query))<>1
   or (select count(*) from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query))<>1
 then raise exception 'EMPTY_CURRENT_ROUTE_AREA_QUERY_AUDIENCE_PARITY';end if;
 perform pg_temp.assert_public_profile_offer217(query||jsonb_build_object('q','offer-'||organization_id),1,'EMPTY_PLANNED_ROUTE_AREA',true);
 capacity_id:=publish_provider_capacity(owner_id,jsonb_build_object('vehicle_id',vehicle_id,'status','PARTIAL','available_percent',45,'accepted_loads','PTL',
   'availability_geometry','ROUTE','current_route_places',route_places,'location_source','PRESERVE_DRIVER','sharing_mode','BOTH'));
 query:=jsonb_build_object('capacity_id',capacity_id,'status','PARTIAL','geometry','RADIUS',
   'origin_lat',9.006,'origin_lng',38.732,'destination_lat',8.919,'destination_lng',38.600,
   'origin_radius_km',5,'destination_radius_km',5);
 if (select count(*) from public_capacity_page(query,null,null,14))<>0
   or (select count(*) from capacity_search_public_rows(query,null,null,14))<>0
   or (select count(*) from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query))<>0
 then raise exception 'PARTIAL_PREFERRED_AREA_NOT_DISCOVERABLE';end if;
 perform pg_temp.assert_public_profile_offer217(query||jsonb_build_object('q','offer-'||organization_id),0,'PARTIAL_PREFERRED_AREA',true);
 if exists(select 1 from public_capacity_page(jsonb_build_object('capacity_id',capacity_id,'geometry','ROUTE',
   'origin_lat',9.350,'origin_lng',42.800,'destination_lat',9.296,'destination_lng',42.115,
   'origin_radius_km',5,'destination_radius_km',5,'direction_mode','DIRECT'),null,null,14))
 then raise exception 'CURRENT_ROUTE_DIRECTION_LOST';end if;
 perform pg_temp.assert_public_profile_offer217(jsonb_build_object('capacity_id',capacity_id,'q','offer-'||organization_id,'geometry','ROUTE','origin_lat',9.350,'origin_lng',42.800,'destination_lat',9.296,'destination_lng',42.115,'origin_radius_km',5,'destination_radius_km',5,'direction_mode','DIRECT'),0,'PLANNED_DIRECTION_AND');
 query:=jsonb_build_object('capacity_id',capacity_id,'status','PARTIAL','area_lat',(route_first->>'lat')::double precision,'area_lng',(route_first->>'lng')::double precision,'area_radius_km',5);
 update capacities set updated_at=now()-interval '4 days',expires_at=now()-interval '3 days',
  capacity_area_until=case when capacity_area_until is not null then now()-interval '4 days'+interval '4 hours' end
  where capacities.vehicle_id=fixture.vehicle_id and id<>capacity_id;
 update capacities set updated_at=now()-interval '2 days',expires_at=now()-interval '1 day' where id=capacity_id;
 if (select count(*) from public_capacity_page(query,null,null,14))<>1 then raise exception 'OLDER_PUBLIC_SIGNAL_DISAPPEARED';end if;
 if (select count(*) from account_capacity_filtered_page(broker_id,digest,null,null,100,query))<>1
   then raise exception 'OLDER_ACCOUNT_SIGNAL_DISAPPEARED';end if;
 if (select count(*) from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query))<>1
   then raise exception 'OLDER_BUSINESS_SIGNAL_DISAPPEARED';end if;
 begin
  perform business_capacity_filtered_page(foreign_id,workspace_id,null,null,100,query);
  raise exception 'FOREIGN_WORKSPACE_CAPACITY_LEAK';
 exception when others then if sqlerrm<>'BUSINESS_FORBIDDEN' then raise;end if;end;
 perform revoke_account_capacity_access(owner_id,grant_id,1);
 if exists(select from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,
  preferred_query||jsonb_build_object('capacity_id',capacity_id))) then raise exception 'PREFERRED_COVERAGE_SURVIVED_GRANT_REVOCATION';end if;
 if exists(select 1 from account_capacity_filtered_page(broker_id,digest,null,null,100,query))
   or exists(select 1 from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,query))
   or (select count(*) from public_capacity_page(query,null,null,14))<>1
 then raise exception 'REVOKED_PRIVATE_GRANT_CHANGED_PUBLIC_OR_RETAINED_PRIVATE';end if;
 perform pg_temp.assert_public_profile_offer217(query||jsonb_build_object('q','offer-'||organization_id),1,'PRIVATE_REVOCATION_LEAVES_PUBLIC',true);
 capacity_id:=publish_provider_capacity(owner_id,jsonb_build_object('vehicle_id',vehicle_id,'status','OFF_DUTY','sharing_mode','BOTH'));
 if exists(select 1 from public_capacity_page('{}',null,null,14) where payload->>'vehicle_id'=vehicle_id::text)
   or exists(select 1 from business_capacity_filtered_page(broker_id,workspace_id,null,null,100,'{}') where payload->>'vehicle_id'=vehicle_id::text)
 then raise exception 'OFF_DUTY_OFFER_RETAINED';end if;
 perform pg_temp.assert_public_profile_offer217(jsonb_build_object('capacity_id',capacity_id,'q','offer-'||organization_id),0,'OFF_DUTY_DENIED');
end $published$;
set local statement_timeout='30s';

do $authority217$
declare signature text;
begin
 if (select count(*) from profile217_metadata)<>8 or exists(
  select 1 from profile217_metadata saved join pg_proc current on current.oid=saved.oid
  where md5(current.prosrc) is distinct from saved.source or current.proowner is distinct from saved.proowner
   or current.prosecdef is distinct from saved.prosecdef or current.provolatile is distinct from saved.provolatile
   or current.proconfig is distinct from saved.proconfig or current.proacl is distinct from saved.proacl)
  then raise exception 'PROFILE217_SOURCE_OR_AUTHORITY_DRIFT';end if;
 foreach signature in array array[
  'public.capacity_search_public_profile_rows(jsonb,timestamptz,uuid,integer)',
  'public.capacity_search_results_public_fast(jsonb,integer)',
  'public.capacity_search_public_profile_rows_pre_offer217(jsonb,timestamptz,uuid,integer)',
  'public.capacity_search_results_public_fast_pre_offer217(jsonb,integer)'
 ] loop
  if has_function_privilege('anon',signature,'EXECUTE') or has_function_privilege('authenticated',signature,'EXECUTE')
   or has_function_privilege('service_role',signature,'EXECUTE') then raise exception 'PROFILE217_INTERNAL_FUNCTION_EXPOSED';end if;
 end loop;
 if not has_function_privilege('service_role','public.capacity_search_results(jsonb,text,text,uuid,integer)','EXECUTE')
  or has_function_privilege('anon','public.capacity_search_results(jsonb,text,text,uuid,integer)','EXECUTE')
  or has_function_privilege('authenticated','public.capacity_search_results(jsonb,text,text,uuid,integer)','EXECUTE')
  then raise exception 'PROFILE217_DISPATCH_PERMISSION_DRIFT';end if;
end $authority217$;

rollback;
