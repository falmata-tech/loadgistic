-- FEAT-TRK-001. A vehicle commitment is accepted separately from a
-- dispatch suggestion or a reservation made between two organizations.
begin;
set local lock_timeout='4s';
set local statement_timeout='40s';

create table loadgistic_tracking.vehicle_use_terms (
 session_id uuid primary key references public.tracking_sessions(id) on delete cascade,
 vehicle_use text not null check(vehicle_use in ('EXCLUSIVE','SHARED')),
 related_session_id uuid references public.tracking_sessions(id) deferrable initially deferred,
 exclusive_root_id uuid,
 check((vehicle_use='EXCLUSIVE')=(exclusive_root_id is not null)),
 check(related_session_id is null or vehicle_use='EXCLUSIVE' and related_session_id<>session_id)
);
create index vehicle_use_family on loadgistic_tracking.vehicle_use_terms(exclusive_root_id)
 where exclusive_root_id is not null;
alter table loadgistic_tracking.vehicle_use_terms enable row level security;
revoke all on loadgistic_tracking.vehicle_use_terms from public,anon,authenticated,service_role;

-- A saved stop and a new pin at the same spot are equivalent. A city
-- alone must never stand in for an agreed private pickup.
create function loadgistic_tracking.dispatch_stop(s public.tracking_sessions,idx integer)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_strip_nulls(jsonb_build_object(
  'placeRef',s.route->idx->>'placeRef','latitude',point->'latitude','longitude',point->'longitude',
  'start',point->'windowStart','end',point->'windowEnd'))
 from (select (select r.stops->idx from loadgistic_tracking.stop_snapshots r
     where r.workspace_id=s.workspace_id and r.session_id=s.id) point) x
$$;

-- Called within create_session, after validation, receipt replay and
-- private stop resolution. A repeated request keeps the original terms.
create function loadgistic_tracking.add_vehicle_use(actor uuid,s public.tracking_sessions,cmd jsonb)
returns void language plpgsql set search_path='' as $$
declare other public.tracking_sessions%rowtype; root_key uuid;
begin
 if not (cmd ?| array['vehicleUse','relatedSessionId']) then return;end if;
 if jsonb_typeof(cmd->'vehicleUse') is distinct from 'string'
    or cmd->>'vehicleUse' not in ('EXCLUSIVE','SHARED')
    or cmd->>'vehicleUse'='EXCLUSIVE' and s.pickup_date is null
    or cmd?'relatedSessionId' and (cmd->>'vehicleUse'<>'EXCLUSIVE'
       or jsonb_typeof(cmd->'relatedSessionId') is distinct from 'string')
 then raise exception 'INVALID_TRACKING_INPUT';end if;
 if cmd?'relatedSessionId' then
  select * into other from public.tracking_sessions t
    where t.id=(cmd->>'relatedSessionId')::uuid and t.workspace_id=s.workspace_id
    and t.state='CONNECTED' and t.origin_kind='BROKER_REQUEST'
    and public.tracking229_can_read(actor,t) and public.tracking229_source_active(t);
  select f.exclusive_root_id into root_key
    from loadgistic_tracking.vehicle_use_terms f join public.provider_shipments p on p.id=other.shipment_id
    where f.session_id=other.id and f.vehicle_use='EXCLUSIVE'
      and p.assigned_vehicle_id is not null and p.operational_status not in ('COMPLETED','CANCELLED');
  if root_key is null or s.pickup_date is distinct from other.pickup_date
     or loadgistic_tracking.dispatch_stop(s,0) is distinct from loadgistic_tracking.dispatch_stop(other,0)
  then raise exception 'TRACKING_RELATED_CHANGED';end if;
 elsif cmd->>'vehicleUse'='EXCLUSIVE' then
  root_key:=s.id;
 end if;
 insert into loadgistic_tracking.vehicle_use_terms(session_id,vehicle_use,related_session_id,exclusive_root_id)
 values(s.id,cmd->>'vehicleUse',other.id,root_key);
end $$;

-- Use the widest plausible trip interval, starting at the first pickup
-- time and ending after the last delivery window. A missing pickup day is
-- open-ended. Overdue unfinished work never frees a vehicle by timeout.
create function loadgistic_tracking.trip_interval(pickup date,delivery date,stops jsonb)
returns tsrange language sql stable set search_path='' as $$
 with bounds as (select pickup+coalesce((stops->0->>'windowStart')::time,time '00:00') as start_at,
  coalesce(delivery+(stops->-1->>'windowEnd')::time,(delivery+1)::timestamp) as end_at)
 select tsrange(start_at,case when end_at>statement_timestamp() at time zone 'Africa/Addis_Ababa'
   and (start_at is null or end_at>start_at) then end_at end,'[)') from bounds
$$;

-- All overlap checks include other offices and transporter-originated
-- shipments. No other party's identity, stops, count or schedule is returned.
create function loadgistic_tracking.use_conflict(
 vehicle uuid,session_key uuid,job_key uuid,pickup date,delivery date
) returns boolean language sql stable set search_path='' as $$
 with candidate as (
  select (select f.exclusive_root_id from loadgistic_tracking.vehicle_use_terms f
   where f.session_id=session_key) as family,
   loadgistic_tracking.trip_interval(pickup,delivery,(select z.stops from loadgistic_tracking.stop_snapshots z
     where z.session_id=session_key)) as period
 )
 select exists(
  select from public.provider_shipments p
  left join public.tracking_sessions s on s.shipment_id=p.id
  left join loadgistic_tracking.vehicle_use_terms f on f.session_id=s.id
  left join loadgistic_tracking.stop_snapshots z on z.session_id=s.id
  cross join candidate c
  where p.assigned_vehicle_id=vehicle and p.id is distinct from job_key
   and p.operational_status not in ('CANCELLED','COMPLETED')
   and f.exclusive_root_id is distinct from c.family
   and loadgistic_tracking.trip_interval(p.expected_pickup_date,p.expected_delivery_date,z.stops) && c.period
 )
$$;

-- New related offers may only use their original active vehicle. Once
-- accepted, the family stays together even as one shop completes its drop.
create function loadgistic_tracking.related_vehicle(session_key uuid)
returns uuid language sql stable set search_path='' as $$
 select p.assigned_vehicle_id
 from loadgistic_tracking.vehicle_use_terms f
 join public.tracking_sessions t on t.id=f.related_session_id and t.state='CONNECTED'
 join public.provider_shipments p on p.id=t.shipment_id and p.operational_status not in ('COMPLETED','CANCELLED')
 where f.session_id=session_key
$$;

create function loadgistic_tracking.dispatch_restriction(s public.tracking_sessions,vehicle uuid)
returns text language sql stable set search_path='' as $$
 select case when vehicle is null then null
  when exists(select from loadgistic_tracking.vehicle_use_terms f where f.session_id=s.id
    and f.related_session_id is not null) and loadgistic_tracking.related_vehicle(s.id) is distinct from vehicle
    then 'TRACKING_RELATED_CHANGED'
  when loadgistic_tracking.use_conflict(vehicle,s.id,s.shipment_id,s.pickup_date,s.delivery_date)
    then 'TRACKING_USE_CONFLICT' end
$$;

create function loadgistic_tracking.use_notice(s public.tracking_sessions)
returns jsonb language sql stable set search_path='' as $$
 select case when loadgistic_tracking.dispatch_restriction(s,s.requested_vehicle_id) is null
  then '{}'::jsonb else '{"acceptancePaused":true}'::jsonb end
$$;

-- Serialize with dedicated vehicle agreements. Invitations reserve nothing.
-- Recheck accepted work at selection and again when an offer becomes a job.
create function loadgistic_tracking.guard_requested_use()
returns trigger language plpgsql security definer set search_path='' as $$
declare reason text;
begin
 if new.requested_vehicle_id is null or new.state not in ('CONNECTED','PENDING_PROVIDER')
    or new.origin_kind<>'BROKER_REQUEST' then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('dedicated:'||new.requested_vehicle_id,0));
 reason:=loadgistic_tracking.dispatch_restriction(new,new.requested_vehicle_id);
 if reason is not null then raise exception '%',reason;end if;
 return null;
end $$;
create trigger guard_requested_use after insert or update of state,requested_vehicle_id
 on public.tracking_sessions for each row execute function loadgistic_tracking.guard_requested_use();

-- The shipment can be created before its link to the accepted session.
-- The deferred trigger reads the final binding and also covers transporters
-- who start Tracking independently and subsequent vehicle changes.
create function loadgistic_tracking.guard_assigned_use()
returns trigger language plpgsql security definer set search_path='' as $$
declare job public.provider_shipments%rowtype; session_key uuid; family uuid;
begin
 if tg_op='UPDATE' and old.assigned_vehicle_id is not distinct from new.assigned_vehicle_id
   and old.expected_pickup_date is not distinct from new.expected_pickup_date
   and old.expected_delivery_date is not distinct from new.expected_delivery_date then return null;end if;
 select * into job from public.provider_shipments p where p.id=new.id;
 if not found or job.operational_status in ('COMPLETED','CANCELLED') then return null;end if;
 select s.id,f.exclusive_root_id into session_key,family
  from public.tracking_sessions s left join loadgistic_tracking.vehicle_use_terms f on f.session_id=s.id
  where s.shipment_id=job.id;
 if tg_op='UPDATE' and family is not null and
    (job.assigned_vehicle_id is null or old.expected_pickup_date is distinct from new.expected_pickup_date
     or old.expected_delivery_date is distinct from new.expected_delivery_date)
 then raise exception 'TRACKING_USE_CONFLICT';end if;
 if job.assigned_vehicle_id is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('dedicated:'||job.assigned_vehicle_id,0));
 -- Reassignment and acceptance of a sibling may lock two different
 -- vehicles. Serialize their final checks on the shared trip as well.
 if family is not null then
  perform pg_advisory_xact_lock(hashtextextended('exclusive-family:'||family,0));
 end if;
 if family is not null and exists(
    select from loadgistic_tracking.vehicle_use_terms f
    join public.tracking_sessions s on s.id=f.session_id
    join public.provider_shipments p on p.id=s.shipment_id
    where f.exclusive_root_id=family and p.id<>job.id
      and p.operational_status not in ('COMPLETED','CANCELLED')
      and p.assigned_vehicle_id is distinct from job.assigned_vehicle_id)
   or loadgistic_tracking.use_conflict(job.assigned_vehicle_id,session_key,job.id,job.expected_pickup_date,job.expected_delivery_date)
 then raise exception 'TRACKING_USE_CONFLICT';end if;
 return null;
end $$;
create constraint trigger guard_assigned_use after insert or update of assigned_vehicle_id,expected_pickup_date,expected_delivery_date
 on public.provider_shipments deferrable initially deferred
 for each row execute function loadgistic_tracking.guard_assigned_use();

-- Explicitly require a matching use term on acceptance. Older clients can
-- decline a new offer, but cannot silently commit the driver's vehicle.
do $use$
declare edit record;definition text;
begin
 for edit in select * from (values
 ('loadgistic_tracking.create_session(uuid,jsonb,boolean)',
  $old$'clientRequestId','continuityTerms','dispatchOperation'$old$,
  $new$'clientRequestId','continuityTerms','dispatchOperation','vehicleUse','relatedSessionId'$new$),
 ('loadgistic_tracking.create_session(uuid,jsonb,boolean)',
  $old$insert into public.business_workspace_audit(workspace_id,actor_user_id,action,subject_id)$old$,
  $new$perform loadgistic_tracking.add_vehicle_use(actor_user_id,s,command);
 insert into public.business_workspace_audit(workspace_id,actor_user_id,action,subject_id)$new$),
 ('public.accept_tracking_request(uuid,uuid,bigint,jsonb)',
  $old$select revision into term_revision$old$,
  $new$if (command->>'vehicleUse') is distinct from
     (select t.vehicle_use from loadgistic_tracking.vehicle_use_terms t where t.session_id=s.id)
 then raise exception 'TRACKING_USE_CONFIRMATION_REQUIRED';end if;
 command:=command-'vehicleUse';
 select revision into term_revision$new$),
 ('public.driver_tracking_summary_with_brief(uuid,uuid,integer)',
  $old$s.dispatch_operation,$old$,
  $new$s.dispatch_operation,(select t.vehicle_use from loadgistic_tracking.vehicle_use_terms t where t.session_id=s.id) as vehicle_use,$new$),
 ('public.driver_tracking_summary_with_brief(uuid,uuid,integer)',
  $old$'dispatchOperation',dispatch_operation,$old$,
  $new$'dispatchOperation',dispatch_operation,'vehicleUse',vehicle_use,$new$),
 ('public.incoming_tracking_requests_with_terms(uuid)',
  $old$r.item||loadgistic_tracking.pending_dispatch_notice$old$,
  $new$r.item||loadgistic_tracking.use_notice(s)||loadgistic_tracking.pending_dispatch_notice$new$),
 ('public.incoming_tracking_requests_with_terms(uuid)',
  $old$'dispatchOperation',s.dispatch_operation,$old$,
  $new$'dispatchOperation',s.dispatch_operation,'vehicleUse',(select t.vehicle_use from loadgistic_tracking.vehicle_use_terms t where t.session_id=s.id),$new$),
 ('public.manage_tracking_request(uuid,uuid,jsonb)',
  $old$return loadgistic_tracking.pending_dispatch_notice$old$,
  $new$return loadgistic_tracking.use_notice(s)||loadgistic_tracking.pending_dispatch_notice$new$),
 -- Restrict a linked delivery to the original vehicle before applying
 -- the target limit. A broad search must still find a vehicle beyond #25.
 ('public.tracking_request_targets(uuid,text,uuid)',
  $old$where exact_vehicle is not null or position($old$,
  $new$where (exact_vehicle is not null and term is null) or position($new$),
 ('public.manage_tracking_request(uuid,uuid,jsonb)',
  $old$from public.tracking_request_targets(s.workspace_id,term) t;$old$,
  $new$from public.tracking_request_targets(s.workspace_id,term,loadgistic_tracking.related_vehicle(s.id)) t
      where not exists(select from loadgistic_tracking.vehicle_use_terms f
         where f.session_id=s.id and f.related_session_id is not null)
       or t.vehicle_id=loadgistic_tracking.related_vehicle(s.id);$new$)
 ) e(signature,prior,replacement) loop
  definition:=pg_get_functiondef(edit.signature::regprocedure);
  if length(definition)-length(replace(definition,edit.prior,''))<>length(edit.prior)
   then raise exception 'VEHICLE_USE_DEFINITION_CHANGED: %',edit.signature;end if;
  execute replace(definition,edit.prior,edit.replacement);
 end loop;
end $use$;

revoke all on function loadgistic_tracking.dispatch_stop(public.tracking_sessions,integer),
 loadgistic_tracking.add_vehicle_use(uuid,public.tracking_sessions,jsonb),
 loadgistic_tracking.trip_interval(date,date,jsonb),
 loadgistic_tracking.use_conflict(uuid,uuid,uuid,date,date),
 loadgistic_tracking.related_vehicle(uuid),
 loadgistic_tracking.dispatch_restriction(public.tracking_sessions,uuid),
 loadgistic_tracking.use_notice(public.tracking_sessions),
 loadgistic_tracking.guard_requested_use(),loadgistic_tracking.guard_assigned_use()
 from public,anon,authenticated,service_role;

notify pgrst,'reload schema';
commit;
