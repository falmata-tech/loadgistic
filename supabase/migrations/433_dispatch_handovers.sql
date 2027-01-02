-- FEAT-TRK-001. An office can dispatch the next leg after the
-- completed shipment and a separate office receipt at that same place.
-- The next carrier receives a fresh job with independent access and proof.
begin;
set local lock_timeout='4s';
set local statement_timeout='30s';

create table loadgistic_tracking.handovers (
 session_id uuid primary key references public.tracking_sessions(id) on delete cascade,
 previous_id uuid not null references public.tracking_sessions(id) deferrable initially deferred,
 check(previous_id<>session_id)
);
create index handovers_by_previous on loadgistic_tracking.handovers(previous_id);
create table loadgistic_tracking.handover_events (
 session_id uuid not null references loadgistic_tracking.handovers(session_id) on delete cascade,
 state text not null check(state in ('ISSUE','RECEIVED')),
 note text not null check(char_length(trim(note)) between 1 and 300 and note !~ '[[:cntrl:]]'),
 actor_id uuid not null, recorded_at timestamptz not null default clock_timestamp(),
 primary key(session_id,state)
);
alter table loadgistic_tracking.handovers enable row level security;
alter table loadgistic_tracking.handover_events enable row level security;
revoke all on loadgistic_tracking.handovers,loadgistic_tracking.handover_events
 from public,anon,authenticated,service_role;

create function loadgistic_tracking.onward_leg(prior_id uuid)
returns uuid language sql stable set search_path='' as $$
 select s.id from loadgistic_tracking.handovers h
 join public.tracking_sessions s on s.id=h.session_id
 left join public.provider_shipments p on p.id=s.shipment_id
 where h.previous_id=prior_id and
  (s.state='PENDING_PROVIDER' and public.tracking229_source_active(s)
   or s.state='CONNECTED' and p.operational_status<>'CANCELLED')
 order by s.created_at desc,s.id limit 1
$$;

create function loadgistic_tracking.attach_handover(actor uuid,s public.tracking_sessions,cmd jsonb)
returns void language plpgsql set search_path='' as $$
declare prior public.tracking_sessions%rowtype;
begin
 if not cmd?'handoverFromId' then return;end if;
 if cmd?'relatedSessionId' or jsonb_typeof(cmd->'handoverFromId') is distinct from 'string'
  then raise exception 'INVALID_TRACKING_INPUT';end if;
 select * into prior from public.tracking_sessions t
 where t.id=(cmd->>'handoverFromId')::uuid and t.workspace_id=s.workspace_id and t.state='CONNECTED'
  and t.origin_kind='BROKER_REQUEST'
  and public.tracking229_can_read(actor,t) and public.tracking229_source_active(t)
 for update;
 if not found or not exists(select from public.provider_shipments p
     where p.id=prior.shipment_id and p.operational_status='COMPLETED')
    or loadgistic_tracking.onward_leg(prior.id) is not null
    or (loadgistic_tracking.dispatch_stop(prior,-1)-'start'-'end')
       is distinct from (loadgistic_tracking.dispatch_stop(s,0)-'start'-'end')
 then raise exception 'TRACKING_HANDOVER_CHANGED';end if;
 insert into loadgistic_tracking.handovers(session_id,previous_id) values(s.id,prior.id);
end $$;

do $attach$
declare definition text:=pg_get_functiondef('loadgistic_tracking.create_session(uuid,jsonb,boolean)'::regprocedure);
 prior text:=$old$'dispatchOperation','vehicleUse','relatedSessionId'$old$;
 injected text:='perform loadgistic_tracking.add_vehicle_use(actor_user_id,s,command);';
begin
 if strpos(definition,prior)=0 or strpos(definition,injected)=0
  then raise exception 'HANDOVER_CREATION_CHANGED';end if;
 definition:=replace(definition,prior,prior||$new$,'handoverFromId'$new$);
 execute replace(definition,injected,injected||' perform loadgistic_tracking.attach_handover(actor_user_id,s,command);');
end $attach$;

create function loadgistic_tracking.guard_handover()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.requested_vehicle_id is null and new.state<>'CONNECTED' then return new;end if;
 if exists(select from loadgistic_tracking.handovers h where h.session_id=new.id)
    and not exists(select from loadgistic_tracking.handover_events e where e.session_id=new.id and e.state='RECEIVED')
 then raise exception 'TRACKING_HANDOVER_REQUIRED';end if;
 return new;
end $$;
create trigger guard_handover before insert or update of state,requested_vehicle_id on public.tracking_sessions
 for each row execute function loadgistic_tracking.guard_handover();

create function public.record_dispatch_handover(
 actor_user_id uuid,target_workspace_id uuid,target_session_id uuid,command jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.tracking_sessions%rowtype; result jsonb; decision text:=command->>'state'; note_text text:=trim(command->>'note');
begin
 if jsonb_typeof(command) is distinct from 'object' or jsonb_typeof(command->'state') is distinct from 'string'
  or decision not in ('ISSUE','RECEIVED') or jsonb_typeof(command->'note') is distinct from 'string'
  or char_length(note_text) not between 1 and 300 or note_text ~ '[[:cntrl:]]'
  or exists(select from jsonb_object_keys(command) k where k not in ('state','note'))
 then raise exception 'INVALID_TRACKING_INPUT';end if;
 perform 1 from public.business_workspaces w where w.id=target_workspace_id for share;
 perform 1 from public.business_workspace_members m where m.workspace_id=target_workspace_id and m.user_id=actor_user_id for share;
 if loadgistic_tracking.can_dispatch(actor_user_id,target_workspace_id) is not true
   or public.business_network_active(target_workspace_id) is not true
 then raise exception 'BUSINESS_FORBIDDEN';end if;
 select * into s from public.tracking_sessions t
   where t.id=target_session_id and t.workspace_id=target_workspace_id and t.origin_kind='BROKER_REQUEST'
   and public.tracking229_can_read(actor_user_id,t) and public.tracking229_source_active(t)
   for update;
 if not found then raise exception 'TRACKING_SESSION_NOT_FOUND';end if;
 -- This receipt belongs to the active onward leg. Guest access to the
 -- completed leg can expire during a discrepancy review. Keep checking
 -- current office authority and completion without reopening guest access.
 if not exists(select from loadgistic_tracking.handovers h
   join public.tracking_sessions prior on prior.id=h.previous_id
   join public.provider_shipments p on p.id=prior.shipment_id
   where h.session_id=s.id and prior.workspace_id=target_workspace_id and prior.state='CONNECTED'
    and prior.origin_kind='BROKER_REQUEST' and public.tracking229_can_read(actor_user_id,prior)
    and p.operational_status='COMPLETED')
 then raise exception 'TRACKING_HANDOVER_CHANGED';end if;
 -- A retry after a lost response is safe. An issue never erases a
 -- completed receipt, and the resolution never erases an earlier issue.
 select jsonb_build_object('state',e.state,'note',e.note) into result
 from loadgistic_tracking.handover_events e where e.session_id=s.id
 order by (e.state='RECEIVED') desc limit 1;
 if result=jsonb_build_object('state',decision,'note',note_text) then return result;end if;
 if s.state<>'PENDING_PROVIDER' or s.requested_vehicle_id is not null
    or result->>'state'='RECEIVED' or result->>'state'=decision
 then raise exception 'TRACKING_HANDOVER_CHANGED';end if;
 insert into loadgistic_tracking.handover_events(session_id,state,note,actor_id)
 values(s.id,decision,note_text,actor_user_id);
 return jsonb_build_object('state',decision,'note',note_text);
end $$;

-- Versioned private detail. Existing sessions and customer tracking links
-- never receive a new key from the original RPCs. IDs and notes stay with
-- authorized dispatchers. No grants or evidence flow between legs.
create function public.tracking_session_dispatch_detail(actor_user_id uuid,target_session_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s public.tracking_sessions%rowtype; base jsonb; job public.provider_shipments%rowtype;
 terms loadgistic_tracking.vehicle_use_terms%rowtype; previous public.tracking_sessions%rowtype;
 latest loadgistic_tracking.handover_events%rowtype; onward uuid; vehicle uuid; number text; assignable boolean; live boolean;
begin
 base:=public.tracking_session_terms_detail(actor_user_id,target_session_id);
 select * into strict s from public.tracking_sessions t where t.id=target_session_id;
 if s.workspace_id is null or s.origin_kind<>'BROKER_REQUEST'
   or public.business_workspace_permission(actor_user_id,s.workspace_id,'TRACKING') is not true
 then return base;end if;
 live:=public.tracking229_source_active(s) is true;
 -- Retain the dispatch office's navigation between completed legs after
 -- guest expiry. Keep private notes, terms and new actions time-limited.
 if not live and s.state<>'CONNECTED' then return base;end if;
 select * into terms from loadgistic_tracking.vehicle_use_terms f where f.session_id=s.id;
 if live and found then base:=base||jsonb_build_object('vehicleUse',terms.vehicle_use);end if;
 if loadgistic_tracking.can_dispatch(actor_user_id,s.workspace_id) is not true then return base;end if;

 assignable:=live and coalesce(public.business_network_active(s.workspace_id),false);
 select * into job from public.provider_shipments p where p.id=s.shipment_id;
 if not live and job.operational_status is distinct from 'COMPLETED' then return base;end if;
 if s.state='CONNECTED' and job.operational_status='COMPLETED' then
  onward:=loadgistic_tracking.onward_leg(s.id);
  if onward is not null and not exists(select from public.tracking_sessions t where t.id=onward
     and t.workspace_id=s.workspace_id and t.origin_kind='BROKER_REQUEST' and public.tracking229_can_read(actor_user_id,t))
  then return base;end if;
  base:=base||jsonb_strip_nulls(jsonb_build_object('onwardSessionId',onward,'canAddHandover',assignable and onward is null));
 end if;

 if terms.related_session_id is not null and exists(
   select from public.tracking_sessions t where t.id=terms.related_session_id
    and t.workspace_id=s.workspace_id and t.origin_kind='BROKER_REQUEST'
    and public.tracking229_can_read(actor_user_id,t)) then
  base:=base||jsonb_build_object('relatedSessionId',terms.related_session_id);
 end if;
 vehicle:=case when s.state='CONNECTED' then job.assigned_vehicle_id else loadgistic_tracking.related_vehicle(s.id) end;
 if assignable and vehicle is not null and job.operational_status is distinct from 'COMPLETED'
     and job.operational_status is distinct from 'CANCELLED' then
   select v.platform_number into number from public.vehicles v where v.id=vehicle and v.active
     and loadgistic_identity.vehicle_partner_connection(s.workspace_id,v.id) is not null
     and loadgistic_identity.dispatch_vehicle_grant(s.workspace_id,v.id) is not null
     and public.capacity_active_driver_id(v.id) is not null
     and not loadgistic_tracking.vehicle_on_tracking_hold(v.id)
     and loadgistic_tracking.dispatch_available(v.id,s.workspace_id)
     and (not loadgistic_identity.hides_examples(actor_user_id)
        or not public.capacity_example_account(v.organization_id,v.provider_profile_id));
   if found then
    base:=base||jsonb_build_object('assignedVehicleId',vehicle,'assignedVehicleNumber',number,
           'canAddDelivery',s.state='CONNECTED');
   end if;
 end if;
 select t.* into previous from loadgistic_tracking.handovers h
   join public.tracking_sessions t on t.id=h.previous_id
   where h.session_id=s.id and t.workspace_id=s.workspace_id and t.origin_kind='BROKER_REQUEST'
    and public.tracking229_can_read(actor_user_id,t);
 if found then
  select * into latest from loadgistic_tracking.handover_events e where e.session_id=s.id
   order by (e.state='RECEIVED') desc limit 1;
  base:=base||jsonb_strip_nulls(jsonb_build_object('handoverFromId',previous.id,
    'priorReference',previous.reference,'priorCargo',case when live then previous.cargo_summary end,
    'handoverState',coalesce(latest.state,'WAITING'),'handoverNote',case when live then latest.note end,
    'canRecordHandover',assignable and s.state='PENDING_PROVIDER' and latest.state is distinct from 'RECEIVED'));
 end if;
 return base;
end $$;

revoke all on function loadgistic_tracking.attach_handover(uuid,public.tracking_sessions,jsonb),
 loadgistic_tracking.guard_handover(),public.record_dispatch_handover(uuid,uuid,uuid,jsonb),
 public.tracking_session_dispatch_detail(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.record_dispatch_handover(uuid,uuid,uuid,jsonb),
 public.tracking_session_dispatch_detail(uuid,uuid) to service_role;
notify pgrst,'reload schema';
commit;
