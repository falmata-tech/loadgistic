-- Start an actual trip with a new estimate, retaining the identity of its photos.
begin;
set local lock_timeout='5s';

create function public.start_vehicle_planned_route(actor_user_id uuid, vehicle uuid, command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
 workspace jsonb; planned jsonb; current_offer public.capacities%rowtype; publish jsonb;
 remaining integer; report_id uuid; selected_route uuid; places jsonb;
begin
 workspace:=public.vehicle_trip_workspace(actor_user_id,vehicle);
 if command->>'assignment' is distinct from workspace->>'assignment'
  or command->>'revision' is distinct from workspace->>'revision'
  or command->>'current_id' is distinct from workspace->>'current_id' then raise exception 'TRIP_PLAN_CHANGED';end if;
 select value into planned from jsonb_array_elements(workspace->'legs') where value->>'route_id'=command->>'route_id';
 if planned is null then raise exception 'TRIP_PLAN_CHANGED';end if;
 if jsonb_typeof(command->'available_percent') is distinct from 'number'
  or command->>'available_percent' !~ '^(100|[1-9]?[0-9])$' then raise exception 'INVALID_TRIP_SPACE';end if;
 remaining:=(command->>'available_percent')::integer;
 selected_route:=(planned->>'route_id')::uuid;
 select * into strict current_offer from public.capacities where vehicle_id=vehicle order by updated_at desc,id desc limit 1;
 select jsonb_agg(jsonb_build_object('place_ref',p->>'place_ref') order by n) into places
 from jsonb_array_elements(planned->'route_points') with ordinality as stops(p,n);
 publish:=jsonb_build_object('vehicle_id',vehicle,'status',case when remaining=0 then 'FULL' when remaining=100 then 'EMPTY' else 'PARTIAL' end,
  'accepted_loads',command->>'accepted_loads','visibility',current_offer.visibility,'location_source','PRESERVE_DRIVER',
  'availability_geometry','ROUTE','current_route_places',places,'journey_start_at',to_char((planned->>'starts')::timestamptz at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'journey_end_at',to_char((planned->>'ends')::timestamptz at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'accepts_multi_pick',current_offer.accepts_multi_pick,'accepts_multi_drop',current_offer.accepts_multi_drop);
 if remaining between 1 and 99 then publish:=publish||jsonb_build_object('available_percent',remaining);end if;
 report_id:=public.publish_provider_capacity(actor_user_id,publish);
 update public.capacities set route_instance_id=selected_route,
  available_percent_reported_at=case when remaining between 1 and 99 then updated_at end,
  available_percent_reported_by=case when remaining between 1 and 99 then actor_user_id end
 where id=report_id;
 update public.vehicle_trip_plans set legs=(select coalesce(jsonb_agg(value order by n),'[]'::jsonb)
   from jsonb_array_elements(legs) with ordinality as other(value,n) where value->>'route_id'<>selected_route::text),
  revision=revision+1 where assignment_id=(workspace->>'assignment')::uuid;
 insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
 values(actor_user_id,'PLANNED_ROUTE_STARTED','vehicle',vehicle,jsonb_build_object('route_id',selected_route,'capacity_id',report_id));
 return public.vehicle_trip_workspace(actor_user_id,vehicle);
end $$;

do $patch$
declare def text; proc regprocedure; needle text:='and prior_space.available_percent_reported_driver_id=assigned_driver';
begin
 def:=pg_get_functiondef('public.publish_provider_capacity_pre_radius163(uuid,jsonb)'::regprocedure);
 if strpos(def,needle)=0 then raise exception 'SPACE_CONFIRMATION_DRIFT';end if;
 execute replace(def,needle,needle||' and prior_space.current_route_points_json=route_points and prior_space.updated_at>=public.provider_capacity_pair_started_at(vehicle.id)');
 for proc in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in
 ('public_capacity_page','public_capacity_clusters','capacity_search_public_rows','capacity_search_public_profile_rows') loop
  def:=pg_get_functiondef(proc);
  def:=replace(def,' or candidate.regular_map_envelope && public.capacity_viewport_envelope(query)','');
  def:=replace(def,'''recurring_corridors'',candidate.recurring_corridors),query)','''recurring_corridors'',''[]''::jsonb),query)');
  def:=replace(def,'or position(input.search_text in lower(candidate.recurring_corridors::text))>0','');
  execute def;
 end loop;
end $patch$;
revoke all on function public.start_vehicle_planned_route(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.start_vehicle_planned_route(uuid,uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
