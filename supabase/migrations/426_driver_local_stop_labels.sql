-- FEAT-TRK-001. Distinguish deliveries in the same city without including
-- coordinates, instructions or recipients in a driver's home summary.
begin;
set local lock_timeout='4s';
set local statement_timeout='30s';

create or replace function public.driver_tracking_summary(
 actor_user_id uuid,target_vehicle_id uuid,requested_page integer
) returns jsonb language plpgsql stable security definer
set search_path=pg_catalog,pg_temp as $$
declare result jsonb; page_size constant integer:=5;
begin
 if actor_user_id is null or requested_page is null or requested_page not between 1 and 1000000
 then raise exception 'INVALID_TRACKING_INPUT';end if;
 if target_vehicle_id is null
  or public.capacity_active_driver_id(target_vehicle_id) is distinct from actor_user_id
  or not exists(select 1 from public.provider_tracking_actor_scope(actor_user_id) a
    where a.workspace_access and a.can_manage_tracking)
 then
  return jsonb_build_object('actorId',actor_user_id,'vehicleId',null,'activeCount',0,
   'page',1,'pageCount',1,'items','[]'::jsonb);
 end if;

 -- A connected tracking session points to one operational shipment. Pending
 -- requests have no shipment, and sharing links do not define driver access.
 with authorized as materialized (
  select s.id,s.code,s.operational_status as status,s.origin,s.destination,
   s.expected_pickup_date as "pickupDate",s.expected_delivery_date as "deliveryDate",
   s.updated_at as "updatedAt",s.created_at,
   case s.operational_status when 'ISSUE' then 0 when 'CREATED' then 2 else 1 end as priority,
   case when s.operational_status in ('CREATED','TO_PICKUP','LOADING')
     then coalesce(s.expected_pickup_date,s.expected_delivery_date)
     else s.expected_delivery_date end as due_day
  from public.provider_shipments s
  where s.assigned_driver_user_id=actor_user_id and s.assigned_vehicle_id=target_vehicle_id
   and s.operational_status in ('CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','ISSUE')
   and public.provider_tracking_actor_owns_shipment(actor_user_id,s.id)
 ), bounds as (
  select count(*) as total,greatest(1,(count(*)+page_size-1)/page_size) as pages from authorized
 ), chosen as (
  select * from authorized order by priority,due_day nulls last,created_at desc,id desc
  offset (select (least(requested_page,pages)-1)*page_size from bounds) limit page_size
 ), local_stops as materialized (
  -- Resolve only this page (at most five authorized shipments). Reuse the
  -- stop-detail checks for a connected session with a live assignment.
  select c.*,case when c.origin=c.destination
   then public.tracking_shipment_stops(actor_user_id,c.id) end as stops
  from chosen c
 ), summaries as (
  select c.id,c.code,c.status,c."pickupDate",c."deliveryDate",c."updatedAt",
   c.created_at,c.priority,c.due_day,
   coalesce(nullif(trim(c.stops->0->>'label'),''),c.origin) as origin,
   coalesce(nullif(trim(c.stops->-1->>'label'),''),c.destination) as destination
  from local_stops c
 )
 select jsonb_build_object('actorId',actor_user_id,'vehicleId',target_vehicle_id,
  'activeCount',b.total,'page',least(requested_page,b.pages),'pageCount',b.pages,
  'items',coalesce((select jsonb_agg(to_jsonb(c)-'created_at'-'priority'-'due_day' order by c.priority,c.due_day nulls last,c.created_at desc,c.id desc)
   from summaries c),'[]'::jsonb))
 into result from bounds b;
 return result;
end $$;
revoke all on function public.driver_tracking_summary(uuid,uuid,integer)
 from public,anon,authenticated,service_role;
grant execute on function public.driver_tracking_summary(uuid,uuid,integer) to service_role;
notify pgrst,'reload schema';
commit;
