-- FEAT-GPS-001 / FEAT-TRK-001. A truck's Capacity audience and the recipients of
-- a shipment have separate location settings. An already obscured point may
-- cross that boundary only when the two settings use the same radius.
begin;
select pg_advisory_xact_lock(8030247);
set local lock_timeout='5s';
set local statement_timeout='30s';

do $guard$
declare
  definition text;
  capacity_guard text := $old$if coalesce((select source from telematics_location_sources where vehicle_id=target_vehicle_id),'MOBILE')<>'MOBILE' then return;end if;$old$;
  capacity_replacement text := $new$
  if coalesce((
    select s.source='MOBILE' and s.precision_km=(location->>'precision_km')::integer
    from public.telematics_location_sources s where s.vehicle_id=target_vehicle_id
  ),(location->>'precision_km')::integer=coalesce((
    select p.precision_km from public.vehicle_driver_locations p
    where p.vehicle_id=target_vehicle_id and p.driver_user_id=actor_user_id
  ),10)) is not true then
    return;
  end if;
  $new$;
  tracking_guard text := 'and p.driver_user_id=shipment.assigned_driver_user_id';
begin
  definition := pg_get_functiondef('public.apply_registered_tracking_phone_point(uuid,uuid,uuid,timestamptz,jsonb)'::regprocedure);
  if (length(definition)-length(replace(definition,capacity_guard,'')))/length(capacity_guard)<>1 then
    raise exception 'CAPACITY_PHONE_PRECISION_GUARD_DRIFT';
  end if;
  execute replace(definition,capacity_guard,capacity_replacement);

  definition := pg_get_functiondef('public.tracking_selected_location(uuid)'::regprocedure);
  if (length(definition)-length(replace(definition,tracking_guard,'')))/length(tracking_guard)<>1 then
    raise exception 'TRACKING_CAPACITY_PRECISION_GUARD_DRIFT';
  end if;
  -- This guard applies only to the Capacity fallback. Explicit shipment
  -- reports retain the radius authorized and stored with that shipment event.
  execute replace(definition,tracking_guard,tracking_guard||E'\n   and p.precision_km=radius');
end $guard$;

commit;
