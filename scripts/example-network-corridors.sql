-- Provider-authored public preferences; only add exact listed example corridors.
-- Preserve later manual changes and deletions, even when a refresh is replayed.
create function pg_temp.apply_example_network_corridors(e jsonb,approved_scope_vehicles uuid[]) returns jsonb language plpgsql as $corridors$
declare ids jsonb:=e->'ids';v public.vehicles;manager uuid:=(ids->>'owner')::uuid;page public.company_pages;
  spec jsonb;stops jsonb;point_commands jsonb;targets uuid[];route uuid;previous jsonb;saved public.profile_routes;source_key text;result jsonb:='[]';
begin
 select * into strict v from public.vehicles where id=(ids->>'vehicle')::uuid and active for update;
 if manager is null or approved_scope_vehicles is null or array_position(approved_scope_vehicles,null) is not null or not(v.id=any(approved_scope_vehicles))
  or v.organization_id is distinct from (ids->>'organization')::uuid or v.provider_profile_id is distinct from (ids->>'profile')::uuid
  or not public.capacity_example_account(v.organization_id,v.provider_profile_id)
  or not (exists(select 1 from public.organization_members m where m.organization_id=v.organization_id and m.user_id=manager and m.membership_role='OWNER')
   or exists(select 1 from public.provider_profiles p where p.id=v.provider_profile_id and p.user_id=manager))
  then raise exception 'EXAMPLE_CORRIDOR_BINDING_CHANGED';end if;
 select * into strict page from public.company_pages where id=(public.provider_profile_workspace(manager)->>'id')::uuid for update;
 if page.organization_id is distinct from v.organization_id or page.provider_profile_id is distinct from v.provider_profile_id
  then raise exception 'EXAMPLE_CORRIDOR_OWNER_CHANGED';end if;
 for spec in select value from jsonb_array_elements(e->'preferred') loop
  if spec->>'key' is null or spec->>'key' !~ '^[a-z0-9-]+$' or coalesce(spec->>'scope','') not in ('ALL','TRUCK')
   then raise exception 'INVALID_EXAMPLE_CORRIDOR';end if;
  targets:=case when spec->>'scope'='TRUCK' then array[v.id] else null end;
  if targets is null and exists(select 1 from public.vehicles other where other.active and
    (other.organization_id=v.organization_id or other.provider_profile_id=v.provider_profile_id) and not(other.id=any(approved_scope_vehicles)))
   then raise exception 'EXAMPLE_CORRIDOR_FLEET_CHANGED';end if;
  select jsonb_agg(jsonb_build_object('place_ref',value) order by ord) into point_commands from jsonb_array_elements_text(spec->'stops') with ordinality p(value,ord);
  stops:=public.provider_capacity_place_points(point_commands,2,5,'INVALID_EXAMPLE_CORRIDOR');
  source_key:='example-network-preference-v1/'||(e->>'vehicle')||'/'||(spec->>'key');
  select a.details into previous from public.audit_logs a where a.entity_id=v.id and a.action='EXAMPLE_NETWORK_CORRIDOR' and a.details->>'source'=source_key order by a.id limit 1;
  if previous is not null then
   select * into saved from public.profile_routes r where r.id=(previous->>'route')::uuid and r.provider_corridor for update;
   if not found or saved.organization_id is distinct from v.organization_id or saved.provider_profile_id is distinct from v.provider_profile_id
    or saved.corridor_vehicles is distinct from targets or saved.route_points_json is distinct from stops
    or saved.corridor_revision is distinct from (previous->>'revision')::int then raise exception 'EXAMPLE_CORRIDOR_EDITED %',source_key;end if;
   route:=saved.id;
  else
   select r.id into route from public.profile_routes r where r.provider_corridor and r.organization_id is not distinct from v.organization_id
    and r.provider_profile_id is not distinct from v.provider_profile_id and r.corridor_vehicles is not distinct from targets and r.route_points_json=stops;
   if route is null then
    route:=public.manage_transporter_corridor(manager,jsonb_build_object('action','ADD','vehicles',to_jsonb(targets),'points',point_commands));
   end if;
   select * into strict saved from public.profile_routes where id=route;
   insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details) values(manager,'EXAMPLE_NETWORK_CORRIDOR','vehicle',v.id,
    jsonb_build_object('source',source_key,'route',route,'revision',saved.corridor_revision));
  end if;
  if not exists(select 1 from public.vehicle_preferred_corridors(v.id) r where r.id=route and r.route_points_json=stops)
   then raise exception 'EXAMPLE_CORRIDOR_READBACK';end if;
  result:=result||jsonb_build_array(jsonb_build_object('key',spec->>'key','scope',spec->>'scope','route',route,'stops',spec->'stops'));
 end loop;
 return result;
end $corridors$;
