-- The position source must satisfy the usual coordinate and precision checks.
begin;
set local lock_timeout='5s';
do $constraint$
declare existing text; validated boolean;
begin
 select pg_get_constraintdef(oid),convalidated into strict existing,validated from pg_constraint
  where conrelid='public.capacities'::regclass and conname='capacity_device_location_check';
 if strpos(existing,'''MANUAL_ADMIN''::text')=0 or strpos(existing,'''EXAMPLE''::text')>0 then raise exception 'CAPACITY_DEVICE_CONSTRAINT_CHANGED';end if;
 execute 'alter table public.capacities drop constraint capacity_device_location_check';
 execute 'alter table public.capacities add constraint capacity_device_location_check '||
   replace(replace(existing,' NOT VALID',''),'''MANUAL_ADMIN''::text','''MANUAL_ADMIN''::text,''EXAMPLE''::text')||' NOT VALID';
 if validated then execute 'alter table public.capacities validate constraint capacity_device_location_check';end if;
end $constraint$;

commit;
