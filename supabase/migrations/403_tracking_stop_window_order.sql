-- FEAT-TRK-001. Enforce feasible stop order only when the entire journey
-- has one known date. Via stops have no date of their own. An overnight
-- delivery may have an earlier clock time than the preceding pickup.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

do $migration$
declare
  definition text:=pg_get_functiondef('loadgistic_tracking.create_session(uuid,jsonb,boolean)'::regprocedure);
  anchor constant text:=$old$resolved:=loadgistic_tracking.resolve_stops(workspace,command->'route');$old$;
begin
  if length(definition)-length(replace(definition,anchor,''))<>length(anchor)
    or position('TRACKING_STOP_WINDOW_ORDER' in definition)>0
  then raise exception 'TRACKING_STOP_SOURCE_CHANGED';end if;
  -- resolve_stops already validates paired, zero-padded HH:mm bounds.
  -- Compare all ordered pairs, including across an untimed middle stop.
  -- Overlap is valid when service can still occur in order.
  execute replace(definition,anchor,anchor||$new$
 if pickup=delivery and exists(
   select from jsonb_array_elements(resolved->'stops') with ordinality a(stop,seq)
   join jsonb_array_elements(resolved->'stops') with ordinality b(stop,seq) on a.seq<b.seq
   where (a.stop->>'windowStart')::time >= (b.stop->>'windowEnd')::time
 ) then raise exception 'TRACKING_STOP_WINDOW_ORDER';end if;$new$);
end $migration$;
commit;
