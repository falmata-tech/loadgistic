-- Unfiltered panning shows current trucks and their saved schedules. Search
-- upcoming route geometry when the viewer chooses a trip or route filter.
begin;
set local lock_timeout='5s';
do $patch$
declare definition text:=pg_get_functiondef('public.public_capacity_page(jsonb,timestamptz,uuid,integer)'::regprocedure);
 previous text:=$old$'area_lat','depart_after','arrive_by']) and not(query?'viewport') then$old$;
 updated text:=$new$'area_lat','depart_after','arrive_by']) then$new$;
begin
 if (length(definition)-length(replace(definition,previous,'')))/length(previous)<>1
 then raise exception 'DEFAULT_EXAMPLE_VIEWPORT_CHANGED';end if;
 execute replace(definition,previous,updated);
end $patch$;
notify pgrst,'reload schema';
commit;
