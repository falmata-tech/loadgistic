-- Remove the additive owner roster reader. Vehicle and driver records remain intact.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030361);
drop function public.fleet_vehicle_page(uuid,integer,integer,text,text,boolean,uuid,boolean);
notify pgrst,'reload schema';
commit;
