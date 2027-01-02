-- FEAT-CON-001 / FEAT-TRK-001. A partner can still see authorized capacity
-- when new assignments are on hold. Never identify the reason or other team.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- Preserve the current row filters, cursors, execution privileges and envelopes.
-- The assignment triggers remain authoritative if availability changes later.
do $availability$
declare edit record; definition text;
begin
 for edit in select * from (values
  ('public.business_capacity_filtered_page(uuid,uuid,timestamptz,uuid,integer,jsonb)',
   $old$return query select r.payload || jsonb_build_object($old$,
   $new$return query select r.payload ||
   case when not loadgistic_tracking.dispatch_available((r.payload->>'vehicle_id')::uuid,target_workspace_id)
          or loadgistic_tracking.vehicle_on_tracking_hold((r.payload->>'vehicle_id')::uuid)
     then '{"dispatch_unavailable":true}'::jsonb else '{}'::jsonb end ||
   jsonb_build_object($new$),
  -- A driver change on the currently assigned vehicle is not new work.
  -- A standalone shipment has no team and cannot use any reserved vehicle.
  ('public.tracking_recovery_context_pre_route_map(uuid,uuid)',
   $old$and coalesce(permission.can_manage_tracking,true)
    order by vehicle.platform_number,vehicle.id limit 100$old$,
   $new$and coalesce(permission.can_manage_tracking,true)
      and (vehicle.id=shipment.assigned_vehicle_id or
        (loadgistic_tracking.dispatch_available(vehicle.id,
          (select s.workspace_id from public.tracking_sessions s where s.shipment_id=shipment.id))
         and not loadgistic_tracking.vehicle_on_tracking_hold(vehicle.id)))
    order by vehicle.platform_number,vehicle.id limit 100$new$)
 ) changes(signature,anchor,replacement) loop
  definition:=pg_get_functiondef(edit.signature::regprocedure);
  if length(definition)-length(replace(definition,edit.anchor,''))<>length(edit.anchor) then
   raise exception 'Unexpected dispatch availability function: %',edit.signature;
  end if;
  execute replace(definition,edit.anchor,edit.replacement);
 end loop;
end $availability$;

notify pgrst,'reload schema';
commit;
