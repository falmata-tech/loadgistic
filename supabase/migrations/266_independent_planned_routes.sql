-- FEAT-CAP-001. An additional planned route has its own direction and optional
-- time window. Route entry order and the preceding route's endpoints are irrelevant.
begin;
set local lock_timeout='5s';
do $patch$
declare definition text; anchor text; first_line integer; last_line integer;
begin
 definition:=pg_get_functiondef('public.vehicle_trip_workspace(uuid,uuid,jsonb)'::regprocedure);
 first_line:=strpos(definition,'   starts:=(leg->>');last_line:=strpos(definition,'   result:=result||');
 if first_line=0 or last_line<=first_line then raise exception 'TRIP_ROUTE_WRITE_DRIFT';end if;
 definition:=overlay(definition placing $body$   starts:=nullif(leg->>'starts','')::timestamptz; ends:=nullif(leg->>'ends','')::timestamptz;
   if (starts is null)<>(ends is null) or not isfinite(starts) or not isfinite(ends) or ends<=starts
    or jsonb_typeof(leg->'inquiries') is distinct from 'boolean' then raise exception 'INVALID_TRIP_ORDER';end if;
   if starts is not null and (
     (main.journey_start_at is not null and main.journey_end_at is not null and starts<main.journey_end_at and main.journey_start_at<ends)
     or exists(select 1 from jsonb_array_elements(result) other where starts<(other->>'ends')::timestamptz and (other->>'starts')::timestamptz<ends)
   ) then raise exception 'INVALID_TRIP_ORDER';end if;
$body$ from first_line for last_line-first_line);
 execute definition;
 definition:=pg_get_functiondef('public.publish_provider_capacity(uuid,jsonb)'::regprocedure);
 anchor:='where (leg->>''starts'')::timestamptz<coalesce(saved.journey_end_at,saved.journey_start_at)';
 if strpos(definition,anchor)=0 then raise exception 'PRIMARY_ROUTE_WINDOW_DRIFT';end if;
 execute replace(definition,anchor,'where (leg->>''starts'')::timestamptz<saved.journey_end_at and saved.journey_start_at<(leg->>''ends'')::timestamptz');
 definition:=pg_get_functiondef('public.vehicle_visible_trip_legs(uuid)'::regprocedure);
 anchor:='(x.leg->>''ends'')::timestamptz>=now()';
 if strpos(definition,anchor)=0 then raise exception 'ROUTE_EXPIRY_DRIFT';end if;
 execute replace(definition,anchor,'(x.leg->>''ends'' is null or (x.leg->>''ends'')::timestamptz>=now())');
end $patch$;
notify pgrst,'reload schema';
commit;
