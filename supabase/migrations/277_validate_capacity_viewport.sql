-- FEAT-CAP-001. Every spatial projection uses the same four-number map bounds.
begin;
set local lock_timeout='5s';

create or replace function public.capacity_viewport_envelope(query jsonb) returns geometry
language plpgsql immutable set search_path=public,extensions,pg_temp as $$
declare bounds jsonb:=query->'viewport'; west float8; south float8; east float8; north float8;
begin
 if jsonb_typeof(bounds) is distinct from 'array' then return null;end if;
 if jsonb_array_length(bounds)<>4 or jsonb_typeof(bounds->0)<>'number' or jsonb_typeof(bounds->1)<>'number'
  or jsonb_typeof(bounds->2)<>'number' or jsonb_typeof(bounds->3)<>'number' then return null;end if;
 west:=(bounds->>0)::float8;south:=(bounds->>1)::float8;
 east:=(bounds->>2)::float8;north:=(bounds->>3)::float8;
 if west < -180 or east > 180 or south < -85 or north > 85 or west>=east or south>=north then return null;end if;
 return st_makeenvelope(west,south,east,north,4326);
exception when numeric_value_out_of_range then return null;
end $$;

do $patch$
declare source text; original text;
begin
 source:=pg_get_functiondef('public.capacity_viewport_matches(jsonb,jsonb)'::regprocedure);
 original:=$old$if jsonb_typeof(query->'viewport')<>'array' or jsonb_array_length(query->'viewport')<>4 then return false;end if;
 viewport:=st_makeenvelope((query->'viewport'->>0)::double precision,(query->'viewport'->>1)::double precision,
  (query->'viewport'->>2)::double precision,(query->'viewport'->>3)::double precision,4326);$old$;
 if strpos(source,original)=0 then raise exception 'VIEWPORT_EXACT_MATCH_DRIFT';end if;
 execute replace(source,original,'viewport:=public.capacity_viewport_envelope(query);
 if viewport is null then return false;end if;');

 source:=pg_get_functiondef('public.capacity_viewport_anchor(jsonb,jsonb)'::regprocedure);
 original:=$old$bounds geometry:=st_makeenvelope((query->'viewport'->>0)::float8,(query->'viewport'->>1)::float8,(query->'viewport'->>2)::float8,(query->'viewport'->>3)::float8,4326);$old$;
 if strpos(source,original)=0 then raise exception 'VIEWPORT_ANCHOR_DRIFT';end if;
 source:=replace(source,original,'bounds geometry:=public.capacity_viewport_envelope(query);');
 execute replace(source,'if coalesce(st_dwithin(bounds','if bounds is null then return null;end if;
 if coalesce(st_dwithin(bounds');

 source:=pg_get_functiondef('public.public_capacity_clusters(jsonb,timestamptz,uuid,integer)'::regprocedure);
 original:=$old$select st_makeenvelope((query->'viewport'->>0)::float8,(query->'viewport'->>1)::float8,(query->'viewport'->>2)::float8,(query->'viewport'->>3)::float8,4326) as bounds,
 power(2::float8,ceil(log(2::numeric,greatest(((query->'viewport'->>2)::numeric-(query->'viewport'->>0)::numeric),((query->'viewport'->>3)::numeric-(query->'viewport'->>1)::numeric))/8))) as size
 where query ? 'viewport'$old$;
 if strpos(source,original)=0 then raise exception 'VIEWPORT_CLUSTER_GRID_DRIFT';end if;
 execute replace(source,original,$new$select checked.bounds,
 case when checked.bounds is not null then power(2::float8,ceil(log(2::numeric,greatest(1e-300::numeric,
  ((query->'viewport'->>2)::numeric-(query->'viewport'->>0)::numeric)/8,
  ((query->'viewport'->>3)::numeric-(query->'viewport'->>1)::numeric)/8)))) end as size
 from (select public.capacity_viewport_envelope(query) as bounds) checked where checked.bounds is not null$new$);
end $patch$;
notify pgrst,'reload schema';
commit;
