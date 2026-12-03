-- FEAT-TRK-001. A provider can start Tracking for a direct trip with a
-- registered owner, matching the existing broker and no-partner paths.
begin;
select pg_advisory_xact_lock(8030248);
set local lock_timeout='5s';
set local statement_timeout='30s';

do $migration$
declare
 definition text:=pg_get_functiondef('public.create_tracking_registered_shipment(uuid,jsonb)'::regprocedure);
 passing_check constant text:=$old$ select * into city from public.place_catalog where id=nullif(trim(command->>'passing_place_ref'),'');
 if not found or city.latitude is null or city.longitude is null or city.latitude not between -90 and 90 or city.longitude not between -180 and 180 then raise exception 'LOCALITY_REQUIRED';end if;$old$;
 optional_check constant text:=$new$ if nullif(trim(command->>'passing_place_ref'),'') is not null then
  select * into city from public.place_catalog where id=trim(command->>'passing_place_ref');
  if not found or city.latitude is null or city.longitude is null or city.latitude not between -90 and 90 or city.longitude not between -180 and 180 then raise exception 'LOCALITY_REQUIRED';end if;
 end if;$new$;
 save_route constant text:=$route$ update public.provider_shipments set passing_place_ref=city.id,$route$;
begin
 if (length(definition)-length(replace(definition,passing_check,'')))/length(passing_check)<>1
  or (length(definition)-length(replace(definition,save_route,'')))/length(save_route)<>1
 then raise exception 'TRACKING_OPTIONAL_STOP_FUNCTION_DRIFT';end if;
 definition:=replace(definition,passing_check,optional_check);
 -- The endpoint catalog and distinct-city checks still apply before this call.
 definition:=replace(definition,save_route,' if city.id is null then return result;end if;'||E'\n'||save_route);
 execute definition;
end $migration$;

commit;
