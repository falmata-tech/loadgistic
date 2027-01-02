-- FEAT-CAP-001 / FEAT-CON-001. An optional, short-lived report on a vehicle
-- already shared with a team. Never infer a new grant, reservation or load.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- Separate storage avoids exposing private readings through public capacity
-- projections, history, example feeds or raw row serialization. A report has
-- one assignment period. Resuming a shift never copies its old readings.
create table loadgistic_tracking.capacity_operations (
 capacity_id uuid primary key references public.capacities(id) on delete cascade,
 driver_period uuid not null,
 pickup_slots smallint check (pickup_slots between 0 and 50),
 depot_stage text check (depot_stage in ('TO_DEPOT','WAITING','READY','DEPARTED')),
 operations_until timestamptz not null check (isfinite(operations_until)),
 check (pickup_slots is not null or depot_stage is not null)
);
alter table loadgistic_tracking.capacity_operations enable row level security;
revoke all on loadgistic_tracking.capacity_operations from public,anon,authenticated,service_role;

-- Invoked only for the newest row of an already-authorized projection.
-- A handover, withdrawal, new report or capacity review invalidates the hint.
create function loadgistic_tracking.report_operations(report_id uuid)
returns jsonb language sql stable set search_path='' as $$
 select coalesce((
  select jsonb_strip_nulls(jsonb_build_object(
    'pickup_slots',op.pickup_slots,'depot_stage',op.depot_stage,
    'operations_until',least(op.operations_until,c.expires_at,c.capacity_area_until,c.journey_end_at)))
  from loadgistic_tracking.capacity_operations op
  join public.capacities c on c.id=op.capacity_id
  join public.driver_vehicle_assignments a on a.vehicle_id=c.vehicle_id and a.active
    and coalesce(a.dispatch_period,a.id)=op.driver_period
  where op.capacity_id=report_id
   and least(op.operations_until,c.expires_at,c.capacity_area_until,c.journey_end_at)>statement_timestamp()
   and coalesce(c.market_status,c.status::text) in ('EMPTY','PARTIAL')
   and public.capacity_active_driver_id(c.vehicle_id)=a.driver_user_id
   and not exists(select from public.capacity_review_tasks t join public.provider_shipments s
      on s.id=t.shipment_id and s.assigned_vehicle_id=t.vehicle_id where t.vehicle_id=c.vehicle_id)
 ),'{}'::jsonb)
$$;
revoke all on function loadgistic_tracking.report_operations(uuid) from public,anon,authenticated,service_role;

-- Apply only to known signatures. Preserve grants, locks, report version
-- checks, actor scope, ordering, all older response shapes without signals,
-- and the transactional rollback of an unsuccessful capacity confirmation.
do $operations$
declare edit record;definition text;
begin
 for edit in select * from (values
  ('public.publish_provider_capacity(uuid,jsonb)',
   $old$ if coalesce(saved.market_status,saved.status::text)='OFF_DUTY' then
  update public.vehicle_trip_plans$old$,
   $new$ if command ? 'operations_until' then raise exception 'INVALID_CAPACITY_INPUT';end if;
 if command ?| array['pickup_slots','depot_stage'] then
  if coalesce(saved.market_status,saved.status::text) not in ('EMPTY','PARTIAL')
     or (command ? 'pickup_slots' and (jsonb_typeof(command->'pickup_slots')<>'number'
         or command->>'pickup_slots' !~ '^(0|[1-9]|[1-4][0-9]|50)$'))
     or (command ? 'depot_stage' and (jsonb_typeof(command->'depot_stage')<>'string'
         or command->>'depot_stage' not in ('TO_DEPOT','WAITING','READY','DEPARTED')))
     or least(saved.expires_at,saved.capacity_area_until,saved.journey_end_at,saved.updated_at+interval '2 hours')<=clock_timestamp()
  then raise exception 'INVALID_CAPACITY_INPUT';end if;
  insert into loadgistic_tracking.capacity_operations(capacity_id,driver_period,pickup_slots,depot_stage,operations_until)
  select saved.id,coalesce(a.dispatch_period,a.id),(command->>'pickup_slots')::smallint,command->>'depot_stage',
    least(saved.expires_at,saved.capacity_area_until,saved.journey_end_at,saved.updated_at+interval '2 hours')
  from public.driver_vehicle_assignments a where a.vehicle_id=saved.vehicle_id and a.active
    and a.driver_user_id=public.capacity_active_driver_id(saved.vehicle_id);
  if not found then raise exception 'CAPACITY_REPORT_CHANGED';end if;
 end if;
 if coalesce(saved.market_status,saved.status::text)='OFF_DUTY' then
  update public.vehicle_trip_plans$new$),
  ('public.provider_capacity_workspace(uuid)',
   $old$jsonb_agg(jsonb_build_object('example_location_source',capacity.example_location_source)$old$,
   $new$jsonb_agg(loadgistic_tracking.report_operations(capacity.id) ||
    jsonb_build_object('example_location_source',capacity.example_location_source)$new$),
  -- The assignment draft can resolve the same scoped map projection for
  -- one vehicle without a fleet-wide scan or a separately coded grant rule.
  ('public.business_capacity_rows(uuid,uuid,timestamptz,uuid,integer,jsonb)',
   $old$  where not (query ? 'dispatch_group') or shares.vehicle_id in(
    select m.vehicle_id from loadgistic_tracking.visible_dispatch_members(actor_user_id,target_workspace_id,
      coalesce(query->>'dispatch_group','')) m
  )$old$,
   $new$  where (not (query ? 'work_vehicle_id') or shares.vehicle_id=(query->>'work_vehicle_id')::uuid)
    and (not (query ? 'dispatch_group') or shares.vehicle_id in(
      select m.vehicle_id from loadgistic_tracking.visible_dispatch_members(actor_user_id,target_workspace_id,
        coalesce(query->>'dispatch_group','')) m
    ))$new$),
  ('public.business_capacity_filtered_page(uuid,uuid,timestamptz,uuid,integer,jsonb)',
   $old$     then '{"dispatch_unavailable":true}'::jsonb else '{}'::jsonb end ||$old$,
   $new$     then '{"dispatch_unavailable":true}'::jsonb
     when r.payload->>'current_signal_geometry_visible'='true'
       and (not (r.payload ? 'matched_routes') or (r.payload->'matched_routes') ? 'current')
       and query->>'route_scope' is distinct from 'PREFERRED'
       and query->>'route_scope' is distinct from 'PLANNED'
     then loadgistic_tracking.report_operations((r.payload->>'id')::uuid)
     else '{}'::jsonb end ||
   case when query ? 'dispatch_group' then coalesce((
     select jsonb_build_object('dispatch_operation',g.operation)
     from loadgistic_tracking.dispatch_groups g
     where g.workspace_id=target_workspace_id and g.id::text=query->>'dispatch_group'
   ),'{}'::jsonb) else '{}'::jsonb end ||$new$),
  ('public.dispatch_vehicle_work_page(uuid,uuid,uuid,integer)',
   $old$ into result from totals t;
 return result;$old$,
   $new$ into result from totals t;
 -- Avoid projecting any map row unless this exact vehicle has a potentially
 -- relevant reading. The private map itself makes the eligibility decision.
 if exists(select from loadgistic_tracking.capacity_operations op
    where op.capacity_id=(select c.id from public.capacities c where c.vehicle_id=target_vehicle_id
       order by c.updated_at desc,c.id desc limit 1) and op.operations_until>statement_timestamp()) then
  result:=result || coalesce((
   select jsonb_build_object('signals',jsonb_strip_nulls(jsonb_build_object(
     'pickup_slots',r.payload->'pickup_slots','depot_stage',r.payload->'depot_stage',
     'operations_until',r.payload->'operations_until')))
   from public.business_capacity_filtered_page(actor_user_id,target_workspace_id,null,null,12,
     jsonb_build_object('work_vehicle_id',target_vehicle_id)) r
   where r.payload->>'vehicle_id'=target_vehicle_id::text and r.payload ? 'operations_until'
  ),'{}'::jsonb);
 end if;
 return result;$new$)
 ) changes(signature,anchor,replacement) loop
  definition:=pg_get_functiondef(edit.signature::regprocedure);
  if length(definition)-length(replace(definition,edit.anchor,''))<>length(edit.anchor) then
   raise exception 'Unexpected capacity operation function: %',edit.signature;
  end if;
  execute replace(definition,edit.anchor,edit.replacement);
 end loop;
end $operations$;

notify pgrst,'reload schema';
commit;
