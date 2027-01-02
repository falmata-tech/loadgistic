-- FEAT-VER/FLT/PLY-001: owner controls, fixture provenance and vehicle visibility.
-- Synthetic identities, real commands and rollback-only execution.
begin;
create function pg_temp.publication_scope_denied(command text,expected text) returns void language plpgsql as $$
begin
 begin execute command;exception when others then if sqlerrm=expected then return;end if;raise;end;
 raise exception 'PUBLICATION_SCOPE_DENIAL_MISSING';
end $$;
do $scope$
declare owner_id uuid:=gen_random_uuid();business_owner uuid:=gen_random_uuid();provider uuid:=gen_random_uuid();org uuid:=gen_random_uuid();
 truck uuid;origin_ref text;destination_ref text;capacity_command jsonb;capacity_id uuid;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values
 (owner_id,owner_id||'@example.test',now(),'{}','{}'),(business_owner,business_owner||'@example.test',now(),'{}','{}');
 update profiles set active=true,role='DRIVER',drives_truck=true where id=owner_id;
 update profiles set active=true,role='TRANSPORTER' where id=business_owner;
 insert into provider_profiles(id,user_id,business_name,handle,public_visibility) values(provider,owner_id,'Synthetic private scope','scope-'||owner_id,'PRIVATE');
 insert into organizations(id,name,handle,type,public_visibility) values(org,'Synthetic private business','scope-'||business_owner,'TRANSPORT_COMPANY','PRIVATE');
 insert into organization_members(user_id,organization_id,membership_role) values(business_owner,org,'OWNER');
 perform accept_content_policy(owner_id,'2026-10-09');perform accept_content_policy(business_owner,'2026-10-09');
 if not provider_scope_can_publish(null,provider) or not provider_scope_can_publish(org,null)
 then raise exception 'PRIVATE_VALID_OWNER_LOST_FREE_SLOT';end if;
 if provider_scope_can_publish(null,null) or provider_scope_can_publish(org,provider)
 then raise exception 'PUBLICATION_SCOPE_XOR_IGNORED';end if;
 if provider_scope_can_publish(gen_random_uuid(),null) or provider_scope_can_publish(null,gen_random_uuid())
 then raise exception 'UNKNOWN_SCOPE_GOT_FREE_SLOT';end if;
 update profiles set active=false where id in(owner_id,business_owner);
 if provider_scope_can_publish(null,provider) or provider_scope_can_publish(org,null)
 then raise exception 'INACTIVE_OWNER_GOT_FREE_SLOT';end if;
 update profiles set active=true where id in(owner_id,business_owner);
 update auth.users set deleted_at=now() where id in(owner_id,business_owner);
 if provider_scope_can_publish(null,provider) or provider_scope_can_publish(org,null)
 then raise exception 'DELETED_OWNER_GOT_FREE_SLOT';end if;
 update auth.users set deleted_at=null where id in(owner_id,business_owner);
 update profiles set role='TRANSPORTER' where id=owner_id;
 update profiles set role='DRIVER' where id=business_owner;
 if provider_scope_can_publish(null,provider) or provider_scope_can_publish(org,null)
 then raise exception 'WRONG_OWNER_ROLE_GOT_FREE_SLOT';end if;
 update profiles set role='DRIVER' where id=owner_id;
 update profiles set role='TRANSPORTER' where id=business_owner;
 update organizations set type='ENTERPRISE_SHIPPER' where id=org;
 if provider_scope_can_publish(org,null) then raise exception 'NON_PROVIDER_ORGANIZATION_GOT_FREE_SLOT';end if;
 update organizations set type='TRANSPORT_COMPANY' where id=org;
 delete from organization_members where user_id=business_owner and organization_id=org;
 if provider_scope_can_publish(org,null) then raise exception 'OWNERLESS_ORGANIZATION_GOT_FREE_SLOT';end if;
 insert into organization_members(user_id,organization_id,membership_role) values(business_owner,org,'OWNER');
 truck:=(create_provider_vehicle(owner_id,'{"make":"Isuzu","model":"Publication scope","plate":"SCOPE-DRAFT","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(owner_id,jsonb_build_object('driver_user_id',owner_id,'vehicle_id',truck,'can_manage_capacity',true,'can_manage_tracking',true));
 select id into strict origin_ref from place_catalog where normalized_name='addis ababa' limit 1;
 select id into strict destination_ref from place_catalog where normalized_name='adama' limit 1;
 capacity_command:=jsonb_build_object('vehicle_id',truck,'status','EMPTY','visibility','PRIVATE','availability_geometry','ROUTE','accepted_loads','FTL',
  'current_route_places',jsonb_build_array(jsonb_build_object('place_ref',origin_ref),jsonb_build_object('place_ref',destination_ref)),
  'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20);
 perform pg_temp.publication_scope_denied(format('select publish_provider_capacity(%L,%L)',owner_id,capacity_command),'TRUCK_NOT_LIVE');
 if exists(select 1 from capacities where vehicle_id=truck and coalesce(market_status,status::text) in('EMPTY','PARTIAL'))
 then raise exception 'DRAFT_CAPACITY_SAVED';end if;
 perform set_provider_vehicle_publication(owner_id,truck,'LIVE');
 capacity_id:=publish_provider_capacity(owner_id,capacity_command);
 if not exists(select 1 from capacities where id=capacity_id and vehicle_id=truck and coalesce(market_status,status::text)='EMPTY')
 then raise exception 'FIRST_FREE_LIVE_CAPACITY_NOT_SAVED';end if;
end $scope$;

do $example_fleet$
declare
 owner_id uuid := gen_random_uuid();
 replacement_owner uuid := gen_random_uuid();
 fleet_id uuid := gen_random_uuid();
 vehicle_a uuid;
 vehicle_b uuid;
 vehicle_c uuid;
 origin_ref text;
 destination_ref text;
 capacity_command jsonb;
 directory jsonb;
 first_vehicle jsonb;
 trip jsonb;
 preview jsonb;
 vehicle_command constant jsonb :=
   '{"make":"Isuzu","model":"Synthetic fleet","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}';
 source_metadata constant jsonb := '{"fixture_source":"loadgistic-production-pilot-v1"}';
begin
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values
 (owner_id,owner_id||'@example.test',now(),'{}',source_metadata),
 (replacement_owner,replacement_owner||'@example.test',now(),source_metadata,'{}');
 update public.profiles set active=true,role='TRANSPORTER',drives_truck=true
 where id in(owner_id,replacement_owner);
 insert into public.organizations(id,name,handle,type,public_visibility)
 values(fleet_id,'Synthetic example fleet','example-fleet-'||left(fleet_id::text,8),'TRANSPORT_COMPANY','PUBLIC');
 insert into public.organization_members(user_id,organization_id,membership_role) values(owner_id,fleet_id,'OWNER');
 perform public.accept_content_policy(owner_id,'2026-10-09');
 vehicle_a := (public.create_provider_vehicle(owner_id,vehicle_command||'{"plate":"EXAMPLE-FLEET-A"}')->>'id')::uuid;
 vehicle_b := (public.create_provider_vehicle(owner_id,vehicle_command||'{"plate":"EXAMPLE-FLEET-B"}')->>'id')::uuid;
 vehicle_c := (public.create_provider_vehicle(owner_id,vehicle_command||'{"plate":"EXAMPLE-FLEET-C"}')->>'id')::uuid;
 -- Simulate imported Live vehicles that predate the publication gate.
 update public.vehicles set publication_status='LIVE' where id in(vehicle_a,vehicle_b);
 insert into loadgistic_identity.example_fleet_vehicles values
 (vehicle_a,fleet_id,owner_id,'loadgistic-production-pilot-v1');
 if loadgistic_identity.example_fleet_can_publish(fleet_id) then raise exception 'PARTIAL_EXAMPLE_FLEET_ENROLLED';end if;
 insert into loadgistic_identity.example_fleet_vehicles values
 (vehicle_b,fleet_id,owner_id,'loadgistic-production-pilot-v1');
 if loadgistic_identity.example_fleet_can_publish(fleet_id) then raise exception 'USER_METADATA_ENROLLED_EXAMPLE_FLEET';end if;
 update auth.users set raw_app_meta_data=source_metadata where id=owner_id;
 if not loadgistic_identity.example_fleet_can_publish(fleet_id) or not public.provider_scope_can_publish(fleet_id,null)
   or public.provider_vehicle_discovery_allows(vehicle_a) or public.provider_vehicle_discovery_allows(vehicle_b)
   or public.provider_vehicle_discovery_allows(vehicle_c)
 then raise exception 'MANAGED_EXAMPLE_ENROLLMENT_BYPASSED_VEHICLE_PROOF';end if;
 if (public.provider_vehicle_authority_state(vehicle_a)->>'qualifiesProvider')::boolean
   or exists(select 1 from public.current_provider_vehicle_authority_rows where organization_id=fleet_id)
 then raise exception 'EXAMPLE_ENROLLMENT_GRANTED_AUTHORITY';end if;
 insert into public.company_pages(organization_id,published,account_name) values(fleet_id,true,'Synthetic example fleet');
 select entry into strict directory from public.transporter_directory_page('',('example-fleet-'||left(fleet_id::text,8))) entry;
 select entry into strict first_vehicle from jsonb_array_elements(directory->'trucks') entry where entry->>'id'=vehicle_a::text;
 if directory->>'example' is distinct from 'true' or jsonb_array_length(directory->'trucks')<>2
  or not first_vehicle @> '{"ownership":false,"licence":false,"permission":false}'::jsonb
  or public.public_provider_page_details(fleet_id,null)->>'directory_truck_count' is distinct from '2'
  or public.public_provider_vehicle_visible(vehicle_a)
 then raise exception 'EXAMPLE_PUBLIC_PROFILE_PREVIEW_CHANGED';end if;

 perform public.update_fleet_driver_access(owner_id,jsonb_build_object(
   'driver_user_id',owner_id,'vehicle_id',vehicle_a,'can_manage_capacity',true,'can_manage_tracking',true));
 select id into strict origin_ref from public.place_catalog where normalized_name='addis ababa' limit 1;
 select id into strict destination_ref from public.place_catalog where normalized_name='adama' limit 1;
 capacity_command:=jsonb_build_object('vehicle_id',vehicle_a,'status','EMPTY','visibility','PUBLIC','sharing_mode','PUBLIC',
  'availability_geometry','ROUTE','accepted_loads','FTL',
  'current_route_places',jsonb_build_array(jsonb_build_object('place_ref',origin_ref),jsonb_build_object('place_ref',destination_ref)),
  'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20);
 perform public.publish_provider_capacity(owner_id,capacity_command);
 trip:=public.vehicle_trip_workspace(owner_id,vehicle_a);
 trip:=public.vehicle_trip_workspace(owner_id,vehicle_a,trip||jsonb_build_object('legs',jsonb_build_array(jsonb_build_object(
  'points',capacity_command->'current_route_places','inquiries',false,'reserved',0,
  'starts',now()+interval '2 days','ends',now()+interval '3 days'))));
 insert into public.example_capacity_route_previews(vehicle_id,organization_id,assignment_id,driver_id,plan_revision,legs)
 values(vehicle_a,fleet_id,(trip->>'assignment')::uuid,owner_id,(trip->>'revision')::int,trip->'legs');
 select payload into strict preview from public.public_capacity_page(jsonb_build_object('vehicle_ids',jsonb_build_array(vehicle_a),'example_itineraries',true));
 if not public.capacity_example_account(fleet_id,null) or preview->>'example_itinerary' is distinct from 'true'
  or jsonb_array_length(preview->'planned_legs') is distinct from 1
 then raise exception 'EXAMPLE_DISPATCH_PREVIEW_CHANGED';end if;
 -- The planned-route shortlist may remove an incompatible vehicle before
 -- expansion, but must keep all approved matches across selected categories.
 if not exists(
  select from public.public_capacity_page(jsonb_build_object(
    'vehicle_ids',jsonb_build_array(vehicle_a),'example_itineraries',true,
    'route_scope','PLANNED','vehicle_category','Cargo van, Mini Box Truck,Mini Box Truck'))
  where payload->>'vehicle_id'=vehicle_a::text and payload->'planned_legs'=preview->'planned_legs'
 ) then raise exception 'PLANNED_CATEGORY_MATCH_MISSING';end if;
 if exists(
  select from public.public_capacity_page(jsonb_build_object(
    'vehicle_ids',jsonb_build_array(vehicle_a),'example_itineraries',true,
    'route_scope','PLANNED','vehicle_category','Cargo van'))
 ) then raise exception 'PLANNED_CATEGORY_MISMATCH';end if;
 perform public.set_provider_capacity_sharing(owner_id,vehicle_a,'PRIVATE');
 if exists(select from public.example_market_vehicle_ids() as exposed where exposed.vehicle_id=vehicle_a)
  or exists(select from public.authored_example_route_snapshots() as exposed where exposed.vehicle_id=vehicle_a)
 then raise exception 'PRIVATE_EXAMPLE_CAPACITY_PREVIEW_EXPOSED';end if;
 perform public.set_provider_vehicle_publication(owner_id,vehicle_c,'LIVE');
 if public.provider_vehicle_discovery_allows(vehicle_c) or loadgistic_identity.example_fleet_preview_allows(vehicle_a)
  or loadgistic_identity.example_fleet_preview_allows(vehicle_c) then raise exception 'UNLISTED_VEHICLE_BYPASSED_PROOF';end if;

 perform public.publish_provider_capacity(owner_id,capacity_command||'{"visibility":"PRIVATE","sharing_mode":"PRIVATE"}'::jsonb);
 if public.capacity_sharing_mode(vehicle_a) <> 'PRIVATE' then raise exception 'EXAMPLE_ENROLLMENT_CHANGED_SHARING';end if;

 if loadgistic_identity.example_fleet_can_publish(fleet_id) then raise exception 'UNLISTED_LIVE_VEHICLE_ALLOWED';end if;
 update public.vehicles set publication_status='DRAFT' where id=vehicle_c;
 update public.organizations set public_visibility='PRIVATE' where id=fleet_id;
 if loadgistic_identity.example_fleet_preview_allows(vehicle_a) then raise exception 'PRIVATE_PROFILE_PREVIEW_ALLOWED';end if;
 update public.organizations set public_visibility='PUBLIC' where id=fleet_id;
 update public.organizations set content_hidden=true where id=fleet_id;
 if loadgistic_identity.example_fleet_preview_allows(vehicle_a) then raise exception 'HIDDEN_EXAMPLE_FLEET_ALLOWED';end if;
 update public.organizations set content_hidden=false,review_workspace=true where id=fleet_id;
 if loadgistic_identity.example_fleet_preview_allows(vehicle_a) then raise exception 'REVIEW_EXAMPLE_FLEET_ALLOWED';end if;
 update public.organizations set review_workspace=false where id=fleet_id;
 delete from public.organization_members where organization_id=fleet_id and user_id=owner_id;
 insert into public.organization_members(user_id,organization_id,membership_role) values(replacement_owner,fleet_id,'OWNER');
 if loadgistic_identity.example_fleet_preview_allows(vehicle_a) then raise exception 'REPLACEMENT_OWNER_INHERITED_EXAMPLE_ENROLLMENT';end if;
 if exists (
  select 1 from unnest(array['anon','authenticated','service_role']) role_name
  where has_table_privilege(role_name,'loadgistic_identity.example_fleet_vehicles','SELECT,INSERT,UPDATE,DELETE')
    or has_function_privilege(role_name,'loadgistic_identity.example_fleet_can_publish(uuid)','EXECUTE')
    or has_function_privilege(role_name,'loadgistic_identity.example_fleet_preview_allows(uuid)','EXECUTE')
 ) then raise exception 'APPLICATION_ROLE_CAN_MANAGE_EXAMPLE_ENROLLMENT';end if;
 raise notice 'PASS: public sample rows preserve a real proof denial and obey preview scope and privacy';
end $example_fleet$;
rollback;
