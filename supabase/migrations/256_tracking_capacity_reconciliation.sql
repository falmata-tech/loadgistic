-- FEAT-TRK-001 / FEAT-CAP-001. Resolve the current agreement and the exact space review.
begin;
set local lock_timeout='5s';

create or replace function public.partial_load_owner_context(target_vehicle_id uuid,skip_shipment_id uuid default null)
returns text language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 with onboard as (
  select p.id from public.provider_shipments p
  where p.assigned_vehicle_id=target_vehicle_id and p.id is distinct from skip_shipment_id
   and (p.operational_status in ('LOADING','IN_TRANSIT','UNLOADING')
    or p.operational_status='ISSUE' and (
     select e.status::text from public.provider_shipment_events e
     where e.shipment_id=p.id and e.event_type='STATUS' and e.status::text<>'ISSUE'
     order by e.created_at desc,e.id desc limit 1
    ) in ('LOADING','IN_TRANSIT','UNLOADING'))
 )
 select case when (
  select coalesce(c.market_status,c.status::text) from public.capacities c
  where c.vehicle_id=target_vehicle_id order by c.updated_at desc,c.id desc limit 1
 ) is distinct from 'PARTIAL' then null else (
  select case when count(*)=0 then 'UNCONFIRMED' when bool_and(exists (
   select 1 from public.tracking_sessions s
   left join public.tracking_sharing_controls control on control.shipment_id=s.shipment_id
   join public.business_workspaces w on w.id=case s.origin_kind
    when 'BROKER_REQUEST' then s.workspace_id when 'AUTHORIZED_SHIPMENT' then control.business_workspace_id end
   where s.shipment_id=onboard.id and s.state='CONNECTED' and w.active and w.kind in ('BROKER','SHIPPER')
    and public.business_workspace_permission(s.owner_user_id,w.id,'OWNER')
    and public.business_network_licence_current(w.id)
    and case s.origin_kind when 'BROKER_REQUEST' then public.tracking229_source_active(s)
     when 'AUTHORIZED_SHIPMENT' then control.owner_actor_id=s.owner_user_id
      and public.tracking229_owner_active(s.owner_user_id,s)
      and public.tracking_business_share_active(s.shipment_id,w.id) else false end
  )) then 'VERIFIED' else 'UNVERIFIED' end from onboard
 ) end
$$;

-- The underlying publisher already serializes with Loading on the vehicle.
-- A failed comparison rolls back the entire command, including the new offer.
do $change$
declare definition text;
 anchor constant text:='and task.requested_at<=saved.updated_at;';
begin
 definition:=pg_get_functiondef('public.publish_provider_capacity(uuid,jsonb)'::regprocedure);
 if strpos(definition,anchor)=0 then raise exception 'CAPACITY_REVIEW_COMMAND_DRIFT';end if;
 execute replace(definition,anchor,anchor||$guard$
       if not found and coalesce(saved.market_status,saved.status::text)<>'OFF_DUTY' then
         raise exception 'CAPACITY_REVIEW_CHANGED';
       end if;$guard$);
end
$change$;

notify pgrst,'reload schema';
commit;
