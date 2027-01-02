-- FEAT-TRK-001. Management of a shipment and a fleet's independent agreement
-- to share a vehicle tracker have separate lifetimes. No new audience or RPC.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030307);

-- Only 418+ terms explicitly preserve the assignment through shipment end.
-- Recheck both signers. A driver's own agreement is never a substitute for
-- consent from the active owner of this fleet, even on the same vehicle.
create function loadgistic_tracking.fleet_accepted_trip_gps(
 p public.provider_shipments,s public.tracking_sessions,t public.tracking_continuity_terms
) returns boolean language sql stable set search_path='' as $$
 select p.provider_organization_id is not null and p.provider_profile_id is null
  and p.tracking_mode='LOCATION_AND_STATUS' and p.tracking_location_source='GPS'
  and p.operational_status not in ('COMPLETED','CANCELLED')
  and s.shipment_id=p.id and s.state='CONNECTED' and s.provider_location_consent and not s.awaiting_partner
  and t.session_id=s.id and t.state='ACCEPTED' and t.reporting_source='GPS'
  and t.device_alerts and t.review_policy='PARTNER_REPORT'
  and public.tracking_terms_open(s) and public.tracking_terms_counterpart(t.decided_by,s,t)
  and public.fleet_actor_can_use_vehicle(
    case when t.proposer_side='OWNER' then t.decided_by else t.proposed_by end,p.assigned_vehicle_id,true)
  and exists(select from public.provider_tracking_actor_scope(p.assigned_driver_user_id) driver
    join public.driver_permissions dp on dp.user_id=p.assigned_driver_user_id
    where driver.workspace_access and driver.is_company_driver and driver.organization_id=p.provider_organization_id
      and not dp.can_manage_tracking and not driver.can_manage_tracking)
  and exists(select from public.telematics_device_assignments a
    join public.telematics_devices d on d.id=a.device_id and d.active and not d.synthetic
      and d.organization_id=p.provider_organization_id and d.provider_profile_id is null
    join public.telematics_gateways g on g.id=d.gateway_id and g.active and not g.synthetic_only
    where a.id=p.tracking_gps_assignment_id and a.vehicle_id=p.assigned_vehicle_id and a.ended_at is null)
$$;
revoke all on function loadgistic_tracking.fleet_accepted_trip_gps(
 public.provider_shipments,public.tracking_sessions,public.tracking_continuity_terms
) from public,anon,authenticated,service_role;

-- The private resolver is reached only through the existing reader, grant,
-- expiry and recipient checks. Keep the original assignment boundaries and
-- masking. Restrict this independent path to protocol fixes since acceptance.
do $resolver$
declare
 definition text:=pg_get_functiondef('public.tracking_selected_location(uuid)'::regprocedure);
 edit record;
begin
 for edit in select * from (values
  ('radius integer;driver_started timestamptz;',
   'radius integer;driver_started timestamptz;fleet_agreed_from timestamptz;'),
  ('or not public.provider_tracking_actor_owns_shipment(shipment.assigned_driver_user_id,shipment.id)
  then return null;end if;',
   $guard$then return null;end if;
 if public.provider_tracking_actor_owns_shipment(shipment.assigned_driver_user_id,shipment.id) is not true then
  if shipment.tracking_location_source is distinct from 'GPS' then return null;end if;
  select t.accepted_at into fleet_agreed_from
   from public.tracking_sessions s join public.tracking_continuity_terms t on t.session_id=s.id and t.state='ACCEPTED'
   where s.shipment_id=shipment.id and loadgistic_tracking.fleet_accepted_trip_gps(shipment,s,t);
  if fleet_agreed_from is null then return null;end if;
 end if;$guard$),
  ('and p.observed_at>=greatest(boundary,assignment.assigned_at,shipment.created_at)',
   $guard$and p.observed_at>=greatest(boundary,assignment.assigned_at,shipment.created_at,fleet_agreed_from)
    and (fleet_agreed_from is null or (p.synthetic_transport='PROTOCOL' and p.demo_epoch is null
      and p.received_at>=fleet_agreed_from))$guard$)
 ) e(prior,replacement) loop
  if length(definition)-length(replace(definition,edit.prior,''))<>length(edit.prior) then
   raise exception 'FLEET_GPS_RESOLVER_CHANGED: %',edit.prior;
  end if;
  definition:=replace(definition,edit.prior,edit.replacement);
 end loop;
 execute definition;
end $resolver$;

commit;
