-- FEAT-CAP-001. Additional timestamped legs belong to one vehicle assignment.
begin;
set local lock_timeout='5s';
create table public.vehicle_trip_plans(
 assignment_id uuid primary key references public.driver_vehicle_assignments(id) on delete cascade,
 revision integer not null default 1,legs jsonb not null check(jsonb_typeof(legs)='array')
);
alter table public.vehicle_trip_plans enable row level security;
revoke all on public.vehicle_trip_plans from public,anon,authenticated,service_role;

create function public.vehicle_trip_workspace(actor_user_id uuid,vehicle uuid,command jsonb default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare actor record; pairing uuid; plan public.vehicle_trip_plans%rowtype; main public.capacities%rowtype;
 leg jsonb; points jsonb; result jsonb:='[]'; starts timestamptz; ends timestamptz; previous_end timestamptz;
begin
 if not public.fleet_actor_can_use_vehicle(actor_user_id,vehicle) then raise exception 'FORBIDDEN';end if;
 perform 1 from public.vehicles where id=vehicle for update;
 select * into actor from public.provider_capacity_actor_scope(actor_user_id);
 if not found or not actor.workspace_access or not actor.can_manage_capacity or not public.fleet_actor_can_use_vehicle(actor_user_id,vehicle) then raise exception 'FORBIDDEN';end if;
 select a.id into pairing from public.driver_vehicle_assignments a where a.vehicle_id=vehicle and a.active and a.driver_user_id=public.capacity_active_driver_id(vehicle);
 if pairing is null then raise exception 'TRUCK_DRIVER_CHANGED';end if;
 select * into main from public.capacities c where c.vehicle_id=vehicle order by c.updated_at desc,c.id desc limit 1;
 select * into plan from public.vehicle_trip_plans where assignment_id=pairing;
 if command is not null then
  if command->>'assignment' is distinct from pairing::text or (command->>'revision')::integer is distinct from coalesce(plan.revision,0)
   then raise exception 'TRIP_PLAN_CHANGED';end if;
  if jsonb_typeof(command->'legs') is distinct from 'array' or jsonb_array_length(command->'legs')>12 then raise exception 'INVALID_TRIP_LEGS';end if;
  if jsonb_array_length(command->'legs')>0 and coalesce(main.market_status,main.status::text,'OFF_DUTY')='OFF_DUTY' then raise exception 'TRIP_PLAN_OFF_DUTY';end if;
  previous_end:=coalesce(main.journey_end_at,main.journey_start_at);
  for leg in select value from jsonb_array_elements(command->'legs') loop
   points:=public.provider_capacity_place_points(leg->'points',2,5,'CAPACITY_ROUTE_POINTS_REQUIRED');
   starts:=(leg->>'starts')::timestamptz; ends:=(leg->>'ends')::timestamptz;
   if starts is null or ends is null or not isfinite(starts) or not isfinite(ends) or ends<=starts or starts<previous_end or
    jsonb_typeof(leg->'inquiries') is distinct from 'boolean' then raise exception 'INVALID_TRIP_ORDER';end if;
   previous_end:=ends;
   result:=result||jsonb_build_array(jsonb_build_object('geometry','ROUTE','current',true,'route_points',points,
    'starts',starts,'ends',ends,'inquiries',leg->'inquiries'));
  end loop;
  insert into public.vehicle_trip_plans as p(assignment_id,legs) values(pairing,result) on conflict(assignment_id)
   do update set legs=excluded.legs,revision=p.revision+1 returning * into plan;
  insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details) values(actor_user_id,'TRIP_PLAN_UPDATED','vehicle',vehicle,jsonb_build_object('legs',jsonb_array_length(result)));
 end if;
 return jsonb_build_object('assignment',pairing,'revision',coalesce(plan.revision,0),'primary',coalesce(main.current_route_points_json,'[]'),'legs',coalesce(plan.legs,'[]'));
end $$;

create function public.vehicle_visible_trip_legs(vehicle uuid) returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(jsonb_agg(x.leg order by x.seq),'[]') from public.driver_vehicle_assignments a join public.vehicle_trip_plans p on p.assignment_id=a.id
 cross join lateral jsonb_array_elements(p.legs) with ordinality x(leg,seq) where a.vehicle_id=vehicle and a.active and a.driver_user_id=public.capacity_active_driver_id(vehicle)
 and (x.leg->>'ends')::timestamptz>=now()
$$;

do $patch$
declare entry regprocedure; definition text; anchor text;
begin
 definition:=pg_get_functiondef('public.publish_provider_capacity(uuid,jsonb)'::regprocedure);
 anchor:='if command->''confirm_space'' is distinct from';
 if strpos(definition,anchor)=0 then raise exception 'PUBLISH_TRIP_SCOPE_DRIFT';end if;
 execute replace(definition,anchor,$body$
 select * into strict saved from public.capacities where id=saved_id;
 if coalesce(saved.market_status,saved.status::text)='OFF_DUTY' then
  update public.vehicle_trip_plans p set legs='[]',revision=revision+1 from public.driver_vehicle_assignments a
   where a.id=p.assignment_id and a.active and a.vehicle_id=saved.vehicle_id and p.legs<>'[]'::jsonb;
 elsif exists(select 1 from jsonb_array_elements(public.vehicle_visible_trip_legs(saved.vehicle_id)) leg
  where (leg->>'starts')::timestamptz<coalesce(saved.journey_end_at,saved.journey_start_at)) then raise exception 'INVALID_TRIP_ORDER';
 end if;
 $body$||anchor);
 for entry in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in('account_capacity_rows','business_capacity_rows') loop
  definition:=pg_get_functiondef(entry);
  anchor:='''recurring_corridors'',regular.items';
  if strpos(definition,anchor)=0 then raise exception 'PRIVATE_TRIP_SCOPE_DRIFT';end if;
  definition:=replace(definition,anchor,'''planned_legs'',trip.legs,'||anchor);
  definition:=replace(definition,') regular on true',') regular on true cross join lateral (select public.vehicle_visible_trip_legs(capacity.vehicle_id) legs) trip');
  execute replace(definition,'or regular.in_view','or regular.in_view or (trip.legs<>''[]''::jsonb and public.capacity_viewport_matches(jsonb_build_object(''recurring_corridors'',trip.legs),query))');
 end loop;
 definition:=pg_get_functiondef('public.capacity_payload_matches(jsonb,jsonb)'::regprocedure);
 anchor:='signals jsonb:=coalesce(item->''recurring_corridors'',''[]''::jsonb)';
 if strpos(definition,anchor)=0 then raise exception 'TRIP_MATCH_DRIFT';end if;
 execute replace(definition,anchor,anchor||' || coalesce(item->''planned_legs'',''[]''::jsonb)');
 definition:=pg_get_functiondef('public.capacity_viewport_matches(jsonb,jsonb)'::regprocedure);
 anchor:='jsonb_array_elements(coalesce(item->''recurring_corridors'',''[]''::jsonb))';
 if strpos(definition,anchor)=0 then raise exception 'TRIP_VIEWPORT_DRIFT';end if;
 execute replace(definition,anchor,'jsonb_array_elements(coalesce(item->''recurring_corridors'',''[]''::jsonb)||coalesce(item->''planned_legs'',''[]''::jsonb))');
end $patch$;
revoke all on function public.vehicle_trip_workspace(uuid,uuid,jsonb),public.vehicle_visible_trip_legs(uuid) from public,anon,authenticated;
grant execute on function public.vehicle_trip_workspace(uuid,uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
