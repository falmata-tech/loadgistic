-- FEAT-CAP/FLT/FTR-001. Current fifteen-type catalogue; rollback-only fixtures.
begin;
create function pg_temp.expect_courier_denied(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;exception when others then if sqlerrm=expected then return;end if;raise;end;
 raise exception 'COURIER_EXPECTED_DENIAL_%',expected;
end $$;
do $test$
declare owner_id uuid:=gen_random_uuid();foreign_id uuid:=gen_random_uuid();employee_id uuid:=gen_random_uuid();
 org uuid:=gen_random_uuid();actor uuid;vehicle_id uuid;result jsonb;config constant text:='Pickup truck';payload jsonb;
 before_days text;before_slots text;signature text;role_name text;
begin
 foreach actor in array array[owner_id,employee_id,foreign_id] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(actor,actor||'@example.invalid',now(),now());
  update public.profiles set role=case when actor=owner_id then 'TRANSPORTER'::user_role else 'DRIVER'::user_role end,
    active=true where id=actor;
  perform public.accept_content_policy(actor,'2026-10-09');
 end loop;
 insert into public.organizations(id,name,handle,type) values(org,'Courier fixture','courier-'||owner_id,'TRANSPORT_COMPANY');
 insert into public.organization_members(user_id,organization_id,membership_role)
  values(owner_id,org,'OWNER'),(employee_id,org,'DRIVER');
 insert into public.drivers(user_id,organization_id,name,active) values(employee_id,org,'Delivery driver',true);
 insert into public.provider_profiles(user_id,business_name,handle) values(foreign_id,'Another fleet','other-'||foreign_id);
 select md5(coalesce(jsonb_agg(to_jsonb(d) order by d.id)::text,'')) into before_days from retired_showcase.featured_provider_days d;
 select md5(coalesce(jsonb_agg(to_jsonb(s) order by s.id)::text,'')) into before_slots from retired_showcase.featured_provider_slots s;
 result:=public.create_provider_vehicle(owner_id,jsonb_build_object('make','Synthetic','model','Courier','plate','COURIER-TEST','cargo_configuration',config,'use_basis','OWNED'));
 vehicle_id:=(result->>'id')::uuid;
 if vehicle_id is null or result->>'cargo_configuration'<>config or result->>'publication_status'<>'DRAFT'
  or not exists(select 1 from public.vehicles where id=vehicle_id and cargo_configuration=config and publication_status='DRAFT' and not trailer_interchangeable and cardinality(supported_trailer_configurations)=0)
  then raise exception 'COURIER_REGISTRATION_NOT_EXACT_DRAFT';end if;
 perform public.update_provider_vehicle_details(owner_id,jsonb_build_object('vehicle_id',vehicle_id,'make','Synthetic','model','Updated','plate','COURIER-TEST','cargo_configuration',config,'use_basis','PERMISSION'));
 if not exists(select 1 from public.vehicles where id=(result->>'id')::uuid and cargo_configuration=config and use_basis='PERMISSION') then raise exception 'COURIER_OWNER_EDIT_FAILED';end if;
 perform pg_temp.expect_courier_denied(format('select public.update_provider_vehicle_details(%L,%L::jsonb)',foreign_id,jsonb_build_object('vehicle_id',vehicle_id,'make','Foreign','model','Denied','plate','COURIER-TEST','cargo_configuration',config,'use_basis','OWNED')),'FORBIDDEN');
 perform pg_temp.expect_courier_denied(format('select public.create_provider_vehicle(%L,%L::jsonb)',employee_id,jsonb_build_object('make','Synthetic','model','Denied','plate','COURIER-TEST','cargo_configuration',config,'use_basis','OWNED')),'FORBIDDEN');
 perform pg_temp.expect_courier_denied(format('select public.set_provider_vehicle_attached_trailer(%L,%L::jsonb)',owner_id,jsonb_build_object('vehicle_id',vehicle_id,'cargo_configuration','Tractor + Container Trailer')),'NOT_INTERCHANGEABLE_TRACTOR');
 perform pg_temp.expect_courier_denied(format('select public.create_provider_vehicle(%L,%L::jsonb)',owner_id,jsonb_build_object('make','Synthetic','model','Denied','plate','COURIER-TEST','cargo_configuration',config,'use_basis','OWNED','trailer_interchangeable',true,'supported_trailer_configurations',jsonb_build_array('Tractor + Container Trailer'))),'INVALID_TRAILER_CONFIGURATION');
 payload:=jsonb_build_object('cargo_configuration',config,'status','EMPTY','updated_at',now(),'accepts_full_load',true,'accepts_partial_load',true);
 if public.capacity_payload_matches(payload,'{"vehicle_category":"Cargo van,Pickup truck","status":"EMPTY","load_type":"PTL"}') is not true
  or public.capacity_payload_matches(payload,'{"vehicle_category":"Cargo van"}') is not false
  or public.capacity_payload_matches(payload,'{"vehicle_category":"Cargo van,Pickup truck","status":"PARTIAL"}') is not false then raise exception 'COURIER_FILTER_COMPOSITION_FAILED';end if;
 perform pg_temp.expect_courier_denied(format('select public.create_provider_vehicle(%L,%L::jsonb)',owner_id,jsonb_build_object('make','Synthetic','model','Denied','plate','COURIER-TEST','cargo_configuration','Unlisted courier','use_basis','OWNED')),'INVALID_VEHICLE_CONFIGURATION');
 foreach signature in array array['Tractor + Container Trailer','Tractor + Heavy Equipment Trailer'] loop
  perform pg_temp.expect_courier_denied(format('select public.create_provider_vehicle(%L,%L::jsonb)',owner_id,
   jsonb_build_object('make','Synthetic','model','Denied','plate','DEPRECATED-TEST','cargo_configuration',signature,'use_basis','OWNED')),'INVALID_VEHICLE_CONFIGURATION');
  perform pg_temp.expect_courier_denied(format('select public.capacity_filter_values(%L,%L)',signature,'vehicle_category'),'INVALID_CAPACITY_FILTER');
 end loop;
 perform pg_temp.expect_courier_denied('select public.capacity_filter_values(''Courier car,Unknown'',''vehicle_category'')','INVALID_CAPACITY_FILTER');
 perform pg_temp.expect_courier_denied(format('select public.create_provider_vehicle(%L,%L::jsonb)',owner_id,jsonb_build_object('make','Synthetic','model','Denied','plate','COURIER-TEST','cargo_configuration','Courier Motorbike','use_basis','OWNED')),'INVALID_VEHICLE_CONFIGURATION');
 perform pg_temp.expect_courier_denied(format('select public.update_provider_vehicle_details(%L,%L::jsonb)',owner_id,jsonb_build_object('vehicle_id',vehicle_id,'make','Synthetic','model','Denied','plate','COURIER-TEST','cargo_configuration','Courier Motorbike','use_basis','OWNED')),'INVALID_VEHICLE_CONFIGURATION');
 if public.capacity_filter_values('Courier motorcycle,Courier car,Courier car','vehicle_category')
   is distinct from array['Courier car','Courier motorcycle'] then raise exception 'COURIER_FILTER_SELECTION_FAILED';end if;
 if public.capacity_filter_values('Pickup truck,Cargo van,Pickup truck','vehicle_category')<>array['Cargo van','Pickup truck'] then raise exception 'COURIER_FILTER_CANONICALIZATION_FAILED';end if;
 if before_days is distinct from(select md5(coalesce(jsonb_agg(to_jsonb(d) order by d.id)::text,'')) from retired_showcase.featured_provider_days d)
  or before_slots is distinct from(select md5(coalesce(jsonb_agg(to_jsonb(s) order by s.id)::text,'')) from retired_showcase.featured_provider_slots s) then raise exception 'SAVED_FEATURED_ROSTER_CHANGED';end if;
 -- A saved historical vehicle can still be identified and corrected. It cannot
 -- be promoted or start another on-duty report until the configuration changes.
 update public.vehicles set trailer_interchangeable=true,supported_trailer_configurations=array['Tractor + Container Trailer'],
   cargo_configuration='Tractor + Container Trailer',category='Tractor' where id=vehicle_id;
 perform public.update_provider_vehicle_details(owner_id,jsonb_build_object('vehicle_id',vehicle_id,'make','Synthetic','model','Retired','plate','ARCHIVED-TEST','cargo_configuration','Tractor + Container Trailer','use_basis','OWNED'));
 perform pg_temp.expect_courier_denied(format('select public.set_provider_vehicle_publication(%L,%L,%L)',owner_id,vehicle_id,'LIVE'),'INVALID_VEHICLE_CONFIGURATION');
 foreach role_name in array array['anon','authenticated'] loop
  foreach signature in array array['public.create_provider_vehicle(uuid,jsonb)','public.update_provider_vehicle_details(uuid,jsonb)','public.capacity_filter_values(text,text)',
   'public.freight_configuration_retired(text)','loadgistic_identity.valid_logistics_choices(text[],text[])'] loop
   if has_function_privilege(role_name,signature,'execute') then raise exception 'BROWSER_COURIER_COMMAND_EXPOSED';end if;
  end loop;
 end loop;
 raise notice 'PASS: cargo owner Add/Edit exact Draft types, foreign/employee/trailer/unknown denial, composed filters, archive integrity and saved rosters preserved';
end $test$;

-- Each new courier here
-- uses its own temporary driver and personal vehicle. Exercise the publication
-- and capacity commands as well as the catalog filters used in dispatch.
do $delivery$
declare
 actor uuid;provider uuid;vehicle uuid;signal uuid;config text;edit jsonb;
 catalog text[]:=array['Courier motorcycle','Courier car','Cargo van','Pickup truck','Pickup stake body',
  'Mini Open Body Truck','Mini Stake Body Truck','Mini Box Truck','Light Stake Body Truck','Light Box Truck',
  'Medium Stake Body Truck','Medium Box Truck','Heavy Rigid Stake Body Truck',
  'Heavy Rigid Stake Body Truck + Trailer','Tractor + Dry Van Trailer'];
begin
 if not loadgistic_identity.valid_logistics_choices(array['Freight brokerage','Third-party logistics','Courier delivery','Local distribution','Freight forwarding'],catalog)
  or loadgistic_identity.valid_logistics_choices(array['Local distribution','Local distribution'],catalog)
  or loadgistic_identity.valid_logistics_choices(array['Unknown service'],catalog)
  or not loadgistic_identity.valid_logistics_choices('{}',catalog)
  or loadgistic_identity.valid_logistics_choices('{}',array['Courier motorcycle','Courier motorcycle'])
  or loadgistic_identity.valid_logistics_choices('{}',array['Tractor + Heavy Equipment Trailer'])
  or not public.freight_configuration_retired('Tractor + Container Trailer')
  or not public.freight_configuration_retired('Tractor + Heavy Equipment Trailer')
  or exists(select from unnest(catalog) v where public.freight_configuration_retired(v))
  or public.capacity_filter_values(array_to_string(catalog,','),'vehicle_category')
    is distinct from array(select v from unnest(catalog) v order by v collate "C")
 then raise exception 'COURIER_CATALOG_DIVERGED';end if;
 foreach config in array array['Courier motorcycle','Courier car'] loop
  actor:=gen_random_uuid();provider:=gen_random_uuid();
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(actor,actor||'@example.invalid',now(),now());
  update public.profiles set role='DRIVER',active=true,drives_truck=true where id=actor;
  insert into public.provider_profiles(id,user_id,business_name,handle)
    values(provider,actor,'Local delivery','courier-'||left(actor::text,10));
  insert into public.company_pages(provider_profile_id,published) values(provider,true);
  perform public.accept_content_policy(actor,'2026-10-09');
  edit:=jsonb_build_object('make','Synthetic','model','Local','plate','LOCAL-'||left(actor::text,8),
   'cargo_configuration',config,'use_basis','OWNED');
  perform pg_temp.expect_courier_denied(format('select public.create_provider_vehicle(%L,%L::jsonb)',actor,
    edit||'{"trailer_interchangeable":true,"supported_trailer_configurations":["Tractor + Dry Van Trailer"]}'),
   'INVALID_TRAILER_CONFIGURATION');
  vehicle:=(public.create_provider_vehicle(actor,edit)->>'id')::uuid;
  if not exists(select from public.vehicles v where v.id=vehicle and v.cargo_configuration=config
    and v.publication_status='DRAFT' and not v.trailer_interchangeable and cardinality(v.supported_trailer_configurations)=0)
   then raise exception 'COURIER_MUST_START_AS_DRAFT';end if;
  edit:=edit||jsonb_build_object('vehicle_id',vehicle);
  perform public.update_provider_vehicle_details(actor,edit||'{"cargo_configuration":"Cargo van"}');
  perform public.update_provider_vehicle_details(actor,edit);
  perform public.update_fleet_driver_access(actor,jsonb_build_object('driver_user_id',actor,'vehicle_id',vehicle,
   'can_manage_tracking',true,'can_manage_capacity',true));
  perform public.set_provider_vehicle_publication(actor,vehicle,'LIVE');
  signal:=public.publish_provider_capacity(actor,jsonb_build_object('vehicle_id',vehicle,'status','EMPTY',
   'visibility','PRIVATE','sharing_mode','PRIVATE','availability_geometry','ROUTE','accepted_loads','FTL',
   'current_route_places',jsonb_build_array(jsonb_build_object('place_ref','builtin:addis ababa'),jsonb_build_object('place_ref','builtin:adama')),
   'location_source','DEVICE_OBSCURED','approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',10));
  if not exists(select from public.vehicles v join public.capacities c on c.vehicle_id=v.id
     where v.id=vehicle and v.cargo_configuration=config and v.publication_status='LIVE'
      and c.id=signal and c.market_status='EMPTY')
    or public.capacity_payload_matches(jsonb_build_object('cargo_configuration',config,'status','EMPTY','updated_at',now()),
      '{"vehicle_category":"Courier car,Courier motorcycle"}') is not true
    or public.capacity_payload_matches(jsonb_build_object('cargo_configuration',config,'status','EMPTY','updated_at',now()),
      '{"vehicle_category":"Cargo van"}') is not false
   then raise exception 'COURIER_CAPACITY_NOT_SELECTABLE %',config;end if;
 end loop;
end $delivery$;
rollback;
