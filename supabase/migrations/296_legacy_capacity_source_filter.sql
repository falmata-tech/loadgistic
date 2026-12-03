-- A device filter from a client without example-position support must match
-- observed phone/GPS evidence before pagination and spatial aggregation.
begin;
set local lock_timeout='5s';
do $patch$
declare definition text:=pg_get_functiondef('public.capacity_published_source_matches(jsonb,jsonb)'::regprocedure);
 anchor text:='if selected is null then return true;end if;';
begin
 if (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1 then
  raise exception 'LEGACY_DEVICE_FILTER_PROJECTION_CHANGED';
 end if;
 execute replace(definition,anchor,anchor||$check$
 if query->>'observed_source_only'='true' and item->>'location_source'='EXAMPLE' then return false;end if;$check$);
end $patch$;
notify pgrst,'reload schema';
commit;
