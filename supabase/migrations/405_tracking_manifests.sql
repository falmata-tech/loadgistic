-- FEAT-MNF-001. A run groups work. It never makes a second copy of a
-- shipment, credential, delivery event, customer, contact or proof file.
begin;
set local lock_timeout='5s';
set local statement_timeout='35s';

create table loadgistic_tracking.manifests (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.business_workspaces(id),
 vehicle_id uuid not null references public.vehicles(id),
 title text not null check(char_length(title) between 1 and 80 and title!~'[[:cntrl:]]'),
 revision integer not null default 1 check(revision>0),
 updated_at timestamptz not null default clock_timestamp(),
 dissolved boolean not null default false
);
create index manifests_team_idx on loadgistic_tracking.manifests(workspace_id,updated_at desc,id) where not dissolved;
create index manifests_vehicle_idx on loadgistic_tracking.manifests(vehicle_id);

create table loadgistic_tracking.manifest_stops (
 manifest_id uuid not null references loadgistic_tracking.manifests(id) on delete cascade,
 session_id uuid not null references public.tracking_sessions(id) on delete cascade,
 position smallint not null check(position between 1 and 12),
 recipient text not null check(char_length(recipient) between 1 and 80 and recipient!~'[[:cntrl:]]'),
 plan text not null default 'DELIVER' check(plan in('DELIVER','RETRY','RETURN')),
 active boolean not null default true,
 primary key(manifest_id,position),unique(session_id,manifest_id)
);
create unique index one_active_delivery_run on loadgistic_tracking.manifest_stops(session_id) where active;

-- Keep the action log even after a dispatcher corrects a mistaken grouping.
create table loadgistic_tracking.manifest_events (
 manifest_id uuid not null references loadgistic_tracking.manifests(id) on delete cascade,
 revision integer not null,actor_id uuid,session_id uuid,
 action text not null check(action in('CREATE','DISSOLVE','VEHICLE_CHANGED','DELIVER','RETRY','RETURN')),
 occurred_at timestamptz not null default clock_timestamp(),
 primary key(manifest_id,revision)
);
alter table loadgistic_tracking.manifests enable row level security;
alter table loadgistic_tracking.manifest_stops enable row level security;
alter table loadgistic_tracking.manifest_events enable row level security;
revoke all on loadgistic_tracking.manifests,loadgistic_tracking.manifest_stops,loadgistic_tracking.manifest_events
 from public,anon,authenticated,service_role;

-- Corrections and delivery retries cannot inherit evidence from a prior
-- attempt. Only the most recent physical handover can satisfy this stop.
create function loadgistic_tracking.current_unload(shipment uuid)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select coalesce((select e.status='UNLOADING' and e.proof_storage_path is not null
  from public.provider_shipment_events e
  where e.shipment_id=shipment and e.event_type='STATUS' and e.status<>'COMPLETED'
  order by e.created_at desc,e.id desc limit 1),false);
$$;

create function loadgistic_tracking.manifest_shipment_changed()
returns trigger language plpgsql set search_path=pg_catalog,pg_temp as $$
declare run uuid;session_key uuid;next_revision integer;changed_vehicle boolean;
begin
 changed_vehicle:=old.assigned_vehicle_id is distinct from new.assigned_vehicle_id;
 select st.manifest_id,st.session_id into run,session_key
 from public.tracking_sessions s join loadgistic_tracking.manifest_stops st on s.id=st.session_id and st.active
 where s.shipment_id=new.id;
 if not found then return new;end if;
 if new.operational_status='COMPLETED' and old.operational_status<>'COMPLETED'
   and not loadgistic_tracking.current_unload(new.id)
 then raise exception 'TRACKING_HANDOVER_PROOF_REQUIRED';end if;

 -- Status revisions invalidate stale instructions. A vehicle change means the
 -- single-vehicle plan no longer fits. Release it without affecting any job.
 update loadgistic_tracking.manifests set revision=revision+1,updated_at=clock_timestamp(),dissolved=changed_vehicle
 where id=run and not dissolved returning revision into next_revision;
 if not found then return new;end if;
 if changed_vehicle then
  update loadgistic_tracking.manifest_stops set active=false where manifest_id=run;
  insert into loadgistic_tracking.manifest_events(manifest_id,revision,session_id,action)
   values(run,next_revision,session_key,'VEHICLE_CHANGED');
 elsif new.operational_status in('ISSUE','COMPLETED','CANCELLED') then
  update loadgistic_tracking.manifest_stops set plan='DELIVER' where manifest_id=run and session_id=session_key;
 end if;
 return new;
end $$;
create trigger tracking_manifest_change after update of operational_status,assigned_vehicle_id on public.provider_shipments
 for each row when(old.operational_status is distinct from new.operational_status or old.assigned_vehicle_id is distinct from new.assigned_vehicle_id)
 execute function loadgistic_tracking.manifest_shipment_changed();

-- Private helper. The caller has already checked the team or the assigned
-- transporter for this session. Never join customer addresses or proof paths
-- into the list. The city fallback is labelled and never implies a live fix.
create function loadgistic_tracking.manifest_delivery(actor uuid,session_key uuid,carrier boolean)
returns jsonb language sql stable set search_path=pg_catalog,pg_temp as $$
 select jsonb_build_object('sessionId',s.id,'shipmentId',p.id,
  'vehicleId',v.id,'vehicleLabel',coalesce(nullif(v.platform_number,''),v.label,''),
  'reference',case when carrier then p.code else s.reference end,
  'brokerReference',case when carrier then '' else coalesce(s.broker_reference,'') end,
  'cargoSummary',coalesce(s.cargo_summary,''),
  'pickup',coalesce(z.stops->0->>'label',s.route->0->>'label',p.origin,''),
  'delivery',coalesce(z.stops->-1->>'label',s.route->-1->>'label',p.destination,''),
  'deliveryDate',coalesce(s.delivery_date::text,''),'status',p.operational_status,
  'hasProof',case when p.operational_status in('UNLOADING','COMPLETED') and public.tracking229_can_read_proof(actor,s)
   then loadgistic_tracking.current_unload(p.id) else false end,
  'point',case
   when z.stops->-1->>'latitude' is not null and z.stops->-1->>'longitude' is not null
    then jsonb_build_object('kind','PIN','latitude',z.stops->-1->'latitude','longitude',z.stops->-1->'longitude')
   when p.destination_lat between -90 and 90 and p.destination_lng between -180 and 180
    then jsonb_build_object('kind','CITY','latitude',p.destination_lat,'longitude',p.destination_lng)
   else null end)
 from public.tracking_sessions s join public.provider_shipments p on p.id=s.shipment_id
 join public.vehicles v on v.id=p.assigned_vehicle_id
 left join loadgistic_tracking.stop_snapshots z on z.session_id=s.id and z.workspace_id=s.workspace_id
 where s.id=session_key and s.state='CONNECTED' and case when carrier
   then p.operational_status not in('COMPLETED','CANCELLED') and public.provider_tracking_actor_owns_shipment(actor,p.id)
   else public.business_workspace_permission(actor,s.workspace_id,'TRACKING') and public.tracking229_can_read(actor,s) end;
$$;

create function loadgistic_tracking.write_manifest(actor uuid,workspace uuid,cmd jsonb)
returns void language plpgsql set search_path=pg_catalog,pg_temp as $$
declare
 op text:=cmd->>'action';item jsonb;requested uuid[];run uuid;vehicle uuid;member record;
 count_found integer:=0;run_row loadgistic_tracking.manifests%rowtype;subject uuid;version integer;
begin
 if op='CREATE' then
  if jsonb_typeof(cmd->'stops') is distinct from 'array' or jsonb_array_length(cmd->'stops') not between 2 and 12
    or jsonb_typeof(cmd->'title') is distinct from 'string' or char_length(btrim(cmd->>'title')) not between 1 and 80
    or cmd->>'title'~'[[:cntrl:]]' or exists(select from jsonb_object_keys(cmd) k where k not in('action','title','stops'))
  then raise exception 'INVALID_TRACKING_INPUT';end if;
  for item in select value from jsonb_array_elements(cmd->'stops') loop
   if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->'sessionId') is distinct from 'string'
     or jsonb_typeof(item->'recipient') is distinct from 'string' or char_length(btrim(item->>'recipient')) not between 1 and 80
     or item->>'recipient'~'[[:cntrl:]]' or exists(select from jsonb_object_keys(item) k where k not in('sessionId','recipient'))
   then raise exception 'INVALID_TRACKING_INPUT';end if;
   requested:=array_append(requested,(item->>'sessionId')::uuid);
  end loop;
  if cardinality(requested)<>(select count(distinct id) from unnest(requested) x(id))
  then raise exception 'INVALID_TRACKING_INPUT';end if;
 elsif op in('DISSOLVE','PLAN') then
  if jsonb_typeof(cmd->'manifestId') is distinct from 'string' or jsonb_typeof(cmd->'revision') is distinct from 'number'
    or cmd->>'revision'!~'^[1-9][0-9]{0,9}$' or exists(select from jsonb_object_keys(cmd) k
      where k not in('action','manifestId','revision') and not(op='PLAN' and k in('sessionId','plan')))
  then raise exception 'INVALID_TRACKING_INPUT';end if;
  if op='PLAN' then
   if jsonb_typeof(cmd->'sessionId') is distinct from 'string' or jsonb_typeof(cmd->'plan') is distinct from 'string'
      or cmd->>'plan' not in('DELIVER','RETRY','RETURN')
   then raise exception 'INVALID_TRACKING_INPUT';end if;
   subject:=(cmd->>'sessionId')::uuid;
  end if;
  run:=(cmd->>'manifestId')::uuid;
  select array_agg(st.session_id) into requested
   from loadgistic_tracking.manifests m join loadgistic_tracking.manifest_stops st on st.manifest_id=m.id and st.active
   where m.id=run and m.workspace_id=workspace and not m.dissolved;
  if requested is null or (op='PLAN' and not(subject=any(requested))) then raise exception 'TRACKING_SESSION_CHANGED';end if;
 else raise exception 'INVALID_TRACKING_INPUT';end if;

 -- Consistent order under two dispatchers, shipment approval or reassignment.
 -- Check visibility for each item again, including any handoff withdrawals.
 for member in
  select s.id,p.assigned_vehicle_id,p.operational_status
   from public.tracking_sessions s join public.provider_shipments p on p.id=s.shipment_id
   where s.id=any(requested) and s.state='CONNECTED' and s.workspace_id=workspace
    and public.tracking229_can_read(actor,s)
   order by s.id for update of s,p
 loop
  count_found:=count_found+1;
  if member.assigned_vehicle_id is null
    or (vehicle is not null and vehicle<>member.assigned_vehicle_id)
    or (op in('CREATE','DISSOLVE') and member.operational_status in('COMPLETED','CANCELLED'))
    or (subject=member.id and member.operational_status<>'ISSUE')
  then raise exception 'TRACKING_SESSION_CHANGED';end if;
  vehicle:=member.assigned_vehicle_id;
 end loop;
 if count_found<>cardinality(requested) then raise exception 'TRACKING_SESSION_CHANGED';end if;

 if op='CREATE' then
  insert into loadgistic_tracking.manifests(workspace_id,vehicle_id,title)
   values(workspace,vehicle,btrim(cmd->>'title')) returning id,revision into run,version;
  insert into loadgistic_tracking.manifest_stops(manifest_id,session_id,position,recipient)
   select run,(e->>'sessionId')::uuid,n,btrim(e->>'recipient')
    from jsonb_array_elements(cmd->'stops') with ordinality x(e,n);
 else
  select * into run_row from loadgistic_tracking.manifests m where m.id=run and m.workspace_id=workspace
   and m.vehicle_id=vehicle and not m.dissolved for update;
  if not found or run_row.revision<>(cmd->>'revision')::integer then raise exception 'TRACKING_SESSION_CHANGED';end if;
  update loadgistic_tracking.manifests set revision=revision+1,updated_at=clock_timestamp(),dissolved=op='DISSOLVE'
   where id=run returning revision into version;
  if op='PLAN' then
   update loadgistic_tracking.manifest_stops set plan=cmd->>'plan' where manifest_id=run and session_id=subject
    and active and plan<>cmd->>'plan';
   if not found then raise exception 'TRACKING_SESSION_CHANGED';end if;
  else
   update loadgistic_tracking.manifest_stops set active=false where manifest_id=run;
  end if;
 end if;
 insert into loadgistic_tracking.manifest_events(manifest_id,revision,actor_id,session_id,action)
  values(run,version,actor,subject,case when op='PLAN' then cmd->>'plan' else op end);
exception when unique_violation then raise exception 'TRACKING_SESSION_CHANGED';
end $$;

create function public.tracking_manifests(actor_user_id uuid,scope jsonb,command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare
 workspace uuid;shipment uuid;selected_run uuid;can_manage boolean:=false;
 page_number integer:=1;candidate_page integer:=1;run_ids uuid[];available uuid[];
 runs jsonb:='[]';candidates jsonb:='[]';
begin
 if actor_user_id is null or jsonb_typeof(scope) is distinct from 'object'
  or jsonb_typeof(command) is distinct from 'object' then raise exception 'INVALID_TRACKING_INPUT';end if;
 if scope?'workspaceId' then
  if exists(select from jsonb_object_keys(scope) k where k not in('workspaceId','page','candidatePage'))
   or jsonb_typeof(scope->'workspaceId') is distinct from 'string'
   or exists(select from jsonb_each(scope) e where e.key<>'workspaceId'
     and (jsonb_typeof(e.value)<>'number' or e.value::text!~'^[1-9][0-9]{0,3}$'))
  then raise exception 'INVALID_TRACKING_INPUT';end if;
  workspace:=(scope->>'workspaceId')::uuid;
  page_number:=coalesce((scope->>'page')::integer,1);
  candidate_page:=coalesce((scope->>'candidatePage')::integer,1);
  if command<>'{}' then
   perform 1 from public.business_workspaces w where w.id=workspace for share;
   perform 1 from public.business_workspace_members m where m.workspace_id=workspace and m.user_id=actor_user_id for share;
  end if;
  if public.business_workspace_permission(actor_user_id,workspace,'TRACKING') is not true
   then raise exception 'BUSINESS_FORBIDDEN';end if;
  can_manage:=loadgistic_tracking.can_dispatch(actor_user_id,workspace)
    and public.business_workspace_permission(actor_user_id,workspace,'CAPACITY');
  if command<>'{}' then
   if can_manage is not true then raise exception 'BUSINESS_FORBIDDEN';end if;
   perform public.require_content_policy(actor_user_id);
   perform loadgistic_tracking.write_manifest(actor_user_id,workspace,command);
  end if;
  run_ids:=array(
   select m.id from loadgistic_tracking.manifests m
    where m.workspace_id=workspace and not m.dissolved and exists(
     select from loadgistic_tracking.manifest_stops st join public.tracking_sessions s on s.id=st.session_id
     where st.manifest_id=m.id and st.active and s.workspace_id=workspace and s.state='CONNECTED'
       and public.tracking229_can_read(actor_user_id,s))
    order by m.updated_at desc,m.id offset (page_number-1)*12 limit 13);
  if can_manage then
   available:=array(
    select s.id from public.tracking_sessions s join public.provider_shipments p on p.id=s.shipment_id
    where s.workspace_id=workspace and s.state='CONNECTED' and p.assigned_vehicle_id is not null
     and p.operational_status not in('COMPLETED','CANCELLED')
     and not exists(select from loadgistic_tracking.manifest_stops st where st.session_id=s.id and st.active)
     and public.tracking229_can_read(actor_user_id,s)
    order by p.assigned_vehicle_id,s.delivery_date,s.id offset (candidate_page-1)*60 limit 61);
   select coalesce(jsonb_agg(loadgistic_tracking.manifest_delivery(actor_user_id,x.id,false) order by x.n),'[]')
    into candidates from unnest(available[1:60]) with ordinality x(id,n);
  end if;
 elsif scope?'shipmentId' and scope-'shipmentId'='{}' and jsonb_typeof(scope->'shipmentId')='string' and command='{}' then
  shipment:=(scope->>'shipmentId')::uuid;
  if public.provider_tracking_actor_owns_shipment(actor_user_id,shipment) is not true
   then raise exception 'TRACKING_SESSION_NOT_FOUND';end if;
  -- An authorized but finished shipment does not grant entry into the run.
  select m.id into selected_run from public.tracking_sessions s
   join public.provider_shipments p on p.id=s.shipment_id
   join loadgistic_tracking.manifest_stops st on st.session_id=s.id and st.active
   join loadgistic_tracking.manifests m on st.manifest_id=m.id and m.workspace_id=s.workspace_id
   where s.shipment_id=shipment and s.state='CONNECTED' and p.assigned_vehicle_id=m.vehicle_id
    and p.operational_status not in('COMPLETED','CANCELLED') and not m.dissolved;
  if found then run_ids:=array[selected_run];end if;
 else raise exception 'INVALID_TRACKING_INPUT';end if;

 -- A driver might have been replaced on just one shipment since planning.
 -- Derive positions only from the authorized rows, omitting gaps and counts.
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'revision',m.revision,'stops',visible.items)
   order by x.n),'[]') into runs
 from unnest(run_ids[1:12]) with ordinality x(id,n)
 join loadgistic_tracking.manifests m on m.id=x.id and not m.dissolved
 join lateral (
  select jsonb_agg(loadgistic_tracking.manifest_delivery(actor_user_id,st.session_id,shipment is not null)
     ||jsonb_build_object('recipient',st.recipient,'plan',st.plan) order by st.position) as items
   from loadgistic_tracking.manifest_stops st
   join public.tracking_sessions s on s.id=st.session_id and s.workspace_id=m.workspace_id
   join public.provider_shipments p on p.id=s.shipment_id and p.assigned_vehicle_id=m.vehicle_id
   where st.manifest_id=m.id and st.active and s.state='CONNECTED'
    and case when shipment is null then m.workspace_id=workspace and public.tracking229_can_read(actor_user_id,s)
     else p.operational_status not in('COMPLETED','CANCELLED')
      and public.provider_tracking_actor_owns_shipment(actor_user_id,p.id) end
 ) visible on visible.items is not null;
 return jsonb_build_object('canManage',can_manage,'manifests',runs,'candidates',candidates,'page',page_number,
  'hasMore',coalesce(cardinality(run_ids)>12,false),'candidatePage',candidate_page,'hasMoreCandidates',coalesce(cardinality(available)>60,false));
exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'INVALID_TRACKING_INPUT';
end $$;
revoke all on function loadgistic_tracking.current_unload(uuid),loadgistic_tracking.manifest_shipment_changed(),
 loadgistic_tracking.manifest_delivery(uuid,uuid,boolean),loadgistic_tracking.write_manifest(uuid,uuid,jsonb)
 from public,anon,authenticated,service_role;
revoke all on function public.tracking_manifests(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.tracking_manifests(uuid,jsonb,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
