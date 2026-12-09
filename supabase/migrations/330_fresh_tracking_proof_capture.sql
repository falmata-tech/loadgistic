-- FEAT-TRK-001. Loading and unloading proof is bound to the assigned driver's camera session.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030330);

alter table public.provider_shipment_events add column proof_capture_verification text,
 add constraint provider_shipment_event_capture_check check (
  proof_capture_verification is null or (proof_capture_verification='CAMERA_ONLY'
   and event_type='STATUS' and status in ('LOADING','UNLOADING') and proof_storage_path is not null)
 );

-- Account erasure and any future proof replacement must discard this evidence with the old file.
create function public.clear_replaced_tracking_proof_capture() returns trigger
language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
 if new.proof_storage_path is distinct from old.proof_storage_path then
  new.proof_capture_verification:=null;
 end if;
 return new;
end $$;
create trigger clear_replaced_tracking_proof_capture before update of proof_storage_path
 on public.provider_shipment_events for each row execute function public.clear_replaced_tracking_proof_capture();

-- A driver may handle several shipments on one vehicle. Each shipment gets its own session.
create table public.tracking_proof_capture_challenges (
 shipment_id uuid not null references public.provider_shipments(id) on delete cascade,
 actor_id uuid not null references public.profiles(id) on delete cascade,
 id uuid not null unique default gen_random_uuid(),
 target_status text not null check(target_status in ('LOADING','UNLOADING')),
 from_status text not null,
 from_status_event_id uuid,
 shipment_location_reset_at timestamptz,
 assignment_id uuid not null references public.driver_vehicle_assignments(id) on delete cascade,
 assignment_assigned_at timestamptz not null,
 created_at timestamptz not null,
 expires_at timestamptz not null check(expires_at>created_at),
 primary key(shipment_id,actor_id)
);
create index tracking_proof_capture_expiry on public.tracking_proof_capture_challenges(expires_at);
create index tracking_proof_capture_actor on public.tracking_proof_capture_challenges(actor_id);
create index tracking_proof_capture_assignment on public.tracking_proof_capture_challenges(assignment_id);
alter table public.tracking_proof_capture_challenges enable row level security;
revoke all on public.tracking_proof_capture_challenges from public,anon,authenticated,service_role;

create function public.tracking_proof_capture_context(actor_user_id uuid,target_shipment_id uuid)
returns table(operational_status text,status_event_id uuid,location_reset_at timestamptz,
 assignment_id uuid,assignment_assigned_at timestamptz)
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare shipment public.provider_shipments%rowtype; assignment public.driver_vehicle_assignments%rowtype;
begin
 -- Use the status writer's shipment lock, and pin the assignment until this transaction completes.
 select p.* into shipment from public.provider_shipments p where p.id=target_shipment_id for update;
 if not found or public.provider_tracking_actor_owns_shipment(actor_user_id,target_shipment_id) is distinct from true then
  raise exception 'NOT_FOUND';
 end if;
 if shipment.assigned_driver_user_id is distinct from actor_user_id then
  raise exception 'TRACKING_PROOF_CAPTURE_FORBIDDEN';
 end if;
 select a.* into assignment from public.driver_vehicle_assignments a
 where a.active and a.vehicle_id=shipment.assigned_vehicle_id and a.driver_user_id=actor_user_id
  and public.capacity_active_driver_id(a.vehicle_id)=actor_user_id for share;
 if not found then raise exception 'TRACKING_PROOF_CAPTURE_FORBIDDEN';end if;
 return query select shipment.operational_status,(
  select e.id from public.provider_shipment_events e where e.shipment_id=shipment.id and e.event_type='STATUS'
  order by e.created_at desc,e.id desc limit 1
 ),shipment.location_reset_at,assignment.id,assignment.assigned_at;
end $$;

create function public.tracking_proof_begin_capture(actor_user_id uuid,target_shipment_id uuid,target_status text)
returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare context record; requested_status text:=upper(trim(coalesce(target_status,'')));
 capture_id uuid:=gen_random_uuid(); started_at timestamptz;
begin
 if requested_status not in ('LOADING','UNLOADING') then raise exception 'INVALID_STATUS_TRANSITION';end if;
 select * into strict context from public.tracking_proof_capture_context(actor_user_id,target_shipment_id);
 if not (requested_status='LOADING' and context.operational_status in ('CREATED','TO_PICKUP','ISSUE')
  or requested_status='UNLOADING' and context.operational_status in ('IN_TRANSIT','ISSUE')) then
  raise exception 'INVALID_STATUS_TRANSITION';
 end if;
 if requested_status='UNLOADING' and not exists(select 1 from public.provider_shipment_events e
  where e.shipment_id=target_shipment_id and e.status='LOADING' and e.proof_storage_path is not null) then
  raise exception 'TRACKING_LOADING_PROOF_REQUIRED';
 end if;
 started_at:=clock_timestamp();
 insert into public.tracking_proof_capture_challenges(shipment_id,actor_id,id,target_status,from_status,
  from_status_event_id,shipment_location_reset_at,assignment_id,assignment_assigned_at,created_at,expires_at)
 values(target_shipment_id,actor_user_id,capture_id,requested_status,context.operational_status,context.status_event_id,
  context.location_reset_at,context.assignment_id,context.assignment_assigned_at,started_at,started_at+interval '5 minutes')
 on conflict(shipment_id,actor_id) do update set id=excluded.id,target_status=excluded.target_status,
  from_status=excluded.from_status,from_status_event_id=excluded.from_status_event_id,
  shipment_location_reset_at=excluded.shipment_location_reset_at,assignment_id=excluded.assignment_id,
  assignment_assigned_at=excluded.assignment_assigned_at,created_at=excluded.created_at,expires_at=excluded.expires_at;
 delete from public.tracking_proof_capture_challenges c where c.id in (
  select expired.id from public.tracking_proof_capture_challenges expired
  where expired.expires_at<=started_at order by expired.expires_at limit 20 for update skip locked
 );
 return capture_id;
end $$;

create function public.update_provider_tracking_status_with_capture(actor_user_id uuid,target_shipment_id uuid,command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare context record; capture public.tracking_proof_capture_challenges%rowtype; capture_id uuid;
 requested_status text:=upper(trim(coalesce(command->>'next_status',''))); result jsonb;
begin
 if requested_status not in ('LOADING','UNLOADING') then
  return public.update_provider_tracking_status(actor_user_id,target_shipment_id,command-'capture_id');
 end if;
 select * into strict context from public.tracking_proof_capture_context(actor_user_id,target_shipment_id);
 begin
  capture_id:=(command->>'capture_id')::uuid;
 exception when invalid_text_representation then raise exception 'TRACKING_PROOF_CAPTURE_REQUIRED';end;
 if capture_id is null then raise exception 'TRACKING_PROOF_CAPTURE_REQUIRED';end if;
 select c.* into capture from public.tracking_proof_capture_challenges c
 where c.shipment_id=target_shipment_id and c.actor_id=actor_user_id for update;
 if not found or capture.id<>capture_id or capture.expires_at<=clock_timestamp() then
  raise exception 'TRACKING_PROOF_CAPTURE_EXPIRED';
 end if;
 if capture.target_status is distinct from requested_status
  or capture.from_status is distinct from context.operational_status
  or capture.from_status_event_id is distinct from context.status_event_id
  or capture.shipment_location_reset_at is distinct from context.location_reset_at
  or capture.assignment_id is distinct from context.assignment_id
  or capture.assignment_assigned_at is distinct from context.assignment_assigned_at then
  raise exception 'TRACKING_PROOF_CAPTURE_CHANGED';
 end if;

 -- Agreement travel and optional issue proof keep their existing behavior. The
 -- two handover milestones check the camera only and never accept photo GPS.
 result:=public.update_provider_tracking_status(actor_user_id,target_shipment_id,command-'capture_id'-'location');
 update public.provider_shipment_events e set proof_capture_verification='CAMERA_ONLY'
 where e.shipment_id=target_shipment_id and e.event_type='STATUS' and e.status=requested_status
  and e.created_by=actor_user_id and e.proof_storage_path=command->'proof'->>'path'
  and e.id=(select latest.id from public.provider_shipment_events latest where latest.shipment_id=target_shipment_id
   and latest.event_type='STATUS' order by latest.created_at desc,latest.id desc limit 1);
 if not found then raise exception 'TRACKING_HANDOVER_PROOF_REQUIRED';end if;
 delete from public.tracking_proof_capture_challenges c where c.id=capture.id;
 return result||jsonb_build_object('proof_capture_verification','CAMERA_ONLY');
end $$;

revoke all on function public.clear_replaced_tracking_proof_capture(),public.tracking_proof_capture_context(uuid,uuid),
 public.tracking_proof_begin_capture(uuid,uuid,text),public.update_provider_tracking_status_with_capture(uuid,uuid,jsonb)
 from public,anon,authenticated,service_role;
grant execute on function public.tracking_proof_begin_capture(uuid,uuid,text),
 public.update_provider_tracking_status_with_capture(uuid,uuid,jsonb) to service_role;

-- Add evidence only to existing authorized proof projections. Public tracking
-- links and staff without proof access keep their current metadata boundaries.
do $proof_projections$
declare projection record; definition text;
begin
 for projection in select * from (values
  ('public.provider_tracking_detail_pre_route_map(uuid,text)',
   $anchor$'has_proof',event.proof_storage_path is not null,'created_at',event.created_at$anchor$,
   $replacement$'has_proof',event.proof_storage_path is not null,'proof_capture_verification',event.proof_capture_verification,'created_at',event.created_at$replacement$),
  ('public.tracking_session_detail(uuid,uuid)',
   $anchor$'has_proof',coalesce(e.proof_storage_path like$anchor$,
   $replacement$'proof_capture_verification',e.proof_capture_verification,'has_proof',coalesce(e.proof_storage_path like$replacement$),
  ('public.managed_admin_operation_record(uuid,text,uuid,text)',
   $anchor$'has_proof',event.proof_storage_path is not null,$anchor$,
   $replacement$'has_proof',event.proof_storage_path is not null,'proof_capture_verification',event.proof_capture_verification,$replacement$),
  ('public.provider_guest_tracking_for_recipient_pre_sharing162(uuid,text)',
   $anchor$(entry.value-'proof_storage_path'-'proof_url')||jsonb_build_object('has_proof',$anchor$,
   $replacement$(entry.value-'proof_storage_path'-'proof_url')||jsonb_build_object('proof_capture_verification',
    case when is_owner then (select e.proof_capture_verification from public.provider_shipment_events e
     where e.id=(entry.value->>'id')::uuid and e.shipment_id=target_shipment_id) end,'has_proof',$replacement$)
 ) as targets(signature,anchor,replacement) loop
  definition:=pg_get_functiondef(projection.signature::regprocedure);
  if (length(definition)-length(replace(definition,projection.anchor,'')))/length(projection.anchor)<>1 then
   raise exception 'TRACKING_PROOF_PROJECTION_DRIFT:%',projection.signature;
  end if;
  execute replace(definition,projection.anchor,projection.replacement);
 end loop;
end $proof_projections$;

notify pgrst,'reload schema';
commit;
