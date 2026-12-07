-- FEAT-CSP-001. Capacity photo operations use the live current route only.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030338);

create or replace function public.cargo_photo_vehicle_routes(vehicle uuid)
returns table(route_id uuid,points jsonb,starts timestamptz,is_current boolean,route_order bigint)
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 with latest as (
  select c.* from public.capacities c where c.vehicle_id=vehicle order by c.updated_at desc,c.id desc limit 1
 )
 select c.route_instance_id,c.current_route_points_json,c.journey_start_at,true,0::bigint from latest c
 where c.route_instance_id is not null
   and coalesce(c.market_status,c.status::text) in ('EMPTY','PARTIAL','FULL')
   and c.updated_at>=public.provider_capacity_pair_started_at(vehicle)
   and public.capacity_active_driver_id(vehicle) is not null
   and public.usable_planned_route(c.availability_geometry,c.current_route_points_json)
$$;

create function public.cargo_photo_current_route(vehicle uuid)
returns uuid language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select r.route_id from public.cargo_photo_vehicle_routes(vehicle) r
$$;

create function public.cargo_photo_current_route_summary(vehicle uuid,current_route uuid)
returns jsonb language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_build_object('id',r.route_id,'label',(
  select string_agg(stop->>'label',' → ' order by n)
  from jsonb_array_elements(r.points) with ordinality s(stop,n)
 ),'starts',r.starts)
 from public.cargo_photo_vehicle_routes(vehicle) r where r.route_id=current_route
$$;

revoke all on function public.cargo_photo_current_route(uuid),public.cargo_photo_current_route_summary(uuid,uuid)
 from public,anon,authenticated,service_role;

-- Preserve existing files and fulfilled references without allowing an old
-- planned/general photo to become a current-route photo when plans change.
alter table public.cargo_space_photos
 drop constraint cargo_space_photos_state_check,
 drop constraint cargo_space_photos_check,
 add constraint cargo_space_photos_state_check check(state in ('PENDING','ACTIVE','HISTORICAL','DELETING','DELETED')),
 add constraint cargo_space_photos_check check(
  (state in ('ACTIVE','HISTORICAL'))=(received_at is not null and removed_at is null)
 );

update public.cargo_space_photos p set state='HISTORICAL'
 where p.state='ACTIVE' and (p.route_id is null or not public.active_vehicle_route(p.vehicle_id,p.route_id));
update public.cargo_space_photos p set state='DELETING',removed_at=clock_timestamp(),cleanup_after=clock_timestamp()
 where p.state='PENDING' and (p.route_id is null or not public.active_vehicle_route(p.vehicle_id,p.route_id));
update public.cargo_space_photo_requests r set status='CANCELLED'
 where r.status='PENDING' and (r.route_id is null or not public.active_vehicle_route(r.vehicle_id,r.route_id));

create or replace function public.cargo_photo_provider_state(actor_user_id uuid,target_vehicle_id uuid,target_route_id uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare current_route uuid;route_summary jsonb;requests jsonb;
begin
 if not public.cargo_photo_owner_controls_vehicle(actor_user_id,target_vehicle_id)
  and public.cargo_photo_driver_assignment(actor_user_id,target_vehicle_id) is null
 then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;
 current_route:=public.cargo_photo_current_route(target_vehicle_id);
 if target_route_id is not null and target_route_id is distinct from current_route
 then raise exception 'CARGO_PHOTO_ROUTE_CHANGED';end if;
 route_summary:=public.cargo_photo_current_route_summary(target_vehicle_id,current_route);
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'workspaceId',r.workspace_id,
  'requestedAt',r.created_at) order by r.created_at desc),'[]'::jsonb) into requests
 from public.cargo_space_photo_requests r
 where r.vehicle_id=target_vehicle_id and r.route_id=current_route and r.status='PENDING'
  and public.cargo_photo_workspace_granted(r.workspace_id,r.vehicle_id);
 return jsonb_build_object('currentRoute',route_summary,
  'routes',case when route_summary is null then '[]'::jsonb else jsonb_build_array(
   route_summary||jsonb_build_object('current',true,'pending',jsonb_array_length(requests)>0)) end,
  'requests',requests,'photo',(
   select jsonb_build_object('id',p.id,'vehicleId',p.vehicle_id,'receivedAt',p.received_at,
    'cameraCapturedAt',p.camera_captured_at,'source',p.source,'captureVerification',p.capture_verification)
   from public.cargo_space_photos p join public.driver_vehicle_assignments a on a.id=p.assignment_id and a.active
    and a.vehicle_id=p.vehicle_id and a.driver_user_id=p.uploaded_by and a.assigned_at=p.assignment_assigned_at
   where p.vehicle_id=target_vehicle_id and p.route_id=current_route and p.state='ACTIVE'
    and public.cargo_photo_driver_assignment(p.uploaded_by,p.vehicle_id)=a.id
  ));
end $$;

create or replace function public.cargo_photo_provider_state(actor_user_id uuid,target_vehicle_id uuid)
returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select public.cargo_photo_provider_state($1,$2,null)
$$;

create or replace function public.cargo_photo_business_summary(actor_user_id uuid,target_workspace_id uuid,
 target_vehicle_id uuid,target_route_id uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare current_route uuid;
begin
 if not public.cargo_photo_workspace_can_view(actor_user_id,target_workspace_id,target_vehicle_id)
 then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;
 current_route:=public.cargo_photo_current_route(target_vehicle_id);
 if target_route_id is not null and target_route_id is distinct from current_route
 then raise exception 'CARGO_PHOTO_ROUTE_CHANGED';end if;
 return jsonb_build_object('currentRoute',public.cargo_photo_current_route_summary(target_vehicle_id,current_route),
  'photo',(
   select jsonb_build_object('id',p.id,'vehicleId',p.vehicle_id,'receivedAt',p.received_at,
    'cameraCapturedAt',p.camera_captured_at,'source',p.source,'captureVerification',p.capture_verification)
   from public.cargo_space_photos p join public.driver_vehicle_assignments a on a.id=p.assignment_id and a.active
    and a.vehicle_id=p.vehicle_id and a.driver_user_id=p.uploaded_by and a.assigned_at=p.assignment_assigned_at
   where p.vehicle_id=target_vehicle_id and p.route_id=current_route and p.state='ACTIVE'
    and public.cargo_photo_driver_assignment(p.uploaded_by,p.vehicle_id)=a.id
  ),'request',(
   select jsonb_build_object('id',r.id,'status',r.status,'requestedAt',r.created_at)
   from public.cargo_space_photo_requests r where r.workspace_id=target_workspace_id
    and r.vehicle_id=target_vehicle_id and r.route_id=current_route order by r.created_at desc limit 1
  ));
end $$;

create or replace function public.cargo_photo_business_summary(actor_user_id uuid,target_workspace_id uuid,target_vehicle_id uuid)
returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select public.cargo_photo_business_summary($1,$2,$3,null)
$$;

-- Preserve the existing request idempotency, limits, and the vehicle-first
-- lock in capture/activation. Omitted IDs resolve under that lock.
do $guards$
declare d text; a text; capture_stale text;
begin
 a:=$old$if not found or (target_route_id is not null and not public.active_vehicle_route(target_vehicle_id,target_route_id))
 then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;$old$;
 capture_stale:=$new$if not found then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;
 if target_route_id is not null and not public.active_vehicle_route(target_vehicle_id,target_route_id)
 then raise exception 'CARGO_PHOTO_ROUTE_CHANGED';end if;$new$;

 d:=pg_get_functiondef('public.cargo_photo_begin_capture(uuid,uuid,uuid)'::regprocedure);
 if strpos(d,a)=0 then raise exception 'CARGO_CAPTURE_BEGIN_DRIFT';end if;
 execute replace(d,a,capture_stale||$new$
 target_route_id:=coalesce(target_route_id,public.cargo_photo_current_route(target_vehicle_id));
 if target_route_id is null then raise exception 'CARGO_PHOTO_ROUTE_CHANGED';end if;$new$);

 d:=pg_get_functiondef('public.cargo_photo_reserve_capture(uuid,uuid,uuid,uuid,text,integer,jsonb)'::regprocedure);
 if strpos(d,a)=0 then raise exception 'CARGO_CAPTURE_RESERVE_DRIFT';end if;
 d:=replace(d,a,capture_stale);
 a:=$old$if capture.vehicle_id<>target_vehicle_id or capture.route_id is distinct from target_route_id$old$;
 if strpos(d,a)=0 then raise exception 'CARGO_CAPTURE_ROUTE_DRIFT';end if;
 d:=replace(d,a,$new$if capture.route_id is null or not public.active_vehicle_route(target_vehicle_id,capture.route_id)
   or (target_route_id is not null and capture.route_id is distinct from target_route_id)
 then raise exception 'CARGO_PHOTO_ROUTE_CHANGED';end if;
 if capture.vehicle_id<>target_vehicle_id$new$);
 a:=$old$if target_route_id is null then
  saved_id:=public.cargo_photo_reserve(actor_user_id,target_vehicle_id,target_storage_path,'CAMERA',null,target_byte_size);
 else
  saved_id:=public.cargo_photo_reserve_route(actor_user_id,target_vehicle_id,target_storage_path,'CAMERA',null,target_byte_size,target_route_id);
 end if;$old$;
 if strpos(d,a)=0 then raise exception 'CARGO_CAPTURE_MODE_DRIFT';end if;
 execute replace(d,a,$new$saved_id:=public.cargo_photo_reserve_route(actor_user_id,target_vehicle_id,
  target_storage_path,'CAMERA',null,target_byte_size,capture.route_id);$new$);

 d:=pg_get_functiondef('public.cargo_photo_activate(uuid,uuid)'::regprocedure);
 a:=$old$if saved.route_id is not null and not public.active_vehicle_route(saved.vehicle_id,saved.route_id) then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;$old$;
 if strpos(d,a)=0 then raise exception 'CARGO_ACTIVATE_ROUTE_DRIFT';end if;
 d:=replace(d,a,$new$if not public.active_vehicle_route(saved.vehicle_id,saved.route_id)
 then raise exception 'CARGO_PHOTO_ROUTE_CHANGED';end if;$new$);
 a:=$old$and created_at<=coalesce(saved.capture_started_at,saved.received_at);$old$;
 if strpos(d,a)=0 then raise exception 'CARGO_FULFILL_DRIFT';end if;
 execute replace(d,a,$new$and created_at<=coalesce(saved.capture_started_at,saved.received_at)
  and public.cargo_photo_workspace_granted(workspace_id,vehicle_id);$new$);

 d:=pg_get_functiondef('public.cargo_photo_request(uuid,uuid,uuid,uuid,uuid)'::regprocedure);
 a:=$old$if target_route_id is not null and not public.active_vehicle_route(target_vehicle_id,target_route_id) then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;$old$;
 if strpos(d,a)=0 then raise exception 'CARGO_REQUEST_ROUTE_DRIFT';end if;
 d:=replace(d,a,'');
 a:=$old$if not found or (target_route_id is not null and not public.active_vehicle_route(target_vehicle_id,target_route_id)) or not public.cargo_photo_workspace_can_view(actor_user_id,target_workspace_id,target_vehicle_id)
 then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;$old$;
 if strpos(d,a)=0 then raise exception 'CARGO_REQUEST_LOCK_DRIFT';end if;
 execute replace(d,a,$new$if not found or not public.cargo_photo_workspace_can_view(actor_user_id,target_workspace_id,target_vehicle_id)
 then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;
 if target_route_id is not null and not public.active_vehicle_route(target_vehicle_id,target_route_id)
 then raise exception 'CARGO_PHOTO_ROUTE_CHANGED';end if;
 target_route_id:=coalesce(target_route_id,public.cargo_photo_current_route(target_vehicle_id));
 if target_route_id is null then raise exception 'CARGO_PHOTO_ROUTE_CHANGED';end if;$new$);

 d:=pg_get_functiondef('public.cargo_photo_business_file(uuid,uuid,uuid)'::regprocedure);
 a:=$old$(p.route_id is null or public.active_vehicle_route(p.vehicle_id,p.route_id))$old$;
 if strpos(d,a)=0 then raise exception 'CARGO_BUSINESS_FILE_DRIFT';end if;
 execute replace(d,a,'public.active_vehicle_route(p.vehicle_id,p.route_id)');

 d:=pg_get_functiondef('public.cargo_photo_provider_file(uuid,uuid)'::regprocedure);
 a:=$old$(saved.route_id is not null and not public.active_vehicle_route(saved.vehicle_id,saved.route_id))$old$;
 if strpos(d,a)=0 then raise exception 'CARGO_PROVIDER_FILE_DRIFT';end if;
 execute replace(d,a,'not public.active_vehicle_route(saved.vehicle_id,saved.route_id)');

 d:=pg_get_functiondef('public.cargo_photo_mark_delete(uuid,uuid)'::regprocedure);
 a:=$old$if not found or not public.cargo_photo_owner_controls_vehicle(actor_user_id,saved.vehicle_id)$old$;
 if strpos(d,a)=0 then raise exception 'CARGO_DELETE_DRIFT';end if;
 execute replace(d,a,a||$new$
  or saved.state='HISTORICAL'
  or (saved.state in ('ACTIVE','PENDING') and not public.active_vehicle_route(saved.vehicle_id,saved.route_id))$new$);

 d:=pg_get_functiondef('public.cargo_photo_discard_pending(uuid,uuid)'::regprocedure);
 a:=$old$or saved.state='ACTIVE' then return null;end if;$old$;
 if strpos(d,a)=0 then raise exception 'CARGO_DISCARD_DRIFT';end if;
 execute replace(d,a,$new$or saved.state in ('ACTIVE','HISTORICAL') then return null;end if;$new$);

 d:=pg_get_functiondef('public.cargo_photo_private_filter_matches(uuid,uuid,uuid,jsonb)'::regprocedure);
 a:=$old$(p.route_id is null or public.active_vehicle_route(p.vehicle_id,p.route_id))$old$;
 if strpos(d,a)=0 then raise exception 'CARGO_FILTER_DRIFT';end if;
 execute replace(d,a,$new$public.active_vehicle_route(p.vehicle_id,p.route_id)
   and coalesce(query->>'route_scope','ANY') not in ('PREFERRED','PLANNED')$new$);
end $guards$;

create or replace function public.cargo_photo_matching_routes(actor_user_id uuid,workspace uuid,item jsonb,query jsonb)
returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select case when public.private_route_space_matches(item,query-'photo_present'-'photo_max_age_hours'-'q') ? 'current'
  and (item->>'current_route_id')::uuid=public.cargo_photo_current_route((item->>'vehicle_id')::uuid)
  and public.cargo_photo_private_filter_matches(actor_user_id,workspace,(item->>'vehicle_id')::uuid,query)
 then jsonb_build_array('current') else '[]'::jsonb end
$$;

notify pgrst,'reload schema';
commit;
