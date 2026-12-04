-- FEAT-GEO-001. Label the obscured point already selected for each audience.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
set local search_path=public,extensions,pg_temp;

create index place_catalog_coordinate_geography_idx on public.place_catalog
 using gist ((st_setsrid(st_makepoint(longitude,latitude),4326)::geography))
 where latitude between -90 and 90 and longitude between -180 and 180;

do $change$
declare patch record; definition text; target regprocedure;
 current_target regprocedure; previous_fingerprint text;
begin
 for patch in select * from (values
  (1,'public.provider_capacity_nearest_place(double precision,double precision)','e6c914ee25a8c80e9a55dce716379883',
   $old$st_setsrid(st_makepoint(point_lng,point_lat),4326)::geography,100000)$old$,
   $new$st_setsrid(st_makepoint(point_lng,point_lat),4326)::geography,25000)$new$),
  (2,'public.apply_telematics_capacity_location(uuid)','a07227862e1ffb45b40623e8ef3b4786',
   $old$declare fix jsonb;capacity_id uuid;$old$,
   $new$declare fix jsonb;nearby_place jsonb;capacity_id uuid;$new$),
  (3,'public.apply_telematics_capacity_location(uuid)','a07227862e1ffb45b40623e8ef3b4786',
   $old$ update capacities set location_lat=(fix->>'latitude')::double precision$old$,
   $new$ nearby_place:=public.provider_capacity_nearest_place((fix->>'latitude')::double precision,(fix->>'longitude')::double precision);
 update capacities set location_lat=(fix->>'latitude')::double precision$new$),
  (4,'public.apply_telematics_capacity_location(uuid)','a07227862e1ffb45b40623e8ef3b4786',
   $old$location_area='Approximate location',location_place_ref=null$old$,
   $new$location_area='Around '||(nearby_place->>'place_label'),location_place_ref=nearby_place->>'place_ref'$new$),
  (5,'public.tracking_selected_location(uuid)','1d1e43f955bd15b298699a6fee2e48d2',
   $old$'location_precision_km',radius,'location_area','Approximate location',$old$,
   $new$'location_precision_km',radius,'location_area','Around '||(public.provider_capacity_nearest_place(
    (point->>'latitude')::double precision,(point->>'longitude')::double precision)->>'place_label'),$new$),
  (6,'public.tracking_selected_location(uuid)','1d1e43f955bd15b298699a6fee2e48d2',
   $old$e.location_precision_km as precision_km,e.location_area as area,$old$,
   $new$e.location_precision_km as precision_km,$new$),
  (7,'public.tracking_selected_location(uuid)','1d1e43f955bd15b298699a6fee2e48d2',
   $old$select p.latitude,p.longitude,p.precision_km,p.area,coalesce$old$,
   $new$select p.latitude,p.longitude,p.precision_km,coalesce$new$),
  (8,'public.tracking_selected_location(uuid)','1d1e43f955bd15b298699a6fee2e48d2',
   $old$'location_precision_km',phone.precision_km,'location_area',phone.area,$old$,
   $new$'location_precision_km',phone.precision_km,'location_area','Around '||(public.provider_capacity_nearest_place(
    phone.latitude,phone.longitude)->>'place_label'),$new$)
 ) changes(ordinal,signature,fingerprint,before_text,after_text) order by ordinal loop
  target:=patch.signature::regprocedure;
  if target is distinct from current_target then
   if current_target is not null then execute definition;end if;
   select md5(prosrc) into previous_fingerprint from pg_proc where oid=target;
   if previous_fingerprint is distinct from patch.fingerprint then
    raise exception 'APPROXIMATE_LOCATION_FUNCTION_DRIFT:%',patch.signature;
   end if;
   definition:=pg_get_functiondef(target);
   current_target:=target;
  end if;
  if (length(definition)-length(replace(definition,patch.before_text,'')))/length(patch.before_text)<>1 then
   raise exception 'APPROXIMATE_LOCATION_ANCHOR_DRIFT:%',patch.signature;
  end if;
  definition:=replace(definition,patch.before_text,patch.after_text);
 end loop;
 execute definition;
end $change$;

commit;
