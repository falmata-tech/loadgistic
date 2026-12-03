-- Use the assigned driver when their workspace grants planning authority.
-- A fleet owner can plan for its own truck without changing driver permissions.
create function pg_temp.example_capacity_author(driver uuid,manager uuid,vehicle uuid) returns uuid
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select case when exists(select 1 from public.provider_capacity_actor_scope(driver) scope
    where scope.workspace_access and scope.can_manage_capacity and public.fleet_actor_can_use_vehicle(driver,vehicle))
  then driver when exists(select 1 from public.provider_capacity_actor_scope(manager) scope
    where scope.workspace_access and scope.can_manage_capacity and public.fleet_actor_can_use_vehicle(manager,vehicle,true))
  then manager end
$$;

-- Called inside the operator's transaction, after binding an approved vehicle, its
-- exact driver assignment, owner and expected latest report. No business or auth setup.
create function pg_temp.write_example_network_trip(e jsonb,anchor date,expected_assignment uuid,expected_report uuid) returns jsonb language plpgsql as $trip$
declare ids jsonb:=e->'ids';v public.vehicles;driver uuid:=(ids->>'driver')::uuid;manager uuid:=(ids->>'owner')::uuid;
  author uuid;trip jsonb;authored jsonb;leg jsonb;desired jsonb;stops jsonb;prior jsonb;dropped jsonb;n integer;changed boolean;source_key text:='example-network-trip-v1/'||(e->>'vehicle');
begin
 select * into strict v from public.vehicles where id=(ids->>'vehicle')::uuid and active for update;
 if expected_assignment is null or expected_report is null or anchor is null or manager is null or driver is null
  or v.organization_id is distinct from (ids->>'organization')::uuid or v.provider_profile_id is distinct from (ids->>'profile')::uuid
  or not (public.capacity_example_account(v.organization_id,v.provider_profile_id)
     or (e->>'vehicle' in ('review-fleet','review-independent') and e->'preview'='false'::jsonb
       and public.business_vehicle_review_scope(v.id) and public.capacity_sharing_mode(v.id)='PRIVATE'
       and public.native_review_account_allowed(manager) and public.native_review_account_allowed(driver)))
  or not exists(select 1 from auth.users u where u.id=driver and u.deleted_at is null and
    (u.raw_app_meta_data->>'fixture_source' in('loadgistic','loadgistic-production-pilot-v1')
     or (e->>'vehicle' in ('review-fleet','review-independent') and public.native_review_account_allowed(driver))))
  or not (exists(select 1 from public.organization_members m where m.organization_id=v.organization_id and m.user_id=manager and m.membership_role='OWNER')
       or exists(select 1 from public.provider_profiles p where p.id=v.provider_profile_id and p.user_id=manager))
  or public.capacity_active_driver_id(v.id) is distinct from driver
  or not exists(select 1 from public.driver_vehicle_assignments a where a.id=expected_assignment and a.vehicle_id=v.id and a.driver_user_id=driver and a.active)
  or expected_report is distinct from (select c.id from public.capacities c where c.vehicle_id=v.id order by updated_at desc,id desc limit 1)
  or not exists(select 1 from public.cargo_photo_vehicle_routes(v.id) r where r.is_current)
  then raise exception 'EXAMPLE_TRIP_BINDING_CHANGED %',e->>'vehicle';end if;
  author:=pg_temp.example_capacity_author(driver,manager,v.id);
  if author is null then raise exception 'EXAMPLE_TRIP_AUTHOR_REQUIRED %',e->>'vehicle';end if;
  trip:=public.vehicle_trip_workspace(author,v.id);
  authored:='[]';n:=0;
  for leg in select value from jsonb_array_elements(e->'plans') loop
    select jsonb_agg(jsonb_build_object('place_ref',value) order by ord) into stops from jsonb_array_elements_text(leg->'stops') with ordinality x(value,ord);
    desired:=jsonb_build_object('points',stops,'inquiries',leg->'inquiries','reserved',leg->'reserved','confirm_estimate',coalesce((e->>'confirm_estimate')::boolean,false),
      'starts',(anchor+(leg->>'day')::integer+make_time(coalesce((leg->>'departureHour')::integer,5),0,0)) at time zone 'UTC',
      'ends',(anchor+(leg->>'day')::integer+make_time(coalesce((leg->>'arrivalHour')::integer,15),0,0)) at time zone 'UTC');
    select saved into prior from jsonb_array_elements(trip->'legs') saved
      where (select jsonb_agg(pt->>'place_ref' order by ord)
        from jsonb_array_elements(saved->'route_points') with ordinality q(pt,ord))=leg->'stops' limit 1;
    if prior is not null then desired:=desired||jsonb_build_object('route_id',prior->'route_id');end if;
    authored:=authored||jsonb_build_array(desired);n:=n+1;
  end loop;
  for dropped in select saved from jsonb_array_elements(trip->'legs') saved where not exists(
    select 1 from jsonb_array_elements(authored) kept where kept->>'route_id'=saved->>'route_id') loop
    -- The original local Fikru fixture deliberately included four authored trips.
    -- Only its two exact retired examples can be removed, with no linked evidence.
    if e->>'vehicle'<>'veh-public-owner-05' or not exists(select 1 from public.audit_logs a where
      a.action='EXAMPLE_NETWORK_TRIP' and a.entity_id=expected_assignment and a.details->>'source'=source_key
      and a.details->>'revision'=trip->>'revision') or
      (select jsonb_agg(pt->>'place_ref' order by ord) from jsonb_array_elements(dropped->'route_points') with ordinality q(pt,ord))
       not in('["builtin:woldiya","builtin:semera"]'::jsonb,'["builtin:awash","builtin:semera"]'::jsonb)
      or exists(select 1 from public.cargo_space_photos where vehicle_id=v.id and route_id=(dropped->>'route_id')::uuid)
      or exists(select 1 from public.cargo_space_photo_requests where vehicle_id=v.id and route_id=(dropped->>'route_id')::uuid)
      then raise exception 'EXAMPLE_ITINERARY_EDITED %',e->>'vehicle';end if;
  end loop;
  changed:=coalesce((e->>'confirm_estimate')::boolean,false) or jsonb_array_length(trip->'legs')<>n or exists(select 1 from jsonb_array_elements(authored) with ordinality x(j,i)
    where (trip->'legs'->(i::integer-1)->>'starts')::timestamptz is distinct from (j->>'starts')::timestamptz
      or (trip->'legs'->(i::integer-1)->>'ends')::timestamptz is distinct from (j->>'ends')::timestamptz
      or trip->'legs'->(i::integer-1)->'reserved' is distinct from j->'reserved' or trip->'legs'->(i::integer-1)->'inquiries' is distinct from j->'inquiries')
  ;
  if changed then
    if (trip->>'revision')::integer>0 and not exists(select 1 from public.audit_logs a where a.action='EXAMPLE_NETWORK_TRIP' and a.entity_id=expected_assignment and a.details->>'source'=source_key and a.details->>'revision'=trip->>'revision')
      then raise exception 'EXAMPLE_ITINERARY_EDITED %',e->>'vehicle';end if;
    trip:=public.vehicle_trip_workspace(author,v.id,trip||jsonb_build_object('legs',authored));
  end if;
  if not exists(select 1 from public.audit_logs a where a.action='EXAMPLE_NETWORK_TRIP' and a.entity_id=expected_assignment and a.details->>'source'=source_key and a.details->>'revision'=trip->>'revision') then
    insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details) values(author,'EXAMPLE_NETWORK_TRIP','driver_vehicle_assignment',expected_assignment,jsonb_build_object('source',source_key,'revision',trip->'revision'));
  end if;
  if e->'preview'='true'::jsonb and public.capacity_public_policy_allows(v.id)
    and public.capacity_sharing_mode(v.id) in('PUBLIC','BOTH') and exists(
     select 1 from public.capacities c where c.id=expected_report and c.visibility='OPEN') then
    insert into public.example_capacity_route_previews as existing(vehicle_id,organization_id,provider_profile_id,assignment_id,driver_id,plan_revision,legs)
    select v.id,v.organization_id,v.provider_profile_id,expected_assignment,driver,(trip->>'revision')::int,
      jsonb_agg(jsonb_build_object('geometry','ROUTE','route_id',leg.value->'route_id','starts',leg.value->'starts','ends',leg.value->'ends',
      'reserved',leg.value->'reserved','space_updated_at',leg.value->'space_updated_at','inquiries',leg.value->'inquiries',
      'route_points',(select jsonb_agg(jsonb_build_object('place_ref',pt.value->'place_ref','label',pt.value->'label','lat',pt.value->'lat','lng',pt.value->'lng') order by pt.n)
        from jsonb_array_elements(leg.value->'route_points') with ordinality pt(value,n))) order by leg.n)
    from jsonb_array_elements(trip->'legs') with ordinality leg(value,n)
    on conflict(vehicle_id) do update set organization_id=excluded.organization_id,provider_profile_id=excluded.provider_profile_id,
      assignment_id=excluded.assignment_id,driver_id=excluded.driver_id,plan_revision=excluded.plan_revision,legs=excluded.legs
    where (existing.organization_id,existing.provider_profile_id,existing.assignment_id,existing.driver_id,existing.plan_revision,existing.legs)
     is distinct from (excluded.organization_id,excluded.provider_profile_id,excluded.assignment_id,excluded.driver_id,excluded.plan_revision,excluded.legs);
  elsif e->'preview'='false'::jsonb then
    delete from public.example_capacity_route_previews where vehicle_id=v.id and assignment_id=expected_assignment and driver_id=driver;
  end if;
  return trip;

end $trip$;

create function pg_temp.apply_example_network_trip(e jsonb,anchor date,expected_assignment uuid,expected_report uuid) returns jsonb
language plpgsql as $$
begin
 if not public.capacity_example_account((e#>>'{ids,organization}')::uuid,(e#>>'{ids,profile}')::uuid)
 then raise exception 'EXAMPLE_TRIP_OWNER_REQUIRED';end if;
 return pg_temp.write_example_network_trip(e,anchor,expected_assignment,expected_report);
end $$;
