-- Selected vehicle details must be independent of the GPS inventory page and
-- the assignment picker's vehicle limit. Keep the existing fleet RPC intact.
create function public.vehicle_telematics_workspace(actor_user_id uuid, target_vehicle_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  scope record;
  vehicle jsonb;
  device jsonb;
  commands jsonb := '[]'::jsonb;
  assigned_device uuid;
  bound_at timestamptz;
begin
  select * into strict scope from public.fleet_provider_owner_scope(actor_user_id);
  select a.device_id, a.assigned_at, jsonb_build_object(
    'id', v.id, 'label', concat_ws(' · ', v.platform_number, v.make, v.model),
    'selection', jsonb_build_object(
      'source', case when s.source='MANUAL' then null else coalesce(s.source,'MOBILE') end,
      'deviceId', a.device_id, 'revision', coalesce(s.revision, 'epoch'::timestamptz),
      'precisionKm', coalesce(s.precision_km,10), 'selectedAt', coalesce(s.selected_at,'epoch'::timestamptz),
      'canChangeLocationSource', not coalesce(s.source='MANUAL'
        and s.selected_by=public.capacity_active_driver_id(v.id)
        and s.selected_by is distinct from actor_user_id, false)),
    'phone', public.phone_location_source_summary(v.id),
    'published', (select jsonb_build_object('source', case c.location_source
        when 'TELEMATICS' then 'GPS' when 'DEVICE_OBSCURED' then 'MOBILE' end, 'updatedAt', c.location_updated_at)
      from public.capacities c where c.vehicle_id=v.id order by c.updated_at desc,c.id desc limit 1)
  ) into assigned_device, bound_at, vehicle
  from public.vehicles v
  left join public.telematics_location_sources s on s.vehicle_id=v.id
  left join public.telematics_device_assignments a on a.vehicle_id=v.id and a.ended_at is null
  where v.id=target_vehicle_id and v.active
    and v.organization_id is not distinct from scope.organization_id
    and v.provider_profile_id is not distinct from scope.provider_profile_id;
  if not found then raise exception 'NOT_FOUND'; end if;

  if assigned_device is not null then
    -- A tracker may have been moved. Never show the previous vehicle's fixes,
    -- alarms or commands as activity for this assignment.
    select jsonb_build_object(
      'id',d.id,'label',d.label,'imei',d.imei,'protocol',d.protocol,
      'protocolDeviceId',d.protocol_device_id,'gatewayDeviceId',d.gateway_device_id,
      'modelProfile',d.model_profile,'synthetic',d.synthetic,'active',d.active,'revision',d.revision,
      'vehicleId',target_vehicle_id,'lastSeenAt',case when d.last_seen_at>=bound_at then d.last_seen_at end,
      'connection',case when d.last_seen_at is null or d.last_seen_at<bound_at then 'UNKNOWN'
        when d.last_seen_at>=now()-interval '2 minutes' then 'ONLINE' else 'STALE' end,
      'capabilities',case when d.synthetic and d.model_profile='SYNTHETIC_GT06'
        then '["LOCATE","REBOOT","REPORT_INTERVAL","ENGINE_CUT","ENGINE_RESTORE"]'::jsonb else '[]'::jsonb end,
      'lastAlarm',alarm.value,'alarmAt',alarm.observed_at,'position',fix.value
    ) into device
    from public.telematics_devices d
    left join lateral (
      select p.attributes->>'alarm' as value,p.observed_at from public.telematics_positions p
      where p.device_id=d.id and p.observed_at between bound_at and statement_timestamp()
        and p.attributes->>'alarm' in ('sos','powerCut','overspeed','vibration','lowBattery','tampering')
      order by p.observed_at desc,p.id desc limit 1
    ) alarm on true
    left join lateral (
      select jsonb_build_object('latitude',p.latitude,'longitude',p.longitude,'speedKph',p.speed_kph,
        'course',p.course,'ignition',p.attributes->'ignition','battery',p.attributes->'battery',
        'power',p.attributes->'power','alarm',p.attributes->'alarm','observedAt',p.observed_at,
        'receivedAt',p.received_at) as value
      from public.telematics_positions p
      where p.device_id=d.id and p.valid and p.observed_at between bound_at and statement_timestamp()
      order by p.observed_at desc,p.id desc limit 1
    ) fix on true
    where d.id=assigned_device and d.organization_id is not distinct from scope.organization_id
      and d.provider_profile_id is not distinct from scope.provider_profile_id;
    if not found then raise exception 'NOT_FOUND'; end if;

    select coalesce(jsonb_agg(item),'[]'::jsonb) into commands from (
      select jsonb_build_object('id',c.id,'deviceId',c.device_id,'command',c.command,'state',c.state,
        'requestedAt',c.requested_at,'expiresAt',c.expires_at) as item
      from public.telematics_commands c where c.device_id=assigned_device and c.requested_at>=bound_at
      order by c.requested_at desc,c.id desc limit 50
    ) activity;
  end if;

  return jsonb_build_object('canManage',true,'page',1,'pageSize',20,'pageCount',1,
    'total',case when device is null then 0 else 1 end,
    'vehicles',jsonb_build_array(vehicle),'commands',commands,
    'devices',case when device is null then '[]'::jsonb else jsonb_build_array(device) end);
end $$;

revoke all on function public.vehicle_telematics_workspace(uuid,uuid) from public,anon,authenticated;
grant execute on function public.vehicle_telematics_workspace(uuid,uuid) to service_role;
notify pgrst, 'reload schema';
