-- FEAT-TRK-001. An unfinished GPS shipment retains its original hardware.
-- Capacity, phone consent, guest links, privacy and settlement are separate.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030307);

-- The existing partial indexes identify the current hardware epoch and all
-- unfinished GPS shipments. Do not disclose clients, routes or sibling counts.
create function loadgistic_tracking.trip_gps_locked(target_device uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(select from public.telematics_device_assignments a
   where a.device_id=target_device and a.ended_at is null
    and public.gps_assignment_in_active_tracking(a.id,a.vehicle_id))
$$;

-- 318 covers edits to identity, active state, binding and deletion. A change
-- to the device class must not quietly convert a real tracker into a simulator.
create function loadgistic_tracking.guard_trip_gps_profile()
returns trigger language plpgsql security definer set search_path='' as $$
declare target_vehicle uuid;
begin
 select a.vehicle_id into target_vehicle from public.telematics_device_assignments a
  where a.device_id=old.id and a.ended_at is null;
 if found then
  perform from public.vehicles where id=target_vehicle for update;
  if loadgistic_tracking.trip_gps_locked(old.id) then raise exception 'GPS_DEVICE_HAS_ACTIVE_TRACKING';end if;
 end if;
 return new;
end $$;
create trigger protect_tracking_gps_profile before update of id,synthetic,model_profile on public.telematics_devices
 for each row when ((new.id,new.synthetic,new.model_profile) is distinct from (old.id,old.synthetic,old.model_profile))
 execute function loadgistic_tracking.guard_trip_gps_profile();

-- Backstop the ordinary vehicle retirement guard, including direct admin
-- corrections. The active-work check in account erasure still runs first.
create function loadgistic_tracking.guard_trip_gps_vehicle()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from public.telematics_device_assignments a
    where a.vehicle_id=old.id and a.ended_at is null
     and public.gps_assignment_in_active_tracking(a.id,a.vehicle_id)) then
  raise exception 'GPS_DEVICE_HAS_ACTIVE_TRACKING';
 end if;
 return new;
end $$;
create trigger protect_tracking_gps_vehicle before update of active,organization_id,provider_profile_id on public.vehicles
 for each row when ((old.active and not new.active) or (new.organization_id,new.provider_profile_id)
   is distinct from (old.organization_id,old.provider_profile_id))
 execute function loadgistic_tracking.guard_trip_gps_vehicle();

-- 172 normally snapshots the current Capacity source again on reassignment.
-- A driver handover on the same vehicle must retain this shipment's tracker,
-- even if Capacity now uses a voluntary phone. A different vehicle needs an
-- authorized resolution first, not an implicit rewrite of the live agreement.
do $handover$
declare definition text:=pg_get_functiondef('public.remember_shipment_location_source_on_reassignment()'::regprocedure);
 anchor text:=' select * into selected from public.telematics_location_sources where vehicle_id=new.assigned_vehicle_id;';
begin
 if length(definition)-length(replace(definition,anchor,''))<>length(anchor) then raise exception 'TRIP_GPS_HANDOVER_DRIFT';end if;
 execute replace(definition,anchor,$guard$
 if old.tracking_mode='LOCATION_AND_STATUS' and old.tracking_location_source='GPS'
    and old.tracking_gps_assignment_id is not null and old.operational_status not in('COMPLETED','CANCELLED') then
  if new.assigned_vehicle_id is distinct from old.assigned_vehicle_id then
   raise exception 'GPS_DEVICE_HAS_ACTIVE_TRACKING';
  end if;
  new.tracking_location_source:=old.tracking_location_source;
  new.tracking_source_started_at:=old.tracking_source_started_at;
  new.tracking_gps_assignment_id:=old.tracking_gps_assignment_id;
  return new;
 end if;
$guard$||anchor);
end $handover$;

-- The FK's ON DELETE SET NULL for retired hardware must still work for
-- completed, cancelled and status-only records. Refuse direct edits while
-- the assignment actually exists. Never fall back to a phone.
do $history$
declare definition text:=pg_get_functiondef('public.keep_agreed_tracking_location_source()'::regprocedure);
 anchor text:=' if new.assigned_vehicle_id is not distinct from old.assigned_vehicle_id';
begin
 if length(definition)-length(replace(definition,anchor,''))<>length(anchor) then raise exception 'TRIP_GPS_HISTORY_DRIFT';end if;
 execute replace(definition,anchor,$guard$
 if old.tracking_gps_assignment_id is not null and new.tracking_gps_assignment_id is null
   and (old.operational_status in('COMPLETED','CANCELLED') or old.tracking_mode='STATUS_ONLY')
   and new.tracking_location_source=old.tracking_location_source
   and new.tracking_source_started_at=old.tracking_source_started_at
   and pg_trigger_depth()>1 and not exists(select from public.telematics_device_assignments a
    where a.id=old.tracking_gps_assignment_id) then return new;end if;
$guard$||anchor);
end $history$;

-- The work-hours agreement migration supplies its own predicate. Keeping this
-- branch separate means the last trip ending cannot end an agreed work shift.
create function loadgistic_tracking.shift_blocks_gps_command(assignment_id uuid,vehicle_id uuid)
returns boolean language sql stable set search_path='' as $$select false$$;

-- The request and gateway paths already hold the device lock. Serialize with
-- shipment creation's SHARE on the vehicle. Try again rather than deadlocking
-- with an in-flight shipment holding its vehicle while it validates a device.
create function loadgistic_tracking.gps_command_block(target_device uuid)
returns text language plpgsql set search_path='' as $$
declare assignment public.telematics_device_assignments%rowtype;
begin
 select a.* into assignment from public.telematics_device_assignments a
  where a.device_id=target_device and a.ended_at is null;
 if not found then return 'DEVICE_NOT_ASSIGNED';end if;
 perform from public.vehicles where id=assignment.vehicle_id for update skip locked;
 if not found then return 'TELEMATICS_CHANGED';end if;
 if public.gps_assignment_in_active_tracking(assignment.id,assignment.vehicle_id) then
  return 'GPS_DEVICE_HAS_ACTIVE_TRACKING';
 end if;
 if loadgistic_tracking.shift_blocks_gps_command(assignment.id,assignment.vehicle_id) then
  return 'AGREEMENT_GPS_LOCKED';
 end if;
 return null;
end $$;
create function loadgistic_tracking.guard_trip_gps_command()
returns trigger language plpgsql security definer set search_path='' as $$
declare blocked text;
begin
 blocked:=loadgistic_tracking.gps_command_block(new.device_id);
 if blocked is not null then raise exception '%',blocked;end if;
 return new;
end $$;
create trigger protect_tracking_gps_command before insert or update of device_id,command,state on public.telematics_commands
 for each row when (new.command in('REBOOT','REPORT_INTERVAL') and new.state in('REQUESTED','DISPATCHING'))
 execute function loadgistic_tracking.guard_trip_gps_command();

-- A queued command can predate the first shipment. Recheck just before the
-- gateway claim, fail that job only and keep processing other devices.
do $dispatch$
declare definition text:=pg_get_functiondef('public.claim_telematics_commands(text)'::regprocedure);
 anchor text:='  if job.command like ''ENGINE_%'' and not public.telematics_engine_interlock(device.id,job.assignment_id) then';
begin
 if length(definition)-length(replace(definition,anchor,''))<>length(anchor) then raise exception 'TRIP_GPS_COMMAND_DRIFT';end if;
 execute replace(definition,anchor,$guard$
  if job.command in('REBOOT','REPORT_INTERVAL') then
   declare blocked text:=loadgistic_tracking.gps_command_block(device.id);
   begin
    if blocked='TELEMATICS_CHANGED' then continue;end if;
    if blocked is not null then
     update public.telematics_commands set state='FAILED',failure_code=blocked where id=job.id;
     continue;
    end if;
   end;
  end if;
$guard$||anchor);
end $dispatch$;

-- Keep both existing scopes, assignment history boundaries and paging. Expose
-- only the boolean in the authorized device card, never in a public projection.
do $cards$
declare signature text;definition text;
 anchor text:='''modelProfile'',d.model_profile,''synthetic'',d.synthetic,''active'',d.active,''revision'',d.revision,';
begin
 foreach signature in array array['public.telematics_workspace_pre_phone157(uuid,integer)',
   'public.vehicle_telematics_workspace(uuid,uuid)'] loop
  definition:=pg_get_functiondef(signature::regprocedure);
  if length(definition)-length(replace(definition,anchor,''))<>length(anchor) then
   raise exception 'TRIP_GPS_DEVICE_CARD_DRIFT: %',signature;end if;
  execute replace(definition,anchor,anchor||'''tripGpsLocked'',loadgistic_tracking.trip_gps_locked(d.id),');
 end loop;
end $cards$;

revoke all on function loadgistic_tracking.trip_gps_locked(uuid),
 loadgistic_tracking.guard_trip_gps_profile(),loadgistic_tracking.guard_trip_gps_vehicle(),
 loadgistic_tracking.shift_blocks_gps_command(uuid,uuid),loadgistic_tracking.gps_command_block(uuid),
 loadgistic_tracking.guard_trip_gps_command() from public,anon,authenticated,service_role;

notify pgrst,'reload schema';
commit;
