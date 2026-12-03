-- FEAT-TRK-001 / FEAT-CAP-001. Each visible Partial vehicle checks its own onboard loads.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create index provider_shipments_onboard_vehicle_idx on public.provider_shipments (assigned_vehicle_id)
 where operational_status in ('LOADING','IN_TRANSIT','UNLOADING','ISSUE');

commit;
