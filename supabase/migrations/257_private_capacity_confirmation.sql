-- FEAT-CAP-001 / FEAT-TRK-001. Give partners a generic availability prompt
-- while the transporter checks the truck. Never disclose the triggering load.
begin;
set local lock_timeout='5s';

do $change$
declare definition text;
 anchor constant text:='return query select r.payload || case when';
begin
 definition:=pg_get_functiondef('public.business_capacity_filtered_page(uuid,uuid,timestamptz,uuid,integer,jsonb)'::regprocedure);
 if strpos(definition,anchor)=0 then raise exception 'PRIVATE_CAPACITY_CONFIRMATION_DRIFT';end if;
 execute replace(definition,anchor,$new$return query select r.payload || jsonb_build_object(
   'capacity_confirmation_needed',exists(
    select 1 from public.capacity_review_tasks task
    join public.provider_shipments p on p.id=task.shipment_id and p.assigned_vehicle_id=task.vehicle_id
    where task.vehicle_id=(r.payload->>'vehicle_id')::uuid
   )) || case when$new$);
end
$change$;

notify pgrst,'reload schema';
commit;
