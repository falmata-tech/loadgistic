-- FEAT-CAP-001 / FEAT-FLT-001. Keep authorization and projection intact,
-- but allow the existing (vehicle_id, updated_at desc, id desc) cursor index
-- to stop at the first qualifying row for each authorized vehicle.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
do $fleet$
declare
 definition text:=pg_get_functiondef('public.provider_capacity_workspace(uuid)'::regprocedure);
 edit record;
 owned text:='where vehicle.active and public.fleet_actor_can_use_vehicle(actor_user_id,vehicle.id)';
begin
 -- Both aggregates use the identical authorization set in this STABLE RPC.
 if length(definition)-length(replace(definition,owned,''))<>2*length(owned) then
  raise exception 'Unexpected fleet access query';
 end if;
 definition:=replace(definition,owned,'where vehicle.active and vehicle.id=any(authorized_vehicle_ids)');
 for edit in select * from (values
  -- Start at indexed actor relationships instead of running the access
  -- resolver twice across every vehicle in the database. Multiple owned
  -- organizations are allowed. Membership alone never grants access.
  ($old$regular_signals jsonb;$old$,
   $new$regular_signals jsonb;
  authorized_vehicle_ids uuid[];$new$),
  ($old$if not actor.workspace_access then raise exception 'SUBSCRIPTION_ACCESS_REQUIRED'; end if;$old$,
   $new$if not actor.workspace_access then raise exception 'SUBSCRIPTION_ACCESS_REQUIRED'; end if;
  select array(
    select candidate.id from (
      select v.id from public.organization_members m
       join public.vehicles v on v.organization_id=m.organization_id
       where m.user_id=actor_user_id and m.membership_role='OWNER' and v.active
      union
      select v.id from public.provider_profiles p join public.vehicles v on v.provider_profile_id=p.id
       where p.user_id=actor_user_id and v.active
      union
      select a.vehicle_id from public.driver_vehicle_assignments a
       where a.driver_user_id=actor_user_id and a.active
    ) candidate where public.fleet_actor_can_use_vehicle(actor_user_id,candidate.id)
  ) into authorized_vehicle_ids;$new$),
  ($old$and public.fleet_actor_can_use_vehicle(actor_user_id,route.assigned_vehicle_id);$old$,
   $new$and route.assigned_vehicle_id=any(authorized_vehicle_ids);$new$),
  -- A saved duty configuration may predate an OFF_DUTY report. Keep the
  -- actor and current driver-pair checks inside the search before LIMIT 1.
  ($old$from public.capacities saved join public.profiles publisher on publisher.id=saved.updated_by where saved.vehicle_id=vehicle.id
       and saved.updated_at>=public.provider_capacity_pair_started_at(vehicle.id)
       and (public.fleet_actor_can_use_vehicle(publisher.id,vehicle.id,true) or publisher.id=public.capacity_active_driver_id(vehicle.id))$old$,
   $new$from public.capacities saved
      where saved.vehicle_id=vehicle.id and saved.updated_at>=public.provider_capacity_pair_started_at(vehicle.id)
       and (select public.fleet_actor_can_use_vehicle(publisher.id,vehicle.id,true)
              or publisher.id=public.capacity_active_driver_id(vehicle.id)
            from public.profiles publisher where publisher.id=saved.updated_by)$new$),
  -- The actual latest report still includes OFF_DUTY. Keep the publisher
  -- join after selecting the latest, including the UUID tie-breaker.
  ($old$, latest as (
    select distinct on (capacity.vehicle_id) capacity.*
    from public.capacities capacity
    join owned_vehicle vehicle on vehicle.id=capacity.vehicle_id
    order by capacity.vehicle_id,capacity.updated_at desc,capacity.id desc
  )$old$,''::text),
  ($old$from latest capacity
  join owned_vehicle vehicle on vehicle.id=capacity.vehicle_id$old$,
   $new$from owned_vehicle vehicle
  cross join lateral (
    select latest.* from public.capacities latest
    where latest.vehicle_id=vehicle.id
    order by latest.updated_at desc,latest.id desc limit 1
  ) capacity$new$)
 ) changes(anchor,replacement) loop
  if length(definition)-length(replace(definition,edit.anchor,''))<>length(edit.anchor) then
   raise exception 'Unexpected provider capacity workspace query';
  end if;
  definition:=replace(definition,edit.anchor,edit.replacement);
 end loop;
 execute definition;
end $fleet$;
notify pgrst,'reload schema';
commit;
