-- FEAT-TRK-001. A requested review can use one already shared area.
-- No staff streaming, route replay, device credentials or transfer of control.
begin;
set local lock_timeout='5s';
set local statement_timeout='40s';
select pg_advisory_xact_lock(8030307);

alter table public.tracking_continuity_terms
 add column review_area boolean not null default false;

-- Do not expand previously signed terms. Only new GPS offers include this clause.
do $patch$
declare edit record; definition text;
begin
 for edit in select * from (values
  ('public.manage_tracking_continuity_terms(uuid,uuid,jsonb)',
   'reporting_source,phone_epoch,device_alerts)','reporting_source,phone_epoch,device_alerts,review_area)'),
  ('public.manage_tracking_continuity_terms(uuid,uuid,jsonb)',
   'source_name,t.phone_epoch,source_name=''GPS'');',
   'source_name,t.phone_epoch,source_name=''GPS'',source_name=''GPS'');'),
  ('public.manage_tracking_continuity_terms(uuid,uuid,jsonb)',
   'The GPS stays assigned until the shipment ends. Both parties can see missed updates and device alerts. Only the shipment owner can request a review.',
   'GPS stays assigned until delivery ends. Both parties see gaps and alerts. If the shipment owner requests review, authorized staff can see the last approximate area.'),
  ('public.admin_tracking_location(uuid,uuid)',
   'where s.id=target_shipment_id and s.tracking_mode=',
   'where s.id=target_shipment_id and s.tracking_location_source is distinct from ''GPS'' and s.tracking_mode=')
 ) e(signature,prior,replacement) loop
  definition:=pg_get_functiondef(edit.signature::regprocedure);
  if length(definition)-length(replace(definition,edit.prior,''))<>length(edit.prior) then
   raise exception 'REVIEW_AREA_DEFINITION_CHANGED: %',edit.signature;
  end if;
  execute replace(definition,edit.prior,edit.replacement);
 end loop;
end $patch$;

-- Pin an existing row rather than retaining new location history. Retention,
-- erasure or removal of the case also removes the pointer.
create table loadgistic_tracking.reported_area (
 case_id uuid primary key references public.tracking_continuity_cases(id) on delete cascade,
 position_id uuid not null references public.telematics_positions(id) on delete cascade
);
create index reported_area_position on loadgistic_tracking.reported_area(position_id);
alter table loadgistic_tracking.reported_area enable row level security;
revoke all on loadgistic_tracking.reported_area from public,anon,authenticated,service_role;

-- Check the current source, both signers and the trip boundaries on every read.
create function loadgistic_tracking.reviewable_gps_case(c public.tracking_continuity_cases,
 s public.tracking_sessions,t public.tracking_continuity_terms,p public.provider_shipments)
returns boolean language sql stable set search_path='' as $$
 select c.session_id=s.id and c.shipment_id=p.id and s.shipment_id=p.id
  and c.vehicle_id=p.assigned_vehicle_id and c.gps_assignment_id=p.tracking_gps_assignment_id
  and c.tracking_ended_at is null and c.review_state in ('NEEDS_REVIEW','ON_HOLD')
  and c.reported_at is not null and public.tracking229_actual_owner(c.reported_by,s)
  and s.state='CONNECTED' and s.provider_location_consent and not s.awaiting_partner
  and p.operational_status in ('IN_TRANSIT','UNLOADING','ISSUE')
  and p.tracking_location_source='GPS' and p.tracking_mode='LOCATION_AND_STATUS'
  and t.session_id=s.id and t.revision=c.terms_revision and t.state='ACCEPTED'
  and t.review_area and t.reporting_source='GPS' and t.review_policy='PARTNER_REPORT'
  and public.tracking_terms_open(s) and public.tracking_terms_counterpart(t.decided_by,s,t)
  and public.capacity_active_driver_id(p.assigned_vehicle_id)=p.assigned_driver_user_id
  and public.tracking_selected_location(p.id)->>'location_source'='TELEMATICS'
$$;
revoke all on function loadgistic_tracking.reviewable_gps_case(public.tracking_continuity_cases,
 public.tracking_sessions,public.tracking_continuity_terms,public.provider_shipments)
 from public,anon,authenticated,service_role;

create function loadgistic_tracking.capture_reported_area()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into loadgistic_tracking.reported_area(case_id,position_id)
 select new.id,g.id
 from public.provider_shipments p
 join public.tracking_sessions s on s.shipment_id=p.id
 join public.tracking_continuity_terms t on t.session_id=s.id and t.revision=new.terms_revision
 join public.telematics_device_assignments a on a.id=p.tracking_gps_assignment_id and a.ended_at is null
 join public.telematics_positions g on g.device_id=a.device_id and g.assignment_id=a.id and g.vehicle_id=p.assigned_vehicle_id
 join public.telematics_gateways w on w.id=g.gateway_id and w.active and not w.synthetic_only
 where p.id=new.shipment_id and s.id=new.session_id
  and loadgistic_tracking.reviewable_gps_case(new,s,t,p)
  and g.observed_at=(public.tracking_selected_location(p.id)->>'updated_at')::timestamptz
  and g.valid and g.demo_epoch is null and g.synthetic_transport='PROTOCOL'
  and greatest(g.observed_at,g.received_at,g.created_at)<=new.reported_at
  and least(g.observed_at,g.received_at)>=greatest(t.accepted_at,p.location_reset_at,p.tracking_source_started_at,a.assigned_at)
  and exists(select from public.provider_shipment_events e where e.shipment_id=p.id
    and e.event_type='STATUS' and e.status='IN_TRANSIT' and e.created_at<=g.observed_at)
 order by g.observed_at desc,g.id desc limit 1;
 return new;
end $$;
revoke all on function loadgistic_tracking.capture_reported_area() from public,anon,authenticated,service_role;
create trigger pin_review_area after update of reported_at on public.tracking_continuity_cases
 for each row when (old.reported_at is null and new.reported_at is not null and new.gps_assignment_id is not null)
 execute function loadgistic_tracking.capture_reported_area();

create function public.admin_reported_gps_area(actor_user_id uuid,target_shipment_id uuid,target_case_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if public.managed_actor_has_permission(actor_user_id,'TRUST') is not true or
    public.managed_actor_has_permission(actor_user_id,'OPERATIONS') is not true then raise exception 'FORBIDDEN'; end if;

 -- Only catalog cities on the route. Never return private stop pins. Mask
 -- the GPS to at least 10 km, even when the parties chose a closer radius.
 select jsonb_build_object('tracking_mode',p.tracking_mode,'operational_status',p.operational_status,
  'route',cities.route,'current_location',jsonb_build_object(
    'location_source','TELEMATICS','updated_at',g.observed_at,'location_precision_km',area.radius,
    'location_lat',point.masked->'latitude','location_lng',point.masked->'longitude'))
 into result
 from loadgistic_tracking.reported_area r
 join public.tracking_continuity_cases c on c.id=r.case_id
 join public.provider_shipments p on p.id=c.shipment_id
 join public.tracking_sessions s on s.id=c.session_id
 join public.tracking_continuity_terms t on t.session_id=s.id and t.revision=c.terms_revision
 join public.telematics_positions g on g.id=r.position_id and g.valid and g.assignment_id=c.gps_assignment_id
  and g.vehicle_id=c.vehicle_id and g.demo_epoch is null and g.synthetic_transport='PROTOCOL'
 join public.telematics_gateways w on w.id=g.gateway_id and w.active and not w.synthetic_only
 cross join lateral (select greatest(10,coalesce(p.tracking_precision_km,10)) radius) area
 cross join lateral (select public.telematics_obscure(g.latitude,g.longitude,area.radius) masked) point
 cross join lateral (
  select jsonb_agg(jsonb_build_object('placeRef',city.id,'label',city.name,
     'coordinate',jsonb_build_array(city.longitude,city.latitude)) order by stops.nr) route
  from unnest(array[p.origin_place_ref,p.passing_place_ref,p.destination_place_ref]) with ordinality stops(ref,nr)
  join public.place_catalog city on city.id=stops.ref and city.latitude is not null and city.longitude is not null
 ) cities
 where c.id=target_case_id and p.id=target_shipment_id and loadgistic_tracking.reviewable_gps_case(c,s,t,p)
  and g.observed_at>=greatest(t.accepted_at,p.location_reset_at,p.tracking_source_started_at,
    (select max(assigned_at) from public.driver_vehicle_assignments
     where active and vehicle_id=c.vehicle_id and driver_user_id=p.assigned_driver_user_id))
  and g.observed_at<=c.reported_at and jsonb_array_length(cities.route)>=2;
 if result is not null then
  insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
   values(actor_user_id,'TRACKING_REVIEW_AREA_VIEWED','tracking_continuity_case',target_case_id,'{}');
 end if;
 return result;
end $$;
revoke all on function public.admin_reported_gps_area(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.admin_reported_gps_area(uuid,uuid,uuid) to service_role;
notify pgrst,'reload schema';
commit;
