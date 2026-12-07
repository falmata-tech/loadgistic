-- FEAT-CSP-001. Driver camera sessions and private proximity evidence.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030329);

alter table public.cargo_space_photos
 add column capture_started_at timestamptz,
 add column capture_verification text,
 add constraint cargo_photo_capture_verification_check check (
  (capture_started_at is null and capture_verification is null)
  or (capture_started_at is not null and capture_verification is not null and source='CAMERA'
      and capture_verification in ('CAMERA_ONLY','NEAR_REPORTED_LOCATION'))
 );

-- One outstanding capture per driver. No phone location is retained here or on the photo.
create table public.cargo_photo_capture_challenges (
 actor_id uuid primary key references public.profiles(id) on delete cascade,
 id uuid not null unique default gen_random_uuid(),
 vehicle_id uuid not null references public.vehicles(id) on delete cascade,
 route_id uuid,
 assignment_id uuid not null references public.driver_vehicle_assignments(id) on delete cascade,
 assignment_assigned_at timestamptz not null,
 created_at timestamptz not null,
 expires_at timestamptz not null,
 check(expires_at>created_at)
);
create index cargo_photo_capture_expiry on public.cargo_photo_capture_challenges(expires_at);
create index cargo_photo_capture_assignment on public.cargo_photo_capture_challenges(assignment_id);
create index cargo_photo_capture_vehicle_route on public.cargo_photo_capture_challenges(vehicle_id,route_id) where route_id is not null;
alter table public.cargo_photo_capture_challenges enable row level security;
revoke all on public.cargo_photo_capture_challenges from public,anon,authenticated,service_role;

create function public.cargo_photo_begin_capture(actor_user_id uuid,target_vehicle_id uuid,target_route_id uuid default null)
returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
 assignment public.driver_vehicle_assignments%rowtype;
 capture_id uuid:=gen_random_uuid();
 started_at timestamptz;
begin
 perform 1 from public.vehicles v where v.id=target_vehicle_id and v.active for update;
 if not found then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;
 select a.* into assignment from public.driver_vehicle_assignments a
 where a.id=public.cargo_photo_driver_assignment(actor_user_id,target_vehicle_id) for share;
 if not found or (target_route_id is not null and not public.active_vehicle_route(target_vehicle_id,target_route_id))
 then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;
 started_at:=clock_timestamp();

 insert into public.cargo_photo_capture_challenges(actor_id,id,vehicle_id,route_id,assignment_id,
   assignment_assigned_at,created_at,expires_at)
 values(actor_user_id,capture_id,target_vehicle_id,target_route_id,assignment.id,assignment.assigned_at,
   started_at,started_at+interval '5 minutes')
 on conflict(actor_id) do update set id=excluded.id,vehicle_id=excluded.vehicle_id,route_id=excluded.route_id,
  assignment_id=excluded.assignment_id,assignment_assigned_at=excluded.assignment_assigned_at,
  created_at=excluded.created_at,expires_at=excluded.expires_at;
 -- Lock the caller's row first. Expiry cleanup may then skip other active writers.
 delete from public.cargo_photo_capture_challenges c where c.actor_id in (
  select expired.actor_id from public.cargo_photo_capture_challenges expired
  where expired.expires_at<=started_at order by expired.expires_at limit 20 for update skip locked
 );
 return capture_id;
end $$;

create function public.cargo_photo_capture_proximity(target_vehicle_id uuid,assigned_at timestamptz,
 capture_started_at timestamptz,checked_at timestamptz,capture_location jsonb)
returns text language plpgsql stable security definer set search_path=pg_catalog,public,extensions,pg_temp as $$
declare
 report public.capacities%rowtype;
 selected public.telematics_location_sources%rowtype;
 current_gps jsonb;
 photo_lat numeric;
 photo_lng numeric;
 accuracy_m numeric;
 precise_at timestamptz;
 distance_m double precision;
 radius_m double precision;
begin
 if capture_location is null or capture_location='null'::jsonb then return 'CAMERA_ONLY';end if;
 if jsonb_typeof(capture_location) is distinct from 'object'
  or jsonb_typeof(capture_location->'lat') is distinct from 'number'
  or jsonb_typeof(capture_location->'lng') is distinct from 'number'
  or jsonb_typeof(capture_location->'accuracyMeters') is distinct from 'number'
  or jsonb_typeof(capture_location->'observedAt') is distinct from 'string'
  or capture_location-'lat'-'lng'-'accuracyMeters'-'observedAt'<>'{}'::jsonb
  or length(capture_location->>'observedAt')>40
  or (capture_location->>'observedAt') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?(Z|[+-][0-9]{2}:[0-9]{2})$'
 then raise exception 'CARGO_PHOTO_INVALID';end if;
 begin
  photo_lat:=(capture_location->>'lat')::numeric;
  photo_lng:=(capture_location->>'lng')::numeric;
  accuracy_m:=(capture_location->>'accuracyMeters')::numeric;
  precise_at:=(capture_location->>'observedAt')::timestamptz;
 exception when datetime_field_overflow or invalid_datetime_format or invalid_text_representation or numeric_value_out_of_range
 then raise exception 'CARGO_PHOTO_INVALID';
 end;
 if photo_lat not between -90 and 90 or photo_lng not between -180 and 180 or accuracy_m<0
 then raise exception 'CARGO_PHOTO_INVALID';end if;
 if accuracy_m>250 or precise_at<greatest(checked_at-interval '2 minutes',capture_started_at-interval '30 seconds')
  or precise_at>checked_at+interval '30 seconds' then return 'CAMERA_ONLY';end if;

 -- Use only the latest shared Capacity location from this assignment. A stale
 -- report, a demo point, or a source whose selection has changed is not evidence.
 select c.* into report from public.capacities c where c.vehicle_id=target_vehicle_id
 order by c.updated_at desc,c.id desc limit 1;
 if not found or report.assignment_reset or report.demo_epoch is not null
  or report.location_lat is null or report.location_lng is null
  or report.location_precision_km not between 1 and 40 or report.location_precision_km is null
  or report.location_source is null or report.location_source not in ('DEVICE_OBSCURED','TELEMATICS')
  or report.location_updated_at is null or report.location_updated_at<greatest(assigned_at,checked_at-interval '20 minutes')
  or report.location_updated_at>checked_at
 then return 'CAMERA_ONLY';end if;
 select s.* into selected from public.telematics_location_sources s where s.vehicle_id=target_vehicle_id;
 if (selected.selected_at is not null and report.location_updated_at<selected.selected_at)
  or (selected.precision_km is not null and selected.precision_km<>report.location_precision_km)
 then return 'CAMERA_ONLY';end if;
 if report.location_source='DEVICE_OBSCURED' then
  if coalesce(selected.source,'MOBILE')<>'MOBILE' then return 'CAMERA_ONLY';end if;
 else
  if selected.source is distinct from 'GPS' or not exists (
   select 1 from public.telematics_device_assignments a join public.telematics_devices d on d.id=a.device_id
   where a.vehicle_id=target_vehicle_id and a.ended_at is null and d.active and not d.synthetic
  ) then return 'CAMERA_ONLY';end if;
  current_gps:=public.telematics_effective_location(target_vehicle_id);
  if current_gps->>'source' is distinct from 'TELEMATICS'
   or (current_gps->>'observedAt')::timestamptz is distinct from report.location_updated_at
  then return 'CAMERA_ONLY';end if;
 end if;

 -- At the boundary an uncertain phone observation must not manufacture a match
 -- or a definite mismatch. The driver's reported radius governs the comparison.
 distance_m:=st_distance(
  st_setsrid(st_makepoint(report.location_lng,report.location_lat),4326)::geography,
  st_setsrid(st_makepoint(photo_lng::double precision,photo_lat::double precision),4326)::geography
 );
 radius_m:=report.location_precision_km*1000;
 if distance_m+accuracy_m<=radius_m then return 'NEAR_REPORTED_LOCATION';end if;
 if distance_m-accuracy_m>radius_m then raise exception 'CARGO_PHOTO_OUTSIDE_LOCATION';end if;
 return 'CAMERA_ONLY';
end $$;

create function public.cargo_photo_reserve_capture(actor_user_id uuid,target_vehicle_id uuid,target_route_id uuid,
 target_capture_id uuid,target_storage_path text,target_byte_size integer,target_capture_location jsonb)
returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
 assignment public.driver_vehicle_assignments%rowtype;
 capture public.cargo_photo_capture_challenges%rowtype;
 observed_status text;
 saved_id uuid;
 checked_at timestamptz;
begin
 -- Match vehicle-first locking in activation and route retirement.
 perform 1 from public.vehicles v where v.id=target_vehicle_id and v.active for update;
 if not found then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;
 select a.* into assignment from public.driver_vehicle_assignments a
 where a.id=public.cargo_photo_driver_assignment(actor_user_id,target_vehicle_id) for share;
 if not found or (target_route_id is not null and not public.active_vehicle_route(target_vehicle_id,target_route_id))
 then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;
 select c.* into capture from public.cargo_photo_capture_challenges c where c.actor_id=actor_user_id for update;
 checked_at:=clock_timestamp();
 if not found or capture.id is distinct from target_capture_id or capture.expires_at<=checked_at
 then raise exception 'CARGO_PHOTO_CAPTURE_EXPIRED';end if;
 if capture.vehicle_id<>target_vehicle_id or capture.route_id is distinct from target_route_id
  or capture.assignment_id<>assignment.id or capture.assignment_assigned_at<>assignment.assigned_at
 then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;

 observed_status:=public.cargo_photo_capture_proximity(target_vehicle_id,assignment.assigned_at,
  capture.created_at,checked_at,target_capture_location);
 if target_route_id is null then
  saved_id:=public.cargo_photo_reserve(actor_user_id,target_vehicle_id,target_storage_path,'CAMERA',null,target_byte_size);
 else
  saved_id:=public.cargo_photo_reserve_route(actor_user_id,target_vehicle_id,target_storage_path,'CAMERA',null,target_byte_size,target_route_id);
 end if;
 update public.cargo_space_photos set capture_started_at=capture.created_at,capture_verification=observed_status
 where id=saved_id;
 delete from public.cargo_photo_capture_challenges where id=capture.id;
 return saved_id;
end $$;

-- The browser/native application can only reserve with a camera session.
-- Retain the old routines for existing owner-run data fixtures and history.
revoke all on function public.cargo_photo_reserve(uuid,uuid,text,text,timestamptz,integer),
 public.cargo_photo_reserve_route(uuid,uuid,text,text,timestamptz,integer,uuid)
 from public,anon,authenticated,service_role;
revoke all on function public.cargo_photo_begin_capture(uuid,uuid,uuid),
 public.cargo_photo_reserve_capture(uuid,uuid,uuid,uuid,text,integer,jsonb),
 public.cargo_photo_capture_proximity(uuid,timestamptz,timestamptz,timestamptz,jsonb)
 from public,anon,authenticated,service_role;
grant execute on function public.cargo_photo_begin_capture(uuid,uuid,uuid),
 public.cargo_photo_reserve_capture(uuid,uuid,uuid,uuid,text,integer,jsonb) to service_role;

do $photo_projections$
declare proc regprocedure; body text; anchor text; projection_count int:=0;
begin
 for proc in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
  and proname in ('cargo_photo_business_summary','cargo_photo_provider_state') loop
  body:=pg_get_functiondef(proc);
  anchor:='''cameraCapturedAt'',p.camera_captured_at,''source'',p.source)';
  if (length(body)-length(replace(body,anchor,'')))/length(anchor)<>1 then raise exception 'CARGO_PHOTO_PROJECTION_DRIFT:%',proc;end if;
  execute replace(body,anchor,'''cameraCapturedAt'',p.camera_captured_at,''source'',p.source,''captureVerification'',p.capture_verification)');
  projection_count:=projection_count+1;
 end loop;
 if projection_count<>4 then raise exception 'CARGO_PHOTO_PROJECTION_COUNT_DRIFT';end if;

 body:=pg_get_functiondef('public.cargo_photo_activate(uuid,uuid)'::regprocedure);
 anchor:='''cameraCapturedAt'',saved.camera_captured_at,''source'',saved.source)';
 if (length(body)-length(replace(body,anchor,'')))/length(anchor)<>2
  or strpos(body,'and created_at<=saved.received_at;')=0 then raise exception 'CARGO_PHOTO_ACTIVATION_DRIFT';end if;
 body:=replace(body,anchor,'''cameraCapturedAt'',saved.camera_captured_at,''source'',saved.source,''captureVerification'',saved.capture_verification)');
 -- Starting a camera session before the request must not fulfill that request.
 execute replace(body,'and created_at<=saved.received_at;',
  'and created_at<=coalesce(saved.capture_started_at,saved.received_at);');

 body:=pg_get_functiondef('public.cargo_photo_assignment_invalidate()'::regprocedure);
 anchor:='update public.cargo_space_photos p set state=';
 if strpos(body,anchor)=0 then raise exception 'CARGO_PHOTO_ASSIGNMENT_DRIFT';end if;
 execute replace(body,anchor,
  'delete from public.cargo_photo_capture_challenges where assignment_id=old.id;
  '||anchor);

 body:=pg_get_functiondef('public.retire_unlisted_route_photos()'::regprocedure);
 if strpos(body,anchor)=0 then raise exception 'CARGO_PHOTO_ROUTE_RETIREMENT_DRIFT';end if;
 execute replace(body,anchor,
  'delete from public.cargo_photo_capture_challenges c where c.vehicle_id=vehicle and c.route_id is not null
  and not public.active_vehicle_route(vehicle,c.route_id);
  '||anchor);
end $photo_projections$;

notify pgrst,'reload schema';
commit;
