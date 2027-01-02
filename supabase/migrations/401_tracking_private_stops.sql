-- FEAT-TRK-001. Keep precise delivery instructions off the existing route,
-- customer/guest, notification, link, proof and continuity-term projections.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create table loadgistic_tracking.saved_stops (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.business_workspaces(id) on delete cascade,
 place_ref text not null references public.place_catalog(id),
 label text not null check(char_length(label) between 1 and 120 and label!~'[[:cntrl:]]'),
 latitude double precision not null check(latitude between -90 and 90),
 longitude double precision not null check(longitude between -180 and 180),
 save_as text not null check(save_as in('PICKUP','CONSOLIDATION','DELIVERY','OTHER')),
 unique(workspace_id,place_ref,label,latitude,longitude,save_as)
);
create index saved_stops_place_idx on loadgistic_tracking.saved_stops(place_ref);

-- A snapshot is immutable. It has no back-reference to an address-book entry.
-- The receipt is separate from the public session row and stores no raw request.
create table loadgistic_tracking.stop_snapshots (
 session_id uuid primary key references public.tracking_sessions(id) on delete cascade,
 workspace_id uuid not null,
 actor_id uuid not null,
 request_id uuid,
 request_digest bytea,
 stops jsonb not null check(jsonb_typeof(stops)='array' and jsonb_array_length(stops) in(0,2,3)),
 check((request_id is null)=(request_digest is null))
);
create unique index stop_request_receipt on loadgistic_tracking.stop_snapshots(workspace_id,actor_id,request_id)
 where request_id is not null;

alter table loadgistic_tracking.saved_stops enable row level security;
alter table loadgistic_tracking.stop_snapshots enable row level security;
revoke all on loadgistic_tracking.saved_stops,loadgistic_tracking.stop_snapshots from public,anon,authenticated,service_role;

-- Called only after checking the actor's Tracking and team-management rights.
-- Serialize saves per office so simultaneous shipments cannot exceed the cap.
create function loadgistic_tracking.resolve_stops(workspace uuid, requested_route jsonb)
returns jsonb language plpgsql set search_path=pg_catalog,public,extensions,pg_temp as $$
declare
 point public.place_catalog%rowtype; saved loadgistic_tracking.saved_stops%rowtype;
 entry jsonb; pin jsonb; city jsonb; previous jsonb; stop jsonb;
 cities jsonb:='[]'; stops jsonb:='[]'; has_details boolean:=false;
 lat double precision; lng double precision; title text; category text; instructions text;
 start_time text; end_time text; clock_format constant text:='^([01][0-9]|2[0-3]):[0-5][0-9]$';
begin
 if jsonb_typeof(requested_route) is distinct from 'array' or jsonb_array_length(requested_route) not between 2 and 3
 then raise exception 'LOCALITY_REQUIRED';end if;
 if exists(select from jsonb_array_elements(requested_route) e where e->'pin'?'saveAs') then
  perform pg_advisory_xact_lock(hashtextextended('tracking-saved-stops:'||workspace::text,0));
 end if;
 for entry in select value from jsonb_array_elements(requested_route) loop
  if jsonb_typeof(entry) is distinct from 'object' or jsonb_typeof(entry->'placeRef') is distinct from 'string'
    or char_length(entry->>'placeRef') not between 1 and 150 or exists(select from jsonb_object_keys(entry) k
      where k not in('placeRef','pin','savedStopId','instructions','windowStart','windowEnd'))
  then raise exception 'LOCALITY_REQUIRED';end if;
  select * into point from public.place_catalog c where c.id=entry->>'placeRef';
  if not found or point.latitude is null or point.longitude is null
    or point.latitude not between -90 and 90 or point.longitude not between -180 and 180
  then raise exception 'LOCALITY_REQUIRED';end if;
  city:=jsonb_build_object('placeRef',point.id,'label',concat_ws(', ',point.name,
    case when point.parent_name is not null and lower(point.parent_name)<>lower(point.name) then point.parent_name end,
    coalesce(point.country_name,'Ethiopia')),'coordinate',jsonb_build_array(point.longitude,point.latitude));

  instructions:=nullif(trim(entry->>'instructions'),'');
  start_time:=entry->>'windowStart';end_time:=entry->>'windowEnd';
  if entry?'instructions' and (jsonb_typeof(entry->'instructions')<>'string' or instructions is null or char_length(instructions)>300
     or entry->>'instructions'~'[[:cntrl:]]')
    or (entry?'windowStart' or entry?'windowEnd') and (
      jsonb_typeof(entry->'windowStart') is distinct from 'string' or jsonb_typeof(entry->'windowEnd') is distinct from 'string'
      or start_time!~clock_format or end_time!~clock_format or start_time>=end_time)
  then raise exception 'INVALID_TRACKING_INPUT';end if;

  title:=null;lat:=null;lng:=null;category:=null;
  if entry?'savedStopId' then
   if entry?'pin' or jsonb_typeof(entry->'savedStopId')<>'string' then raise exception 'INVALID_TRACKING_INPUT';end if;
   select * into saved from loadgistic_tracking.saved_stops a
    where a.workspace_id=workspace and a.id=(entry->>'savedStopId')::uuid and a.place_ref=point.id for share;
   if not found then raise exception 'TRACKING_SAVED_STOP_NOT_FOUND';end if;
   title:=saved.label;lat:=saved.latitude;lng:=saved.longitude;
  elsif entry?'pin' then
   pin:=entry->'pin';
   if jsonb_typeof(pin)<>'object' or exists(select from jsonb_object_keys(pin) k where k not in('label','latitude','longitude','saveAs'))
     or jsonb_typeof(pin->'label') is distinct from 'string' or char_length(trim(pin->>'label')) not between 1 and 120
     or pin->>'label'~'[[:cntrl:]]' or jsonb_typeof(pin->'latitude') is distinct from 'number'
     or jsonb_typeof(pin->'longitude') is distinct from 'number'
     or pin?'saveAs' and (jsonb_typeof(pin->'saveAs')<>'string' or pin->>'saveAs' not in('PICKUP','CONSOLIDATION','DELIVERY','OTHER'))
   then raise exception 'INVALID_TRACKING_INPUT';end if;
   title:=trim(pin->>'label');category:=pin->>'saveAs';
   lat:=(pin->>'latitude')::double precision;lng:=(pin->>'longitude')::double precision;
  end if;
  if lat is not null then
   if lat not between -90 and 90 or lng not between -180 and 180 then raise exception 'INVALID_TRACKING_INPUT';end if;
   if not st_dwithin(st_setsrid(st_makepoint(lng,lat),4326)::geography,
                     st_setsrid(st_makepoint(point.longitude,point.latitude),4326)::geography,50000)
   then raise exception 'INVALID_TRACKING_INPUT';end if;
  end if;

  -- A return journey may end at its origin. Adjacent stops require different
  -- places or two distinct precise pins, even if labels or saved IDs differ.
  stop:=jsonb_build_object('placeRef',point.id,'placeLabel',city->>'label','label',title,
   'latitude',lat,'longitude',lng,'instructions',instructions,'windowStart',start_time,'windowEnd',end_time);
  if previous is not null and (
    previous->>'placeRef'=point.id and (lat is null or previous->>'latitude' is null)
    or lat=(previous->>'latitude')::double precision and lng=(previous->>'longitude')::double precision)
  then raise exception 'ROUTE_LOCATIONS_MUST_DIFFER';end if;
  if category is not null then
   insert into loadgistic_tracking.saved_stops(workspace_id,place_ref,label,latitude,longitude,save_as)
    values(workspace,point.id,title,lat,lng,category)
    on conflict(workspace_id,place_ref,label,latitude,longitude,save_as) do nothing;
   if found and (select count(*) from loadgistic_tracking.saved_stops a where a.workspace_id=workspace)>100
   then raise exception 'TRACKING_SAVED_STOP_LIMIT';end if;
  end if;
  has_details:=has_details or lat is not null or instructions is not null or start_time is not null;
  previous:=stop;cities:=cities||jsonb_build_array(city);stops:=stops||jsonb_build_array(stop);
 end loop;
 return jsonb_build_object('route',cities,'stops',case when has_details then stops else '[]'::jsonb end);
end $$;

-- One transactional creation path for both clients. Always recheck authority
-- before receipt lookup. On retry, do not resolve deleted saved pins or
-- propose a second copy of a continuity agreement.
create function loadgistic_tracking.create_session(actor_user_id uuid,command jsonb,with_terms boolean)
returns jsonb language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare
 workspace uuid; pickup date;delivery date;s public.tracking_sessions%rowtype; resolved jsonb;
 request_key uuid; fingerprint bytea; receipt loadgistic_tracking.stop_snapshots%rowtype;
begin
 if jsonb_typeof(command) is distinct from 'object' or command?'continuityTerms' is distinct from with_terms
  or exists(select from jsonb_object_keys(command) k where k not in
   ('workspaceId','route','cargoDescription','pickupDate','deliveryDate','brokerReference','clientRequestId','continuityTerms'))
 then raise exception 'INVALID_TRACKING_INPUT';end if;
 workspace:=(command->>'workspaceId')::uuid;
 perform 1 from public.business_workspaces w where w.id=workspace for share;
 perform 1 from public.business_workspace_members m where m.workspace_id=workspace and m.user_id=actor_user_id for share;
 perform 1 from public.profiles p where p.id=actor_user_id for share;
 perform 1 from auth.users u where u.id=actor_user_id for share;
 if public.business_workspace_permission(actor_user_id,workspace,'TRACKING') is distinct from true
   or public.business_workspace_permission(actor_user_id,workspace,'TEAM') is distinct from true
 then raise exception 'BUSINESS_FORBIDDEN';end if;
 perform public.require_content_policy(actor_user_id);

 if command?'clientRequestId' then
  if jsonb_typeof(command->'clientRequestId')<>'string'
    or command->>'clientRequestId'!~*'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  then raise exception 'INVALID_TRACKING_INPUT';end if;
  request_key:=(command->>'clientRequestId')::uuid;
  fingerprint:=sha256(convert_to((command-'clientRequestId')::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended(
   'tracking-create:'||workspace::text||':'||actor_user_id::text||':'||request_key::text,0));
  select * into receipt from loadgistic_tracking.stop_snapshots r
   where r.workspace_id=workspace and r.actor_id=actor_user_id and r.request_id=request_key;
  if found then
   if receipt.request_digest is distinct from fingerprint then raise exception 'TRACKING_REQUEST_CONFLICT';end if;
   if not exists(select from public.tracking_sessions existing where existing.id=receipt.session_id
     and existing.workspace_id=workspace and existing.created_by=actor_user_id)
   then raise exception 'TRACKING_SESSION_NOT_FOUND';end if;
   if with_terms then return public.tracking_session_terms_detail(actor_user_id,receipt.session_id);end if;
   return public.tracking_session_detail(actor_user_id,receipt.session_id);
  end if;
 end if;
 if jsonb_typeof(command->'cargoDescription') is distinct from 'string'
  or length(trim(command->>'cargoDescription')) not between 3 and 500 then raise exception 'INVALID_CARGO_SUMMARY';end if;
 pickup:=nullif(command->>'pickupDate','')::date;delivery:=nullif(command->>'deliveryDate','')::date;
 if delivery is null or pickup is not null and delivery<pickup then raise exception 'INVALID_DELIVERY_DATE';end if;
 if command?'brokerReference' and (jsonb_typeof(command->'brokerReference')<>'string'
    or char_length(trim(command->>'brokerReference'))>80 or command->>'brokerReference' ~ '[[:cntrl:]]')
 then raise exception 'INVALID_TRACKING_INPUT';end if;
 resolved:=loadgistic_tracking.resolve_stops(workspace,command->'route');
 insert into public.tracking_sessions(workspace_id,created_by,origin_kind,route,cargo_summary,pickup_date,delivery_date,broker_reference)
 values(workspace,actor_user_id,'BROKER_REQUEST',resolved->'route',trim(command->>'cargoDescription'),
  pickup,delivery,nullif(trim(command->>'brokerReference'),'')) returning * into s;
 if request_key is not null or resolved->'stops'<>'[]'::jsonb then
  insert into loadgistic_tracking.stop_snapshots(session_id,workspace_id,actor_id,request_id,request_digest,stops)
   values(s.id,workspace,actor_user_id,request_key,fingerprint,resolved->'stops');
 end if;
 insert into public.business_workspace_audit(workspace_id,actor_user_id,action,subject_id)
  values(workspace,actor_user_id,'TRACKING_SESSION_CREATED',s.id);
 if with_terms then
  return public.manage_tracking_continuity_terms(actor_user_id,s.id,
   jsonb_build_object('action','PROPOSE_TERMS','revision',s.revision,'continuityTerms',command->'continuityTerms'));
 end if;
 return public.tracking_session_detail(actor_user_id,s.id);
exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range
 then raise exception 'INVALID_TRACKING_INPUT';
end $$;

create or replace function public.create_tracking_session(actor_user_id uuid,command jsonb) returns jsonb
language sql security definer set search_path=pg_catalog,pg_temp as $$
 select loadgistic_tracking.create_session(actor_user_id,command,false);
$$;
create or replace function public.create_tracking_session_with_terms(actor_user_id uuid,command jsonb) returns jsonb
language sql security definer set search_path=pg_catalog,pg_temp as $$
 select loadgistic_tracking.create_session(actor_user_id,command,true);
$$;

-- The old shipment builders are also used by transporters starting their own
-- shipment. Keep their distinct-city validation. Only the locked, authorized
-- acceptance path can supply an already validated dispatch session reference.
create function loadgistic_tracking.matches_dispatch(actor uuid, command jsonb)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select exists(select from public.tracking_sessions s
  where s.id=(command->>'validated_session_id')::uuid and s.origin_kind='BROKER_REQUEST'
    and s.state='PENDING_PROVIDER' and s.requested_vehicle_id=(command->>'vehicle_id')::uuid
    and s.route->0->>'placeRef'=command->>'origin_place_ref'
    and s.route->(-1)->>'placeRef'=command->>'destination_place_ref'
    and (case when jsonb_array_length(s.route)=3 then s.route->1->>'placeRef' end)
        is not distinct from command->>'passing_place_ref'
    and public.tracking_request_eligible(actor,s));
$$;

do $migration$
declare item record; definition text;
begin
 if strpos(pg_get_functiondef('public.start_tracking_without_partner(uuid,jsonb)'::regprocedure),
    'from jsonb_object_keys(command) k where k not in')=0
    or strpos(pg_get_functiondef('public.start_tracking_without_partner(uuid,jsonb)'::regprocedure),'validated_session_id')<>0
 then raise exception 'TRACKING_STOP_ACCEPTANCE_SOURCE_CHANGED';end if;
 for item in select * from (values
  ('public.accept_tracking_request_pre306(uuid,uuid,bigint,jsonb)',
   $old$created:=public.create_tracking_session_shipment(actor_user_id,native_command);$old$,
   $new$created:=public.create_tracking_session_shipment(actor_user_id,native_command||jsonb_build_object('validated_session_id',s.id));$new$),
  ('public.create_tracking_session_shipment(uuid,jsonb)',
   $old$if city.id=origin_city.id or city.id=destination_city.id or origin_city.id=destination_city.id then$old$,
   $new$if (city.id=origin_city.id or city.id=destination_city.id or origin_city.id=destination_city.id)
    and not loadgistic_tracking.matches_dispatch(actor_user_id,command) then$new$),
  ('public.create_tracking_session_base_no_email(uuid,jsonb)',
   $old$if origin_place.id=destination_place.id then$old$,
   $new$if origin_place.id=destination_place.id
    and not loadgistic_tracking.matches_dispatch(actor_user_id,command) then$new$)
 ) change(signature,anchor,replacement) loop
  definition:=pg_get_functiondef(item.signature::regprocedure);
  if length(definition)-length(replace(definition,item.anchor,''))<>length(item.anchor)
    or has_function_privilege('service_role',item.signature,'EXECUTE')
  then raise exception 'TRACKING_STOP_ACCEPTANCE_SOURCE_CHANGED';end if;
  execute replace(definition,item.anchor,item.replacement);
 end loop;
end $migration$;

-- Never authorize customer links, account-level shipment shares or observers
-- here. The team must specify the workspace actually attached to this session.
create function public.tracking_session_stops(actor_user_id uuid,target_session_id uuid,target_workspace_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare s public.tracking_sessions%rowtype;
begin
 select * into s from public.tracking_sessions where id=target_session_id;
 if not found then raise exception 'TRACKING_SESSION_NOT_FOUND';end if;
 if target_workspace_id is not null then
  if s.workspace_id is distinct from target_workspace_id
    or public.business_workspace_permission(actor_user_id,target_workspace_id,'TRACKING') is not true
    or public.tracking229_can_read(actor_user_id,s) is not true
  then raise exception 'TRACKING_SESSION_NOT_FOUND';end if;
 else
  if s.state<>'CONNECTED' or s.shipment_id is null
   or public.provider_tracking_actor_owns_shipment(actor_user_id,s.shipment_id) is not true
  then raise exception 'TRACKING_SESSION_NOT_FOUND';end if;
  if not exists(select from public.provider_shipments p where p.id=s.shipment_id
    and p.operational_status not in('COMPLETED','CANCELLED')) then return '[]';end if;
 end if;
 return coalesce((select r.stops from loadgistic_tracking.stop_snapshots r
  where r.session_id=s.id and r.workspace_id=s.workspace_id),'[]'::jsonb);
end $$;

create function public.tracking_shipment_stops(actor_user_id uuid,target_shipment_id uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare session_key uuid;
begin
 if public.provider_tracking_actor_owns_shipment(actor_user_id,target_shipment_id) is not true
 then raise exception 'TRACKING_SESSION_NOT_FOUND';end if;
 select s.id into session_key from public.tracking_sessions s
  where s.shipment_id=target_shipment_id and s.state='CONNECTED';
 if not found then return '[]';end if;
 return public.tracking_session_stops(actor_user_id,session_key,null);
end $$;

create function public.tracking_saved_stops(actor_user_id uuid,target_workspace_id uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
begin
 if public.business_workspace_permission(actor_user_id,target_workspace_id,'TRACKING') is not true
  or public.business_workspace_permission(actor_user_id,target_workspace_id,'TEAM') is not true
 then raise exception 'BUSINESS_FORBIDDEN';end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
  'id',a.id,'placeRef',a.place_ref,'placeLabel',concat_ws(', ',c.name,
   case when c.parent_name is not null and lower(c.parent_name)<>lower(c.name) then c.parent_name end,
   coalesce(c.country_name,'Ethiopia')),'label',a.label,'latitude',a.latitude,'longitude',a.longitude,'saveAs',a.save_as)
  order by lower(a.label),a.id)
  from loadgistic_tracking.saved_stops a join public.place_catalog c on a.place_ref=c.id
  where a.workspace_id=target_workspace_id),'[]'::jsonb);
end $$;

create function public.remove_tracking_saved_stop(actor_user_id uuid,target_workspace_id uuid,target_stop_id uuid)
returns boolean language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 perform 1 from public.business_workspaces w where w.id=target_workspace_id for share;
 perform 1 from public.business_workspace_members m where m.workspace_id=target_workspace_id and m.user_id=actor_user_id for share;
 if public.business_workspace_permission(actor_user_id,target_workspace_id,'TRACKING') is not true
  or public.business_workspace_permission(actor_user_id,target_workspace_id,'TEAM') is not true
 then raise exception 'BUSINESS_FORBIDDEN';end if;
 perform public.require_content_policy(actor_user_id);
 delete from loadgistic_tracking.saved_stops a where a.workspace_id=target_workspace_id and a.id=target_stop_id;
 if not found then raise exception 'TRACKING_SAVED_STOP_NOT_FOUND';end if;
 return true;
end $$;

revoke all on function loadgistic_tracking.resolve_stops(uuid,jsonb),loadgistic_tracking.create_session(uuid,jsonb,boolean),
 loadgistic_tracking.matches_dispatch(uuid,jsonb)
 from public,anon,authenticated,service_role;
revoke all on function public.tracking_session_stops(uuid,uuid,uuid), public.tracking_shipment_stops(uuid,uuid),
 public.tracking_saved_stops(uuid,uuid), public.remove_tracking_saved_stop(uuid,uuid,uuid)
 from public,anon,authenticated;
grant execute on function public.tracking_session_stops(uuid,uuid,uuid), public.tracking_shipment_stops(uuid,uuid),
 public.tracking_saved_stops(uuid,uuid), public.remove_tracking_saved_stop(uuid,uuid,uuid)
 to service_role;
notify pgrst,'reload schema';
commit;
