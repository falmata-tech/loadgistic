-- FEAT-TRK-001. A separate opt-in per shipment, after the assigned driver's
-- phone has actually reported for it. No changes to work-hour or GPS consent.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030307);

-- One unguessable ID per issuance, not per installation. A lease row can
-- be reused after STOP or a token rotation. Never resume the old agreement.
alter table public.tracking_device_leases add column trip_epoch uuid;
alter table public.phone_location_report_receipts add column trip_epoch uuid;
create index phone_trip_observations on public.phone_location_report_receipts(trip_epoch,observed_at)
 where trip_epoch is not null;
alter table public.tracking_continuity_terms
 add column reporting_source text not null default 'GPS',
 add column phone_epoch uuid,
 add constraint trip_terms_source check(
   reporting_source='GPS' and phone_epoch is null
   or reporting_source='PHONE' and phone_epoch is not null and review_policy='PARTNER_REPORT'
 );
alter table public.tracking_continuity_cases
 alter column gps_assignment_id drop not null,
 add column phone_epoch uuid,
 add constraint trip_case_source check((gps_assignment_id is null)<>(phone_epoch is null)),
 add constraint trip_phone_no_vehicle_hold check(phone_epoch is null or review_state<>'ON_HOLD');
create unique index tracking_trip_phone_gap on public.tracking_continuity_cases(session_id,terms_revision,phone_epoch,gap_started_at)
 where phone_epoch is not null;

-- Consent is pinned to the capability, its assignment and its registration.
-- A normal clock extension leaves it alone. Revocation is final even when
-- the same account subsequently signs back in on the same installation.
create function loadgistic_tracking.trip_lease_epoch()
returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' or old.trip_epoch is null or old.revoked_at is not null
    or new.revoked_at is not null or old.expires_at<=clock_timestamp()
    or (old.created_at,old.token_digest,old.shipment_id,old.driver_user_id,old.device_id,
        old.phone_binding_id,old.phone_binding_revision,old.privacy_km)
       is distinct from
       (new.created_at,new.token_digest,new.shipment_id,new.driver_user_id,new.device_id,
        new.phone_binding_id,new.phone_binding_revision,new.privacy_km) then
  new.trip_epoch:=gen_random_uuid();
 end if;
 return new;
end $$;
create trigger tracking_phone_lease_epoch before insert or update on public.tracking_device_leases
 for each row execute function loadgistic_tracking.trip_lease_epoch();

-- A permission change must not silently reactivate previously paused terms
-- when a manager restores driver access. Rotate only the monitoring epoch,
-- keeping the existing application permission and lease lifecycle intact.
create function loadgistic_tracking.trip_driver_permission_ended()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.can_manage_tracking and (tg_op='DELETE' or new.can_manage_tracking is not true) then
  update public.tracking_device_leases set trip_epoch=gen_random_uuid()
   where driver_user_id=old.user_id and revoked_at is null and expires_at>clock_timestamp();
 end if;
 return null;
end $$;
create trigger phone_trip_tracking_permission after update of can_manage_tracking or delete on public.driver_permissions
 for each row execute function loadgistic_tracking.trip_driver_permission_ended();

-- The existing mobile RPC changes last_report_at only after a valid fix was
-- committed. The raw receipt comes earlier and by itself can be throttled.
-- Never use a capacity ping, a browser/status observation, or a sister load.
create function loadgistic_tracking.confirm_trip_phone_fix()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.phone_location_report_receipts r set trip_epoch=new.trip_epoch
 from public.phone_location_bindings b
 join public.provider_shipments p on p.id=new.shipment_id and p.assigned_driver_user_id=b.actor_user_id
   and p.assigned_vehicle_id=b.vehicle_id and p.tracking_location_source='MOBILE'
   and p.tracking_mode='LOCATION_AND_STATUS'
 where b.id=new.phone_binding_id and b.revision=new.phone_binding_revision
   and b.actor_user_id=new.driver_user_id and b.installation_id=new.device_id and b.revoked_at is null
   and r.binding_id=b.id and r.report_id=b.last_report_id and r.observed_at=b.last_observed_at
   and r.trip_epoch is null and r.observed_at>=greatest(new.created_at,b.created_at,p.tracking_source_started_at)
   and r.created_at between r.observed_at-interval '30 seconds' and r.observed_at+interval '2 minutes'
   and exists(select from public.provider_shipment_events e where e.shipment_id=p.id
    and e.event_type='LOCATION' and e.location_source='DEVICE_OBSCURED'
    and e.created_by=b.actor_user_id and e.phone_binding_id=b.id and e.location_observed_at=r.observed_at
    and e.location_lat is not null and e.location_lng is not null);
 return null;
end $$;
create trigger phone_trip_saved_fix after update of last_report_at on public.tracking_device_leases
 for each row when (new.last_report_at is not null and old.last_report_at is distinct from new.last_report_at)
 execute function loadgistic_tracking.confirm_trip_phone_fix();

-- Resolve the actual source on this shipment. The vehicle's capacity or shift
-- source may be different. Only start or accept using a recent genuine update.
-- During monitoring the absence of a new fix is the very thing being measured.
create function loadgistic_tracking.trip_phone(s public.tracking_sessions,at_time timestamptz)
returns table(epoch uuid,driver_id uuid,last_seen timestamptz,ready boolean)
language sql stable set search_path='' as $$
 select l.trip_epoch,l.driver_user_id,latest.observed_at,
  coalesce(latest.observed_at>=at_time-interval '30 minutes',false)
 from public.provider_shipments p
 join public.vehicles v on v.id=p.assigned_vehicle_id and v.active
 join public.driver_vehicle_assignments a on a.driver_user_id=p.assigned_driver_user_id and a.vehicle_id=v.id and a.active
 join public.tracking_device_leases l on l.shipment_id=p.id and l.driver_user_id=p.assigned_driver_user_id
 join public.phone_location_bindings b on b.id=l.phone_binding_id and b.revision=l.phone_binding_revision
  and b.actor_user_id=l.driver_user_id and b.installation_id=l.device_id and b.vehicle_id=v.id
 join auth.sessions sess on sess.id=b.auth_session_id and sess.user_id=b.actor_user_id
 left join lateral (
   select r.observed_at from public.phone_location_report_receipts r
    where r.trip_epoch=l.trip_epoch and r.binding_id=b.id
     and r.observed_at between greatest(l.created_at,p.location_reset_at) and at_time
    order by r.observed_at desc limit 1
 ) latest on true
 where s.state='CONNECTED' and s.provider_location_consent and not s.awaiting_partner
  and public.tracking229_source_active(s) and p.id=s.shipment_id
  and p.operational_status not in('COMPLETED','CANCELLED') and p.tracking_mode='LOCATION_AND_STATUS'
  and p.tracking_location_source='MOBILE' and p.tracking_gps_assignment_id is null
  and l.trip_epoch is not null and l.revoked_at is null and l.expires_at>at_time
  and l.created_at between greatest(b.created_at,a.assigned_at,p.tracking_source_started_at) and at_time
  and l.created_at+interval '30 days'>at_time and b.revoked_at is null and b.expires_at>at_time
  and (sess.not_after is null or sess.not_after>at_time)
  and public.phone_location_binding_is_current(b.id) and public.tracking_terms_provider(l.driver_user_id,s)
$$;
revoke all on function loadgistic_tracking.trip_phone(public.tracking_sessions,timestamptz),
 loadgistic_tracking.trip_driver_permission_ended(),loadgistic_tracking.trip_lease_epoch(),
 loadgistic_tracking.confirm_trip_phone_fix() from public,anon,authenticated,service_role;

-- A manager may view the shipment. Only the current assigned driver and
-- actual owner can agree to monitoring a personal phone.
create function loadgistic_tracking.trip_phone_party(actor uuid,s public.tracking_sessions)
returns boolean language sql stable set search_path='' as $$
 select s.state='CONNECTED' and public.tracking229_source_active(s)
  and (public.tracking229_actual_owner(actor,s) or
   (public.tracking_terms_provider(actor,s) and exists(
    select from public.provider_shipments p where p.id=s.shipment_id and p.assigned_driver_user_id=actor)))
$$;
revoke all on function loadgistic_tracking.trip_phone_party(uuid,public.tracking_sessions)
 from public,anon,authenticated,service_role;

create or replace function public.tracking_terms_receipt(t public.tracking_continuity_terms) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('revision',t.revision,'reportingWindowMinutes',t.reporting_window_minutes,
  'proposedBySide',t.proposer_side,'handlingNote',t.handling_note,'agreementText',t.agreement_text,
  'proposedAt',t.proposed_at,'acceptedAt',t.accepted_at,'reportingSource',t.reporting_source)
$$;

create or replace function public.tracking_terms_projection(actor uuid,s public.tracking_sessions) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare participant boolean:=public.tracking_terms_provider(actor,s);
 owner_actor boolean:=public.tracking229_actual_owner(actor,s);
 proposal public.tracking_continuity_terms%rowtype;agreement public.tracking_continuity_terms%rowtype;
 output jsonb;last_decline jsonb;phone record;opened boolean;party boolean;counterpart boolean;
begin
 if owner_actor is not true and participant is not true then return null;end if;
 select * into proposal from public.tracking_continuity_terms where session_id=s.id and state='PROPOSED';
 select * into agreement from public.tracking_continuity_terms where session_id=s.id and state='ACCEPTED';
 select jsonb_build_object('revision',revision,'decidedAt',decided_at) into last_decline from public.tracking_continuity_terms
  where session_id=s.id and state='DECLINED' order by revision desc limit 1;
 output:=jsonb_build_object('lastDecline',last_decline,
  'proposed',case when proposal.revision is not null then public.tracking_terms_receipt(proposal) end,
  'accepted',case when agreement.revision is not null then public.tracking_terms_receipt(agreement) end);
 counterpart:=public.tracking_terms_counterpart(actor,s,proposal);
 if exists(select from public.provider_shipments p where p.id=s.shipment_id and p.tracking_mode='LOCATION_AND_STATUS'
    and p.tracking_location_source='MOBILE') or agreement.reporting_source='PHONE' or proposal.reporting_source='PHONE' then
  select * into phone from loadgistic_tracking.trip_phone(s,clock_timestamp());
  party:=loadgistic_tracking.trip_phone_party(actor,s) is true;
  counterpart:=party and counterpart and proposal.reporting_source='PHONE'
    and loadgistic_tracking.trip_phone_party(proposal.proposed_by,s) is true;
  return output||jsonb_build_object('reportingSource','PHONE','phoneReady',phone.ready is true,
    'lastPhoneReportAt',phone.last_seen,
    'phoneReportingActive',coalesce(agreement.phone_epoch=phone.epoch and public.tracking_terms_counterpart(agreement.decided_by,s,agreement),false),
    'canPropose',party and phone.ready is true,
    'canDecide',coalesce(counterpart and phone.ready and proposal.phone_epoch=phone.epoch,false),
    'canDecline',counterpart is true);
 end if;
 opened:=public.tracking_terms_open(s);
 return output||jsonb_build_object('reportingSource','GPS',
  'canPropose',coalesce(opened and (owner_actor or s.state='CONNECTED' and participant),false),
  'canDecide',coalesce(opened and counterpart,false));
end $$;

-- The original pending-request acceptance path remains hardware-only. Even
-- a direct invocation must not accept a phone proposal as a GPS commitment.
do $gps$
declare
 definition text:=pg_get_functiondef('public.accept_exact_tracking_terms(uuid,public.tracking_sessions,bigint)'::regprocedure);
 anchor text:='if not found or t.revision is distinct from terms_revision then';
begin
 if strpos(definition,anchor)=0 then raise exception 'TRIP_GPS_ACCEPTANCE_CHANGED';end if;
 execute replace(definition,anchor,$new$if not found or t.reporting_source<>'GPS' or t.revision is distinct from terms_revision then$new$);
end $gps$;

create or replace function public.manage_tracking_continuity_terms(actor_user_id uuid,target_session_id uuid,command jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.tracking_sessions%rowtype;t public.tracking_continuity_terms%rowtype;
 action_name text:=command->>'action';proposal jsonb:=command->'continuityTerms';requested_window integer;
 note text:=coalesce(trim(proposal->>'handlingNote'),'');term_revision bigint;proposer_side text;
 stamp timestamptz;source_name text;phone record;
begin
 select * into s from public.tracking_sessions where id=target_session_id for update;
 if not found then raise exception 'NOT_FOUND';end if;
 perform public.tracking229_lock_actor(actor_user_id,s);
 if action_name is null or action_name not in('PROPOSE_TERMS','ACCEPT_TERMS','DECLINE_TERMS') then raise exception 'INVALID_TRACKING_INPUT';end if;
 if public.tracking229_actual_owner(actor_user_id,s) is true then proposer_side:='OWNER';
 elsif s.state='CONNECTED' and public.tracking_terms_provider(actor_user_id,s) is true then proposer_side:='PROVIDER';
 else raise exception 'FORBIDDEN';end if;
 if s.revision is distinct from (command->>'revision')::bigint then raise exception 'TRACKING_SESSION_CHANGED';end if;
 if action_name='PROPOSE_TERMS' then
  if proposal is null or jsonb_typeof(proposal)<>'object'
   or exists(select 1 from jsonb_object_keys(proposal) k where k not in('reportingWindowMinutes','handlingNote','reportingSource'))
   or jsonb_typeof(proposal->'reportingWindowMinutes') is distinct from 'number'
   or proposal->>'reportingWindowMinutes'!~'^[1-9][0-9]{0,9}$' or length(note)>500 or note~'[[:cntrl:]]'
   or proposal?'handlingNote' and jsonb_typeof(proposal->'handlingNote')<>'string'
   or proposal?'reportingSource' and coalesce(proposal->>'reportingSource','') not in('GPS','PHONE')
   then raise exception 'INVALID_TRACKING_INPUT';end if;
  source_name:=coalesce(proposal->>'reportingSource','GPS');
  requested_window:=(proposal->>'reportingWindowMinutes')::integer;
  if requested_window<30 then raise exception 'INVALID_TRACKING_INPUT';end if;
 else
  if s.state<>'CONNECTED' then raise exception 'TRACKING_SESSION_CHANGED';end if;
  select * into t from public.tracking_continuity_terms where session_id=s.id and state='PROPOSED' for update;
  if not found or t.revision is distinct from (command->>'termsRevision')::bigint then raise exception 'TRACKING_SESSION_CHANGED';end if;
  perform public.tracking229_lock_actor(t.proposed_by,s);
  if public.tracking_terms_counterpart(actor_user_id,s,t) is not true then raise exception 'FORBIDDEN';end if;
  term_revision:=t.revision;
  source_name:=t.reporting_source;
 end if;

 if source_name='PHONE' then
  if s.state<>'CONNECTED' then raise exception 'TRACKING_PHONE_REQUIRED';end if;
  if loadgistic_tracking.trip_phone_party(actor_user_id,s) is not true or
     (action_name<>'PROPOSE_TERMS' and loadgistic_tracking.trip_phone_party(t.proposed_by,s) is not true)
   then raise exception 'FORBIDDEN';end if;
  if action_name<>'DECLINE_TERMS' then
   -- Do not wait behind a device takeover or an in-flight update whose
   -- vehicle lock precedes the shipment lock. Retry using fresh state.
   perform from public.tracking_device_leases l
    join public.phone_location_bindings b on b.id=l.phone_binding_id
    where l.shipment_id=s.shipment_id and l.revoked_at is null and b.revoked_at is null
    for share of b,l skip locked;
   if not found then raise exception 'TRACKING_PHONE_REQUIRED';end if;
   select * into phone from loadgistic_tracking.trip_phone(s,clock_timestamp());
   if not found or phone.ready is not true or
      (action_name='ACCEPT_TERMS' and t.phone_epoch is distinct from phone.epoch)
    then raise exception 'TRACKING_PHONE_REQUIRED';end if;
   t.phone_epoch:=phone.epoch;
  end if;
 elsif public.tracking_terms_open(s) is not true then raise exception 'TRACKING_SESSION_CHANGED';
 end if;
 stamp:=clock_timestamp();
 if action_name='PROPOSE_TERMS' then
  select coalesce(max(revision),0)+1 into term_revision from public.tracking_continuity_terms where session_id=s.id;
  update public.tracking_continuity_terms set state='SUPERSEDED' where session_id=s.id and state='PROPOSED';
  insert into public.tracking_continuity_terms(session_id,revision,state,reporting_window_minutes,handling_note,
   agreement_text,shipment_snapshot,proposer_side,proposed_by,proposed_at,review_policy,reporting_source,phone_epoch)
  values(s.id,term_revision,'PROPOSED',requested_window,note,
   case when source_name='PHONE' then 'Keep the assigned phone reporting during this shipment. Missed reports are saved privately. The shipment owner can request a review.'
    else 'Keep the assigned GPS tracker reporting during this shipment. Missed reports are saved privately. The shipment owner can request a review.' end,
   jsonb_build_object('route',s.route,'cargoSummary',s.cargo_summary,'pickupDate',s.pickup_date,'deliveryDate',s.delivery_date,
    'trackingMode','LOCATION_AND_STATUS','requiredProof',jsonb_build_array('LOADING','UNLOADING')),
   proposer_side,actor_user_id,stamp,'PARTNER_REPORT',source_name,t.phone_epoch);
 elsif action_name='DECLINE_TERMS' then
  update public.tracking_continuity_terms set state='DECLINED',decided_by=actor_user_id,decided_at=stamp
   where session_id=s.id and revision=t.revision;
 elsif source_name='PHONE' then
  update public.tracking_continuity_terms set state='SUPERSEDED' where session_id=s.id and state='ACCEPTED';
  update public.tracking_continuity_terms set state='ACCEPTED',decided_at=stamp,accepted_at=stamp,decided_by=actor_user_id
   where session_id=s.id and revision=t.revision;
 else
  perform public.accept_exact_tracking_terms(actor_user_id,s,term_revision);
 end if;
 update public.tracking_sessions set revision=revision+1,updated_at=stamp where id=s.id;
 insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
 values(actor_user_id,'TRACKING_'||action_name,'tracking_session',s.id,jsonb_build_object('termsRevision',term_revision));
 return public.tracking_session_terms_detail(actor_user_id,s.id);
exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'INVALID_TRACKING_INPUT';
end $$;

-- Expired/revoked/rotated authorities close a pending gap without calling it
-- recovered. Detect a recent recovery between sweeps with the same bounded
-- two-probe logic as 408. No scan or backfill before bilateral acceptance.
create function loadgistic_tracking.phone_trip_sweep(
 run_at timestamptz,open_slots integer,recovery_slots integer,end_slots integer
) returns integer[] language plpgsql set search_path='' as $$
declare closed_count integer;changed_count integer;opened_count integer;resumed_count integer;
begin
 with terminal as (
  select c.id from public.tracking_continuity_cases c
  join public.tracking_sessions s on s.id=c.session_id
  join public.tracking_continuity_terms t on t.session_id=c.session_id and t.revision=c.terms_revision
  where c.phone_epoch is not null and c.recovered_at is null and c.tracking_ended_at is null
   and (t.state<>'ACCEPTED' or s.shipment_id is distinct from c.shipment_id
     or public.tracking_terms_counterpart(t.decided_by,s,t) is not true
     or not exists(select from loadgistic_tracking.trip_phone(s,run_at) f where f.epoch=c.phone_epoch))
  order by c.opened_at,c.id limit end_slots for update of c skip locked
 )
 update public.tracking_continuity_cases c set tracking_ended_at=run_at from terminal x where x.id=c.id;
 get diagnostics closed_count=row_count;

 with restored as (
  select c.id,f.last_seen from public.tracking_continuity_cases c
  join public.tracking_sessions s on s.id=c.session_id and s.shipment_id=c.shipment_id
  join public.tracking_continuity_terms t on t.session_id=c.session_id and t.revision=c.terms_revision
  join lateral loadgistic_tracking.trip_phone(s,run_at) f on f.epoch=c.phone_epoch
  where c.phone_epoch is not null and c.recovered_at is null and c.tracking_ended_at is null
   and t.state='ACCEPTED' and public.tracking_terms_counterpart(t.decided_by,s,t)
   and f.last_seen>c.gap_started_at and f.last_seen+make_interval(mins=>t.reporting_window_minutes)>run_at
  order by c.opened_at,c.id limit recovery_slots for update of c skip locked
 )
 update public.tracking_continuity_cases c set recovered_at=x.last_seen from restored x where x.id=c.id;
 get diagnostics changed_count=row_count;
 if open_slots=0 then return array[0,changed_count,closed_count];end if;

 with due as (
  select s.id session_id,t.revision,p.id shipment_id,p.assigned_vehicle_id,t.phone_epoch,
   gap.started,gap.deadline,prior.observed_at last_seen,resumed.observed_at resumed_at
  from public.tracking_continuity_terms t
  join public.tracking_sessions s on s.id=t.session_id
  join public.provider_shipments p on p.id=s.shipment_id
  join public.tracking_device_leases l on l.shipment_id=p.id and l.trip_epoch=t.phone_epoch
  join lateral loadgistic_tracking.trip_phone(s,run_at) f on f.epoch=t.phone_epoch
  join lateral (
   select e.created_at from public.provider_shipment_events e
    where e.shipment_id=p.id and e.event_type='STATUS' and e.status='IN_TRANSIT' and e.created_at<=run_at
    order by e.created_at limit 1
  ) pickup on true
  cross join lateral (select greatest(pickup.created_at,t.accepted_at,p.tracking_source_started_at,p.location_reset_at) origin,
    make_interval(mins=>t.reporting_window_minutes) duration) terms
  left join lateral (
   select r.observed_at from public.phone_location_report_receipts r
    where r.trip_epoch=t.phone_epoch and r.observed_at between terms.origin and run_at-terms.duration
    order by r.observed_at desc limit 1
  ) prior on true
  cross join lateral (select greatest(terms.origin,prior.observed_at) started,
    greatest(terms.origin,prior.observed_at)+terms.duration deadline) gap
  left join lateral (
   select r.observed_at from public.phone_location_report_receipts r
    where r.trip_epoch=t.phone_epoch and r.observed_at>run_at-terms.duration and r.observed_at<=run_at
    order by r.observed_at limit 1
  ) resumed on true
  where t.reporting_source='PHONE' and t.state='ACCEPTED' and t.accepted_at<=run_at
   and p.operational_status in('IN_TRANSIT','UNLOADING','ISSUE') and gap.deadline<=run_at
   and public.tracking_terms_counterpart(t.decided_by,s,t)
   and (resumed.observed_at is null or
    (gap.deadline>=run_at-interval '10 minutes' and resumed.observed_at>gap.deadline and changed_count<recovery_slots))
   and not exists(select from public.tracking_continuity_cases c where c.session_id=s.id and c.terms_revision=t.revision
    and c.phone_epoch=t.phone_epoch and (c.gap_started_at=gap.started
      or c.recovered_at is null and c.tracking_ended_at is null
      or c.gap_started_at<resumed.observed_at and coalesce(c.recovered_at,c.tracking_ended_at,run_at)>=gap.deadline))
  order by gap.deadline,s.id limit open_slots for update of s,p,l skip locked
 ), inserted as (
  insert into public.tracking_continuity_cases(session_id,terms_revision,shipment_id,vehicle_id,phone_epoch,
    gap_started_at,deadline_at,opened_at,last_usable_fix_at,recovered_at)
  select session_id,revision,shipment_id,assigned_vehicle_id,phone_epoch,started,deadline,run_at,last_seen,resumed_at
   from (select due.*,count(resumed_at) over(order by deadline,session_id) recovery_number from due) numbered
   where resumed_at is null or recovery_number<=recovery_slots-changed_count
  on conflict do nothing returning recovered_at
 )
 select count(*),count(recovered_at) into opened_count,resumed_count from inserted;
 return array[opened_count,changed_count+resumed_count,closed_count];
end $$;
revoke all on function loadgistic_tracking.phone_trip_sweep(timestamptz,integer,integer,integer)
 from public,anon,authenticated,service_role;

-- Preserve all RPC OIDs and grants. Each patch is anchored exactly once.
-- Never let a phone agreement reach either GPS deadline query or vice versa.
do $monitor$
declare
 definition text;edit record;
begin
 for edit in select * from (values
  ('public.evaluate_tracking_continuity(timestamptz,integer)',
   'and (p.operational_status in (''COMPLETED'', ''CANCELLED'')',
   'and c.phone_epoch is null and (p.operational_status in (''COMPLETED'', ''CANCELLED'')'),
  ('public.evaluate_tracking_continuity(timestamptz,integer)',
   'where t.state = ''ACCEPTED'' and t.accepted_at <= run_at',
   'where t.state = ''ACCEPTED'' and t.reporting_source = ''GPS'' and t.accepted_at <= run_at'),
  ('loadgistic_tracking.recovered_trip_gaps(timestamptz,integer)',
   'where t.state=''ACCEPTED'' and t.accepted_at<=run_at',
   'where t.state=''ACCEPTED'' and t.reporting_source=''GPS'' and t.accepted_at<=run_at'),
  ('public.evaluate_tracking_continuity(timestamptz,integer)',
   'changed:=changed+recent;',$new$changed:=changed+recent;
    declare phone integer[];
    begin
      phone:=loadgistic_tracking.phone_trip_sweep(run_at,requested_limit-opened,requested_limit-changed,requested_limit-ended);
      opened:=opened+phone[1];
      changed:=changed+phone[2];
      ended:=ended+phone[3];
    end;$new$),
  ('public.tracking_continuity_update_recipients(uuid)',
   'and p.tracking_gps_assignment_id = c.gps_assignment_id',
   $new$and (p.tracking_gps_assignment_id = c.gps_assignment_id or
       (c.phone_epoch is not null and exists(select from loadgistic_tracking.trip_phone(s,clock_timestamp()) f
         where f.epoch=c.phone_epoch)))$new$),
  ('public.tracking_continuity_session_case(uuid,uuid)',
   '''reviewPolicy'',t.review_policy','''reportingSource'',t.reporting_source,''reviewPolicy'',t.review_policy'),
  ('public.tracking_continuity_review_queue(uuid,integer)',
   '''reportingWindowMinutes'',q.reporting_window_minutes',
   '''reportingSource'',case when q.phone_epoch is null then ''GPS'' else ''PHONE'' end,''reportingWindowMinutes'',q.reporting_window_minutes'),
  ('public.review_tracking_continuity_case(uuid,uuid,text,text,text)',
   'next_state := case',$new$if current_case.phone_epoch is not null and decision='HOLD' then
    raise exception 'INVALID_TRACKING_CONTINUITY_DECISION';
  end if;
  next_state := case$new$)
 ) as patch(signature,anchor,replacement) loop
  definition:=pg_get_functiondef(edit.signature::regprocedure);
  if length(definition)-length(replace(definition,edit.anchor,''))<>length(edit.anchor)
   then raise exception 'TRIP_PHONE_MIGRATION_DRIFT: %',edit.signature;end if;
  execute replace(definition,edit.anchor,edit.replacement);
 end loop;
end $monitor$;

notify pgrst,'reload schema';
commit;
