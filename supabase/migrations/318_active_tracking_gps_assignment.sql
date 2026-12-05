-- FEAT-TRK-001. Preserve the physical GPS assignment selected by unfinished shipments.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';

create index provider_shipments_active_gps_assignment_idx
 on public.provider_shipments(tracking_gps_assignment_id,assigned_vehicle_id)
 where tracking_mode='LOCATION_AND_STATUS' and tracking_location_source='GPS'
 and operational_status not in ('COMPLETED','CANCELLED');

create function public.gps_assignment_in_active_tracking(assignment_id uuid,vehicle_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.provider_shipments s
  where s.tracking_gps_assignment_id=assignment_id and s.assigned_vehicle_id=vehicle_id
   and s.tracking_mode='LOCATION_AND_STATUS' and s.tracking_location_source='GPS'
   and s.operational_status not in ('COMPLETED','CANCELLED'))
$$;

-- Deactivation and erasure may close hardware authority through their existing audited
-- workflow. Neither an arbitrary service caller nor a stale job can create an exception.
create function public.gps_tracking_privacy_closure(device public.telematics_devices)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.telematics_privacy_jobs j
  join public.profiles p on p.id=j.subject_user_id
  where j.device_id=device.id and j.gateway_id=device.gateway_id and j.local_erased_at is null
   and j.device_fingerprint=public.telematics_privacy_fingerprint(device)
   and (exists(select from public.provider_profiles pp where pp.id=device.provider_profile_id and pp.user_id=p.id)
    or exists(select from public.organization_members m where m.organization_id=device.organization_id and m.user_id=p.id and m.membership_role='OWNER'))
   and ((j.purpose='DISABLE' and not p.active and p.account_deactivated_at is not null
      and j.operation_key=((extract(epoch from p.account_deactivated_at)*1000000)::numeric)::text)
    or (j.purpose='ERASE' and exists(select from public.account_deletion_requests r
      where r.id=j.request_id and r.subject_user_id=p.id and r.status='ERASING'))))
$$;

create function public.guard_active_tracking_gps() returns trigger
language plpgsql security definer set search_path='' as $$
declare assignment public.telematics_device_assignments%rowtype; device public.telematics_devices%rowtype; closing boolean:=false;
begin
 if tg_table_name='telematics_device_assignments' then
  if old.ended_at is not null then
   if tg_op='DELETE' then return old;end if;return new;
  end if;
  if tg_op='UPDATE' then
   if new.id=old.id and new.device_id=old.device_id and new.vehicle_id=old.vehicle_id and new.assigned_at=old.assigned_at then
    if new.ended_at is null then return new;end if;
    closing:=true;
   end if;
  end if;
  assignment:=old;
  select d.* into device from public.telematics_devices d where d.id=assignment.device_id;
 else
  if tg_op='UPDATE' then
   if public.telematics_privacy_fingerprint(new)=public.telematics_privacy_fingerprint(old) then
    if not old.active or new.active then return new;end if;
    closing:=true;
   end if;
  end if;
  device:=old;
  select a.* into assignment from public.telematics_device_assignments a where a.device_id=old.id and a.ended_at is null;
 end if;
 if assignment.id is not null then
  -- Shipment creation/reassignment already takes a SHARE lock on this same vehicle.
  -- Wait for it, then recheck all committed agreements before invalidating this epoch.
  perform 1 from public.vehicles v where v.id=assignment.vehicle_id for update;
  if public.gps_assignment_in_active_tracking(assignment.id,assignment.vehicle_id)
     and not (closing and public.gps_tracking_privacy_closure(device)) then
   raise exception 'GPS_DEVICE_HAS_ACTIVE_TRACKING';
  end if;
 end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;

create trigger protect_tracking_gps_assignment before delete or update of id,device_id,vehicle_id,assigned_at,ended_at
 on public.telematics_device_assignments for each row execute function public.guard_active_tracking_gps();
create trigger protect_tracking_gps_device before delete or update of active,gateway_id,gateway_device_id,imei,protocol,protocol_device_id,organization_id,provider_profile_id
 on public.telematics_devices for each row execute function public.guard_active_tracking_gps();

-- A client that reselects the same device and vehicle during Tracking keeps the
-- agreed assignment epoch. Leave ordinary authorization, revision checks, and
-- unprotected device re-pair behavior in the established command.
do $update_assignment$
declare definition text:=pg_get_functiondef('public.assign_telematics_device(uuid,jsonb)'::regprocedure);
 anchor text:=' stamp:=greatest(clock_timestamp(),device.revision+interval ''1 microsecond'');';
begin
 if (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1 then raise exception 'GPS_ASSIGNMENT_COMMAND_DRIFT';end if;
 execute replace(definition,anchor,$insert$
 if target_vehicle is not null and exists(select from public.telematics_device_assignments a
   where a.device_id=device.id and a.ended_at is null and a.vehicle_id=target_vehicle
    and public.gps_assignment_in_active_tracking(a.id,a.vehicle_id)) then
  return jsonb_build_object('id',device.id,'revision',device.revision,'vehicleId',target_vehicle);
 end if;
$insert$||anchor);
end $update_assignment$;

revoke all on function public.gps_assignment_in_active_tracking(uuid,uuid),public.gps_tracking_privacy_closure(public.telematics_devices),public.guard_active_tracking_gps()
 from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
