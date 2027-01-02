-- Transaction-local utilities for a frozen generation of operator-owned examples.
create function pg_temp.example_generation_report_id(vehicle uuid,generation_key text) returns uuid
language sql immutable strict as $$select md5('loadgistic-example-generation-v2/'||vehicle::text||'/'||generation_key)::uuid$$;

create function pg_temp.write_example_current_report(e jsonb,anchor timestamptz,expected_report uuid) returns uuid
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare
 vehicle uuid:=(e#>>'{ids,vehicle}')::uuid; driver uuid:=(e#>>'{ids,driver}')::uuid; c public.capacities;
 manager uuid:=(e#>>'{ids,owner}')::uuid; author uuid;
 generated_id uuid:=pg_temp.example_generation_report_id(vehicle,e->>'generation_key');
 generation_time timestamptz; body jsonb; points jsonb; first_stop jsonb; last_stop jsonb;
 state text; columns text; simulated boolean; catalog_managed boolean; current_day date:=(anchor at time zone 'UTC')::date;
begin
 if generated_id is null or anchor is null or expected_report is null then raise exception 'EXAMPLE_GENERATION_BINDING_REQUIRED';end if;
 select * into strict c from public.capacities where vehicle_id=vehicle order by updated_at desc,id desc limit 1 for update;
 if c.id<>expected_report or public.capacity_active_driver_id(vehicle) is distinct from driver then raise exception 'EXAMPLE_CURRENT_REPORT_CHANGED';end if;
 author:=pg_temp.example_capacity_author(driver,manager,vehicle);
 if author is null then raise exception 'EXAMPLE_REPORT_AUTHOR_REQUIRED %',e->>'vehicle';end if;
 state:=coalesce(c.market_status,c.status::text);
 select exists(select 1 from public.demo_world_control control join public.demo_world_targets target on target.vehicle_id=vehicle
   where control.id=1 and control.enabled and target.scenario_paused_at is null) into catalog_managed;
 if catalog_managed and (state not in('EMPTY','PARTIAL') or not public.usable_planned_route(c.availability_geometry,c.current_route_points_json)
    or c.route_instance_id is null) then raise exception 'EXAMPLE_SIMULATOR_INPUT_CHANGED %',e->>'vehicle';end if;
 if (state='OFF_DUTY') is distinct from (e->'current'='null'::jsonb) or
    state<>'OFF_DUTY' and state is distinct from e#>>'{current,status}' then raise exception 'EXAMPLE_CURRENT_STATUS_CHANGED';end if;
 -- A row published during the same fresh setup may be milliseconds newer than
 -- the frozen anchor. Always sort the new confirmation after the example it replaces.
 if c.updated_at>clock_timestamp()+interval '2 minutes' then raise exception 'EXAMPLE_CURRENT_REPORT_IN_FUTURE';end if;
 generation_time:=greatest(anchor,c.updated_at+interval '1 microsecond');
 body:=to_jsonb(c)||jsonb_build_object('id',generated_id,'updated_at',generation_time,'updated_by',author,
    'expires_at',generation_time+interval '24 hours','demo_epoch',null);
 if state<>'OFF_DUTY' then
  if public.usable_planned_route(c.availability_geometry,c.current_route_points_json) then
   points:=c.current_route_points_json;
  else
   points:=public.provider_capacity_place_points((select jsonb_agg(jsonb_build_object('place_ref',stop) order by n)
    from jsonb_array_elements_text(e#>'{current,stops}') with ordinality q(stop,n)),2,5,'EXAMPLE_CURRENT_ROUTE_MISSING');
  end if;
  first_stop:=points->0;last_stop:=points->-1;
  body:=body||jsonb_build_object('availability_geometry','ROUTE','movement_scope',coalesce(c.movement_scope,'INTERCITY'),
    'current_route_points_json',points,'origin',first_stop->'label','destination',last_stop->'label',
    'current_route_origin',first_stop->'label','current_route_destination',last_stop->'label',
    'corridor',concat(first_stop->>'label',' → ',last_stop->>'label'),
    'origin_place_ref',first_stop->'place_ref','current_origin_place_ref',first_stop->'place_ref',
    'origin_lat',first_stop->'lat','current_origin_lat',first_stop->'lat','origin_lng',first_stop->'lng','current_origin_lng',first_stop->'lng',
    'destination_place_ref',last_stop->'place_ref','current_destination_place_ref',last_stop->'place_ref',
    'destination_lat',last_stop->'lat','current_destination_lat',last_stop->'lat','destination_lng',last_stop->'lng','current_destination_lng',last_stop->'lng',
    'travel_date',current_day,'current_route_date',current_day,'journey_start_at',generation_time-interval '1 hour',
    'journey_end_at',generation_time+interval '3 hours','available_again_date',case when c.available_again_date is not null then current_day+1 end,
    'local_place_ref',null,'local_place_label',null,'local_center_lat',null,'local_center_lng',null,'local_radius_km',null,'work_radius_km',null,
    'capacity_area_until',null,'capacity_area_center_place_ref',null,'capacity_area_center_label',null,'capacity_area_center_lat',null,'capacity_area_center_lng',null,'capacity_area_boundary_json','[]'::jsonb);
  if state='PARTIAL' then
   body:=body||jsonb_build_object('available_percent_reported_at',generation_time,'available_percent_reported_by',author,
     'available_percent_reported_driver_id',driver);
  end if;
  -- Preserve the last actual observation and its age whenever a real device
  -- or a running simulator controls this truck. No device stream receives a fix.
  select not exists(select 1 from public.phone_location_bindings b where b.vehicle_id=vehicle and b.revoked_at is null and b.expires_at>now())
   and not exists(select 1 from public.vehicle_driver_locations d where d.vehicle_id=vehicle and (d.phone_binding_id is not null or d.demo_epoch is null))
   and not exists(select 1 from public.telematics_location_sources s where s.vehicle_id=vehicle and s.selected_by is not null)
   and not exists(select 1 from public.telematics_device_assignments a where a.vehicle_id=vehicle and a.ended_at is null)
   and not exists(select 1 from public.demo_motion_targets t where t.vehicle_id=vehicle and t.state in('RUNNING','REAL'))
   and c.location_source is distinct from 'TELEMATICS' into simulated;
  if simulated and not catalog_managed then
   body:=body||jsonb_build_object('location_source','EXAMPLE','example_location_source',e->>'exampleLocationSource','location_lat',first_stop->'lat','location_lng',first_stop->'lng',
    'location_place_ref',first_stop->'place_ref','location_area',first_stop->'label','location_updated_at',generation_time);
  end if;
 end if;
 select string_agg(quote_ident(attname),',' order by attnum) into columns from pg_attribute
 where attrelid='public.capacities'::regclass and attnum>0 and not attisdropped and attgenerated='' and attidentity='';
 execute format('insert into public.capacities(%1$s) select %1$s from jsonb_populate_record(null::public.capacities,$1)',columns) using body;
 if catalog_managed then
  insert into public.example_capacity_refresh_checkpoints(report_id,predecessor_id) values(generated_id,c.id);
  if not public.demo_world_capacity_checkpoint(generated_id,c.id) then raise exception 'EXAMPLE_SIMULATOR_CHECKPOINT_CHANGED %',e->>'vehicle';end if;
 end if;
 return generated_id;
end $$;

create function pg_temp.apply_example_network_generation(e jsonb,anchor timestamptz,generation_key text,expected_assignment uuid,expected_report uuid) returns jsonb
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare
 vehicle uuid:=(e#>>'{ids,vehicle}')::uuid; owner_id uuid:=(e#>>'{ids,owner}')::uuid; driver uuid:=(e#>>'{ids,driver}')::uuid;
 v public.vehicles; new_id uuid; trip jsonb; receipt jsonb;
begin
 if generation_key is null or generation_key !~ '^[A-Za-z0-9][A-Za-z0-9:._-]{0,119}$' or anchor is null then raise exception 'INVALID_EXAMPLE_GENERATION';end if;
 select * into strict v from public.vehicles where id=vehicle and active for update;
 if not public.capacity_example_account(v.organization_id,v.provider_profile_id)
  or v.organization_id is distinct from (e#>>'{ids,organization}')::uuid or v.provider_profile_id is distinct from (e#>>'{ids,profile}')::uuid
  or not exists(select 1 from auth.users u where u.id=owner_id and u.deleted_at is null
     and u.raw_app_meta_data->>'fixture_source' in('loadgistic','loadgistic-production-pilot-v1'))
  or not (exists(select 1 from public.organization_members m where m.organization_id=v.organization_id and m.membership_role='OWNER' and m.user_id=owner_id)
    or exists(select 1 from public.provider_profiles p where p.id=v.provider_profile_id and p.user_id=owner_id))
  or driver is null or not exists(select 1 from auth.users u where u.id=driver and u.deleted_at is null and u.raw_app_meta_data->>'fixture_source' in('loadgistic','loadgistic-production-pilot-v1'))
  or not exists(select 1 from public.driver_vehicle_assignments a where a.id=expected_assignment and a.active and a.vehicle_id=vehicle and a.driver_user_id=driver)
  then raise exception 'EXAMPLE_GENERATION_OWNER_CHANGED %',e->>'vehicle';end if;
 new_id:=pg_temp.example_generation_report_id(vehicle,generation_key);
 select a.details into receipt from public.audit_logs a where a.entity_id=vehicle and a.action='EXAMPLE_NETWORK_GENERATION' and a.details->>'generation'=generation_key;
 if receipt is not null then
  if receipt->>'report' is distinct from new_id::text or (receipt->>'asOf')::timestamptz is distinct from anchor
   or new_id is distinct from (select c.id from public.capacities c where c.vehicle_id=vehicle order by c.updated_at desc,c.id desc limit 1)
   or (receipt->>'planRevision')::integer is distinct from (select p.revision from public.vehicle_trip_plans p where p.assignment_id=expected_assignment and e->'current'<>'null'::jsonb)
   then raise exception 'EXAMPLE_GENERATION_RECEIPT_CHANGED';end if;
  return receipt;
 end if;
 if exists(select 1 from public.capacities c where c.id=new_id) then raise exception 'EXAMPLE_GENERATION_ID_COLLISION';end if;
 new_id:=pg_temp.write_example_current_report(e||jsonb_build_object('generation_key',generation_key),anchor,expected_report);
 if jsonb_array_length(e->'plans')>0 then
  trip:=pg_temp.write_example_network_trip(e||jsonb_build_object('confirm_estimate',true),(anchor at time zone 'UTC')::date,expected_assignment,new_id);
 end if;
 receipt:=jsonb_build_object('generation',generation_key,'asOf',anchor,'vehicle',e->>'vehicle','report',new_id,'previous',expected_report,
  'planRevision',trip->'revision','planned',coalesce(jsonb_array_length(trip->'legs'),0));
 insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details) values(owner_id,'EXAMPLE_NETWORK_GENERATION','vehicle',vehicle,receipt);
 return receipt;
end $$;
