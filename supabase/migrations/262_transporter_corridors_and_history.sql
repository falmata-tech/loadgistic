-- FEAT-MKT-001 / FEAT-CAP-001. Owner-defined service corridors never represent a planned trip.
begin;
set local lock_timeout='5s';
alter table public.profile_routes add column provider_corridor boolean not null default false,
 add column corridor_vehicles uuid[],add column corridor_revision integer not null default 1,
 add constraint provider_corridor_scope check(not provider_corridor or
  (geometry='ROUTE' and assigned_vehicle_id is null and assigned_driver_user_id is null and (corridor_vehicles is null or cardinality(corridor_vehicles)>0)));
create index provider_corridors_org on public.profile_routes(organization_id) where provider_corridor;
create index provider_corridors_person on public.profile_routes(provider_profile_id) where provider_corridor;

create function public.transporter_corridor_workspace(actor_user_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare page public.company_pages%rowtype; result jsonb;
begin
 select * into strict page from public.company_pages where id=(public.provider_profile_workspace(actor_user_id)->>'id')::uuid;
 select jsonb_build_object('vehicles',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'label',concat_ws(' · ',v.platform_number,concat_ws(' ',v.make,v.model))) order by v.platform_number)
  from public.vehicles v where v.active and (v.organization_id=page.organization_id or v.provider_profile_id=page.provider_profile_id)),'[]'),
 'corridors',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'revision',r.corridor_revision,'points',r.route_points_json,'vehicles',r.corridor_vehicles) order by r.created_at,r.id)
  from public.profile_routes r where r.provider_corridor and (r.organization_id=page.organization_id or r.provider_profile_id=page.provider_profile_id)),'[]')) into result;
 return result;
end $$;
create function public.manage_transporter_corridor(actor_user_id uuid, command jsonb) returns uuid
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare page public.company_pages%rowtype; previous public.profile_routes%rowtype; route_id uuid;
 points jsonb; first_point jsonb; last_point jsonb; ids uuid[]; op text:=command->>'action';
begin
 select * into strict page from public.company_pages where id=(public.provider_profile_workspace(actor_user_id)->>'id')::uuid for update;
 if op is null or op not in('ADD','EDIT','REMOVE') then raise exception 'INVALID_CORRIDOR';end if;
 if op<>'ADD' then
  select * into previous from public.profile_routes r where r.provider_corridor and r.id=(command->>'id')::uuid
   and (r.organization_id=page.organization_id or r.provider_profile_id=page.provider_profile_id) for update;
  if not found then raise exception 'CORRIDOR_NOT_FOUND';end if;
  if previous.corridor_revision is distinct from (command->>'revision')::integer then raise exception 'CORRIDOR_CHANGED';end if;
  route_id:=previous.id;
 end if;
 if op='REMOVE' then delete from public.profile_routes where id=route_id;
 else
  points:=public.provider_capacity_place_points(command->'points',2,5,'CAPACITY_ROUTE_POINTS_REQUIRED');
  if not command?'vehicles' then raise exception 'INVALID_CORRIDOR';end if;
  if command->'vehicles'<>'null'::jsonb then
   select array_agg(distinct value::uuid order by value::uuid) into ids from jsonb_array_elements_text(command->'vehicles');
   if ids is null or cardinality(ids)<>jsonb_array_length(command->'vehicles') or cardinality(ids)<>(select count(*) from public.vehicles v
    where v.id=any(ids) and v.active and (v.organization_id=page.organization_id or v.provider_profile_id=page.provider_profile_id)) then raise exception 'INVALID_CORRIDOR';end if;
  end if;
  if exists(select 1 from public.profile_routes r where r.provider_corridor and r.id is distinct from route_id
   and (r.organization_id=page.organization_id or r.provider_profile_id=page.provider_profile_id) and r.corridor_vehicles is not distinct from ids
   and r.route_points_json=points) then raise exception 'CORRIDOR_ALREADY_EXISTS';end if;
  first_point:=points->0;last_point:=points->-1;
  if op='ADD' then
   insert into public.profile_routes(organization_id,provider_profile_id,created_by,provider_corridor,corridor_vehicles,geometry,origin,destination,
    origin_place_ref,origin_lat,origin_lng,destination_place_ref,destination_lat,destination_lng,route_points_json)
   values(page.organization_id,page.provider_profile_id,actor_user_id,true,ids,'ROUTE',first_point->>'label',last_point->>'label',
    first_point->>'place_ref',(first_point->>'lat')::float8,(first_point->>'lng')::float8,last_point->>'place_ref',(last_point->>'lat')::float8,(last_point->>'lng')::float8,points) returning id into route_id;
  else
   update public.profile_routes set corridor_revision=corridor_revision+1,corridor_vehicles=ids,origin=first_point->>'label',destination=last_point->>'label',
    origin_place_ref=first_point->>'place_ref',origin_lat=(first_point->>'lat')::float8,origin_lng=(first_point->>'lng')::float8,
    destination_place_ref=last_point->>'place_ref',destination_lat=(last_point->>'lat')::float8,destination_lng=(last_point->>'lng')::float8,route_points_json=points where id=route_id;
  end if;
 end if;
 insert into public.audit_logs(actor_user_id,organization_id,action,entity_type,entity_id,details)
 values(actor_user_id,page.organization_id,'PROVIDER_CORRIDOR_'||op,'profile_route',route_id,'{}');
 return route_id;
end $$;

create function public.vehicle_preferred_corridors(vehicle uuid) returns setof public.profile_routes
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select r.* from public.vehicles v join public.profile_routes r on
   (r.organization_id=v.organization_id or r.provider_profile_id=v.provider_profile_id)
 where v.id=vehicle and v.active and ((r.assigned_vehicle_id=v.id and r.assigned_driver_user_id=public.capacity_active_driver_id(v.id))
  or (r.provider_corridor and (r.corridor_vehicles is null or v.id=any(r.corridor_vehicles))))
 order by r.provider_corridor,r.corridor_vehicles is null,r.created_at,r.id
$$;

create function public.transporter_public_history(owner_org uuid,owner_profile uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_build_object('brokers',(select count(distinct w.id) from public.account_connections c
  join public.business_workspaces w on (c.requester_kind='BUSINESS' and w.id=c.requester_id and c.recipient_kind=case when owner_org is null then 'PROVIDER_PROFILE' else 'ORGANIZATION' end and c.recipient_id=coalesce(owner_org,owner_profile))
   or (c.recipient_kind='BUSINESS' and w.id=c.recipient_id and c.requester_kind=case when owner_org is null then 'PROVIDER_PROFILE' else 'ORGANIZATION' end and c.requester_id=coalesce(owner_org,owner_profile))
  where c.status='ACCEPTED' and w.kind='BROKER' and w.active and public.business_network_licence_current(w.id)),
  'deliveries',(select count(*) from public.provider_shipments s where (s.provider_organization_id=owner_org or s.provider_profile_id=owner_profile)
   and s.operational_status='COMPLETED' and s.handover_approved_at is not null and exists(select 1 from public.tracking_sessions t where t.shipment_id=s.id and (t.origin_kind='AUTHORIZED_SHIPMENT' or t.provider_connected_by is not null))))
$$;
do $patch$
declare definition text; entry regprocedure; old text; payload text;
begin
 definition:=pg_get_functiondef('public.transporter_directory_page(text,text)'::regprocedure);
 definition:=replace(definition,'''company'',a.organization_id is not null','''history'',public.transporter_public_history(a.organization_id,a.provider_profile_id),''company'',a.organization_id is not null');
 definition:=replace(definition,'from public.profile_routes r','from public.vehicle_preferred_corridors(v.id) r');
 definition:=replace(definition,'where r.assigned_vehicle_id=v.id and r.assigned_driver_user_id=public.capacity_active_driver_id(v.id)','where true');
 execute replace(definition,'order by r.created_at,r.id','order by r.provider_corridor,r.corridor_vehicles is null,r.created_at,r.id');

 definition:=pg_get_functiondef('public.public_provider_page_details(uuid,uuid)'::regprocedure);
 execute replace(definition,'''directory_truck_count'',','''directory_history'',public.transporter_public_history(requested_organization_id,requested_provider_profile_id),''directory_truck_count'',');
 for entry in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in('business_capacity_rows','account_capacity_rows') loop
  definition:=pg_get_functiondef(entry);
  old:=substring(definition from '(?s)case when regular.id is null then .*?end,\s*''provider_kind''');
  if old is null then raise exception 'PREFERRED_PRIVATE_CONTRACT_DRIFT';end if;
  payload:=substring(old from '(?s)jsonb_build_array\((jsonb_build_object\(.*?)\) end,');
  if payload is null then raise exception 'PREFERRED_PRIVATE_PAYLOAD_DRIFT';end if;
  definition:=replace(definition,old,'regular.items, ''provider_kind''');
  old:=substring(definition from '(?s)select route\.\* from public\.profile_routes route.*?limit 1');
  if old is null then raise exception 'PREFERRED_PRIVATE_SCOPE_DRIFT';end if;
  definition:=replace(definition,old,'select coalesce(jsonb_agg('||payload||' order by regular.provider_corridor,regular.corridor_vehicles is null,regular.created_at,regular.id),''[]''::jsonb) items,
    bool_or(regular.map_envelope && public.capacity_viewport_envelope(query)) in_view from public.vehicle_preferred_corridors(capacity.vehicle_id) regular');
  execute replace(definition,'or regular.map_envelope && public.capacity_viewport_envelope(query)','or regular.in_view');
 end loop;
end $patch$;
revoke all on function public.transporter_corridor_workspace(uuid),public.manage_transporter_corridor(uuid,jsonb),
 public.vehicle_preferred_corridors(uuid),public.transporter_public_history(uuid,uuid) from public,anon,authenticated;
grant execute on function public.transporter_corridor_workspace(uuid),public.manage_transporter_corridor(uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
