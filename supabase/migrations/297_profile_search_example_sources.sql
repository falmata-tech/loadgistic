-- Supply the same report evidence to the narrow profile-search predicate as
-- the map reader. These fields are internal inputs, not public profile output.
begin;
set local lock_timeout='5s';
do $patch$
declare definition text:=pg_get_functiondef('public.capacity_search_public_profile_rows(jsonb,timestamptz,uuid,integer)'::regprocedure);
 anchor text:=$a$public.capacity_search_matches(jsonb_build_object('location_source',candidate.location_source,$a$;
begin
 if (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1 then
  raise exception 'PROFILE_SEARCH_DEVICE_EVIDENCE_PROJECTION_CHANGED';
 end if;
 execute replace(definition,anchor,anchor||$fields$'example_location_source',candidate.example_location_source,'location_lat',candidate.location_lat,'location_lng',candidate.location_lng,$fields$);
end $patch$;
notify pgrst,'reload schema';
commit;
