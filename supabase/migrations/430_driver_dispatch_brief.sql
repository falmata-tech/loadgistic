-- FEAT-TRK-001. Retain the accepted job type and EAT pickup and delivery
-- windows on Driver Home. Only enrich the five assigned jobs on this page.
begin;
set local lock_timeout='4s';
set local statement_timeout='30s';

create function public.driver_tracking_summary_with_brief(
 actor_user_id uuid,target_vehicle_id uuid,requested_page integer
) returns jsonb language plpgsql stable security definer
set search_path=pg_catalog,pg_temp as $$
declare summary jsonb;rows_with_brief jsonb;
begin
 -- The original function owns vehicle, driver, permission, status, order
 -- and page checks. A withdrawn assignment must clear the old page.
 summary:=public.driver_tracking_summary(actor_user_id,target_vehicle_id,requested_page);
 if jsonb_array_length(summary->'items')=0 then return summary;end if;

 -- A shipment has at most one session. The private stop reader repeats
 -- the participant and connected-session checks before projecting times.
 with selected as materialized (
  select i.item,i.position,s.dispatch_operation,
   case when s.id is not null then public.tracking_session_stops(actor_user_id,s.id,null) end as stops
  from jsonb_array_elements(summary->'items') with ordinality as i(item,position)
  left join public.tracking_sessions s on s.shipment_id=(i.item->>'id')::uuid and s.state='CONNECTED'
 )
 select jsonb_agg(item||jsonb_strip_nulls(jsonb_build_object(
   'dispatchOperation',dispatch_operation,
   'pickupWindow',case when stops->0->>'windowStart' is not null then
     jsonb_build_object('start',stops->0->>'windowStart','end',stops->0->>'windowEnd') end,
   'deliveryWindow',case when stops->-1->>'windowStart' is not null then
     jsonb_build_object('start',stops->-1->>'windowStart','end',stops->-1->>'windowEnd') end
  )) order by position) into rows_with_brief from selected;
 return jsonb_set(summary,'{items}',rows_with_brief);
end $$;
revoke all on function public.driver_tracking_summary_with_brief(uuid,uuid,integer)
 from public,anon,authenticated,service_role;
grant execute on function public.driver_tracking_summary_with_brief(uuid,uuid,integer) to service_role;
notify pgrst,'reload schema';
commit;
