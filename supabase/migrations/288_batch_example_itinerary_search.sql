-- Keep current map paging authoritative while evaluating many approved samples.
-- Twelve IDs fit even the smallest supported page, including a cursor on a later page.
begin;
set local lock_timeout='5s';
do $patch$
declare
 definition text:=pg_get_functiondef('public.public_capacity_page(jsonb,timestamptz,uuid,integer)'::regprocedure);
 old_query text:=$old$), sample_candidates as materialized(
  select p.payload||jsonb_build_object('planned_legs',s.legs,'example_itinerary',true) item
  from samples s cross join lateral public.public_capacity_page_pre_preview281(remaining||jsonb_build_object('vehicle_ids',jsonb_build_array(s.vehicle_id)),
   cursor_updated_at,cursor_id,requested_page_size)p
 ), matched as materialized($old$;
 new_query text:=$new$), batches as materialized(
  select jsonb_agg(vehicle_id order by vehicle_id) ids from (
   select vehicle_id,row_number() over(order by vehicle_id) seq from samples
  ) ordered group by (seq-1)/12
 ), sample_candidates as materialized(
  select p.payload||jsonb_build_object('planned_legs',s.legs,'example_itinerary',true) item
  from batches b cross join lateral public.public_capacity_page_pre_preview281(
   remaining||jsonb_build_object('vehicle_ids',b.ids),cursor_updated_at,cursor_id,requested_page_size)p
  join samples s on s.vehicle_id=(p.payload->>'vehicle_id')::uuid
 ), matched as materialized($new$;
begin
 if strpos(definition,old_query)=0 then raise exception 'EXAMPLE_ITINERARY_BATCH_DRIFT';end if;
 execute replace(definition,old_query,new_query);
end $patch$;
notify pgrst,'reload schema';
commit;
