-- Check the report that was on screen before replacing an estimate or its route.
begin;
do $patch$
declare def text; anchor text:='  timestamp_value:=public.provider_capacity_write_timestamp(vehicle.id);';
begin
 def:=pg_get_functiondef('public.publish_provider_capacity_pre_radius163(uuid,jsonb)'::regprocedure);
 if strpos(def,anchor)=0 then raise exception 'CAPACITY_EDITOR_LOCK_DRIFT';end if;
 execute replace(def,anchor,anchor||$guard$
  if command ? 'expected_report_id' and command->>'expected_report_id' is distinct from
    (select c.id::text from public.capacities c where c.vehicle_id=vehicle.id order by c.updated_at desc,c.id desc limit 1)
  then raise exception 'CAPACITY_REPORT_CHANGED';end if;
$guard$);
end $patch$;
commit;
