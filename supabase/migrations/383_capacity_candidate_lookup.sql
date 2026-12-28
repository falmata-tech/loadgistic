-- FEAT-MKT-001 / NR-13. Bind the vehicle by primary key before evaluating
-- driver scope. On a small fleet a cached nested loop may otherwise test
-- every vehicle's driver once per candidate. Keep all policy checks intact.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';

do $migration$
declare
 fn regprocedure:='public.capacity_search_public_rows(jsonb,timestamptz,uuid,integer)'::regprocedure;
 definition text:=pg_get_functiondef(fn);
 old_join constant text:='join public.vehicles vehicle on vehicle.id=capacity.vehicle_id';
 new_join constant text:='join lateral (
    select selected.* from public.vehicles selected
    where selected.id=capacity.vehicle_id offset 0
  ) vehicle on true';
begin
 if array_length(string_to_array(definition,old_join),1) is distinct from 2 then
  raise exception 'UNEXPECTED_CAPACITY_VEHICLE_JOIN';
 end if;
 -- Preserve security, grants, function identity, signature and caller filters.
 execute replace(definition,old_join,new_join);
end $migration$;
commit;
