-- FEAT-CAP-001. Keep reusable Dispatch preferences in broker-owned saved lanes.
begin;
set local lock_timeout='3s';

do $migration$
declare
 definition text:=pg_get_functiondef('public.broker_lane_command(uuid,uuid,jsonb)'::regprocedure);
 filter_keys text:=$keys$'currentArea','currentAreaPlaceRef','currentAreaRadiusKm','vehicleCategory','provider','providers','routeScope','geometry'$keys$;
 extra_keys text:=$keys$,'status','minAvailablePercent','stopOption','freshness','locationSource',
          'truckCity','truckCityPlaceRef','truckLocationRadiusKm','ownerDocs','driverDocs','truckDocs',
          'photoPresent','photoMaxAgeHours'$keys$;
begin
 if strpos(definition,filter_keys||extra_keys)>0 then return;end if;
 if (length(definition)-length(replace(definition,filter_keys,'')))/length(filter_keys)<>1 then
  raise exception 'SAVED_LANE_FILTER_ALLOWLIST_DRIFT';
 end if;
 execute replace(definition,filter_keys,filter_keys||extra_keys);
end
$migration$;
commit;
