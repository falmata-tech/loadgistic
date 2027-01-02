-- FEAT-TRK-001. Put problems and work already underway ahead of later
-- bookings before paging. This inbox never overrides a delivery run's order.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
do $priority$
declare definition text:=pg_get_functiondef('public.driver_tracking_summary(uuid,uuid,integer)'::regprocedure);
 edit record;
begin
 for edit in select * from (values
  ('s.updated_at as "updatedAt",s.created_at',
   $new$s.updated_at as "updatedAt",s.created_at,
   case s.operational_status when 'ISSUE' then 0 when 'CREATED' then 2 else 1 end as priority,
   case when s.operational_status in ('CREATED','TO_PICKUP','LOADING')
     then coalesce(s.expected_pickup_date,s.expected_delivery_date)
     else s.expected_delivery_date end as due_day$new$),
  ('select * from authorized order by created_at desc,id desc',
   'select * from authorized order by priority,due_day nulls last,created_at desc,id desc'),
  ($old$to_jsonb(c)-'created_at' order by c.created_at desc,c.id desc$old$,
   $new$to_jsonb(c)-'created_at'-'priority'-'due_day' order by c.priority,c.due_day nulls last,c.created_at desc,c.id desc$new$)
 ) e(prior,replacement) loop
  if length(definition)-length(replace(definition,edit.prior,''))<>length(edit.prior) then
   raise exception 'DRIVER_PRIORITY_CONTRACT_CHANGED: %',edit.prior;
  end if;
  definition:=replace(definition,edit.prior,edit.replacement);
 end loop;
 execute definition;
end $priority$;
commit;
