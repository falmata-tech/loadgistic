-- Preserve the selected Dispatch journey mode and provider filters when reopening saved lanes.
begin;
set local lock_timeout='3s';

do $migration$
declare
 definition text:=pg_get_functiondef('public.broker_lane_command(uuid,uuid,jsonb)'::regprocedure);
 filter_keys text:=$keys$'currentArea','currentAreaPlaceRef','currentAreaRadiusKm','vehicleCategory','provider'$keys$;
 validation_anchor text:='or lane_filters=''{}''::jsonb or octet_length(lane_filters::text)>4096';
 mode_checks text:=$checks$
        or (lane_filters ? 'providers' and (
          lane_filters->>'providers' !~ '^[a-z0-9][a-z0-9_-]{1,63}(,[a-z0-9][a-z0-9_-]{1,63}){0,31}$'))
        or (lane_filters ? 'routeScope' and lane_filters->>'routeScope' not in('CURRENT','PLANNED','PREFERRED'))
        or (lane_filters ? 'geometry' and lane_filters->>'routeScope' is distinct from 'PREFERRED')
        or (lane_filters->>'routeScope'='PREFERRED' and (
          coalesce(lane_filters->>'geometry','') not in('ROUTE','RADIUS')
          or (lane_filters->>'geometry'='ROUTE' and lane_filters ?| array['currentArea','currentAreaPlaceRef','currentAreaRadiusKm'])
          or (lane_filters->>'geometry'='RADIUS' and lane_filters ?| array['origin','originPlaceRef','originRadiusKm','destination','destinationPlaceRef','destinationRadiusKm','directionMode'])))
$checks$;
begin
 if (length(definition)-length(replace(definition,filter_keys,'')))/length(filter_keys)<>1
    or (length(definition)-length(replace(definition,validation_anchor,'')))/length(validation_anchor)<>1 then
  raise exception 'DISPATCH_SAVED_LANE_FILTER_DRIFT';
 end if;
 definition:=replace(definition,filter_keys,filter_keys||$keys$,'providers','routeScope','geometry'$keys$);
 execute replace(definition,validation_anchor,validation_anchor||mode_checks);
end $migration$;

notify pgrst,'reload schema';
commit;
