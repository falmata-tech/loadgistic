-- Keep enrolled sample vehicles in public previews without granting vehicle authority.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030358);

create function loadgistic_identity.example_fleet_preview_allows(target_vehicle_id uuid)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select exists (
  select 1 from loadgistic_identity.example_fleet_vehicles enrollment
  join public.vehicles vehicle on vehicle.id=enrollment.vehicle_id and vehicle.organization_id=enrollment.organization_id
  join public.organizations fleet on fleet.id=vehicle.organization_id
  where enrollment.vehicle_id=target_vehicle_id and vehicle.provider_profile_id is null
    and vehicle.active and vehicle.publication_status='LIVE'
    and fleet.public_visibility='PUBLIC' and not fleet.content_hidden and not fleet.review_workspace
    and loadgistic_identity.example_fleet_can_publish(fleet.id)
 )
$$;
revoke all on function loadgistic_identity.example_fleet_preview_allows(uuid) from public,anon,authenticated,service_role;

-- Only public display readers get this fallback. Do not change the shared
-- authority, Fleet, Featured publication, grant or Tracking command predicates.
-- In the market, check example ownership once per provider and join current
-- proof in bulk. Private QA sharing can never enter the PUBLIC/BOTH candidate set.
-- Start from eligible vehicles and indexed latest reports. The vehicle roster
-- already resolves its current provider scope before projection.
do $previews$
declare patch record; routine regprocedure; definition text; metadata jsonb;
begin
 for patch in select * from (values
  ('public.transporter_directory_page(text,text)', '8cc0bfcb0e3ccf31ce5de9aff04d04b0', '6472af28cb5fde940823c16fcffeb12e',
   $before$where a.full_profile and coalesce((authority.state->>'externallyShareable')::boolean,false)$before$,
   $after$where a.full_profile and (coalesce((authority.state->>'externallyShareable')::boolean,false)
    or loadgistic_identity.example_fleet_preview_allows(v.id))$after$),
  ('public.public_provider_page_details(uuid,uuid)', 'ce37143583ec8dc088336cb11aee7bd7', 'b33732aef33c9ed6807bdf28b10c0a47',
   $before$from public.vehicles v where public.provider_vehicle_discovery_allows(v.id)$before$,
   $after$from public.vehicles v where (public.provider_vehicle_discovery_allows(v.id)
    or loadgistic_identity.example_fleet_preview_allows(v.id))$after$),
  ('public.example_market_vehicle_ids()', 'deb11a201792f5b3d4985fd6ff0b5ac9', '00e3910c9c5243dc7957db648bb09eca',
   $market_before$
 with shared as materialized (
  select v.id,v.organization_id,v.provider_profile_id
  from public.vehicle_capacity_sharing policy join public.vehicles v on v.id=policy.vehicle_id
  where policy.mode in ('PUBLIC','BOTH') and public.provider_vehicle_discovery_allows(v.id)
 ), owners as materialized (
  select distinct organization_id,provider_profile_id from shared
 ), eligible as materialized (
  select organization_id,provider_profile_id from owners
  where public.capacity_example_account(organization_id,provider_profile_id)
  and public.provider_scope_can_publish(organization_id,provider_profile_id)
 )
 select s.id from shared s join eligible e on e.organization_id=s.organization_id
 union all
 select s.id from shared s join eligible e on e.provider_profile_id=s.provider_profile_id
$market_before$,
   $market_after$
 with shared as materialized (
  select v.id,v.organization_id,v.provider_profile_id
  from public.vehicle_capacity_sharing policy join public.vehicles v on v.id=policy.vehicle_id
  where policy.mode in ('PUBLIC','BOTH') and v.active and v.publication_status='LIVE'
 ), owners as materialized (
  select distinct organization_id,provider_profile_id from shared
 ), eligible as materialized (
  select owner.organization_id,owner.provider_profile_id,
   case when fleet.public_visibility='PUBLIC' then loadgistic_identity.example_fleet_can_publish(fleet.id)
        else false end as enrolled_fleet
  from owners owner left join public.organizations fleet on fleet.id=owner.organization_id
  where public.capacity_example_account(owner.organization_id,owner.provider_profile_id)
   and public.provider_scope_can_publish(owner.organization_id,owner.provider_profile_id)
   and not coalesce(fleet.content_hidden,false)
 ), eligible_fleet_vehicles as materialized (
  select v.id,v.organization_id,e.enrolled_fleet
  from shared v join eligible e on e.organization_id=v.organization_id
  where v.provider_profile_id is null
 ), eligible_solo_vehicles as materialized (
  -- Apply the exact individual policy only after excluding fleet rows.
  select v.id from shared v join eligible e on e.provider_profile_id=v.provider_profile_id
  where v.organization_id is null
 )
 select v.id from eligible_fleet_vehicles v
 join public.current_provider_vehicle_authority_rows proof on proof.vehicle_id=v.id
 where proof.fact_kind in ('OWNERSHIP','PERMISSION')
  or (proof.fact_kind='OPERATING_LICENCE' and proof.holder_basis in ('OWNED','FINANCED'))
 union
 select v.id from eligible_fleet_vehicles v
 join loadgistic_identity.example_fleet_vehicles enrollment
  on enrollment.vehicle_id=v.id and enrollment.organization_id=v.organization_id
 where v.enrolled_fleet union all
 select v.id from eligible_solo_vehicles v
 where public.provider_vehicle_discovery_allows(v.id)
$market_after$),
  ('public.capacity_search_public_profile_rows(jsonb,timestamptz,uuid,integer)', 'd70dda747d08c0b935a20079a01a3bf2', '7de06b52afd1bc97483ba26c26b45aa1',
   $lookup_before$), latest as (
  select capacity.*,row_number() over(partition by capacity.vehicle_id order by capacity.updated_at desc,capacity.id desc) as latest_position
  from public.capacities capacity
  where not (query ? 'vehicle_ids') or capacity.vehicle_id in (
    select value::uuid from jsonb_array_elements_text(query->'vehicle_ids')
  )
), driver_named as materialized (
   select latest.*,eligible.driver_id as active_driver_id,
    null::text as active_driver_name
   from latest join public.example_market_assigned_drivers() eligible on eligible.vehicle_id=latest.vehicle_id where latest.latest_position=1$lookup_before$,
   $lookup_after$), latest as (
  select capacity.*,row_number() over(partition by capacity.vehicle_id order by capacity.updated_at desc,capacity.id desc) as latest_position
  from public.capacities capacity
  where not (query ? 'vehicle_ids') or capacity.vehicle_id in (
    select value::uuid from jsonb_array_elements_text(query->'vehicle_ids')
  )
), driver_named as materialized (
  select capacity.*,1::bigint as latest_position,eligible.driver_id as active_driver_id,
    null::text as active_driver_name
  from public.example_market_assigned_drivers() eligible
  cross join lateral (
   select capacity.* from public.capacities capacity
   where capacity.vehicle_id=eligible.vehicle_id
   order by capacity.updated_at desc,capacity.id desc limit 1
  ) capacity
  where not (query ? 'vehicle_ids') or eligible.vehicle_id in (
   select value::uuid from jsonb_array_elements_text(query->'vehicle_ids')
  )$lookup_after$),
  ('public.capacity_search_public_profile_rows(jsonb,timestamptz,uuid,integer)', '7de06b52afd1bc97483ba26c26b45aa1', 'b1a9294adb4a1bb1f4bd190475d5099c',
   $lookup_before$ and publishable.can_publish and vehicle.active$lookup_before$,
   $lookup_after$ and vehicle.active$lookup_after$),
  ('public.capacity_search_public_profile_rows(jsonb,timestamptz,uuid,integer)', 'b1a9294adb4a1bb1f4bd190475d5099c', '3491bd9db60475b79def1d7754a4ea68',
   $lookup_before$  join public.vehicles vehicle on vehicle.id=capacity.vehicle_id
  join publishable_provider_scopes181 publishable
   on publishable.organization_id is not distinct from vehicle.organization_id
   and publishable.provider_profile_id is not distinct from vehicle.provider_profile_id
   left join provider_names on provider_names.organization_id is not distinct from capacity.provider_organization_id
$lookup_before$,
   $lookup_after$  join public.vehicles vehicle on vehicle.id=capacity.vehicle_id
   left join provider_names on provider_names.organization_id is not distinct from capacity.provider_organization_id
$lookup_after$),
  ('public.capacity_search_public_profile_rows(jsonb,timestamptz,uuid,integer)', '3491bd9db60475b79def1d7754a4ea68', '174f0fc4e2bc25f8a557dc2bd2c463f7',
   $lookup_before$   from provider_refs refs
  ), vehicle_provider_refs181 as materialized (
   select distinct vehicle.organization_id,vehicle.provider_profile_id
   from driver_named capacity join public.vehicles vehicle on vehicle.id=capacity.vehicle_id
   where capacity.latest_position=1
  ), publishable_provider_scopes181 as materialized (
   select refs.organization_id,refs.provider_profile_id,
    public.provider_scope_can_publish(refs.organization_id,refs.provider_profile_id) as can_publish
   from vehicle_provider_refs181 refs
  ), candidates as (
$lookup_before$,
   $lookup_after$   from provider_refs refs
  ), candidates as (
$lookup_after$),
  ('public.public_capacity_page_pre_preview281(jsonb,timestamptz,uuid,integer)', '5eb7762a215813e85efec28d7463eb12', 'c10db1eca4da5962b4802d0cd31548ac',
   $lookup_before$), latest as (
  select capacity.*,row_number() over(partition by capacity.vehicle_id order by capacity.updated_at desc,capacity.id desc) as latest_position
  from public.capacities capacity
  where not (query ? 'vehicle_ids') or capacity.vehicle_id in (
    select value::uuid from jsonb_array_elements_text(query->'vehicle_ids')
  )
), driver_scoped179 as materialized (
  select latest.*,eligible.driver_id as _map_driver_id179
  from latest join public.example_market_assigned_drivers() eligible on eligible.vehicle_id=latest.vehicle_id where latest.latest_position=1$lookup_before$,
   $lookup_after$), latest as (
  select capacity.*,row_number() over(partition by capacity.vehicle_id order by capacity.updated_at desc,capacity.id desc) as latest_position
  from public.capacities capacity
  where not (query ? 'vehicle_ids') or capacity.vehicle_id in (
    select value::uuid from jsonb_array_elements_text(query->'vehicle_ids')
  )
), driver_scoped179 as materialized (
  select capacity.*,1::bigint as latest_position,eligible.driver_id as _map_driver_id179
  from public.example_market_assigned_drivers() eligible
  cross join lateral (
   select capacity.* from public.capacities capacity
   where capacity.vehicle_id=eligible.vehicle_id
   order by capacity.updated_at desc,capacity.id desc limit 1
  ) capacity
  where not (query ? 'vehicle_ids') or eligible.vehicle_id in (
   select value::uuid from jsonb_array_elements_text(query->'vehicle_ids')
  )$lookup_after$),
  ('public.public_capacity_page_pre_preview281(jsonb,timestamptz,uuid,integer)', 'c10db1eca4da5962b4802d0cd31548ac', '729cc804d9850297d9aa6058071b6e5f',
   $lookup_before$ and publishable.can_publish and vehicle.active$lookup_before$,
   $lookup_after$ and vehicle.active$lookup_after$),
  ('public.public_capacity_page_pre_preview281(jsonb,timestamptz,uuid,integer)', '729cc804d9850297d9aa6058071b6e5f', 'b6c5c652b074879b9b4cda65bbc15b35',
   $lookup_before$  join public.vehicles vehicle on vehicle.id=capacity.vehicle_id
  join publishable_provider_scopes publishable
   on publishable.organization_id is not distinct from vehicle.organization_id
   and publishable.provider_profile_id is not distinct from vehicle.provider_profile_id
  left join public.organizations organization on organization.id=capacity.provider_organization_id
$lookup_before$,
   $lookup_after$  join public.vehicles vehicle on vehicle.id=capacity.vehicle_id
  left join public.organizations organization on organization.id=capacity.provider_organization_id
$lookup_after$),
  ('public.public_capacity_page_pre_preview281(jsonb,timestamptz,uuid,integer)', 'b6c5c652b074879b9b4cda65bbc15b35', '7bec35fcca965b5d722b6ecfe5c6993f',
   $lookup_before$  )
 ), vehicle_provider_refs as materialized (
  select distinct vehicle.organization_id,vehicle.provider_profile_id
  from driver_scoped179 capacity join public.vehicles vehicle on vehicle.id=capacity.vehicle_id
  where capacity.latest_position=1
 ), publishable_provider_scopes as materialized (
  select refs.organization_id,refs.provider_profile_id,
   public.provider_scope_can_publish(refs.organization_id,refs.provider_profile_id) as can_publish
  from vehicle_provider_refs refs
 ), page_provider_refs as materialized (
$lookup_before$,
   $lookup_after$  )
 ), page_provider_refs as materialized (
$lookup_after$),
  ('public.public_capacity_clusters(jsonb,timestamptz,uuid,integer)', 'e3938a9fbf22bd98952ae89b285a79fc', '7a858150bc1a09f49bdcf6f688f5d834',
   $lookup_before$), latest as (
  select capacity.*,row_number() over(partition by capacity.vehicle_id order by capacity.updated_at desc,capacity.id desc) as latest_position
  from public.capacities capacity
  where not (query ? 'vehicle_ids') or capacity.vehicle_id in (
    select value::uuid from jsonb_array_elements_text(query->'vehicle_ids')
  )
), driver_scoped_cluster181 as materialized (
  select latest.*,eligible.driver_id as _cluster_driver_id181
  from latest join public.example_market_assigned_drivers() eligible on eligible.vehicle_id=latest.vehicle_id where latest.latest_position=1$lookup_before$,
   $lookup_after$), latest as (
  select capacity.*,row_number() over(partition by capacity.vehicle_id order by capacity.updated_at desc,capacity.id desc) as latest_position
  from public.capacities capacity
  where not (query ? 'vehicle_ids') or capacity.vehicle_id in (
    select value::uuid from jsonb_array_elements_text(query->'vehicle_ids')
  )
), driver_scoped_cluster181 as materialized (
  select capacity.*,1::bigint as latest_position,eligible.driver_id as _cluster_driver_id181
  from public.example_market_assigned_drivers() eligible
  cross join lateral (
   select capacity.* from public.capacities capacity
   where capacity.vehicle_id=eligible.vehicle_id
   order by capacity.updated_at desc,capacity.id desc limit 1
  ) capacity
  where not (query ? 'vehicle_ids') or eligible.vehicle_id in (
   select value::uuid from jsonb_array_elements_text(query->'vehicle_ids')
  )$lookup_after$),
  ('public.authored_example_route_snapshots()', '93ca5e96b313cb8672f4b6a352fdeb50', '060cf69ec8e20ec35c8f852b944d9a86',
   $before$join public.vehicles v on v.id=s.vehicle_id and public.provider_vehicle_discovery_allows(v.id)$before$,
   $after$join public.vehicles v on v.id=s.vehicle_id and (public.provider_vehicle_discovery_allows(v.id)
   or loadgistic_identity.example_fleet_preview_allows(v.id))$after$)
 ) edits(signature,expected_md5,updated_md5,before_text,after_text) loop
  routine:=patch.signature::regprocedure;
  select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc' into strict definition,metadata from pg_proc p where p.oid=routine;
  if (select md5(p.prosrc) from pg_proc p where p.oid=routine) is distinct from patch.expected_md5
   or (length(definition)-length(replace(definition,patch.before_text,'')))<>length(patch.before_text)
  then raise exception 'EXAMPLE_PREVIEW_SOURCE_DRIFT: %',patch.signature;end if;
  execute replace(definition,patch.before_text,patch.after_text);
  if (select md5(p.prosrc) from pg_proc p where p.oid=routine) is distinct from patch.updated_md5
   or (select to_jsonb(p)-'prosrc' from pg_proc p where p.oid=routine) is distinct from metadata
  then raise exception 'EXAMPLE_PREVIEW_POSTCONDITION: %',patch.signature;end if;
 end loop;
end $previews$;

-- Read published provider facts once before processing the eligible vehicle reports.
do $request_projections$
declare patch record; fragments text[]; routine regprocedure; result text; metadata jsonb;
begin
 for patch in select * from (values
  (0,'public.capacity_search_public_profile_rows(jsonb,timestamptz,uuid,integer)','174f0fc4e2bc25f8a557dc2bd2c463f7','bea2b798f55a41c4d9485502befa732a',array[array[$previous$with input as ($previous$,$updated$with input as materialized ($updated$],array[$previous$   select refs.organization_id,refs.profile_id,
    public.provider_public_account_name(refs.organization_id,refs.profile_id) as provider_name
   from provider_refs refs$previous$,$updated$   select refs.organization_id,refs.profile_id,
    public.provider_public_account_name(refs.organization_id,refs.profile_id) as provider_name,
    coalesce(organization.handle,provider.handle) as provider_handle
   from provider_refs refs
   left join public.organizations organization on organization.id=refs.organization_id
   left join public.provider_profiles provider on provider.id=refs.profile_id
   where (provider.id is not null or organization.type='TRANSPORT_COMPANY')
    and exists(select 1 from public.company_pages page where page.published and (
     page.organization_id=refs.organization_id or page.provider_profile_id=refs.profile_id
    ))$updated$],array[$previous$    provider_names.provider_name as provider_name,
    coalesce(organization.handle,provider.handle) as provider_handle,
    provider.user_id as profile_user_id,
    provider_user.full_name as profile_user_name,
    page.contact_phone as page_contact_phone,page.contact_whatsapp as page_contact_whatsapp,
    page.contact_email as page_contact_email,page.contact_website as page_contact_website,
    page.show_contact_phone,page.show_contact_whatsapp,page.show_contact_email,page.show_contact_website,$previous$,$updated$    provider_names.provider_name,provider_names.provider_handle,$updated$],array[$previous$   left join provider_names on provider_names.organization_id is not distinct from capacity.provider_organization_id
    and provider_names.profile_id is not distinct from capacity.provider_profile_id
  left join public.organizations organization on organization.id=capacity.provider_organization_id
  left join public.provider_profiles provider on provider.id=capacity.provider_profile_id
  left join public.profiles provider_user on provider_user.id=provider.user_id
  join public.company_pages page on page.published and (
    page.organization_id=capacity.provider_organization_id or page.provider_profile_id=capacity.provider_profile_id
  )$previous$,$updated$  join provider_names on provider_names.organization_id is not distinct from capacity.provider_organization_id
   and provider_names.profile_id is not distinct from capacity.provider_profile_id$updated$],array[$previous$and coalesce(capacity.market_status,capacity.status::text) in ('EMPTY','PARTIAL')
    and (provider.id is not null or organization.type='TRANSPORT_COMPANY')$previous$,$updated$and coalesce(capacity.market_status,capacity.status::text) in ('EMPTY','PARTIAL')$updated$]]),
  (1,'public.capacity_search_public_profile_rows(jsonb,timestamptz,uuid,integer)','bea2b798f55a41c4d9485502befa732a','2d4b5d8e354126e1bb26eb0062323616',array[array[$previous$    greatest(12,least(coalesce(requested_page_size,14),16)) as page_size
), latest as (
  select capacity.*,row_number() over(partition by capacity.vehicle_id order by capacity.updated_at desc,capacity.id desc) as latest_position
  from public.capacities capacity
  where not (query ? 'vehicle_ids') or capacity.vehicle_id in (
    select value::uuid from jsonb_array_elements_text(query->'vehicle_ids')
  )
$previous$,$updated$    greatest(12,least(coalesce(requested_page_size,14),16)) as page_size
$updated$],array[$previous$  select capacity.*,1::bigint as latest_position,eligible.driver_id as active_driver_id,
$previous$,$updated$  select capacity.*,eligible.driver_id as active_driver_id,
$updated$],array[$previous$  where capacity.latest_position=1 and vehicle.publication_status='LIVE'
$previous$,$updated$  where vehicle.publication_status='LIVE'
$updated$]]),
  (2,'public.public_capacity_page_pre_preview281(jsonb,timestamptz,uuid,integer)','7bec35fcca965b5d722b6ecfe5c6993f','35203549c127122647c71101d6248a0d',array[array[$previous$    greatest(12,least(coalesce(requested_page_size,14),16)) as page_size
), latest as (
  select capacity.*,row_number() over(partition by capacity.vehicle_id order by capacity.updated_at desc,capacity.id desc) as latest_position
  from public.capacities capacity
  where not (query ? 'vehicle_ids') or capacity.vehicle_id in (
    select value::uuid from jsonb_array_elements_text(query->'vehicle_ids')
  )
$previous$,$updated$    greatest(12,least(coalesce(requested_page_size,14),16)) as page_size
$updated$],array[$previous$  select capacity.*,1::bigint as latest_position,eligible.driver_id as _map_driver_id179
$previous$,$updated$  select capacity.*,eligible.driver_id as _map_driver_id179
$updated$],array[$previous$  from driver_scoped179 capacity
  left join public.organizations organization on organization.id=capacity.provider_organization_id
  left join public.provider_profiles provider on provider.id=capacity.provider_profile_id
  where capacity.latest_position=1
$previous$,$updated$  from driver_scoped179 capacity
  left join public.organizations organization on organization.id=capacity.provider_organization_id
  left join public.provider_profiles provider on provider.id=capacity.provider_profile_id
$updated$],array[$previous$  where capacity.latest_position=1 and vehicle.publication_status='LIVE'
$previous$,$updated$  where vehicle.publication_status='LIVE'
$updated$]]),
  (3,'public.public_capacity_clusters(jsonb,timestamptz,uuid,integer)','7a858150bc1a09f49bdcf6f688f5d834','f9201c0c656d434b3246cbc26bdceff6',array[array[$previous$    greatest(12,least(coalesce(requested_page_size,14),16)) as page_size
), latest as (
  select capacity.*,row_number() over(partition by capacity.vehicle_id order by capacity.updated_at desc,capacity.id desc) as latest_position
  from public.capacities capacity
  where not (query ? 'vehicle_ids') or capacity.vehicle_id in (
    select value::uuid from jsonb_array_elements_text(query->'vehicle_ids')
  )
$previous$,$updated$    greatest(12,least(coalesce(requested_page_size,14),16)) as page_size
$updated$],array[$previous$  select capacity.*,1::bigint as latest_position,eligible.driver_id as _cluster_driver_id181
$previous$,$updated$  select capacity.*,eligible.driver_id as _cluster_driver_id181
$updated$],array[$previous$  where capacity.latest_position=1 and vehicle.active
$previous$,$updated$  where vehicle.active
$updated$],array[$previous$    and (query->>'area_lat' is null or public.capacity_route_point_matches(candidate.current_route_points_json,(query->>'area_lat')::float8,(query->>'area_lng')::float8,coalesce((query->>'area_radius_km')::float8,50))) and candidate.visibility='OPEN' and (not (query ? 'viewport') or candidate.map_envelope && public.capacity_viewport_envelope(query)) and public.capacity_viewport_matches(jsonb_build_object('location_lat',case when candidate.location_source in('TELEMATICS','DEVICE_OBSCURED','EXAMPLE') then candidate.location_lat end,'location_lng',case when candidate.location_source in('TELEMATICS','DEVICE_OBSCURED','EXAMPLE') then candidate.location_lng end,'location_precision_km',candidate.location_precision_km,'current_route_points',candidate.current_route_points_json,'capacity_area_boundary',null::jsonb,'recurring_corridors','[]'::jsonb),query)
$previous$,$updated$    and (query->>'area_lat' is null or public.capacity_route_point_matches(candidate.current_route_points_json,(query->>'area_lat')::float8,(query->>'area_lng')::float8,coalesce((query->>'area_radius_km')::float8,50))) and candidate.visibility='OPEN' and (not (query ? 'viewport') or candidate.map_envelope && public.capacity_viewport_envelope(query))
$updated$],array[$previous$ select candidate.id,coalesce(candidate.market_status,candidate.status::text) as status,grid.size,
 public.capacity_viewport_anchor(jsonb_build_object('location_lat',case when candidate.location_source in('TELEMATICS','DEVICE_OBSCURED','EXAMPLE') then candidate.location_lat end,'location_lng',case when candidate.location_source in('TELEMATICS','DEVICE_OBSCURED','EXAMPLE') then candidate.location_lng end,
$previous$,$updated$ select coalesce(candidate.market_status,candidate.status::text) as status,grid.size,
 jsonb_build_object('location_lat',case when candidate.location_source in('TELEMATICS','DEVICE_OBSCURED','EXAMPLE') then candidate.location_lat end,'location_lng',case when candidate.location_source in('TELEMATICS','DEVICE_OBSCURED','EXAMPLE') then candidate.location_lng end,
$updated$],array[$previous$  'capacity_area_boundary',null::jsonb,'recurring_corridors','[]'::jsonb),query) as anchor
$previous$,$updated$  'capacity_area_boundary',null::jsonb,'recurring_corridors','[]'::jsonb) as geometry_input
$updated$],array[$previous$ from filtered candidate cross join grid
$previous$,$updated$ from filtered candidate cross join grid
), anchors as materialized (
 select geometry_input,public.capacity_viewport_anchor(geometry_input,query) as anchor
 from (select distinct geometry_input from locations) distinct_geometry
$updated$],array[$previous$ from locations where anchor is not null group by status,size,floor(st_x(anchor)/size),floor(st_y(anchor)/size)
$previous$,$updated$ from locations join anchors using(geometry_input) where anchor is not null
 group by status,size,floor(st_x(anchor)/size),floor(st_y(anchor)/size)
$updated$]]),
  (4,'public.public_capacity_clusters(jsonb,timestamptz,uuid,integer)','f9201c0c656d434b3246cbc26bdceff6','1a817d508b53c7edcdf629431cac9b3c',array[array[$previous$with input as ($previous$,$updated$with input as materialized ($updated$],array[$previous$    provider.user_id as profile_user_id,
    provider_user.full_name as profile_user_name,
    page.contact_phone as page_contact_phone,page.contact_whatsapp as page_contact_whatsapp,
    page.contact_email as page_contact_email,page.contact_website as page_contact_website,
    page.show_contact_phone,page.show_contact_whatsapp,page.show_contact_email,page.show_contact_website,$previous$,$updated$    provider.user_id as profile_user_id,$updated$],array[$previous$  from driver_scoped_cluster181 capacity
  join public.vehicles vehicle on vehicle.id=capacity.vehicle_id
  left join public.organizations organization on organization.id=capacity.provider_organization_id
  left join public.provider_profiles provider on provider.id=capacity.provider_profile_id
  left join public.profiles provider_user on provider_user.id=provider.user_id
  join public.company_pages page on page.published and (
    page.organization_id=capacity.provider_organization_id or page.provider_profile_id=capacity.provider_profile_id
  )$previous$,$updated$  from driver_scoped_cluster181 capacity
  join lateral (
   select v.id,v.organization_id,v.provider_profile_id,v.active,v.platform_number,
    v.make,v.model,v.cargo_configuration,v.category
   from public.vehicles v where v.id=capacity.vehicle_id limit 1
  ) vehicle on true
  left join public.organizations organization on organization.id=capacity.provider_organization_id
  left join public.provider_profiles provider on provider.id=capacity.provider_profile_id$updated$],array[$previous$  where vehicle.active
    and not exists(select 1 from public.organizations blocked$previous$,$updated$  where vehicle.active
    and exists(select 1 from public.company_pages page where page.published and (
      page.organization_id=capacity.provider_organization_id or page.provider_profile_id=capacity.provider_profile_id
    ))
    and not exists(select 1 from public.organizations blocked$updated$]])
 ) updates(position,signature,previous_hash,updated_hash,replacements) order by position loop
  routine:=patch.signature::regprocedure;
  select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc' into strict result,metadata from pg_proc p where p.oid=routine;
  if (select md5(p.prosrc) from pg_proc p where p.oid=routine) is distinct from patch.previous_hash then
   raise exception 'EXAMPLE_REQUEST_PROJECTION_SOURCE_DRIFT: %',patch.signature;
  end if;
  foreach fragments slice 1 in array patch.replacements loop
   if length(result)-length(replace(result,fragments[1],''))<>length(fragments[1]) then
    raise exception 'EXAMPLE_REQUEST_PROJECTION_ANCHOR_DRIFT: %',patch.signature;
   end if;
   result:=replace(result,fragments[1],fragments[2]);
  end loop;
  execute result;
  if not exists(select 1 from pg_proc p where p.oid=routine and md5(p.prosrc)=patch.updated_hash
   and to_jsonb(p)-'prosrc'=metadata) then
   raise exception 'EXAMPLE_REQUEST_PROJECTION_POSTCONDITION: %',patch.signature;
  end if;
 end loop;
end $request_projections$;


-- Match the latest eligible reports against each exact current route once.
-- Request dates and assignment freshness remain specific to the report.
do $route_reuse$
declare patch record; fragment text[]; routine regprocedure; definition text; metadata jsonb;
begin
 for patch in select * from (values
  (0,'public.capacity_search_public_profile_rows(jsonb,timestamptz,uuid,integer)','2d4b5d8e354126e1bb26eb0062323616','89c221cb29ef124b3d41177322df58b2',array[array[$before$  ), candidates as (
$before$,$after$  ), candidates as materialized (
$after$],array[$before$  join public.vehicles vehicle on vehicle.id=capacity.vehicle_id
  join provider_names on provider_names.organization_id is not distinct from capacity.provider_organization_id
   and provider_names.profile_id is not distinct from capacity.provider_profile_id
$before$,$after$  join lateral (
   select v.id,v.organization_id,v.provider_profile_id,v.active,v.publication_status,
    v.platform_number,v.make,v.model,v.cargo_configuration,v.category
   from public.vehicles v where v.id=capacity.vehicle_id limit 1
  ) vehicle on true
  join provider_names on array[provider_names.organization_id,provider_names.profile_id]
    =array[capacity.provider_organization_id,capacity.provider_profile_id]
$after$],array[$before$    and coalesce(capacity.market_status,capacity.status::text) in ('EMPTY','PARTIAL')
$before$,$after$    and coalesce(capacity.market_status,capacity.status::text) in ('EMPTY','PARTIAL')
), valid_current_routes as materialized (
  select route_points,
   case when input.origin_lat is not null and input.destination_lat is not null then
    public.capacity_route_matches(route_points,input.origin_lat,input.origin_lng,input.destination_lat,
     input.destination_lng,input.origin_radius_km,input.destination_radius_km,input.direction_mode)
   when input.origin_lat is not null then
    public.capacity_route_point_matches(route_points,input.origin_lat,input.origin_lng,input.origin_radius_km)
   when input.destination_lat is not null then
    public.capacity_route_point_matches(route_points,input.destination_lat,input.destination_lng,input.destination_radius_km)
   else true end as matches_endpoints,
   case when input.area_lat is not null then
    public.capacity_route_point_matches(route_points,input.area_lat,input.area_lng,input.area_radius_km)
   else true end as matches_area,
   case when query ?| array['depart_after','arrive_by'] then true
    when input.origin_lat is null and input.destination_lat is null then true
    else public.capacity_journey_matches('ROUTE',route_points,null,null,jsonb_build_object('depart_after',null)||query)
   end as matches_journey_without_dates
  from (
   select distinct current_route_points_json as route_points from candidates
   where visibility='OPEN' and availability_geometry='ROUTE'
  ) routes cross join input
  where public.usable_planned_route('ROUTE',route_points)
$after$],array[$before$  where public.capacity_search_matches(jsonb_build_object('location_source',candidate.location_source,'example_location_source',candidate.example_location_source,'location_lat',candidate.location_lat,'location_lng',candidate.location_lng,'provider_handle',candidate.provider_handle,'provider_organization_id',candidate.provider_organization_id,'provider_profile_id',candidate.provider_profile_id,'vehicle_id',candidate.vehicle_id),query) and public.usable_planned_route(candidate.availability_geometry,candidate.current_route_points_json) and (coalesce(query->>'geometry','')<>'RADIUS' and
   (coalesce(query->>'origin_lat',query->>'destination_lat',query->>'depart_after',query->>'arrive_by') is null or public.capacity_journey_matches('ROUTE',candidate.current_route_points_json,candidate.journey_start_at,candidate.journey_end_at,jsonb_build_object('depart_after',null)||query)))
$before$,$after$  join valid_current_routes route on route.route_points=candidate.current_route_points_json
  where public.capacity_search_matches(jsonb_build_object('location_source',candidate.location_source,'example_location_source',candidate.example_location_source,'location_lat',candidate.location_lat,'location_lng',candidate.location_lng,'provider_handle',candidate.provider_handle,'provider_organization_id',candidate.provider_organization_id,'provider_profile_id',candidate.provider_profile_id,'vehicle_id',candidate.vehicle_id),query) and candidate.availability_geometry='ROUTE' and (
    coalesce(query->>'geometry','')<>'RADIUS' and route.matches_journey_without_dates and (
     not (query ?| array['depart_after','arrive_by']) or
     coalesce(query->>'origin_lat',query->>'destination_lat',query->>'depart_after',query->>'arrive_by') is null or
     public.capacity_journey_matches('ROUTE',candidate.current_route_points_json,candidate.journey_start_at,
      candidate.journey_end_at,jsonb_build_object('depart_after',null)||query)
    )
   )
$after$],array[$before$      input.origin_lat is not null and input.destination_lat is not null and (
        (input.geometry is null or input.geometry='ROUTE') and candidate.visibility='OPEN' and candidate.availability_geometry='ROUTE'
          and public.capacity_route_matches(candidate.current_route_points_json,input.origin_lat,input.origin_lng,
            input.destination_lat,input.destination_lng,input.origin_radius_km,input.destination_radius_km,input.direction_mode)
$before$,$after$      input.origin_lat is not null and input.destination_lat is not null and (
        (input.geometry is null or input.geometry='ROUTE') and candidate.visibility='OPEN' and candidate.availability_geometry='ROUTE'
          and route.matches_endpoints
$after$],array[$before$      or input.origin_lat is not null and input.destination_lat is null and (
        (input.geometry is null or input.geometry='ROUTE') and candidate.visibility='OPEN' and candidate.availability_geometry='ROUTE'
          and public.capacity_route_point_matches(candidate.current_route_points_json,input.origin_lat,input.origin_lng,input.origin_radius_km)
$before$,$after$      or input.origin_lat is not null and input.destination_lat is null and (
        (input.geometry is null or input.geometry='ROUTE') and candidate.visibility='OPEN' and candidate.availability_geometry='ROUTE'
          and route.matches_endpoints
$after$],array[$before$      or input.destination_lat is not null and input.origin_lat is null and (
        (input.geometry is null or input.geometry='ROUTE') and candidate.visibility='OPEN' and candidate.availability_geometry='ROUTE'
          and public.capacity_route_point_matches(candidate.current_route_points_json,input.destination_lat,input.destination_lng,input.destination_radius_km)
$before$,$after$      or input.destination_lat is not null and input.origin_lat is null and (
        (input.geometry is null or input.geometry='ROUTE') and candidate.visibility='OPEN' and candidate.availability_geometry='ROUTE'
          and route.matches_endpoints
$after$],array[$before$          and public.capacity_route_point_matches(candidate.current_route_points_json,input.area_lat,input.area_lng,input.area_radius_km))
$before$,$after$          and route.matches_area)
$after$]]),
  (1,'public.public_capacity_page_pre_preview281(jsonb,timestamptz,uuid,integer)','35203549c127122647c71101d6248a0d','c5602b868f4ffeea3c6ff32490de5710',array[array[$before$with input as (
$before$,$after$with input as materialized (
$after$],array[$before$ ), candidates as (
$before$,$after$ ), candidates as materialized (
$after$],array[$before$  join public.vehicles vehicle on vehicle.id=capacity.vehicle_id
$before$,$after$  join lateral (
   select v.id,v.organization_id,v.provider_profile_id,v.active,v.publication_status,
    v.platform_number,v.make,v.model,v.cargo_configuration,v.category
   from public.vehicles v where v.id=capacity.vehicle_id limit 1
  ) vehicle on true
$after$],array[$before$   on provider_names.organization_id is not distinct from organization.id
   and provider_names.provider_profile_id is not distinct from provider.id
$before$,$after$   on array[provider_names.organization_id,provider_names.provider_profile_id]=array[organization.id,provider.id]
$after$],array[$before$  join public.company_pages page on page.published and (
    page.organization_id=capacity.provider_organization_id or page.provider_profile_id=capacity.provider_profile_id
  )
$before$,$after$  join public.company_pages page on page.published
   and array[page.organization_id,page.provider_profile_id]
    =array[capacity.provider_organization_id,capacity.provider_profile_id]
$after$],array[$before$    and (provider.id is not null or organization.type='TRANSPORT_COMPANY')
$before$,$after$    and (provider.id is not null or organization.type='TRANSPORT_COMPANY')
), valid_current_routes as materialized (
  select route_points,
   case when input.origin_lat is not null and input.destination_lat is not null then
    public.capacity_route_matches(route_points,input.origin_lat,input.origin_lng,input.destination_lat,
     input.destination_lng,input.origin_radius_km,input.destination_radius_km,input.direction_mode)
   when input.origin_lat is not null then
    public.capacity_route_point_matches(route_points,input.origin_lat,input.origin_lng,input.origin_radius_km)
   when input.destination_lat is not null then
    public.capacity_route_point_matches(route_points,input.destination_lat,input.destination_lng,input.destination_radius_km)
   else true end as matches_endpoints,
   case when input.area_lat is not null then
    public.capacity_route_point_matches(route_points,input.area_lat,input.area_lng,input.area_radius_km)
   else true end as matches_area,
   case when query ?| array['depart_after','arrive_by'] then true
    when input.origin_lat is null and input.destination_lat is null then true
    else public.capacity_journey_matches('ROUTE',route_points,null,null,jsonb_build_object('depart_after',null)||query)
   end as matches_journey_without_dates
  from (
   select distinct current_route_points_json as route_points from candidates
   where visibility='OPEN' and availability_geometry='ROUTE'
  ) routes cross join input
  where public.usable_planned_route('ROUTE',route_points)
$after$],array[$before$  where case when not (query ?| array['location_source','blocked_handles','q','office_city','owner_docs','driver_docs','truck_docs']) then true else public.capacity_search_matches(to_jsonb(candidate),query) end and public.usable_planned_route(candidate.availability_geometry,candidate.current_route_points_json) and (coalesce(query->>'geometry','')<>'RADIUS' and
   (coalesce(query->>'origin_lat',query->>'destination_lat',query->>'depart_after',query->>'arrive_by') is null or public.capacity_journey_matches('ROUTE',candidate.current_route_points_json,candidate.journey_start_at,candidate.journey_end_at,jsonb_build_object('depart_after',null)||query)))
$before$,$after$  join valid_current_routes route on route.route_points=candidate.current_route_points_json
  where case when not (query ?| array['location_source','blocked_handles','q','office_city','owner_docs','driver_docs','truck_docs']) then true else public.capacity_search_matches(to_jsonb(candidate),query) end and candidate.availability_geometry='ROUTE' and (
    coalesce(query->>'geometry','')<>'RADIUS' and route.matches_journey_without_dates and (
     not (query ?| array['depart_after','arrive_by']) or
     coalesce(query->>'origin_lat',query->>'destination_lat',query->>'depart_after',query->>'arrive_by') is null or
     public.capacity_journey_matches('ROUTE',candidate.current_route_points_json,candidate.journey_start_at,
      candidate.journey_end_at,jsonb_build_object('depart_after',null)||query)
    )
   )
$after$],array[$before$      input.origin_lat is not null and input.destination_lat is not null and (
        (input.geometry is null or input.geometry='ROUTE') and candidate.visibility='OPEN' and candidate.availability_geometry='ROUTE'
          and public.capacity_route_matches(candidate.current_route_points_json,input.origin_lat,input.origin_lng,
            input.destination_lat,input.destination_lng,input.origin_radius_km,input.destination_radius_km,input.direction_mode)
$before$,$after$      input.origin_lat is not null and input.destination_lat is not null and (
        (input.geometry is null or input.geometry='ROUTE') and candidate.visibility='OPEN' and candidate.availability_geometry='ROUTE'
          and route.matches_endpoints
$after$],array[$before$      or input.origin_lat is not null and input.destination_lat is null and (
        (input.geometry is null or input.geometry='ROUTE') and candidate.visibility='OPEN' and candidate.availability_geometry='ROUTE'
          and public.capacity_route_point_matches(candidate.current_route_points_json,input.origin_lat,input.origin_lng,input.origin_radius_km)
$before$,$after$      or input.origin_lat is not null and input.destination_lat is null and (
        (input.geometry is null or input.geometry='ROUTE') and candidate.visibility='OPEN' and candidate.availability_geometry='ROUTE'
          and route.matches_endpoints
$after$],array[$before$      or input.destination_lat is not null and input.origin_lat is null and (
        (input.geometry is null or input.geometry='ROUTE') and candidate.visibility='OPEN' and candidate.availability_geometry='ROUTE'
          and public.capacity_route_point_matches(candidate.current_route_points_json,input.destination_lat,input.destination_lng,input.destination_radius_km)
$before$,$after$      or input.destination_lat is not null and input.origin_lat is null and (
        (input.geometry is null or input.geometry='ROUTE') and candidate.visibility='OPEN' and candidate.availability_geometry='ROUTE'
          and route.matches_endpoints
$after$],array[$before$          and public.capacity_route_point_matches(candidate.current_route_points_json,input.area_lat,input.area_lng,input.area_radius_km))
$before$,$after$          and route.matches_area)
$after$]])
 ) edits(position,signature,before_hash,after_hash,fragments) order by position loop
  routine:=patch.signature::regprocedure;
  select pg_get_functiondef(p.oid),to_jsonb(p)-'prosrc' into strict definition,metadata from pg_proc p where p.oid=routine;
  if (select md5(p.prosrc) from pg_proc p where p.oid=routine) is distinct from patch.before_hash then
   raise exception 'EXAMPLE_ROUTE_REUSE_SOURCE_DRIFT: %',patch.signature;
  end if;
  foreach fragment slice 1 in array patch.fragments loop
   if length(definition)-length(replace(definition,fragment[1],''))<>length(fragment[1]) then
    raise exception 'EXAMPLE_ROUTE_REUSE_ANCHOR_DRIFT: %',patch.signature;
   end if;
   definition:=replace(definition,fragment[1],fragment[2]);
  end loop;
  execute definition;
  if not exists(select 1 from pg_proc p where p.oid=routine and md5(p.prosrc)=patch.after_hash
   and to_jsonb(p)-'prosrc'=metadata) then
   raise exception 'EXAMPLE_ROUTE_REUSE_POSTCONDITION: %',patch.signature;
  end if;
 end loop;
end $route_reuse$;

-- Replace the global proof scan in the vehicle's metadata lookup.
do $capacity_metadata_vehicle_proof$
declare
 routine constant regprocedure:='public.capacity_search_metadata_pre_social167(jsonb)'::regprocedure;
 proof_rows constant regclass:='public.current_provider_vehicle_authority_rows'::regclass;
 previous_fragment constant text:=$previous$from public.current_provider_vehicle_authority() a where a.vehicle_id=truck$previous$;
 next_fragment constant text:=$updated$from public.current_provider_vehicle_authority_rows a where a.vehicle_id=truck$updated$;
 definition text;
 source text;
 metadata jsonb;
begin
 select pg_get_functiondef(p.oid),p.prosrc,to_jsonb(p)-'prosrc'
 into strict definition,source,metadata from pg_proc p where p.oid=routine;
 if md5(source)<>'d3f3b5e8b88c2133a14c5beef5771164'
  or length(source)-length(replace(source,previous_fragment,''))<>length(previous_fragment)
  or not exists(select 1 from pg_class c where c.oid=proof_rows and c.relkind='v'
   and c.relowner=(metadata->>'proowner')::oid and c.reloptions=array['security_invoker=true']::text[])
  or exists(select 1 from unnest(array['anon','authenticated','service_role']) app_role(name)
   where has_function_privilege(app_role.name,routine,'EXECUTE')
    or has_table_privilege(app_role.name,proof_rows,'SELECT')
    or has_any_column_privilege(app_role.name,proof_rows,'SELECT'))
 then raise exception 'CAPACITY_METADATA_VEHICLE_PROOF_SOURCE_DRIFT';end if;
 execute replace(definition,previous_fragment,next_fragment);
 if not exists(select 1 from pg_proc p where p.oid=routine
   and md5(p.prosrc)='ab3a76d6a6ff4797974870c05d633b77'
   and p.prosrc=replace(source,previous_fragment,next_fragment) and to_jsonb(p)-'prosrc'=metadata)
 then raise exception 'CAPACITY_METADATA_VEHICLE_PROOF_POSTCONDITION';end if;
end $capacity_metadata_vehicle_proof$;

notify pgrst,'reload schema';
commit;
