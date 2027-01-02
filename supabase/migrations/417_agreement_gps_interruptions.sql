-- FEAT-CON-001. A dedicated vehicle is not an always-on tracking mandate.
-- Pin only the hardware the partners agreed on, only during its EAT shift.
-- Changing hardware between shifts ends reporting consent, not dispatch.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

alter table loadgistic_tracking.vehicle_agreements add column hardware_stopped_at timestamptz
 check(hardware_stopped_at is null or (reporting_source is null and reporting_window_minutes is not null));

-- Pre-existing detached assignments must not cause a false missed deadline.
-- Do not infer loss of consent from a temporary gateway outage.
update loadgistic_tracking.vehicle_agreements a set hardware_stopped_at=statement_timestamp()
 where a.closed_at is null and a.expires_at>statement_timestamp() and a.reporting_source is null
 and a.reporting_window_minutes is not null and not exists (
  select from public.telematics_device_assignments b
  join public.telematics_devices d on d.id=b.device_id and d.active and not d.synthetic
  join public.telematics_location_sources s on s.vehicle_id=b.vehicle_id and s.source='GPS'
  where b.id=a.gps_assignment_id and b.vehicle_id=a.vehicle_id and b.ended_at is null
 );

-- Both the queue and the gateway already use this predicate after checking
-- any unfinished GPS shipments. A schedule follows the day the shift starts,
-- including a Friday shift that continues into Saturday.
create or replace function loadgistic_tracking.shift_blocks_gps_command(assignment_id uuid,vehicle_id uuid)
returns boolean language sql stable set search_path='' as $$
 select exists (
  select from loadgistic_tracking.vehicle_agreements a
  cross join lateral loadgistic_tracking.gps_shift(a,clock_timestamp()) w
  where a.vehicle_id=$2 and a.gps_assignment_id=$1 and a.reporting_source is null
   and a.reporting_window_minutes is not null and a.accepted_at is not null and a.closed_at is null
 )
$$;

create function loadgistic_tracking.guard_work_hours_gps() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 binding public.telematics_device_assignments%rowtype;
 device public.telematics_devices%rowtype;
 closing boolean:=false;
 stamp timestamptz;
begin
 if tg_table_name='telematics_device_assignments' then
  binding:=old;
  if tg_op='UPDATE' and (new.id,new.device_id,new.vehicle_id,new.assigned_at)
    is not distinct from (old.id,old.device_id,old.vehicle_id,old.assigned_at) then
   if new.ended_at is null then return new;end if;
   closing:=true;
   select * into device from public.telematics_devices d where d.id=binding.device_id;
  end if;
 elsif tg_table_name='telematics_devices' then
  if tg_op='UPDATE' and public.telematics_privacy_fingerprint(new)=public.telematics_privacy_fingerprint(old)
    and (new.synthetic,new.model_profile) is not distinct from (old.synthetic,old.model_profile) then
   if not old.active or new.active then return new;end if;
   closing:=true;
  end if;
  device:=old;
  select * into binding from public.telematics_device_assignments b where b.device_id=old.id and b.ended_at is null;
 else
  if tg_op='UPDATE' and new.vehicle_id=old.vehicle_id and new.source='GPS' then return new;end if;
  select * into binding from public.telematics_device_assignments b where b.vehicle_id=old.vehicle_id and b.ended_at is null;
 end if;
 if binding.id is not null then
  -- Serialize with agreement acceptance. Do not wait on an in-flight
  -- acceptance that may itself need a SHARE lock on this source or device.
  perform from public.vehicles v where v.id=binding.vehicle_id for update skip locked;
  if not found and exists(select from public.vehicles v where v.id=binding.vehicle_id) then
   raise exception 'TELEMATICS_CHANGED';
  end if;
  stamp:=clock_timestamp();
  if loadgistic_tracking.shift_blocks_gps_command(binding.id,binding.vehicle_id)
    and not (closing and public.gps_tracking_privacy_closure(device)) then
   raise exception 'AGREEMENT_GPS_LOCKED';
  end if;
  -- Covers a pending offer too. Reconnecting or selecting GPS again cannot
  -- revive the old offer, reopen an incident or bind a replacement device.
  update loadgistic_tracking.vehicle_agreements a set hardware_stopped_at=stamp
   where a.vehicle_id=binding.vehicle_id and a.gps_assignment_id=binding.id and a.reporting_source is null
    and a.reporting_window_minutes is not null and a.hardware_stopped_at is null and a.closed_at is null and a.expires_at>stamp;
 end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end $$;

-- The independent trip guards sort first. No new lock for voluntary phone
-- reports, no lock on accuracy settings and no change to privacy closure.
create trigger protect_work_shift_assignment before delete or update of id,device_id,vehicle_id,assigned_at,ended_at
 on public.telematics_device_assignments for each row when (old.ended_at is null)
 execute function loadgistic_tracking.guard_work_hours_gps();
create trigger protect_work_shift_device before delete or update of id,active,gateway_id,gateway_device_id,imei,
 protocol,protocol_device_id,organization_id,provider_profile_id,synthetic,model_profile
 on public.telematics_devices for each row execute function loadgistic_tracking.guard_work_hours_gps();
create trigger protect_work_shift_source before delete or update of vehicle_id,source
 on public.telematics_location_sources for each row when (old.source='GPS')
 execute function loadgistic_tracking.guard_work_hours_gps();

-- Keep the existing authorization gates, portal projection and sweep limits.
-- Abort the migration rather than silently omit a guard if a routine changes.
do $patch$
declare edit record;definition text;
begin
 for edit in select * from (values
  ('loadgistic_tracking.gps_shift(loadgistic_tracking.vehicle_agreements,timestamptz)',
   'where a.accepted_at is not null and a.closed_at is null',
   'where a.accepted_at is not null and a.closed_at is null and a.hardware_stopped_at is null'),
  ('loadgistic_tracking.evaluate_agreement_continuity(timestamptz,integer)',
   'and (a.closed_at is not null or run_at>=c.shift_end or',
   'and (a.closed_at is not null or a.hardware_stopped_at is not null or run_at>=c.shift_end or'),
  ('loadgistic_tracking.last_shift_report(loadgistic_tracking.vehicle_agreements,timestamptz,timestamptz)',
   'select case when a.reporting_source is null then',
   'select case when a.hardware_stopped_at is not null then null when a.reporting_source is null then'),
  ('public.assign_telematics_device(uuid,jsonb)',
   'and public.gps_assignment_in_active_tracking(a.id,a.vehicle_id)) then',
   $same$and (public.gps_assignment_in_active_tracking(a.id,a.vehicle_id) or exists(
     select from loadgistic_tracking.vehicle_agreements v where v.vehicle_id=a.vehicle_id and v.gps_assignment_id=a.id
      and v.reporting_source is null and v.reporting_window_minutes is not null and v.hardware_stopped_at is null
      and v.closed_at is null and v.expires_at>clock_timestamp()))) then$same$),
  ('public.vehicle_agreements_before_report(uuid,uuid,bigint,uuid,integer,jsonb,boolean)',
   'if loadgistic_tracking.agreement_gps_terms(offer) is distinct from gps then',
   $accept$if offer.hardware_stopped_at is not null then raise exception 'AGREEMENT_GPS_REQUIRED';end if;
   if loadgistic_tracking.agreement_gps_terms(offer) is distinct from gps then$accept$),
  ('public.vehicle_agreements_before_report(uuid,uuid,bigint,uuid,integer,jsonb,boolean)',
   'offer.reporting_source is null and offer.gps_assignment_id=assignment',
   'offer.reporting_source is null and offer.hardware_stopped_at is null and offer.gps_assignment_id=assignment'),
  ('public.vehicle_agreements_before_report(uuid,uuid,bigint,uuid,integer,jsonb,boolean)',
   $old$offer.reporting_source='PHONE' and offer.gps_assignment_id=phone_key$old$,
   $new$offer.reporting_source is not distinct from 'PHONE' and offer.gps_assignment_id=phone_key$new$),
  ('public.vehicle_agreements_before_report(uuid,uuid,bigint,uuid,integer,jsonb,boolean)',
   'gps_status:=case',
   $status$gps_status:=case when offer.hardware_stopped_at is not null then 'STOPPED'$status$)
 ) as patches(signature,anchor,replacement) loop
  definition:=pg_get_functiondef(edit.signature::regprocedure);
  if length(definition)-length(replace(definition,edit.anchor,''))<>length(edit.anchor) then
   raise exception 'AGREEMENT_GPS_ROUTINE_CHANGED %',edit.signature;
  end if;
  execute replace(definition,edit.anchor,edit.replacement);
 end loop;
end $patch$;
revoke all on function loadgistic_tracking.guard_work_hours_gps(),loadgistic_tracking.shift_blocks_gps_command(uuid,uuid)
 from public,anon,authenticated,service_role;
-- Vehicle retirement, deletion or ownership transfer must not silently
-- replace the authority under a GPS shift. A driver handover on a vehicle
-- belonging to the same fleet does not change hardware reporting terms.
create function loadgistic_tracking.guard_work_shift_vehicle() returns trigger
language plpgsql security definer set search_path='' as $$
declare stamp timestamptz:=clock_timestamp();
begin
 if exists (
   select from loadgistic_tracking.vehicle_agreements a
   cross join lateral loadgistic_tracking.gps_shift(a,stamp) w
   where a.vehicle_id=old.id and a.reporting_source is null and a.reporting_window_minutes is not null
     and a.closed_at is null and a.accepted_at is not null
 ) then
  -- 131 starts account erasure and disables the owner before retiring
  -- vehicles. The matching hardware cleanup job is queued only afterwards.
  -- A submitted/held request or a different owner's request is insufficient.
  if not (tg_op='UPDATE' and old.active and not new.active
    and (new.id,new.organization_id,new.provider_profile_id) is not distinct from (old.id,old.organization_id,old.provider_profile_id)
    and exists (
     select from public.account_deletion_requests r join public.profiles p on p.id=r.subject_user_id
      where r.status='ERASING' and r.reviewed_by is not null and not p.active and p.account_deactivated_at is not null
       and (exists(select from public.provider_profiles pp where pp.id=old.provider_profile_id and pp.user_id=p.id)
        or exists(select from public.organization_members m where m.organization_id=old.organization_id
          and m.user_id=p.id and m.membership_role='OWNER'))
    )) then raise exception 'AGREEMENT_GPS_LOCKED';end if;
 end if;
 update loadgistic_tracking.vehicle_agreements a set hardware_stopped_at=stamp
  where a.vehicle_id=old.id and a.reporting_source is null and a.reporting_window_minutes is not null
   and a.hardware_stopped_at is null and a.closed_at is null and a.expires_at>stamp;
 if tg_op='DELETE' then return old;end if;
 return new;
end $$;
revoke all on function loadgistic_tracking.guard_work_shift_vehicle() from public,anon,authenticated,service_role;
create trigger protect_work_shift_vehicle before update of id,active,organization_id,provider_profile_id on public.vehicles
 for each row when ((old.active and not new.active) or (new.id,new.organization_id,new.provider_profile_id)
   is distinct from (old.id,old.organization_id,old.provider_profile_id))
 execute function loadgistic_tracking.guard_work_shift_vehicle();
create trigger protect_work_shift_vehicle_delete before delete on public.vehicles
 for each row execute function loadgistic_tracking.guard_work_shift_vehicle();

update loadgistic_tracking.vehicle_agreements a set hardware_stopped_at=statement_timestamp()
 where a.closed_at is null and a.expires_at>statement_timestamp() and a.reporting_source is null
 and a.reporting_window_minutes is not null and a.hardware_stopped_at is null and not exists (
  select from public.vehicles v
  join public.telematics_device_assignments b on b.vehicle_id=v.id and b.id=a.gps_assignment_id
  join public.telematics_devices d on d.id=b.device_id
  where v.id=a.vehicle_id and v.active and d.organization_id is not distinct from v.organization_id
   and d.provider_profile_id is not distinct from v.provider_profile_id
 );

notify pgrst,'reload schema';
commit;
