-- A full example refresh may publish a new confirmation of the same simulated
-- offer. The worker's original lease, predecessor and scenario remain authoritative.
begin;
set local lock_timeout='5s';

create table public.example_capacity_refresh_checkpoints(
  report_id uuid primary key references public.capacities(id) on delete cascade,
  predecessor_id uuid not null references public.capacities(id) on delete cascade,
  check(report_id<>predecessor_id)
);
alter table public.example_capacity_refresh_checkpoints enable row level security;
revoke all on table public.example_capacity_refresh_checkpoints from public,anon,authenticated,service_role;

create function public.demo_world_capacity_checkpoint(observed uuid,expected uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 with recursive chain(id,depth) as (
  select observed,0 where observed is not null
  union all
  select prior.id,chain.depth+1
  from chain
  join public.example_capacity_refresh_checkpoints link on link.report_id=chain.id
  join public.capacities newer on newer.id=link.report_id
  join public.capacities prior on prior.id=link.predecessor_id and prior.vehicle_id=newer.vehicle_id and prior.updated_at<newer.updated_at
  join public.vehicles v on v.id=prior.vehicle_id
  where chain.depth<16 and public.capacity_example_account(v.organization_id,v.provider_profile_id)
   and (newer.provider_organization_id,newer.provider_profile_id,newer.status,newer.market_status,newer.visibility,
      newer.available_percent,newer.accepts_full_load,newer.accepts_partial_load,newer.accepts_multi_pick,newer.accepts_multi_drop,
      newer.availability_geometry,newer.current_route_points_json,newer.route_instance_id,
      newer.location_source,newer.location_lat,newer.location_lng,newer.location_precision_km,newer.location_updated_at)
    is not distinct from (prior.provider_organization_id,prior.provider_profile_id,prior.status,prior.market_status,prior.visibility,
      prior.available_percent,prior.accepts_full_load,prior.accepts_partial_load,prior.accepts_multi_pick,prior.accepts_multi_drop,
      prior.availability_geometry,prior.current_route_points_json,prior.route_instance_id,
      prior.location_source,prior.location_lat,prior.location_lng,prior.location_precision_km,prior.location_updated_at)
 ) select exists(select 1 from chain where id=expected)
$$;
revoke all on function public.demo_world_capacity_checkpoint(uuid,uuid) from public,anon,authenticated,service_role;

do $patch$
declare definition text:=pg_get_functiondef('public.demo_world_execute_capacity_step(bigint,uuid)'::regprocedure);
  claimed text:='current_capacity.id is distinct from job.expected_capacity_id';
  predecessor text:='previous_receipt.capacity_id is distinct from current_capacity.id';
  seed text:=$seed$) seed(target_key,capacity_ids,percent,reported_at)
    where seed.target_key=job.target_key and current_capacity.id=any(seed.capacity_ids)
     and seed.percent=current_capacity.available_percent
     and seed.reported_at=current_capacity.available_percent_reported_at
     and current_capacity.available_percent_reported_by=current_capacity.updated_by
     and current_capacity.available_percent_reported_driver_id=driver_id$seed$;
begin
 if strpos(definition,claimed)=0 or strpos(definition,predecessor)=0 or strpos(definition,seed)=0 then raise exception 'DEMO_WORLD_CHECKPOINT_DRIFT';end if;
 definition:=replace(definition,claimed,'not public.demo_world_capacity_checkpoint(current_capacity.id,job.expected_capacity_id)');
 definition:=replace(definition,predecessor,'not public.demo_world_capacity_checkpoint(current_capacity.id,previous_receipt.capacity_id)');
 execute replace(definition,seed,$seed$) seed(target_key,capacity_ids,percent,reported_at)
    join public.capacities original on original.id=any(seed.capacity_ids)
    where seed.target_key=job.target_key and public.demo_world_capacity_checkpoint(current_capacity.id,original.id)
     and seed.percent=original.available_percent
     and seed.reported_at=original.available_percent_reported_at
     and original.available_percent_reported_by=original.updated_by
     and original.available_percent_reported_driver_id=driver_id$seed$);
end $patch$;
notify pgrst,'reload schema';
commit;
