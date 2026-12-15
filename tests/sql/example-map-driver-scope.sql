-- FEAT-MKT-001. Verify the new batched read against the role-scoped authority
-- and the installed pre-278 projections with two owned rollback-only reports.
-- The same reports run against fresh CI and a locally refreshed example market.
-- Every change is rolled back.
begin;
create function pg_temp.check278(ok boolean,scenario text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'EXAMPLE_DRIVER_SCOPE %',scenario;end if;end $$;
create function pg_temp.parity278() returns void language sql as $$
 with old as (select candidate.vehicle_id,public.capacity_active_driver_id(candidate.vehicle_id) driver_id
  from public.example_market_vehicle_ids() candidate), current as (select * from public.example_market_assigned_drivers()),
 expected as (select * from old where driver_id is not null), missing as (table expected except all table current),
 extra as (table current except all table expected)
 select pg_temp.check278(not exists(table missing) and not exists(table extra),'assignment authority, data and cardinality')
$$;
create function pg_temp.cluster278(payload jsonb) returns jsonb language sql immutable as $$
 select payload||jsonb_build_object(
  'lat',round((payload->>'lat')::numeric,10),
  'lng',round((payload->>'lng')::numeric,10)
 )
$$;
do $test$
declare fleet uuid:=gen_random_uuid();owner_id uuid:=gen_random_uuid();employee uuid:=gen_random_uuid();
 self_id uuid:=gen_random_uuid();provider uuid:=gen_random_uuid();fleet_truck uuid;self_truck uuid;reviewer uuid;proof uuid;
 query jsonb;scope jsonb;before jsonb;after jsonb;
 report jsonb:='{"status":"EMPTY","accepted_loads":"FTL","sharing_mode":"PUBLIC",
 "availability_geometry":"ROUTE","current_route_places":[{"place_ref":"builtin:addis ababa"},{"place_ref":"builtin:bishoftu"}],
 "location_source":"DEVICE_OBSCURED","approximate_lat":9.03,"approximate_lng":38.74,"location_precision_km":20}';
begin
 perform pg_temp.check278(not exists(select 1 from pg_proc p cross join (values ('anon'),('authenticated'),('service_role')) r(role_name)
   where p.pronamespace='public'::regnamespace and p.proname in ('public_capacity_page_pre_driver278','public_capacity_clusters_pre_driver278','capacity_search_public_profile_rows_pre_driver278') and has_function_privilege(r.role_name,p.oid,'execute')),
   'pre-278 comparison functions private');
 perform pg_temp.check278(not has_function_privilege('anon','public.example_market_assigned_drivers()','execute')
  and not has_function_privilege('authenticated','public.example_market_assigned_drivers()','execute')
  and not has_function_privilege('service_role','public.example_market_assigned_drivers()','execute'),'non-callable internal candidate set');
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data,raw_app_meta_data) values
 (owner_id,'fleet-'||owner_id||'@example.test',now(),'{}','{"fixture_source":"loadgistic"}'),
 (employee,'driver-'||employee||'@example.test',now(),'{}','{}'),
 (self_id,'self-'||self_id||'@example.test',now(),'{}','{"fixture_source":"loadgistic"}');
 update public.profiles set role='TRANSPORTER',drives_truck=true,active=true where id=owner_id;
 update public.profiles set role='DRIVER',drives_truck=true,active=true where id=self_id;
 insert into public.organizations(id,name,handle,type) values(fleet,'Test fleet','scope-'||fleet,'TRANSPORT_COMPANY');
 insert into public.organization_members(user_id,organization_id,membership_role) values(owner_id,fleet,'OWNER');
 insert into public.company_pages(organization_id,published) values(fleet,true);
 insert into public.provider_profiles(id,user_id,business_name,handle,transporter_account_type)
 values(provider,self_id,'Test independent','scope-'||provider,'SELF_MANAGED_DRIVER');
 insert into public.company_pages(provider_profile_id,published) values(provider,true);
 perform public.accept_content_policy(owner_id,'2026-10-09');
 perform public.accept_content_policy(self_id,'2026-10-09');
 perform public.fleet_register_driver(owner_id,employee,jsonb_build_object('name','Test employee','phone','+251900000125','email','driver-'||employee||'@example.test'));
 perform public.accept_content_policy(employee,'2026-10-09');
 fleet_truck:=(public.create_provider_vehicle(owner_id,'{"make":"Isuzu","model":"Scope","plate":"EX-278-1","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 self_truck:=(public.create_provider_vehicle(self_id,'{"make":"Isuzu","model":"Scope","plate":"EX-278-2","cargo_configuration":"Cargo van","use_basis":"OWNED"}')->>'id')::uuid;
 perform public.update_fleet_driver_access(owner_id,jsonb_build_object('driver_user_id',employee,'vehicle_id',fleet_truck,'can_manage_capacity',true,'can_manage_tracking',true));
 perform public.update_fleet_driver_access(self_id,jsonb_build_object('driver_user_id',self_id,'vehicle_id',self_truck,'can_manage_capacity',true,'can_manage_tracking',true));
 perform public.set_provider_vehicle_publication(owner_id,fleet_truck,'LIVE');
 perform public.set_provider_vehicle_publication(self_id,self_truck,'LIVE');
 perform public.set_provider_capacity_sharing(owner_id,fleet_truck,'PUBLIC');
 perform public.set_provider_capacity_sharing(self_id,self_truck,'PUBLIC');
 perform pg_temp.check278(not exists(select 1 from public.example_market_assigned_drivers() where vehicle_id=fleet_truck),
  'unenrolled fleet vehicle stays private without its own reviewed proof');
 select id into strict reviewer from public.profiles where role='ADMIN' and active order by id limit 1;
 proof:=public.submit_managed_verification(owner_id,jsonb_build_object(
  'subject_type','VEHICLE','subject_id',fleet_truck,'verification_type','VEHICLE_OWNERSHIP',
  'document_name','Synthetic map scope ownership','storage_path','supabase://verification/verification/map278-'||fleet_truck||'.pdf',
  'original_name','fixture.pdf','mime_type','application/pdf'));
 perform public.review_managed_verification(reviewer,proof,'APPROVED','Synthetic map scope documentation reviewed.');
 perform public.confirm_provider_vehicle_authority(reviewer,proof,jsonb_build_object('fact_kind','OWNERSHIP',
  'review_note','Checked synthetic ownership for the exact fleet vehicle.',
  'context_revision',public.managed_provider_authority_review_context(reviewer,array[proof])->0->>'contextRevision'));

 perform pg_temp.check278(exists(select 1 from public.example_market_assigned_drivers() where vehicle_id=fleet_truck and driver_id=employee)
  and exists(select 1 from public.example_market_assigned_drivers() where vehicle_id=self_truck and driver_id=self_id),'fleet employee and independent owner-driver');
 perform pg_temp.parity278();
 perform public.publish_provider_capacity(employee,report||jsonb_build_object('vehicle_id',fleet_truck));
 perform public.publish_provider_capacity(self_id,report||jsonb_build_object(
  'vehicle_id',self_truck,'status','PARTIAL','accepted_loads','BOTH','available_percent',40));
 scope:=jsonb_build_object('vehicle_ids',jsonb_build_array(fleet_truck,self_truck));
 foreach query in array array['{}'::jsonb,'{"status":"PARTIAL"}','{"vehicle_category":"Cargo van"}','{"viewport":[37,8,40,11]}',
  '{"origin_lat":9.03,"origin_lng":38.74,"destination_lat":8.75,"destination_lng":38.99}'] loop
  query:=query||scope;
  select jsonb_agg(r.payload || jsonb_build_object('example_location_source',
    case when c.visibility='OPEN' and c.location_source='EXAMPLE' then c.example_location_source end) order by seq)
   into before from public.public_capacity_page_pre_driver278(query,null,null,14) with ordinality as r(payload,seq)
   left join public.capacities c on c.id=(r.payload->>'id')::uuid;
  select jsonb_agg(payload order by seq) into after from public.public_capacity_page(query,null,null,14) with ordinality as r(payload,seq);
  perform pg_temp.check278(after is not distinct from before and jsonb_array_length(after)>0,
   'exact map page, inclusion and order '||(query-'vehicle_ids')::text);
 end loop;
 query:=scope||'{"viewport":[37,8,40,11]}';
 -- Aggregate scan order may change the last binary digits of a centroid.
 -- Cell bounds, IDs and counts still compare exactly.
 select jsonb_agg(pg_temp.cluster278(payload) order by payload->>'id') into before from public.public_capacity_clusters_pre_driver278(query) r(payload);
 select jsonb_agg(pg_temp.cluster278(payload) order by payload->>'id') into after from public.public_capacity_clusters(query) r(payload);
 perform pg_temp.check278(after is not distinct from before and jsonb_array_length(after)>0,'exact aggregate cells');
 query:=scope||'{"_profile_search_internal":"177"}';
 select jsonb_agg(payload order by seq) into before from public.capacity_search_public_profile_rows_pre_driver278(query) with ordinality as r(payload,seq);
 select jsonb_agg(payload order by seq) into after from public.capacity_search_public_profile_rows(query) with ordinality as r(payload,seq);
 perform pg_temp.check278(after is not distinct from before and jsonb_array_length(after)>0,'exact search candidates and order');
 update public.profiles set active=false where id=employee;
 perform pg_temp.check278(not exists(select 1 from public.example_market_assigned_drivers() where vehicle_id=fleet_truck),'inactive driver');
 update public.profiles set active=true where id=employee;
 delete from public.organization_members where user_id=employee and organization_id=fleet;
 perform pg_temp.check278(not exists(select 1 from public.example_market_assigned_drivers() where vehicle_id=fleet_truck),'expired employee membership');
 perform public.update_fleet_driver_access(owner_id,jsonb_build_object('driver_user_id',owner_id,'vehicle_id',fleet_truck,'can_manage_capacity',true,'can_manage_tracking',true));
 perform pg_temp.check278(exists(select 1 from public.example_market_assigned_drivers() where vehicle_id=fleet_truck and driver_id=owner_id),'fleet owner who drives');
 update auth.users set raw_app_meta_data='{}',raw_user_meta_data='{"fixture_source":"loadgistic"}' where id=owner_id;
 perform pg_temp.check278(not exists(select 1 from public.example_market_assigned_drivers() where vehicle_id=fleet_truck),'real owner and editable metadata excluded');
 perform public.set_provider_capacity_sharing(self_id,self_truck,'PRIVATE');
 perform pg_temp.check278(not exists(select 1 from public.example_market_assigned_drivers() where vehicle_id=self_truck),'private sharing opt out');
 perform pg_temp.parity278();
 raise notice 'PASS example driver scope, negative authority and pre-278 projections';
end $test$;
rollback;
