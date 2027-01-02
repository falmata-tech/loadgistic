-- FEAT-CON-001. Availability checks during an explicitly agreed GPS shift.
-- This agreement never grants permission to view locations.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

alter table loadgistic_tracking.vehicle_agreements
 add column gps_assignment_id uuid,
 add column reporting_window_minutes integer check(reporting_window_minutes in (30,60,120)),
 add column work_schedule text check(work_schedule in ('DAILY','WEEKDAYS')),
 add column shift_start_eat time,
 add column shift_end_eat time,
 add constraint gps_terms_complete check(
  num_nonnulls(gps_assignment_id,reporting_window_minutes,work_schedule,shift_start_eat,shift_end_eat)=0
  or (num_nonnulls(gps_assignment_id,reporting_window_minutes,work_schedule,shift_start_eat,shift_end_eat)=5
   and shift_end_eat-shift_start_eat+case when shift_start_eat>shift_end_eat then interval '1 day' else interval '0' end
    >make_interval(mins=>reporting_window_minutes)));
create index agreement_gps_active on loadgistic_tracking.vehicle_agreements(expires_at,id)
 where reporting_window_minutes is not null and accepted_at is not null and closed_at is null;

create table loadgistic_tracking.agreement_gps_cases (
 id uuid primary key default gen_random_uuid(),
 agreement_id uuid not null references loadgistic_tracking.vehicle_agreements(id),
 vehicle_id uuid not null,
 workspace_id uuid not null,
 gps_assignment_id uuid not null,
 shift_start timestamptz not null,
 shift_end timestamptz not null,
 gap_started_at timestamptz not null,
 deadline_at timestamptz not null,
 opened_at timestamptz not null,
 recovered_at timestamptz,
 tracking_ended_at timestamptz,
 review_state text not null default 'OPEN' check(review_state in ('OPEN','RESOLVED','ESCALATED')),
 check(shift_start<=gap_started_at and gap_started_at<deadline_at and deadline_at<=opened_at and opened_at<shift_end),
 unique(agreement_id,gap_started_at)
);
alter table loadgistic_tracking.agreement_gps_cases enable row level security;
revoke all on loadgistic_tracking.agreement_gps_cases from public,anon,authenticated,service_role;
create index agreement_case_current on loadgistic_tracking.agreement_gps_cases(agreement_id,opened_at desc);
create index agreement_case_live on loadgistic_tracking.agreement_gps_cases(shift_end,id)
 where recovered_at is null and tracking_ended_at is null;

-- Midnight belongs to the previous day's overnight shift. Friday night
-- can therefore continue into Saturday morning, never into Monday morning.
create function loadgistic_tracking.gps_shift(a loadgistic_tracking.vehicle_agreements,at_time timestamptz)
returns table(shift_start timestamptz,shift_end timestamptz)
language sql stable set search_path=pg_catalog,pg_temp as $$
 with local_clock as (select at_time at time zone 'Africa/Addis_Ababa' stamp),
 dates as (select stamp::date-(stamp::time<a.shift_start_eat)::int as day from local_clock),
 bounds as (select day,
  greatest((day+a.shift_start_eat) at time zone 'Africa/Addis_Ababa',a.accepted_at) as opened,
  least(((day+(a.shift_end_eat<a.shift_start_eat)::int)+a.shift_end_eat) at time zone 'Africa/Addis_Ababa',a.expires_at) as ended
  from dates)
 select opened,ended from bounds where a.accepted_at is not null and a.closed_at is null
  and a.reporting_window_minutes is not null and at_time>=opened and at_time<ended
  and (a.work_schedule='DAILY' or extract(isodow from day)<=5)
$$;

create function loadgistic_tracking.real_gps_assignment(target uuid)
returns uuid language sql stable set search_path=pg_catalog,pg_temp as $$
 select gps.id from public.vehicles v
 join public.telematics_location_sources src on src.vehicle_id=v.id and src.source='GPS'
 join public.telematics_device_assignments gps on gps.vehicle_id=v.id and gps.ended_at is null
 join public.telematics_devices d on d.id=gps.device_id and d.active and not d.synthetic
  and d.organization_id is not distinct from v.organization_id and d.provider_profile_id is not distinct from v.provider_profile_id
 join public.telematics_gateways g on g.id=d.gateway_id and g.active and not g.synthetic_only
 where v.id=target and v.active
$$;

create function loadgistic_tracking.last_shift_report(a loadgistic_tracking.vehicle_agreements,shift_start timestamptz,at_time timestamptz)
returns timestamptz language sql stable set search_path=pg_catalog,pg_temp as $$
 select p.observed_at from public.telematics_positions p
 join public.telematics_device_assignments gps on gps.id=p.assignment_id and gps.device_id=p.device_id
 join public.telematics_devices d on d.id=gps.device_id and d.gateway_id=p.gateway_id
 where p.assignment_id=a.gps_assignment_id and p.vehicle_id=a.vehicle_id and p.valid
  and p.synthetic_transport='PROTOCOL' and p.demo_epoch is null and p.observed_at between shift_start and at_time
  and p.received_at between shift_start and at_time and gps.assigned_at<=p.observed_at
  and gps.id=loadgistic_tracking.real_gps_assignment(a.vehicle_id)
 order by p.observed_at desc limit 1
$$;

create function public.evaluate_agreement_continuity(run_at timestamptz,requested_limit integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare opened integer; recovered integer; ended integer;
begin
 if run_at is null or not isfinite(run_at) or requested_limit is null or requested_limit not between 1 and 100
 then raise exception 'INVALID_TRACKING_CONTINUITY_SWEEP_LIMIT';end if;
 if not pg_try_advisory_xact_lock(8030406) then
  return jsonb_build_object('opened',0,'recovered',0,'ended',0,'busy',true);
 end if;
 with stopped as (
  select c.id from loadgistic_tracking.agreement_gps_cases c join loadgistic_tracking.vehicle_agreements a on a.id=c.agreement_id
   where c.tracking_ended_at is null and c.recovered_at is null and c.opened_at<=run_at
    and (a.closed_at is not null or run_at>=c.shift_end)
   order by c.shift_end,c.id limit requested_limit for update of c skip locked
 )
 update loadgistic_tracking.agreement_gps_cases c set tracking_ended_at=run_at from stopped s where c.id=s.id;
 get diagnostics ended = row_count;
 with restored as (
  select c.id from loadgistic_tracking.agreement_gps_cases c join loadgistic_tracking.vehicle_agreements a on a.id=c.agreement_id
   where c.tracking_ended_at is null and c.recovered_at is null and a.closed_at is null
    and run_at>=c.opened_at and run_at<c.shift_end
    and loadgistic_tracking.last_shift_report(a,c.shift_start,run_at)>greatest(c.gap_started_at,run_at-make_interval(mins=>a.reporting_window_minutes))
   order by c.opened_at,c.id limit requested_limit for update of c skip locked
 )
 update loadgistic_tracking.agreement_gps_cases c set recovered_at=run_at from restored r where c.id=r.id;
 get diagnostics recovered = row_count;
 with due as (
  select a.id,a.vehicle_id,a.workspace_id,a.gps_assignment_id,w.shift_start,w.shift_end,report.gap,
    report.gap+make_interval(mins=>a.reporting_window_minutes) deadline
   from loadgistic_tracking.vehicle_agreements a
   cross join lateral loadgistic_tracking.gps_shift(a,run_at) w
   cross join lateral (select coalesce(loadgistic_tracking.last_shift_report(a,w.shift_start,run_at),w.shift_start) gap) report
   where a.closed_at is null and a.accepted_at is not null and a.reporting_window_minutes is not null and a.expires_at>run_at
    and report.gap+make_interval(mins=>a.reporting_window_minutes)<=run_at
    and not exists(select from loadgistic_tracking.agreement_gps_cases c where c.agreement_id=a.id
     and (c.gap_started_at=report.gap or (c.shift_start=w.shift_start and c.recovered_at is null and c.tracking_ended_at is null)))
   order by deadline,a.id limit requested_limit for update of a skip locked
 )
 insert into loadgistic_tracking.agreement_gps_cases(agreement_id,vehicle_id,workspace_id,gps_assignment_id,shift_start,shift_end,gap_started_at,deadline_at,opened_at)
  select id,vehicle_id,workspace_id,gps_assignment_id,shift_start,shift_end,gap,deadline,run_at from due
  on conflict (agreement_id,gap_started_at) do nothing;
 get diagnostics opened = row_count;
 return jsonb_build_object('opened',opened,'recovered',recovered,'ended',ended,'busy',false);
end $$;
create function public.sweep_agreement_continuity(requested_limit integer)
returns jsonb language sql security definer set search_path=pg_catalog,pg_temp as $$
 select public.evaluate_agreement_continuity(clock_timestamp(),requested_limit)
$$;

-- No legacy caller can accept an offer without echoing all GPS terms.
-- Keep v1 as the sole state machine for reservation and authorization.
alter function public.manage_vehicle_agreements(uuid,uuid,bigint,uuid,integer,jsonb) set schema loadgistic_tracking;
revoke all on function loadgistic_tracking.manage_vehicle_agreements(uuid,uuid,bigint,uuid,integer,jsonb)
 from public,anon,authenticated,service_role;

create function loadgistic_tracking.agreement_gps_terms(a loadgistic_tracking.vehicle_agreements)
returns jsonb language sql stable set search_path=pg_catalog,pg_temp as $$
 select case when a.reporting_window_minutes is not null then jsonb_build_object(
  'schedule',a.work_schedule,'start',to_char(a.shift_start_eat,'HH24:MI'),'end',to_char(a.shift_end_eat,'HH24:MI'),
  'minutes',a.reporting_window_minutes) end
$$;

create function public.manage_vehicle_agreements_v2(actor_user_id uuid,requested_workspace_id uuid,required_membership_revision bigint,
 partner_id uuid,requested_page integer,command jsonb,gps_enabled boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare
 gps jsonb:=command->'gps';requested_action text:=command->>'action';result jsonb;
 row_item jsonb;rows jsonb:='[]';offer loadgistic_tracking.vehicle_agreements%rowtype;case_row loadgistic_tracking.agreement_gps_cases%rowtype;
 key_vehicle uuid;assignment uuid;stamp timestamptz;gps_status text;shift_begins timestamptz;
begin
 if gps is not null then
  if gps_enabled is not true then raise exception 'AGREEMENT_GPS_DISABLED';end if;
  if requested_action not in ('PROPOSE','ACCEPT') or requested_action is null or jsonb_typeof(gps)<>'object'
    or gps-'{schedule,start,end,minutes}'::text[]<>'{}'::jsonb or not gps?&array['schedule','start','end','minutes']
    or coalesce(gps->>'schedule','') not in ('WEEKDAYS','DAILY') or jsonb_typeof(gps->'minutes')<>'number'
    or gps->>'minutes' not in ('30','60','120')
    or coalesce(gps->>'start','')!~'^([01][0-9]|2[0-3]):[0-5][0-9]$' or coalesce(gps->>'end','')!~'^([01][0-9]|2[0-3]):[0-5][0-9]$'
  then raise exception 'DIRECTORY_INVALID_INPUT';end if;
  if (gps->>'end')::time-(gps->>'start')::time+(case when (gps->>'start')>(gps->>'end') then interval '1 day' else interval '0' end)
    <=make_interval(mins=>(gps->>'minutes')::int)
  then raise exception 'DIRECTORY_INVALID_INPUT';end if;
 end if;
 -- Validate the actor, partner, current grant, role and existing work first.
 -- Any later mismatch rolls this transaction back, including superseded offers.
 result:=loadgistic_tracking.manage_vehicle_agreements(actor_user_id,requested_workspace_id,required_membership_revision,
  partner_id,requested_page,command-'gps');
 if requested_action='ACCEPT' or (requested_action='PROPOSE' and gps is not null) then
  if requested_action='PROPOSE' then
   select * into strict offer from loadgistic_tracking.vehicle_agreements a
    where a.connection_id=partner_id and a.vehicle_id=(command->>'vehicleId')::uuid and a.accepted_at is null
     and a.closed_at is null and a.expires_at>clock_timestamp() for update;
  else
   select * into strict offer from loadgistic_tracking.vehicle_agreements a where a.id=(command->>'agreementId')::uuid for update;
   if loadgistic_tracking.agreement_gps_terms(offer) is distinct from gps then raise exception 'AGREEMENT_CONFLICT';end if;
  end if;
  if gps is not null then
   assignment:=loadgistic_tracking.real_gps_assignment(offer.vehicle_id);
   perform 1 from public.telematics_device_assignments a
    join public.telematics_devices d on d.id=a.device_id and d.active and not d.synthetic
    join public.telematics_gateways g on g.id=d.gateway_id and g.active and not g.synthetic_only
    join public.telematics_location_sources s on s.vehicle_id=a.vehicle_id and s.source='GPS'
    where a.id=assignment and a.ended_at is null for share of a,d,g,s;
   if not found or (requested_action='ACCEPT' and offer.gps_assignment_id is distinct from assignment)
    then raise exception 'AGREEMENT_GPS_REQUIRED';end if;
   if requested_action='PROPOSE' then
    update loadgistic_tracking.vehicle_agreements set gps_assignment_id=assignment,work_schedule=gps->>'schedule',
     reporting_window_minutes=(gps->>'minutes')::int,shift_start_eat=(gps->>'start')::time,shift_end_eat=(gps->>'end')::time
     where id=offer.id;
   end if;
  end if;
 end if;

 stamp:=clock_timestamp();
 for row_item in select value from jsonb_array_elements(result->'items') loop
  key_vehicle:=(row_item->>'vehicleId')::uuid;
  assignment:=loadgistic_tracking.real_gps_assignment(key_vehicle);
  select * into offer from loadgistic_tracking.vehicle_agreements a where a.id=(row_item#>>'{agreement,id}')::uuid;
  row_item:=row_item||jsonb_build_object('gpsEnabled',gps_enabled is true,'gpsReady',gps_enabled is true and assignment is not null
   and (offer.gps_assignment_id is null or offer.gps_assignment_id=assignment));
  if offer.reporting_window_minutes is not null then
   select * into case_row from loadgistic_tracking.agreement_gps_cases c where c.agreement_id=offer.id order by c.opened_at desc limit 1;
   select w.shift_start into shift_begins from loadgistic_tracking.gps_shift(offer,stamp) w;
   gps_status:=case
    when case_row.recovered_at is not null and case_row.review_state<>'RESOLVED' then 'RECOVERED'
    when case_row.id is not null and case_row.review_state<>'RESOLVED' then 'REVIEW'
    when shift_begins is not null and loadgistic_tracking.last_shift_report(offer,shift_begins,stamp)>
      stamp-make_interval(mins=>offer.reporting_window_minutes) then 'REPORTING'
    else 'SCHEDULED' end;
   row_item:=jsonb_set(row_item,'{agreement}',row_item->'agreement'||jsonb_strip_nulls(jsonb_build_object(
    'gps',loadgistic_tracking.agreement_gps_terms(offer),'gpsStatus',gps_status,
    'gpsCase',case when case_row.id is not null then jsonb_build_object('id',case_row.id,'state',case_row.review_state,
      'recovered',case_row.recovered_at is not null) end)));
  end if;
  rows:=rows||jsonb_build_array(row_item);
 end loop;
 return jsonb_set(result,'{items}',rows);
end $$;

create function public.manage_vehicle_agreements(actor_user_id uuid,requested_workspace_id uuid,required_membership_revision bigint,
 partner_id uuid,requested_page integer,command jsonb)
returns jsonb language sql security definer set search_path=pg_catalog,pg_temp as $$
 select public.manage_vehicle_agreements_v2(actor_user_id,requested_workspace_id,required_membership_revision,
  partner_id,requested_page,command,false)
$$;
revoke all on function loadgistic_tracking.gps_shift(loadgistic_tracking.vehicle_agreements,timestamptz),
 loadgistic_tracking.last_shift_report(loadgistic_tracking.vehicle_agreements,timestamptz,timestamptz),
 loadgistic_tracking.real_gps_assignment(uuid),loadgistic_tracking.agreement_gps_terms(loadgistic_tracking.vehicle_agreements),
 public.evaluate_agreement_continuity(timestamptz,integer),public.sweep_agreement_continuity(integer),
 public.manage_vehicle_agreements_v2(uuid,uuid,bigint,uuid,integer,jsonb,boolean),
 public.manage_vehicle_agreements(uuid,uuid,bigint,uuid,integer,jsonb)
 from public,anon,authenticated,service_role;
grant execute on function public.sweep_agreement_continuity(integer),
 public.manage_vehicle_agreements_v2(uuid,uuid,bigint,uuid,integer,jsonb,boolean),
 public.manage_vehicle_agreements(uuid,uuid,bigint,uuid,integer,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
