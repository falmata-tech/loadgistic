-- FEAT-MKT-001 / FEAT-CAP-001: synthetic provider and authorized viewers only;
-- all fixture writes roll back. Existing GPS/phone publication commands and retired-Manual denials
-- are exercised separately by telematics.sql.
begin;
create function pg_temp.assert_source(ok boolean,label text) returns void language plpgsql as $$
begin if ok is not true then raise exception '%',label;end if;end $$;
do $test$
declare provider_id uuid:=gen_random_uuid();viewer_id uuid:=gen_random_uuid();foreign_id uuid:=gen_random_uuid();
 profile_id uuid:=gen_random_uuid();truck uuid;capacity_id uuid;workspace uuid;foreign_workspace uuid;connection_id uuid;
 origin_ref text;destination_ref text;digest text:=encode(gen_random_bytes(32),'hex');
 query jsonb;payload jsonb;source_name text;illustration text;selected text;other_source text;legacy_before jsonb;legacy_time timestamptz;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
  (provider_id,provider_id||'@example.invalid',now(),'{}'),
  (viewer_id,viewer_id||'@example.invalid',now(),'{}'),
  (foreign_id,foreign_id||'@example.invalid',now(),'{}');
 update profiles set role='DRIVER',active=true,drives_truck=true,full_name='Synthetic source provider' where id=provider_id;
 update profiles set role='SHIPPER',active=true where id in(viewer_id,foreign_id);
 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id in(provider_id,viewer_id);
 insert into provider_profiles(id,user_id,business_name,handle)
  values(profile_id,provider_id,'Synthetic source provider','source171-'||substr(provider_id::text,1,12));
 insert into company_pages(provider_profile_id,published) values(profile_id,true);
 perform accept_content_policy(provider_id,'2026-10-09');
 truck:=(create_provider_vehicle(provider_id,'{"make":"Synthetic","model":"Source filter","plate":"SOURCE-171","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(provider_id,jsonb_build_object('driver_user_id',provider_id,'vehicle_id',truck,'can_manage_capacity',true,'can_manage_tracking',true));
 perform set_provider_vehicle_publication(provider_id,truck,'LIVE');
 select id into strict origin_ref from place_catalog where normalized_name='addis ababa' limit 1;
 select id into strict destination_ref from place_catalog where normalized_name='adama' limit 1;
 capacity_id:=publish_provider_capacity(provider_id,jsonb_build_object('vehicle_id',truck,'status','EMPTY','sharing_mode','BOTH',
  'availability_geometry','ROUTE','accepted_loads','FTL','location_source','DEVICE_OBSCURED',
  'current_route_places',jsonb_build_array(jsonb_build_object('place_ref',origin_ref),jsonb_build_object('place_ref',destination_ref)),
  'approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20));
 workspace:=(business_workspace_create(viewer_id,jsonb_build_object('name','Synthetic source viewer','handle','source171-'||substr(viewer_id::text,1,12),'kind','BROKER'))->>'id')::uuid;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=viewer_id;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(viewer_id,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 foreign_workspace:=(business_workspace_create(foreign_id,jsonb_build_object('name','Foreign source viewer','handle','source171-foreign-'||substr(foreign_id::text,1,8),'kind','BROKER'))->>'id')::uuid;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=foreign_id;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(foreign_id,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',foreign_workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||foreign_workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(foreign_workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 connection_id:=(request_account_connection(viewer_id,'PROVIDER_PROFILE',profile_id)->>'id')::uuid;
 perform decide_account_connection(provider_id,connection_id,'ACCEPT');
 perform grant_account_capacity_access(provider_id,connection_id,truck);
 perform grant_business_capacity_access(provider_id,truck,workspace);

 -- The published source, rather than the selected device or driver intent, is
 -- the searchable fact. This local-only update isolates each source predicate.
 for source_name,illustration,selected in select * from (values
  ('DEVICE_OBSCURED',null::text,'MOBILE'),('TELEMATICS',null::text,'GPS'),('EXAMPLE','GPS','GPS'),('EXAMPLE','MOBILE','MOBILE')
 ) scenarios(stored,illustrative,filter_value) loop
  other_source:=case selected when 'GPS' then 'MOBILE' else 'GPS' end;
  update capacities set location_source=source_name,example_location_source=illustration where id=capacity_id;
  query:=jsonb_build_object('capacity_id',capacity_id,'location_source',selected,'status','EMPTY','vehicle_category','Mini Box Truck');
  select p.payload into payload from public_capacity_page(query,null,null,14) p;
  perform pg_temp.assert_source(payload->>'id'=capacity_id::text and payload->>'location_source'=source_name and (payload->>'example_location_source') is not distinct from illustration,'PUBLIC_SOURCE_MATCH_'||selected);
  perform pg_temp.assert_source((select count(*)=1 from capacity_search_public_rows(query,null,null,14)),'PUBLIC_SEARCH_SOURCE_MATCH_'||selected);
  perform pg_temp.assert_source((select count(*)=1 from capacity_search_public_profile_rows(query||'{"_profile_search_internal":"177"}',null,null,14)),'PROFILE_SEARCH_SOURCE_MATCH_'||source_name);
  perform pg_temp.assert_source((select count(*)=0 from capacity_search_public_profile_rows(query||jsonb_build_object('_profile_search_internal','177','location_source',other_source),null,null,14)),'PROFILE_SEARCH_SOURCE_MISMATCH_'||source_name);
  perform pg_temp.assert_source((select count(*)=(case when illustration is null then 1 else 0 end)
   from capacity_search_public_profile_rows(query||'{"_profile_search_internal":"177","observed_source_only":true}',null,null,14)),'LEGACY_PROFILE_SEARCH_SOURCE_'||source_name);
  perform pg_temp.assert_source((select count(*)=(case when illustration is null then 1 else 0 end)
   from public_capacity_page(query||'{"observed_source_only":true}',clock_timestamp()+interval '1 minute',capacity_id,14)),'LEGACY_CURSOR_SAMPLE_'||source_name);
  perform pg_temp.assert_source((select count(*)=0 from public_capacity_page(query,(payload->>'updated_at')::timestamptz,capacity_id,14)),'CURSOR_NOT_EXCLUSIVE_'||source_name);
  perform pg_temp.assert_source((select coalesce(sum((p.payload->>'count')::int),0)=(case when illustration is null then 1 else 0 end)
   from public_capacity_clusters(query||'{"observed_source_only":true,"viewport":[35,5,42,12]}',null,null,14) p),'LEGACY_CLUSTER_SAMPLE_'||source_name);
  perform pg_temp.assert_source((select coalesce(sum((p.payload->>'count')::int),0)=1
   from public_capacity_clusters(query||'{"viewport":[35,5,42,12]}',null,null,14) p),'CAPABLE_CLUSTER_SOURCE_'||source_name);
  perform pg_temp.assert_source((select count(*)=0 from public_capacity_page(query||jsonb_build_object('location_source',other_source),null,null,14)),'PUBLIC_SOURCE_MISMATCH_'||selected);
  perform pg_temp.assert_source((select count(*)=1 from public_capacity_page(query||jsonb_build_object('location_source','GPS,MOBILE'),null,null,14)),'PUBLIC_SOURCE_OR_'||selected);
  perform pg_temp.assert_source((select count(*)=0 from public_capacity_page(query||jsonb_build_object('status','PARTIAL'),null,null,14)),'PUBLIC_GROUP_AND_'||selected);
  perform pg_temp.assert_source((select count(*)=1 from public_capacity_page(jsonb_build_object('capacity_id',capacity_id),null,null,14)),'PUBLIC_EMPTY_SOURCE_CHANGED_'||selected);
  perform pg_temp.assert_source(payload::text not like '%installation_id%' and payload::text not like '%imei%' and payload::text not like '%speedKph%','PUBLIC_SOURCE_LEAK_'||selected);
 end loop;

 perform set_provider_capacity_sharing(provider_id,truck,'PRIVATE');
 for source_name,illustration,selected in select * from (values
  ('DEVICE_OBSCURED',null::text,'MOBILE'),('TELEMATICS',null::text,'GPS'),('EXAMPLE','GPS','GPS'),('EXAMPLE','MOBILE','MOBILE')
 ) scenarios(stored,illustrative,filter_value) loop
  other_source:=case selected when 'GPS' then 'MOBILE' else 'GPS' end;
  update capacities set location_source=source_name,example_location_source=illustration where id=capacity_id;
  query:=jsonb_build_object('capacity_id',capacity_id,'location_source',selected,'status','EMPTY');
  perform pg_temp.assert_source((select count(*)=0 from public_capacity_page(query,null,null,14)),'PRIVATE_PUBLIC_LEAK_'||selected);
  perform pg_temp.assert_source((select count(*)=(case when illustration is null then 1 else 0 end)
   from account_capacity_filtered_page(viewer_id,digest,null,null,14,query||'{"observed_source_only":true}')),'LEGACY_ACCOUNT_'||source_name);
  perform pg_temp.assert_source((select count(*)=(case when illustration is null then 1 else 0 end)
   from business_capacity_filtered_page(viewer_id,workspace,null,null,14,query||'{"observed_source_only":true}')),'LEGACY_BUSINESS_'||source_name);
  select p.payload into payload from account_capacity_filtered_page(viewer_id,digest,null,null,14,query) p;
  perform pg_temp.assert_source(payload->>'id'=capacity_id::text and payload->>'location_source'=source_name and (payload->>'example_location_source') is not distinct from illustration,'PRIVATE_SOURCE_MATCH_'||selected);
  perform pg_temp.assert_source((account_capacity_search_results(viewer_id,digest,query)->>'total')::integer=1,'PRIVATE_SEARCH_SOURCE_MATCH_'||selected);
  perform pg_temp.assert_source((select count(*)=0 from account_capacity_filtered_page(viewer_id,digest,null,null,14,query||jsonb_build_object('location_source',other_source))),'PRIVATE_SOURCE_MISMATCH_'||selected);
  perform pg_temp.assert_source((select count(*)=0 from account_capacity_filtered_page(foreign_id,digest,null,null,14,query)),'PRIVATE_GRANT_BYPASS_'||selected);
  perform pg_temp.assert_source((account_capacity_search_results(viewer_id,digest,query)->>'total')::integer=1
   and (account_capacity_search_results(viewer_id,digest,query||'{"observed_source_only":true}')->>'total')::integer=(case when illustration is null then 1 else 0 end)
   and (account_capacity_search_results(foreign_id,digest,query)->>'total')::integer=0,'ACCOUNT_PROFILE_SOURCE_OR_GRANT_'||source_name);
  perform pg_temp.assert_source((select count(*)=1 from business_capacity_filtered_page(viewer_id,workspace,null,null,14,query)),'BUSINESS_SOURCE_MATCH_'||selected);
  perform pg_temp.assert_source((select count(*)=0 from business_capacity_filtered_page(viewer_id,workspace,null,null,14,query||jsonb_build_object('location_source',other_source))),'BUSINESS_SOURCE_MISMATCH_'||selected);
  perform pg_temp.assert_source(payload::text not like '%installation_id%' and payload::text not like '%imei%' and payload::text not like '%speedKph%','PRIVATE_SOURCE_LEAK_'||selected);
 end loop;
 -- A retained pre-policy point is history, not an unlabeled current position.
 -- The capacity plan remains readable; no storage mutation or GPS/Phone relabel.
 perform set_provider_capacity_sharing(provider_id,truck,'BOTH');
 legacy_time:=clock_timestamp()-interval '2 days';
 update capacities set location_source='MANUAL_ADMIN',location_lat=51.5,location_lng=-0.1,
  location_area='Historical approximate area',location_updated_at=legacy_time where id=capacity_id;
 select to_jsonb(c) into legacy_before from capacities c where c.id=capacity_id;
 query:=jsonb_build_object('capacity_id',capacity_id);
 select p.payload into payload from public_capacity_page(query,null,null,14) p;
 perform pg_temp.assert_source(payload->>'id'=capacity_id::text and payload->>'location_source' is null
  and payload->>'location_lat' is null and payload->>'location_lng' is null and payload->>'location_area' is null
  and (payload->>'location_updated_at')::timestamptz=legacy_time,'RETIRED_PUBLIC_POINT_OR_SOURCE_EXPOSED');
 select p.payload into payload from capacity_search_public_rows(query,null,null,14) p;
 perform pg_temp.assert_source(payload->>'id'=capacity_id::text and payload->>'location_source' is null and payload->>'location_lat' is null and payload->>'location_lng' is null,'RETIRED_SEARCH_POINT_EXPOSED');
 select p.payload into payload from account_capacity_filtered_page(viewer_id,digest,null,null,14,query) p;
 perform pg_temp.assert_source(payload->>'id'=capacity_id::text and payload->>'location_source' is null and payload->>'location_lat' is null and payload->>'location_lng' is null,'RETIRED_ACCOUNT_POINT_EXPOSED');
 select p.payload into payload from business_capacity_filtered_page(viewer_id,workspace,null,null,14,query) p;
 perform pg_temp.assert_source(payload->>'id'=capacity_id::text and payload->>'location_source' is null and payload->>'location_lat' is null and payload->>'location_lng' is null,'RETIRED_BUSINESS_POINT_EXPOSED');
 select c into payload from jsonb_array_elements(provider_capacity_workspace(provider_id)->'capacities') c where c->>'id'=capacity_id::text;
 perform pg_temp.assert_source(payload->>'id'=capacity_id::text and payload->>'location_source' is null and payload->>'location_lat' is null and payload->>'location_lng' is null,'RETIRED_OWNER_POINT_EXPOSED');
 perform pg_temp.assert_source((select count(*)=0 from public_capacity_page(query||'{"location_source":"GPS,MOBILE"}'::jsonb,null,null,14)),'LEGACY_POINT_RELABELLED_LIVE_SOURCE');
 perform pg_temp.assert_source((select count(*)=0 from public_capacity_page(query||'{"near_lat":51.5,"near_lng":-0.1,"near_radius_km":5}'::jsonb,null,null,14)),'RETIRED_POINT_USED_FOR_NEAR_FILTER');
 query:=query||'{"viewport":[-0.12,51.48,-0.08,51.52]}'::jsonb;
 perform pg_temp.assert_source((select count(*)=0 from public_capacity_page(query,null,null,14)),'RETIRED_POINT_USED_FOR_VIEWPORT');
 perform pg_temp.assert_source((select count(*)=0 from public_capacity_clusters(query,null,null,14)),'RETIRED_POINT_USED_FOR_CLUSTER');
 perform pg_temp.assert_source(legacy_before=(select to_jsonb(c) from capacities c where c.id=capacity_id),'LEGACY_HISTORY_MUTATED_BY_PROJECTION');
 foreach selected in array array['MANUAL','GPS,MANUAL','MOBILE,MANUAL'] loop
  begin perform public_capacity_page(jsonb_build_object('location_source',selected),null,null,14);raise exception 'RETIRED_SOURCE_FILTER_ALLOWED';
  exception when raise_exception then if sqlerrm<>'INVALID_CAPACITY_FILTER' then raise;end if;end;
 end loop;
 perform pg_temp.assert_source(not capacity_published_source_matches('{}'::jsonb,'{"location_source":"GPS"}')
  and capacity_published_source_matches('{}'::jsonb,'{}'::jsonb),'UNKNOWN_SOURCE_NOT_GUESSED');
 begin perform public_capacity_page('{"location_source":"GPS,UNKNOWN"}'::jsonb,null,null,14);raise exception 'INVALID_SOURCE_ALLOWED';
 exception when raise_exception then if sqlerrm<>'INVALID_CAPACITY_FILTER' then raise;end if;end;
 perform pg_temp.assert_source(not has_function_privilege('anon','public.capacity_published_source_matches(jsonb,jsonb)','EXECUTE')
  and not has_function_privilege('authenticated','public.capacity_published_source_matches(jsonb,jsonb)','EXECUTE'),'SOURCE_HELPER_PUBLIC');
 raise notice 'PASS: GPS/phone-only filters, retired current points hidden with raw history retained in public and registered-account maps; source OR/group AND, grants, paging, privacy and invalid values';
end $test$;
rollback;
