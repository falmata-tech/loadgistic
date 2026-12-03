-- FEAT-CSP-001. Photo evidence belongs to a route instance and its assigned driver.
begin;
set local lock_timeout='5s';

create function public.cargo_photo_vehicle_routes(vehicle uuid)
returns table(route_id uuid,points jsonb,starts timestamptz,is_current boolean,route_order bigint)
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 with latest as (select c.* from public.capacities c where c.vehicle_id=vehicle order by c.updated_at desc,c.id desc limit 1),
 on_duty as (select c.* from latest c where c.route_instance_id is not null
   and coalesce(c.market_status,c.status::text) in ('EMPTY','PARTIAL','FULL')
   and c.updated_at>=public.provider_capacity_pair_started_at(vehicle)
   and public.capacity_active_driver_id(vehicle) is not null
   and public.usable_planned_route(c.availability_geometry,c.current_route_points_json))
 select c.route_instance_id,c.current_route_points_json,c.journey_start_at,true,0::bigint from on_duty c
 union all
 select (leg->>'route_id')::uuid,leg->'route_points',(leg->>'starts')::timestamptz,false,n
 from on_duty c cross join lateral jsonb_array_elements(public.vehicle_visible_trip_legs(c.vehicle_id)) with ordinality legs(leg,n)
 where leg->>'route_id' is not null and public.usable_planned_route('ROUTE',leg->'route_points')
$$;
create or replace function public.active_vehicle_route(vehicle uuid,route uuid)
returns boolean language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select exists(select 1 from public.cargo_photo_vehicle_routes(vehicle) where route_id=route)
$$;

-- The same eligibility used for fleet capacity includes an owner assigned to drive their own truck.
create or replace function public.cargo_photo_driver_assignment(actor_user_id uuid,target_vehicle_id uuid)
returns uuid language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select a.id from public.driver_vehicle_assignments a where a.active and a.vehicle_id=target_vehicle_id
 and a.driver_user_id=actor_user_id and actor_user_id=public.capacity_active_driver_id(target_vehicle_id)
$$;

alter table public.cargo_space_photo_requests drop constraint cargo_space_photo_requests_status_check;
alter table public.cargo_space_photo_requests add constraint cargo_space_photo_requests_status_check
 check(status in ('PENDING','FULFILLED','CANCELLED'));

create function public.retire_unlisted_route_photos() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare vehicle uuid;
begin
 if tg_table_name='vehicle_trip_plans' then
  select a.vehicle_id into vehicle from public.driver_vehicle_assignments a where a.id=coalesce(new.assignment_id,old.assignment_id);
 else vehicle:=coalesce(new.vehicle_id,old.vehicle_id);end if;
 if vehicle is null then return null;end if;
 -- Order retirement against in-flight requests and photo activations, even when a route was promoted in this transaction.
 perform 1 from public.vehicles v where v.id=vehicle for update;
 update public.cargo_space_photos p set state='DELETING',removed_at=clock_timestamp(),cleanup_after=clock_timestamp()
 where p.vehicle_id=vehicle and p.state in ('PENDING','ACTIVE') and p.route_id is not null
 and not public.active_vehicle_route(vehicle,p.route_id);
 update public.cargo_space_photo_requests r set status='CANCELLED'
 where r.vehicle_id=vehicle and r.status='PENDING' and r.route_id is not null
 and not public.active_vehicle_route(vehicle,r.route_id);
 return null;
end $$;
create constraint trigger retire_route_photos_after_plan after insert or update or delete on public.vehicle_trip_plans
 deferrable initially deferred for each row execute function public.retire_unlisted_route_photos();
create constraint trigger retire_route_photos_after_capacity after insert or update of route_instance_id,market_status,status,current_route_points_json,availability_geometry or delete on public.capacities
 deferrable initially deferred for each row execute function public.retire_unlisted_route_photos();

do $changes$
declare p regprocedure; d text; old text; replacement text;
begin
 for p in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in
 ('cargo_photo_provider_state','cargo_photo_business_summary','cargo_photo_provider_file','cargo_photo_business_file','cargo_photo_private_filter_matches') loop
  d:=pg_get_functiondef(p);
  -- Existing current assignment, active account, grant, review and owner checks are retained.
  old:='d.role::text=''DRIVER''';
  if strpos(d,old)=0 then raise exception 'PHOTO_DRIVER_CHECK_DRIFT %',p;end if;
  replacement:='d.id=public.capacity_active_driver_id('||case when p='public.cargo_photo_provider_file(uuid,uuid)'::regprocedure then 'saved.vehicle_id' else 'p.vehicle_id' end||')';
  d:=replace(d,old,replacement);
  if p='public.cargo_photo_provider_file(uuid,uuid)'::regprocedure then
   d:=replace(d,'if not found or not exists','if not found or (saved.route_id is not null and not public.active_vehicle_route(saved.vehicle_id,saved.route_id)) or not exists');
  elsif p='public.cargo_photo_provider_state(uuid,uuid)'::regprocedure then
   d:=replace(d,'return jsonb_build_object(''photo''', $routes$return jsonb_build_object('routes',coalesce((
    select jsonb_agg(jsonb_build_object('id',r.route_id,'label',(select string_agg(stop->>'label',' → ' order by n)
      from jsonb_array_elements(r.points) with ordinality s(stop,n)),'current',r.is_current,'starts',r.starts,'pending',exists(
      select 1 from public.cargo_space_photo_requests q where q.vehicle_id=target_vehicle_id and q.route_id=r.route_id
       and q.status='PENDING' and public.cargo_photo_workspace_granted(q.workspace_id,q.vehicle_id))) order by r.route_order)
    from public.cargo_photo_vehicle_routes(target_vehicle_id) r),'[]'::jsonb),'photo'$routes$);
  elsif p='public.cargo_photo_private_filter_matches(uuid,uuid,uuid,jsonb)'::regprocedure then
   d:=replace(d,'and coalesce(driver.active,true)','and (p.route_id is null or public.active_vehicle_route(p.vehicle_id,p.route_id))
   and coalesce(driver.active,true)');
  end if;
  execute d;
 end loop;
 d:=pg_get_functiondef('public.cargo_photo_activate(uuid,uuid)'::regprocedure);
 d:=replace(d,'select * into saved from public.cargo_space_photos where id=target_photo_id for update;',
  'perform 1 from public.vehicles v where v.id=(select p.vehicle_id from public.cargo_space_photos p where p.id=target_photo_id) for update;
  select * into saved from public.cargo_space_photos where id=target_photo_id for update;');
 old:='if not found then raise exception ''CARGO_PHOTO_FORBIDDEN'';end if;';
 if strpos(d,old)=0 then raise exception 'PHOTO_ACTIVATION_DRIFT';end if;
 execute replace(d,old,'if not found or (saved.route_id is not null and not public.active_vehicle_route(saved.vehicle_id,saved.route_id)) then raise exception ''CARGO_PHOTO_FORBIDDEN'';end if;');

 d:=pg_get_functiondef('public.cargo_photo_request(uuid,uuid,uuid,uuid,uuid)'::regprocedure);
 d:=replace(d,'if not found or not public.cargo_photo_workspace_can_view','if not found or (target_route_id is not null and not public.active_vehicle_route(target_vehicle_id,target_route_id)) or not public.cargo_photo_workspace_can_view');
 old:='and vehicle_id=target_vehicle_id and created_at>clock_timestamp()-interval ''6 hours'')';
 if strpos(d,old)=0 then raise exception 'PHOTO_REQUEST_COOLDOWN_DRIFT';end if;
 -- Each route has its own six-hour cooldown, with a separate limit on total contact for this vehicle/workspace.
 execute replace(d,old,'and vehicle_id=target_vehicle_id and route_id is not distinct from target_route_id and created_at>clock_timestamp()-interval ''6 hours'')
  or (select count(*)>=3 from public.cargo_space_photo_requests where workspace_id=target_workspace_id and vehicle_id=target_vehicle_id and created_at>clock_timestamp()-interval ''6 hours'')');
end $changes$;

-- A route can disappear while the private Storage write is still in flight. The upload port has a 30-second write timeout.
create function public.cargo_photo_finish_pending_write() returns trigger
language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
 new.cleanup_after:=greatest(new.cleanup_after,old.created_at+interval '2 minutes');
 return new;
end $$;
create trigger cargo_photo_finish_pending_write before update of state on public.cargo_space_photos
 for each row when(old.state='PENDING' and new.state='DELETING') execute function public.cargo_photo_finish_pending_write();
revoke all on function public.cargo_photo_finish_pending_write() from public,anon,authenticated,service_role;

create or replace function public.cargo_photo_discard_pending(actor_user_id uuid,target_photo_id uuid)
returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare saved public.cargo_space_photos%rowtype;
begin
 select * into saved from public.cargo_space_photos where id=target_photo_id for update;
 if not found or saved.uploaded_by<>actor_user_id or saved.state='ACTIVE' then return null;end if;
 if saved.state='PENDING' then
  update public.cargo_space_photos set state='DELETING',removed_at=clock_timestamp(),cleanup_after=clock_timestamp() where id=saved.id;
 end if;
 -- A late successful Storage write can safely be removed after this reservation was retired by another transaction.
 return saved.storage_path;
end $$;

-- Backfill retirement for photos written on an earlier schema and preserve the six-hour throttle on each route.
do $retirement$
declare d text; anchor text;
begin
 d:=pg_get_functiondef('public.cargo_photo_assignment_invalidate()'::regprocedure);
 anchor:='update public.cargo_space_photos p set state=';
 if strpos(d,anchor)=0 then raise exception 'PHOTO_ASSIGNMENT_RETIREMENT_DRIFT';end if;
 execute replace(d,anchor,'if old.active then
  update public.cargo_space_photo_requests r set status=''CANCELLED''
   where r.vehicle_id=old.vehicle_id and r.route_id is not null and r.status=''PENDING'';
 end if;
 '||anchor);
 d:=pg_get_functiondef('public.cargo_photo_reserve_route(uuid,uuid,text,text,timestamptz,integer,uuid)'::regprocedure);
 anchor:='if not public.active_vehicle_route(target_vehicle_id,target_route_id)';
 if strpos(d,anchor)=0 then raise exception 'PHOTO_ROUTE_RESERVE_DRIFT';end if;
 execute replace(d,anchor,'perform 1 from public.vehicles where id=target_vehicle_id for update;
 '||anchor);
end $retirement$;
update public.cargo_space_photos p set state='DELETING',removed_at=clock_timestamp(),cleanup_after=clock_timestamp()
 where p.state in ('ACTIVE','PENDING') and p.route_id is not null and not public.active_vehicle_route(p.vehicle_id,p.route_id);
update public.cargo_space_photo_requests r set status='CANCELLED'
 where r.status='PENDING' and r.route_id is not null and not public.active_vehicle_route(r.vehicle_id,r.route_id);

-- Return only matching route IDs with a current photo of the requested age. A legacy truck photo has no route.
create function public.cargo_photo_matching_routes(actor_user_id uuid,workspace uuid,item jsonb,query jsonb)
returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(jsonb_agg(route order by n),'[]'::jsonb)
 from jsonb_array_elements_text(public.private_route_space_matches(item,query-'photo_present'-'photo_max_age_hours'-'q'))
 with ordinality matches(route,n)
 where public.cargo_photo_workspace_can_view(actor_user_id,workspace,(item->>'vehicle_id')::uuid)
 and exists(select 1 from public.cargo_space_photos p join public.driver_vehicle_assignments a on a.id=p.assignment_id
   and a.vehicle_id=p.vehicle_id and a.active and a.assigned_at=p.assignment_assigned_at and a.driver_user_id=p.uploaded_by
   where p.vehicle_id=(item->>'vehicle_id')::uuid and p.state='ACTIVE'
   and p.route_id=case when route='current' then (item->>'current_route_id')::uuid else route::uuid end
   and public.cargo_photo_driver_assignment(p.uploaded_by,p.vehicle_id)=p.assignment_id
   and (query->>'photo_max_age_hours' is null or p.received_at>=now()-make_interval(hours=>(query->>'photo_max_age_hours')::integer)))
$$;

do $filter$
declare d text:=pg_get_functiondef('public.business_capacity_rows(uuid,uuid,timestamptz,uuid,integer,jsonb)'::regprocedure);
begin
 if strpos(d,'from authorized_projection where')=0 or strpos(d,'then public.cargo_photo_private_filter_matches')=0 then raise exception 'PHOTO_FILTER_ROUTE_DRIFT';end if;
 d:=replace(d,'from authorized_projection where',$lateral$from authorized_projection cross join lateral (
  select case when (coalesce((query->>'photo_present')::boolean,false) or query ? 'photo_max_age_hours') and
   (coalesce(query->>'route_scope','ANY') not in ('','ANY') or query ?| array['min_available_percent','depart_after','arrive_by']
    or nullif(query->>'status','') is not null or query->>'origin_lat' is not null or query->>'destination_lat' is not null
    or query->>'area_lat' is not null or nullif(query->>'load_type','') is not null or nullif(query->>'freshness','') is not null)
   then public.cargo_photo_matching_routes(actor_user_id,target_workspace_id,payload,query) end photo_routes) scoped where$lateral$);
 d:=replace(d,'select payload||case when query','select payload||case when scoped.photo_routes is not null then jsonb_build_object(''matched_routes'',scoped.photo_routes) when query');
 d:=replace(d,'and case when query ? ''photo_present''','and case when scoped.photo_routes is not null then jsonb_array_length(scoped.photo_routes)>0 when query ? ''photo_present''');
 execute d;
end $filter$;

revoke all on function public.cargo_photo_vehicle_routes(uuid),public.retire_unlisted_route_photos(),
 public.cargo_photo_matching_routes(uuid,uuid,jsonb,jsonb) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
