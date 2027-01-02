-- FEAT-CON-001 / FEAT-TRK-001. Show a reservation deadline only to the
-- team that reserved this vehicle, on rows its member can already read.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- Keep the independent availability check. A reservation does not override a
-- tracking hold, create a share, or authorize a new shipment on its own.
do $reservation$
declare
 definition text:=pg_get_functiondef('public.business_capacity_filtered_page(uuid,uuid,timestamptz,uuid,integer,jsonb)'::regprocedure);
 anchor text:=$old$return query select r.payload ||
   case when not loadgistic_tracking.dispatch_available($old$;
 replacement text:=$new$return query select r.payload ||
   coalesce((
     select jsonb_build_object('dedicated_until',a.expires_at)
     from loadgistic_tracking.vehicle_agreements a
     where r.payload->>'access_scope'='BUSINESS'
       and a.vehicle_id=(r.payload->>'vehicle_id')::uuid and a.workspace_id=target_workspace_id
       and a.accepted_at is not null and a.closed_at is null and a.expires_at>statement_timestamp()
       and a.connection_id=loadgistic_identity.vehicle_partner_connection(target_workspace_id,a.vehicle_id)
       and a.grant_id=loadgistic_identity.dispatch_vehicle_grant(target_workspace_id,a.vehicle_id)
     order by a.expires_at desc limit 1
   ),'{}'::jsonb) ||
   case when not loadgistic_tracking.dispatch_available($new$;
begin
 if length(definition)-length(replace(definition,anchor,''))<>length(anchor) then
  raise exception 'Unexpected team reservation projection';
 end if;
 execute replace(definition,anchor,replacement);
end $reservation$;

notify pgrst,'reload schema';
commit;
