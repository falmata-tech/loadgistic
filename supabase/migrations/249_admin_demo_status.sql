-- FEAT-SIM-001. Read-only summary of the approved synthetic workers.
begin;
select pg_advisory_xact_lock(8030249);
set local lock_timeout='5s';
set local statement_timeout='30s';

create function public.admin_demo_status(actor_user_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare snapshot jsonb;
begin
 if not exists(select 1 from public.profiles p where p.id=actor_user_id and p.active and p.role='ADMIN')
 then raise exception 'FORBIDDEN';end if;

 select jsonb_build_object(
  'capacityEnabled',c.enabled,
  'catalogVersion',c.catalog_version,
  'lastDispatch',c.last_dispatch_at,
  'capacity',coalesce((
    select jsonb_agg(jsonb_build_object(
      'scenario',target.target_key,
      'paused',target.scenario_paused_at is not null,
      'reason',target.scenario_pause_code,
      'lastUpdate',saved.completed_at,
      'nextDue',case when c.enabled and target.scenario_paused_at is null then
       coalesce(queued.scheduled_at,case when saved.catalog_epoch=c.catalog_epoch then saved.completed_at+interval '120 seconds' end,
        c.catalog_starts_at+target.catalog_offset_seconds*interval '1 second') end
    ) order by target.catalog_offset_seconds,target.target_key)
    from public.demo_world_targets target
    left join lateral (
      select r.completed_at,r.catalog_epoch from public.demo_world_receipts r
      join public.demo_world_steps step on step.id=r.step_id
      where step.target_key=target.target_key
      order by r.completed_at desc limit 1
    ) saved on true
    left join lateral (
      select step.scheduled_at from public.demo_world_steps step
      where step.target_key=target.target_key and step.catalog_epoch=c.catalog_epoch and step.state<>'DONE'
      order by step.scheduled_at limit 1
    ) queued on true
  ),'[]'::jsonb),
  'location',coalesce((
    select jsonb_agg(jsonb_build_object(
      'source',m.source,'state',m.state,'reason',m.reason,'lastUpdate',m.last_observed_at,
      'nextDue',case when m.state='RUNNING' then coalesce(m.last_observed_at+interval '30 seconds',m.generation_started_at) end
    ) order by m.source,m.vehicle_id)
    from public.demo_motion_targets m
  ),'[]'::jsonb))
 into snapshot from public.demo_world_control c where c.id=1;
 return snapshot;
end;
$$;

revoke all on function public.admin_demo_status(uuid) from public,anon,authenticated,service_role;
grant execute on function public.admin_demo_status(uuid) to service_role;
commit;
