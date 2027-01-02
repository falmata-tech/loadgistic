-- FEAT-GPS-001 / FEAT-TRK-001. Explicit hardware events are distinct
-- from a missed deadline. No device controls, raw fixes or new readers.
begin;
set local lock_timeout='5s';
set local statement_timeout='40s';
select pg_advisory_xact_lock(8030307);

-- Earlier offers retain their stored text and do not opt into device alerts.
alter table public.tracking_continuity_terms
 add column device_alerts boolean not null default false;

-- Keep one case, notification and review mechanism. An immediate hardware
-- event has zero waiting time and never consumes a missed-update interval.
alter table public.tracking_continuity_cases
 add column device_alert text,
 drop constraint tracking_continuity_cases_check,
 drop constraint tracking_continuity_cases_session_id_terms_revision_gps_ass_key,
 add constraint trip_case_time check (
  (device_alert is null and gap_started_at<deadline_at and deadline_at<=opened_at)
  or (device_alert is not null and gps_assignment_id is not null
     and device_alert in ('powerCut','tampering','removing','powerOff','gpsAntennaCut')
     and opened_at=deadline_at and deadline_at=gap_started_at)
 );
create unique index trip_continuity_gap on public.tracking_continuity_cases
 (session_id,terms_revision,gps_assignment_id,gap_started_at) where device_alert is null;
create unique index trip_device_event on public.tracking_continuity_cases
 (session_id,terms_revision,gps_assignment_id,device_alert,opened_at) where device_alert is not null;

-- All commands retain their existing authorization, locking, storage and
-- privacy wrappers. Stop the migration if the expected definitions changed.
do $patch$
declare edit record;definition text;
begin
 for edit in select * from (values
  ('public.manage_tracking_continuity_terms(uuid,uuid,jsonb)',
   'review_policy,reporting_source,phone_epoch)','review_policy,reporting_source,phone_epoch,device_alerts)',1),
  ('public.manage_tracking_continuity_terms(uuid,uuid,jsonb)',
   'stamp,''PARTNER_REPORT'',source_name,t.phone_epoch);',
   'stamp,''PARTNER_REPORT'',source_name,t.phone_epoch,source_name=''GPS'');',1),
  ('public.manage_tracking_continuity_terms(uuid,uuid,jsonb)',
   'Keep the assigned GPS tracker reporting during this shipment. Missed reports are saved privately. The shipment owner can request a review.',
   'The GPS stays assigned until the shipment ends. Both parties can see missed updates and device alerts. Only the shipment owner can request a review.',1),
  ('public.ingest_telematics_position_pre_privacy154(text,jsonb)',
   '''lowBattery'',''tampering'')','''lowBattery'',''tampering'',''removing'',''powerOff'',''gpsAntennaCut'')',1),
  ('public.telematics_workspace_pre_phone157(uuid,integer)',
   '''lowBattery'',''tampering'')','''lowBattery'',''tampering'',''removing'',''powerOff'',''gpsAntennaCut'')',2),
  ('public.vehicle_telematics_workspace(uuid,uuid)',
   '''lowBattery'',''tampering'')','''lowBattery'',''tampering'',''removing'',''powerOff'',''gpsAntennaCut'')',1),
  ('public.evaluate_tracking_continuity(timestamptz,integer)',
   'where c.session_id = s.id and c.terms_revision = t.revision',
   'where c.device_alert is null and c.session_id = s.id and c.terms_revision = t.revision',1),
  ('public.evaluate_tracking_continuity(timestamptz,integer)',
   'gps_assignment_id, gap_started_at) do nothing;',
   'gps_assignment_id, gap_started_at) where device_alert is null do nothing;',1),
  ('loadgistic_tracking.recovered_trip_gaps(timestamptz,integer)',
   'where c.session_id=s.id and c.terms_revision=t.revision',
   'where c.device_alert is null and c.session_id=s.id and c.terms_revision=t.revision',1),
  ('loadgistic_tracking.recovered_trip_gaps(timestamptz,integer)',
   'gps_assignment_id,gap_started_at) do nothing;',
   'gps_assignment_id,gap_started_at) where device_alert is null do nothing;',1),
  ('public.tracking_continuity_session_case(uuid,uuid)',
   '''reportingSource'',t.reporting_source,''reviewPolicy''',
   '''deviceAlert'',c.device_alert,''reportingSource'',t.reporting_source,''reviewPolicy''',1),
  ('public.tracking_continuity_session_case(uuid,uuid)',
   'order by (c.review_state=''ON_HOLD'') desc,c.opened_at desc',
   'order by (c.review_state=''ON_HOLD'') desc,(c.review_state=''NEEDS_REVIEW'') desc,c.opened_at desc',1),
  ('public.tracking_continuity_review_queue(uuid,integer)',
   '''reportingSource'',case when q.phone_epoch',
   $fields$'deviceAlert',q.device_alert,'operationsShipmentId',case
     when q.gps_assignment_id is not null and q.reported_at is not null and q.review_state in ('NEEDS_REVIEW','ON_HOLD')
       and public.managed_actor_has_permission(actor_user_id,'OPERATIONS') is true then q.shipment_id end,
   'reportingSource',case when q.phone_epoch$fields$,1)
 ) e(signature,prior,replacement,occurrences) loop
  definition:=pg_get_functiondef(edit.signature::regprocedure);
  if length(definition)-length(replace(definition,edit.prior,''))<>length(edit.prior)*edit.occurrences then
   raise exception 'GPS_ALERT_DEFINITION_CHANGED: % %',edit.signature,edit.prior;
  end if;
  execute replace(definition,edit.prior,edit.replacement);
 end loop;
end $patch$;

-- Only the signed, provisioned gateway's accepted position rows reach this
-- point. A hardware alarm does not require a valid location fix. Never use
-- an alarm as evidence of a usable location or of intentional misconduct.
create function loadgistic_tracking.record_trip_device_alert()
returns trigger language plpgsql security definer set search_path='' as $$
declare
 kind text:=new.attributes->>'alarm';
 stamp timestamptz:=clock_timestamp();
begin
 if new.assignment_id is null or new.vehicle_id is null or new.demo_epoch is not null
    or new.synthetic_transport is distinct from 'PROTOCOL'
    or new.observed_at>stamp or new.received_at>stamp
    or new.observed_at<stamp-interval '10 minutes' or new.received_at<stamp-interval '10 minutes'
    then return new;end if;

 -- An alarm after an agreed pickup can concern multiple independent loads.
 -- Gateway ingestion serializes the device. Suppress repeated packets of the
 -- same kind for ten minutes per shipment without losing distinct alarms.
 insert into public.tracking_continuity_cases(session_id,terms_revision,shipment_id,vehicle_id,gps_assignment_id,
   gap_started_at,deadline_at,opened_at,device_alert)
 select s.id,t.revision,p.id,p.assigned_vehicle_id,p.tracking_gps_assignment_id,
    new.observed_at,new.observed_at,new.observed_at,kind
 from public.provider_shipments p
 join public.tracking_sessions s on s.shipment_id=p.id
 join public.tracking_continuity_terms t on t.session_id=s.id and t.state='ACCEPTED'
  and t.reporting_source='GPS' and t.review_policy='PARTNER_REPORT' and t.device_alerts
 join public.telematics_device_assignments a on a.id=p.tracking_gps_assignment_id
  and a.vehicle_id=p.assigned_vehicle_id and a.device_id=new.device_id and a.ended_at is null
 join public.telematics_devices d on d.id=a.device_id and not d.synthetic and d.active
 join public.telematics_gateways g on g.id=d.gateway_id and g.id=new.gateway_id and g.active and not g.synthetic_only
 where p.tracking_gps_assignment_id=new.assignment_id and p.assigned_vehicle_id=new.vehicle_id
  and p.tracking_mode='LOCATION_AND_STATUS' and p.tracking_location_source='GPS'
  and p.operational_status in ('IN_TRANSIT','UNLOADING','ISSUE')
  and s.state='CONNECTED' and s.provider_location_consent and not s.awaiting_partner
  and least(new.observed_at,new.received_at)>=greatest(t.accepted_at,a.assigned_at,p.tracking_source_started_at,p.location_reset_at)
  and exists(select from public.provider_shipment_events e where e.shipment_id=p.id
    and e.event_type='STATUS' and e.status='IN_TRANSIT' and e.created_at<=least(new.observed_at,new.received_at))
  and not exists(select from public.tracking_continuity_cases c where c.session_id=s.id
    and c.terms_revision=t.revision and c.gps_assignment_id=new.assignment_id
    and c.device_alert=kind and c.opened_at>new.observed_at-interval '10 minutes')
 on conflict do nothing;
 return new;
end $$;
revoke all on function loadgistic_tracking.record_trip_device_alert() from public,anon,authenticated,service_role;
create trigger gps_trip_alert after insert on public.telematics_positions
 for each row when (new.attributes->>'alarm' in ('powerCut','powerOff','tampering','removing','gpsAntennaCut'))
 execute function loadgistic_tracking.record_trip_device_alert();
notify pgrst,'reload schema';
commit;
