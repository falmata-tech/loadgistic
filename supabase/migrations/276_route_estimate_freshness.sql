-- A newly updated truck does not make a different route's estimate fresh.
begin;
do $patch$
declare def text; old text; p regprocedure;
begin
 def:=pg_get_functiondef('public.private_route_space_matches(jsonb,jsonb)'::regprocedure);
 old:='item||jsonb_build_object(''planned_legs'',''[]''::jsonb,''recurring_corridors'',''[]''::jsonb),query)';
 if strpos(def,old)=0 or strpos(def,'coalesce(leg->>''space_updated_at'',item->>''updated_at'')')=0 then raise exception 'ROUTE_ESTIMATE_AGE_DRIFT';end if;
 -- Negative infinity is used only in the internal freshness predicate for
 -- unreported space. No invented timestamp is stored or returned to clients.
 def:=replace(def,old,$sql$item||jsonb_build_object('planned_legs','[]'::jsonb,'recurring_corridors','[]'::jsonb,
 'updated_at',case when item->>'status'='PARTIAL' then coalesce(item->>'available_percent_reported_at','-infinity') else item->>'updated_at' end),query)$sql$);
 execute replace(def,'coalesce(leg->>''space_updated_at'',item->>''updated_at'')','coalesce(leg->>''space_updated_at'',''-infinity'')');
 for p in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in('account_capacity_rows','business_capacity_rows') loop
  def:=pg_get_functiondef(p);
  old:='or query->>''destination_lat'' is not null then jsonb_build_object(''matched_routes''';
  if strpos(def,old)=0 then raise exception 'MATCHED_ROUTE_FIELDS_DRIFT %',p;end if;
  execute replace(def,old,'or query->>''area_lat'' is not null or query->>''freshness'' is not null or query->>''load_type'' is not null '||old);
 end loop;
end $patch$;
commit;
