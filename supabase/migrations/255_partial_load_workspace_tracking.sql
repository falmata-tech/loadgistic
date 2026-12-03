-- FEAT-TRK-001. Show the same coarse warning when a shipment joins a workspace.
begin;
set local lock_timeout='5s';

do $change$
declare target record;definition text;
begin
 for target in select * from (values
 ('public.business_tracking_detail(uuid,uuid,uuid)',
  $old$'can_view_location',can_locate,'can_share'$old$,
  $new$'can_view_location',can_locate,'partial_load_owners',public.partial_load_owner_context((
   select p.assigned_vehicle_id from public.provider_shipments p where p.id=target_shipment_id
    and p.operational_status not in('COMPLETED','CANCELLED')),target_shipment_id),'can_share'$new$),
 ('public.provider_tracking_detail(uuid,text)',
  $old$where p.id=shipment_id),shipment_id)$old$,
  $new$where p.id=shipment_id and p.operational_status not in('COMPLETED','CANCELLED')),shipment_id)$new$),
 ('public.tracking_session_detail(uuid,uuid)',
  $old$s.state='CONNECTED' and s.workspace_id is not null and
    (public.business_workspace_permission(actor_user_id,s.workspace_id,'TRACKING')
     or public.provider_tracking_actor_owns_shipment(actor_user_id,s.shipment_id))
    then public.partial_load_owner_context((select p.assigned_vehicle_id from public.provider_shipments p where p.id=s.shipment_id),s.shipment_id)$old$,
  $new$s.state='CONNECTED' and
    (public.tracking229_owner_active(actor_user_id,s)
     or public.business_workspace_permission(actor_user_id,s.workspace_id,'TRACKING')
     or public.provider_tracking_actor_owns_shipment(actor_user_id,s.shipment_id))
    then public.partial_load_owner_context((select p.assigned_vehicle_id from public.provider_shipments p where p.id=s.shipment_id
     and p.operational_status not in('COMPLETED','CANCELLED')),s.shipment_id)$new$)
 ) t(signature,anchor,replacement) loop
  definition:=pg_get_functiondef(to_regprocedure(target.signature));
  if definition is null or strpos(definition,target.anchor)=0 then
   raise exception 'PARTIAL_LOAD_TRACKING_WORKSPACE_DRIFT: %',target.signature;
  end if;
  execute replace(definition,target.anchor,target.replacement);
 end loop;
end
$change$;

notify pgrst,'reload schema';
commit;
