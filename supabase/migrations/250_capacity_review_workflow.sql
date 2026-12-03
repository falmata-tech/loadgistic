-- FEAT-CAP-001 / FEAT-TRK-001 / FEAT-VER-001.
-- Append-only public offers retain their independent space and location clocks.
do $change$
declare definition text; original text;
begin
  definition:=pg_get_functiondef('public.publish_provider_capacity_pre_radius163(uuid,jsonb)'::regprocedure);
  original:=definition;
  definition:=replace(definition,'and prior_space.available_percent=reported_percent',
    'and prior_space.available_percent=reported_percent and command->''confirm_space'' is distinct from ''true''::jsonb');
  if definition=original then raise exception 'CAPACITY_CONFIRMATION_DRIFT';end if;
  execute definition;

  definition:=pg_get_functiondef('public.review_managed_verification(uuid,uuid,text,text)'::regprocedure);
  original:=definition;
  definition:=replace(definition,'select * into r from verification_requests v where v.id=request_id;',
    'if upper(trim(review_status)) in (''MORE_INFO'',''REJECTED'') and coalesce(trim(review_note),'''')='''' then raise exception ''VERIFICATION_REVIEW_NOTE_REQUIRED'';end if;
    select * into r from verification_requests v where v.id=request_id;');
  if definition=original then raise exception 'VERIFICATION_REVIEW_NOTE_DRIFT';end if;
  execute definition;
end
$change$;

create table public.capacity_review_tasks (
  vehicle_id uuid primary key references public.vehicles(id) on delete cascade,
  shipment_id uuid not null references public.provider_shipments(id) on delete cascade,
  event_id uuid not null unique references public.provider_shipment_events(id) on delete cascade,
  recorded_by uuid references public.profiles(id) on delete set null,
  requested_at timestamptz not null
);
alter table public.capacity_review_tasks enable row level security;
revoke all on public.capacity_review_tasks from public,anon,authenticated,service_role;

-- Recheck at the point of reading or delivering. A driver who recorded Loading
-- keeps the task only while currently assigned and able to publish this offer.
create function public.capacity_review_recipient(actor uuid,target_vehicle uuid,recorded_by uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select exists(
    select 1 from public.provider_capacity_actor_scope(actor) a
    where a.workspace_access and a.can_manage_capacity
      and public.fleet_actor_can_use_vehicle(actor,target_vehicle)
      and (
        actor=recorded_by or (
          public.fleet_actor_can_use_vehicle(actor,target_vehicle,true)
          and not exists(select 1 from public.provider_capacity_actor_scope(recorded_by) d
            where d.workspace_access and d.can_manage_capacity
              and public.fleet_actor_can_use_vehicle(recorded_by,target_vehicle))
        )
      )
  );
$$;

create function public.capacity_review_snapshot(actor_user_id uuid)
returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'vehicleId',item.vehicle_id,'shipmentId',item.shipment_id,'eventId',item.event_id,
    'requestedAt',item.requested_at,'vehicle',item.vehicle,'ownsVehicle',item.owns_vehicle)
    order by item.requested_at desc,item.vehicle_id),'[]'::jsonb)
  from (
    select task.*,concat_ws(' ',v.make,v.model) vehicle,
      public.fleet_actor_can_use_vehicle(actor_user_id,v.id,true) owns_vehicle
    from public.capacity_review_tasks task join public.vehicles v on v.id=task.vehicle_id
    join public.provider_shipments shipment on shipment.id=task.shipment_id and shipment.assigned_vehicle_id=v.id
    where v.active and v.publication_status='LIVE'
      and public.capacity_review_recipient(actor_user_id,v.id,task.recorded_by)
    order by task.requested_at desc,task.vehicle_id limit 30
  ) item;
$$;

create function public.capture_capacity_review_task()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare target uuid; stamp timestamptz;
begin
  if new.status::text<>'LOADING' or new.event_type is distinct from 'STATUS' then return new;end if;
  select v.id into target from public.provider_shipments s join public.vehicles v on v.id=s.assigned_vehicle_id
  where s.id=new.shipment_id and v.active and v.publication_status='LIVE' for update of v;
  if not found then return new;end if;
  if (
    select coalesce(c.market_status,c.status::text) from public.capacities c where c.vehicle_id=target
    order by c.updated_at desc,c.id desc limit 1
  ) not in ('EMPTY','PARTIAL') then return new;end if;
  -- A NULL latest offer must also skip the task.
  if not exists(select 1 from public.capacities c where c.vehicle_id=target) then return new;end if;
  stamp:=clock_timestamp();
  insert into public.capacity_review_tasks(vehicle_id,shipment_id,event_id,recorded_by,requested_at)
  values(target,new.shipment_id,new.id,new.created_by,stamp)
  on conflict(vehicle_id) do update set shipment_id=excluded.shipment_id,event_id=excluded.event_id,
    recorded_by=excluded.recorded_by,requested_at=excluded.requested_at;
  return new;
end;
$$;
create trigger provider_capacity_review_from_loading after insert on public.provider_shipment_events
for each row execute function public.capture_capacity_review_task();

create function public.clear_withdrawn_capacity_review()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if coalesce(new.market_status,new.status::text)='OFF_DUTY' then
    delete from public.capacity_review_tasks where vehicle_id=new.vehicle_id and requested_at<=new.updated_at;
  end if;
  return new;
end;
$$;
create trigger provider_capacity_review_withdrawn after insert on public.capacities
for each row execute function public.clear_withdrawn_capacity_review();

do $change$
declare definition text; original text;
begin
  definition:=pg_get_functiondef('public.publish_provider_capacity(uuid,jsonb)'::regprocedure);
  original:=definition;
  definition:=replace(definition,'AS $function$begin','AS $function$declare saved_id uuid; saved public.capacities%rowtype;begin');
  if definition=original then raise exception 'CAPACITY_REVIEW_WRAPPER_DRIFT';end if;
  original:=definition;
  definition:=replace(definition,'return public.publish_provider_capacity_pre_radius163(actor_user_id,command);',
    'saved_id:=public.publish_provider_capacity_pre_radius163(actor_user_id,command);
     if command->''confirm_space''=''true''::jsonb and command ? ''capacity_review_event'' then
       select * into strict saved from public.capacities where id=saved_id;
       delete from public.capacity_review_tasks task
       where task.vehicle_id=saved.vehicle_id
         and task.event_id::text=command->>''capacity_review_event''
         and task.requested_at<=saved.updated_at;
     end if;
     return saved_id;');
  if definition=original then raise exception 'CAPACITY_REVIEW_COMMAND_DRIFT';end if;
  execute definition;
end
$change$;

revoke all on function public.capacity_review_recipient(uuid,uuid,uuid),public.capacity_review_snapshot(uuid),
  public.capture_capacity_review_task(),public.clear_withdrawn_capacity_review() from public,anon,authenticated,service_role;
grant execute on function public.capacity_review_snapshot(uuid) to service_role;

-- Existing installations join the event only after registering a client that
-- can open the vehicle notification. Keep the existing Expo delivery worker.
alter table public.native_push_installations add column capacity_review boolean not null default false;
alter table public.native_push_outbox drop constraint native_push_outbox_kind_check,
  add constraint native_push_outbox_kind_check check(kind in('SUPPORT','BROKERAGE','HANDOVER','CAPACITY')),
  drop constraint native_push_outbox_event_check,
  add constraint native_push_outbox_event_check check(event in('MESSAGE','ASSIGNED','JOINED','ENDED','RESOLVED','APPROVED','REVIEW'));

create function public.register_native_push_workflow(
 installation_id uuid,installation_digest text,push_token text,preferred_locale text,
 actor_user_id uuid,session_id uuid,capacity_review_supported boolean
) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not public.register_native_push_binding(installation_id,installation_digest,push_token,
   preferred_locale,actor_user_id,session_id,null,null) then return false;end if;
 update public.native_push_installations set capacity_review=coalesce(capacity_review_supported,false)
 where id=installation_id;
 return true;
end;
$$;

create function public.enqueue_capacity_review_push()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 insert into public.native_push_outbox(binding_id,kind,source_id,event,approved_at,event_key)
 select b.id,'CAPACITY',new.vehicle_id,'REVIEW',new.requested_at,'CAPACITY:'||new.event_id
 from public.native_push_bindings b join public.native_push_installations i on i.id=b.installation_id
 where b.audience='MEMBER' and i.capacity_review and public.native_push_binding_active(b.id)
 and public.capacity_review_recipient(b.actor_user_id,new.vehicle_id,new.recorded_by)
 on conflict(binding_id,event_key) do nothing;
 return new;
end;
$$;
create trigger capacity_review_delivery after insert or update on public.capacity_review_tasks
for each row execute function public.enqueue_capacity_review_push();

do $change$
declare definition text; original text;
begin
  definition:=pg_get_functiondef('public.native_push_delivery_context(uuid,uuid)'::regprocedure);
  original:=definition;
  definition:=replace(definition,'if valid and q.kind=''HANDOVER'' then',
    'if valid and q.kind=''CAPACITY'' then
      valid:=exists(select 1 from public.capacity_review_tasks task
        join public.vehicles v on v.id=task.vehicle_id and v.active and v.publication_status=''LIVE''
        join public.provider_shipments s on s.id=task.shipment_id and s.assigned_vehicle_id=v.id
        join public.native_push_installations installation on installation.id=b.installation_id and installation.capacity_review
        where b.audience=''MEMBER'' and task.vehicle_id=q.source_id and task.requested_at=q.approved_at
          and public.capacity_review_recipient(b.actor_user_id,task.vehicle_id,task.recorded_by));
     elsif valid and q.kind=''HANDOVER'' then');
  if definition=original then raise exception 'CAPACITY_PUSH_CONTEXT_DRIFT';end if;
  execute definition;
end
$change$;

revoke all on function public.register_native_push_workflow(uuid,text,text,text,uuid,uuid,boolean),
 public.enqueue_capacity_review_push() from public,anon,authenticated,service_role;
grant execute on function public.register_native_push_workflow(uuid,text,text,text,uuid,uuid,boolean) to service_role;
notify pgrst,'reload schema';
