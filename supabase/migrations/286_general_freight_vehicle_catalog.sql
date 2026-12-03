-- Current freight registration and publishing are confined to the cargo catalog.
-- Saved vehicles and agreed Tracking retain their historical vehicle identity.
begin;
set local lock_timeout='5s';

create function public.freight_configuration_retired(configuration text) returns boolean
language sql immutable set search_path=pg_catalog,pg_temp as $$
 select coalesce(configuration in('Courier car','Courier motorcycle','Tractor + Container Trailer','Tractor + Heavy Equipment Trailer'),false)
$$;
revoke all on function public.freight_configuration_retired(text) from public,anon,authenticated,service_role;

do $catalog$
declare
 definition text; signature regprocedure;
 asset_checks text:=E'  if configuration_value<>all(vehicle.supported_trailer_configurations) then';
 retired_values text:=$entries$'Tractor + Container Trailer','Tractor + Dry Van Trailer','Tractor + Heavy Equipment Trailer'$entries$;
begin
 foreach signature in array array['public.create_provider_vehicle(uuid,jsonb)'::regprocedure,
  'public.update_provider_vehicle_details(uuid,jsonb)'::regprocedure,'public.capacity_filter_values(text,text)'::regprocedure,
  'public.featured_truck_theme(date)'::regprocedure] loop
   definition:=pg_get_functiondef(signature);
   if strpos(definition,$item$'Courier car'$item$)=0 then raise exception 'FREIGHT_CATALOG_DRIFT %',signature;end if;
   definition:=replace(definition,retired_values,$item$'Tractor + Dry Van Trailer'$item$);
   definition:=replace(replace(definition,$item$,'Courier car'$item$,''),$item$'Courier car',$item$,'');
   definition:=replace(definition,'Vans and couriers','Cargo vans');
   if signature='public.update_provider_vehicle_details(uuid,jsonb)'::regprocedure then
    definition:=replace(definition,'elsif config<>all(array[','elsif config is distinct from vehicle.cargo_configuration and config<>all(array[');
   end if;
   execute definition;
 end loop;

 definition:=pg_get_functiondef('public.set_provider_vehicle_attached_trailer(uuid,jsonb)'::regprocedure);
 if strpos(definition,asset_checks)=0 then raise exception 'FREIGHT_TRAILER_DRIFT';end if;
 execute replace(definition,asset_checks,$check$  if public.freight_configuration_retired(configuration_value)
    or configuration_value<>all(vehicle.supported_trailer_configurations) then$check$);

 definition:=pg_get_functiondef('public.set_provider_vehicle_publication(uuid,uuid,text)'::regprocedure);
 asset_checks:=$check$ if requested_state='LIVE' and v.publication_status<>'LIVE'$check$;
 if strpos(definition,asset_checks)=0 then raise exception 'FREIGHT_PUBLICATION_DRIFT';end if;
 execute replace(definition,asset_checks,$check$ if requested_state='LIVE' and v.publication_status<>'LIVE'
  and public.freight_configuration_retired(v.cargo_configuration) then raise exception 'INVALID_VEHICLE_CONFIGURATION';end if;
$check$||asset_checks);
end $catalog$;

-- Put the guard on the report boundary so the old web and Android publishers
-- receive the same rule. Retiring a vehicle and reading its history still work.
create function public.check_capacity_freight_vehicle() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if coalesce(new.market_status,new.status::text)<>'OFF_DUTY' and exists(
   select 1 from public.vehicles v where v.id=new.vehicle_id and public.freight_configuration_retired(v.cargo_configuration))
 then raise exception 'INVALID_VEHICLE_CONFIGURATION';end if;
 return new;
end $$;
revoke all on function public.check_capacity_freight_vehicle() from public,anon,authenticated,service_role;
create trigger check_capacity_freight_vehicle before insert on public.capacities
 for each row execute function public.check_capacity_freight_vehicle();

notify pgrst,'reload schema';
commit;
