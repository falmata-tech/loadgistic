-- FEAT-CAP-001. Legacy truck photos retain their vehicle scope. A route photo
-- is readable only on its active assignment, under the existing vehicle grant.
begin;
alter table public.cargo_space_photos add column route_id uuid;
alter table public.cargo_space_photo_requests add column route_id uuid;
drop index public.cargo_space_photo_current;
create unique index cargo_space_photo_current on public.cargo_space_photos(vehicle_id,route_id) nulls not distinct where state='ACTIVE';
drop index public.cargo_space_photo_request_pending;
create unique index cargo_space_photo_request_pending on public.cargo_space_photo_requests(workspace_id,vehicle_id,route_id) nulls not distinct where status='PENDING';
create function public.active_vehicle_route(vehicle uuid,route uuid) returns boolean language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 with current_report as (select c.* from public.capacities c where c.vehicle_id=vehicle order by c.updated_at desc,c.id desc limit 1)
 select exists(select 1 from current_report c where coalesce(c.market_status,c.status::text) in('FULL','EMPTY','PARTIAL')
  and public.usable_planned_route(c.availability_geometry,c.current_route_points_json)
  and public.capacity_active_driver_id(vehicle) is not null and (c.route_instance_id=route or exists(
  select 1 from jsonb_array_elements(public.vehicle_visible_trip_legs(vehicle)) r where r->>'route_id'=route::text)))
$$;
create function public.cargo_photo_reserve_route(actor_user_id uuid,target_vehicle_id uuid,target_storage_path text,target_source text,
 target_camera_captured_at timestamptz,target_byte_size integer,target_route_id uuid) returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare photo uuid;
begin
 if not public.active_vehicle_route(target_vehicle_id,target_route_id) then raise exception 'CARGO_PHOTO_FORBIDDEN';end if;
 photo:=public.cargo_photo_reserve(actor_user_id,target_vehicle_id,target_storage_path,target_source,target_camera_captured_at,target_byte_size);
 update public.cargo_space_photos set route_id=target_route_id where id=photo;return photo;
end $$;
do $patch$
declare d text;p regprocedure;
begin
 d:=pg_get_functiondef('public.cargo_photo_activate(uuid,uuid)'::regprocedure);
 d:=replace(d,'where vehicle_id=saved.vehicle_id and state=''ACTIVE''','where vehicle_id=saved.vehicle_id and route_id is not distinct from saved.route_id and state=''ACTIVE''');
 d:=replace(d,'where vehicle_id=saved.vehicle_id and status=''PENDING''','where vehicle_id=saved.vehicle_id and route_id is not distinct from saved.route_id and status=''PENDING''');
 execute replace(d,'if saved.state=''ACTIVE''','if saved.route_id is not null and not public.active_vehicle_route(saved.vehicle_id,saved.route_id) then raise exception ''CARGO_PHOTO_FORBIDDEN'';end if;
 if saved.state=''ACTIVE''');
 for p in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in('cargo_photo_provider_state','cargo_photo_business_summary') loop
  d:=pg_get_functiondef(p);
  -- Preserve both the legacy signatures and their exact original access checks.
  execute replace(replace(d,'p.vehicle_id=target_vehicle_id and p.state','p.vehicle_id=target_vehicle_id and p.route_id is null and p.state'),'r.vehicle_id=target_vehicle_id','r.vehicle_id=target_vehicle_id and r.route_id is null');
  d:=replace(d,'target_vehicle_id uuid)','target_vehicle_id uuid, target_route_id uuid)');
  d:=replace(d,'return jsonb_build_object(''photo''','if not public.active_vehicle_route(target_vehicle_id,target_route_id) then raise exception ''CARGO_PHOTO_FORBIDDEN'';end if;
 return jsonb_build_object(''photo''');
  execute replace(replace(d,'p.vehicle_id=target_vehicle_id and p.state','p.vehicle_id=target_vehicle_id and p.route_id=target_route_id and p.state'),'r.vehicle_id=target_vehicle_id','r.vehicle_id=target_vehicle_id and r.route_id=target_route_id');
 end loop;
 for p in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in('cargo_photo_business_file','cargo_photo_provider_file') loop
  d:=pg_get_functiondef(p);
  execute replace(d,'p.id=target_photo_id and p.state','p.id=target_photo_id and (p.route_id is null or public.active_vehicle_route(p.vehicle_id,p.route_id)) and p.state');
 end loop;
 d:=pg_get_functiondef('public.cargo_photo_request(uuid,uuid,uuid,uuid)'::regprocedure);
 d:=replace(d,'target_idempotency_key uuid)','target_idempotency_key uuid, target_route_id uuid)');
 d:=replace(d,'if target_idempotency_key is null','if target_route_id is not null and not public.active_vehicle_route(target_vehicle_id,target_route_id) then raise exception ''CARGO_PHOTO_FORBIDDEN'';end if;
 if target_idempotency_key is null');
 d:=replace(d,'if saved.vehicle_id<>target_vehicle_id','if saved.route_id is distinct from target_route_id or saved.vehicle_id<>target_vehicle_id');
 d:=replace(d,'and vehicle_id=target_vehicle_id and status','and vehicle_id=target_vehicle_id and route_id is not distinct from target_route_id and status');
 d:=replace(d,'vehicle_id,requested_by,idempotency_key)','vehicle_id,requested_by,idempotency_key,route_id)');
 execute replace(d,'actor_user_id,target_idempotency_key) returning','actor_user_id,target_idempotency_key,target_route_id) returning');
end $patch$;
create or replace function public.cargo_photo_request(actor_user_id uuid,target_workspace_id uuid,target_vehicle_id uuid,target_idempotency_key uuid)
 returns jsonb language sql security definer set search_path=pg_catalog,public,pg_temp as $$select public.cargo_photo_request($1,$2,$3,$4,null)$$;
revoke all on function public.active_vehicle_route(uuid,uuid),public.cargo_photo_reserve_route(uuid,uuid,text,text,timestamptz,integer,uuid),
 public.cargo_photo_business_summary(uuid,uuid,uuid,uuid),public.cargo_photo_provider_state(uuid,uuid,uuid),public.cargo_photo_request(uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.cargo_photo_reserve_route(uuid,uuid,text,text,timestamptz,integer,uuid),
 public.cargo_photo_business_summary(uuid,uuid,uuid,uuid),public.cargo_photo_provider_state(uuid,uuid,uuid),public.cargo_photo_request(uuid,uuid,uuid,uuid,uuid) to service_role;
notify pgrst,'reload schema';
commit;
