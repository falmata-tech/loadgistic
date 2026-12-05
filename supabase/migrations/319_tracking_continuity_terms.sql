-- Optional, bilateral GPS reporting terms. Existing agreements keep their original consent.
begin;
set local lock_timeout='5s';
select pg_advisory_xact_lock(8030306);

create table public.tracking_continuity_terms(
 session_id uuid not null references public.tracking_sessions(id) on delete cascade,
 revision bigint not null check(revision>0),
 state text not null check(state in('PROPOSED','ACCEPTED','DECLINED','SUPERSEDED')),
 reporting_window_minutes integer not null check(reporting_window_minutes>=30),
 handling_note text not null check(length(handling_note)<=500 and handling_note!~'[[:cntrl:]]'),
 agreement_text text not null,
 shipment_snapshot jsonb not null check(jsonb_typeof(shipment_snapshot)='object'),
 proposer_side text not null check(proposer_side in('OWNER','PROVIDER')),
 proposed_by uuid references public.profiles(id) on delete set null,
 proposed_at timestamptz not null,
 decided_by uuid references public.profiles(id) on delete set null,
 decided_at timestamptz,
 accepted_at timestamptz,
 primary key(session_id,revision),
 check(proposed_by is null or decided_by is null or proposed_by<>decided_by),
 check(state<>'ACCEPTED' or accepted_at is not null),
 check(accepted_at is null or accepted_at=decided_at and state in('ACCEPTED','SUPERSEDED')),
 check(state<>'DECLINED' or decided_at is not null and accepted_at is null)
);
create unique index tracking_continuity_current_terms on public.tracking_continuity_terms(session_id,state)
 where state in('PROPOSED','ACCEPTED');
alter table public.tracking_continuity_terms enable row level security;
revoke all on public.tracking_continuity_terms from public,anon,authenticated,service_role;

-- An open broker request originates with its shipment owner. Once connected,
-- either party may propose an amendment; only its current counterpart may decide.
create function public.tracking_terms_provider(actor uuid,s public.tracking_sessions) returns boolean
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select case when s.state='PENDING_PROVIDER' then public.tracking_request_eligible(actor,s)
 else s.state='CONNECTED' and public.provider_tracking_actor_owns_shipment(actor,s.shipment_id)
  and exists(select 1 from public.provider_shipments p where p.id=s.shipment_id
   and p.assigned_driver_user_id=public.capacity_active_driver_id(p.assigned_vehicle_id)
   and (p.assigned_driver_user_id=actor or public.fleet_actor_can_use_vehicle(actor,p.assigned_vehicle_id,true))
   and public.fleet_actor_can_use_vehicle(actor,p.assigned_vehicle_id,false)) end
$$;
create function public.tracking_terms_open(s public.tracking_sessions) returns boolean
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select public.tracking229_source_active(s) and
  (s.state='PENDING_PROVIDER' or s.state='CONNECTED' and s.provider_location_consent and exists(
    select 1 from public.provider_shipments p
    join public.telematics_device_assignments a on a.id=p.tracking_gps_assignment_id and a.vehicle_id=p.assigned_vehicle_id and a.ended_at is null
    join public.telematics_devices d on d.id=a.device_id and d.active and not d.synthetic
    where p.id=s.shipment_id and p.operational_status not in('COMPLETED','CANCELLED')
    and p.tracking_mode='LOCATION_AND_STATUS' and p.tracking_location_source='GPS'))
$$;
create function public.tracking_terms_counterpart(actor uuid,s public.tracking_sessions,t public.tracking_continuity_terms) returns boolean
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(t.proposed_by is not null and actor<>t.proposed_by and case t.proposer_side
  when 'OWNER' then public.tracking229_actual_owner(t.proposed_by,s) and public.tracking_terms_provider(actor,s)
  when 'PROVIDER' then s.state='CONNECTED' and public.tracking_terms_provider(t.proposed_by,s) and public.tracking229_actual_owner(actor,s)
  else false end,false)
$$;
create function public.tracking_terms_receipt(t public.tracking_continuity_terms) returns jsonb
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_build_object('revision',t.revision,'reportingWindowMinutes',t.reporting_window_minutes,
  'proposedBySide',t.proposer_side,'handlingNote',t.handling_note,'agreementText',t.agreement_text,'proposedAt',t.proposed_at,'acceptedAt',t.accepted_at)
$$;
create function public.tracking_terms_projection(actor uuid,s public.tracking_sessions) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare participant boolean:=public.tracking_terms_provider(actor,s);
 owner_actor boolean:=public.tracking229_actual_owner(actor,s); opened boolean:=public.tracking_terms_open(s);
 proposal public.tracking_continuity_terms%rowtype; agreement public.tracking_continuity_terms%rowtype; last_decline jsonb;
begin
 if owner_actor is not true and participant is not true then return null;end if;
 select * into proposal from public.tracking_continuity_terms where session_id=s.id and state='PROPOSED';
 select * into agreement from public.tracking_continuity_terms where session_id=s.id and state='ACCEPTED';
 select jsonb_build_object('revision',revision,'decidedAt',decided_at) into last_decline from public.tracking_continuity_terms
  where session_id=s.id and state='DECLINED' order by revision desc limit 1;
 return jsonb_build_object('lastDecline',last_decline,'proposed',case when proposal.revision is not null then public.tracking_terms_receipt(proposal) end,
  'accepted',case when agreement.revision is not null then public.tracking_terms_receipt(agreement) end,
  'canPropose',coalesce(opened and (owner_actor or s.state='CONNECTED' and participant),false),
  'canDecide',coalesce(opened and public.tracking_terms_counterpart(actor,s,proposal),false));
end $$;
create function public.tracking_session_terms_detail(actor_user_id uuid,target_session_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare base jsonb; s public.tracking_sessions%rowtype; terms jsonb;
begin
 base:=public.tracking_session_detail(actor_user_id,target_session_id);
 select * into strict s from public.tracking_sessions where id=target_session_id;
 terms:=public.tracking_terms_projection(actor_user_id,s);
 if terms is null then return base;end if;
 return base||jsonb_build_object('continuityTerms',terms);
end $$;
create function public.incoming_tracking_requests_with_terms(actor uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(jsonb_agg(row.item||jsonb_build_object('continuityTerms',public.tracking_terms_projection(actor,s)) order by row.n),'[]'::jsonb)
 from jsonb_array_elements(public.incoming_tracking_requests(actor)) with ordinality as row(item,n)
 join public.tracking_sessions s on s.id=(row.item->>'id')::uuid
$$;

-- Called with the session row locked. Resolve the assignment frozen on this
-- shipment, never the current Capacity source or a GPS assignment on another vehicle.
create function public.accept_exact_tracking_terms(actor uuid,s public.tracking_sessions,terms_revision bigint) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare t public.tracking_continuity_terms%rowtype; stamp timestamptz:=clock_timestamp();
begin
 select * into t from public.tracking_continuity_terms where session_id=s.id and state='PROPOSED' for update;
 if not found or t.revision is distinct from terms_revision then raise exception 'TRACKING_TERMS_ACCEPTANCE_REQUIRED';end if;
 perform public.tracking229_lock_actor(t.proposed_by,s);
 if public.tracking_terms_counterpart(actor,s,t) is not true then raise exception 'FORBIDDEN';end if;
 perform 1 from public.provider_shipments p
 join public.vehicles v on v.id=p.assigned_vehicle_id and v.active
 join public.telematics_device_assignments a on a.id=p.tracking_gps_assignment_id and a.vehicle_id=v.id and a.ended_at is null
 join public.telematics_devices d on d.id=a.device_id and d.active and not d.synthetic
  and d.organization_id is not distinct from v.organization_id and d.provider_profile_id is not distinct from v.provider_profile_id
 where p.id=s.shipment_id and p.operational_status not in('COMPLETED','CANCELLED') and p.tracking_mode='LOCATION_AND_STATUS'
  and s.provider_location_consent and p.tracking_location_source='GPS' for share of p,v,a,d;
 if not found then raise exception 'TRACKING_GPS_REQUIRED';end if;
 update public.tracking_continuity_terms set state='SUPERSEDED' where session_id=s.id and state='ACCEPTED';
 update public.tracking_continuity_terms set state='ACCEPTED',decided_at=stamp,accepted_at=stamp,decided_by=actor
 where session_id=s.id and revision=t.revision;
end $$;

create function public.manage_tracking_continuity_terms(actor_user_id uuid,target_session_id uuid,command jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare s public.tracking_sessions%rowtype; t public.tracking_continuity_terms%rowtype;
 action_name text:=command->>'action'; proposal jsonb:=command->'continuityTerms'; requested_window integer;
 note text:=coalesce(trim(proposal->>'handlingNote'),''); term_revision bigint; proposer_side text; stamp timestamptz:=clock_timestamp();
begin
 select * into s from public.tracking_sessions where id=target_session_id for update;
 if not found then raise exception 'NOT_FOUND';end if;
 perform public.tracking229_lock_actor(actor_user_id,s);
 if action_name is null or action_name not in('PROPOSE_TERMS','ACCEPT_TERMS','DECLINE_TERMS') then raise exception 'INVALID_TRACKING_INPUT';end if;
 if public.tracking229_actual_owner(actor_user_id,s) is true then proposer_side:='OWNER';
 elsif s.state='CONNECTED' and public.tracking_terms_provider(actor_user_id,s) is true then proposer_side:='PROVIDER';
 else raise exception 'FORBIDDEN';end if;
 if public.tracking_terms_open(s) is not true or s.revision is distinct from (command->>'revision')::bigint then raise exception 'TRACKING_SESSION_CHANGED';end if;
 if action_name='PROPOSE_TERMS' then
  if proposal is null or jsonb_typeof(proposal)<>'object' or exists(select 1 from jsonb_object_keys(proposal) k where k not in('reportingWindowMinutes','handlingNote'))
   or jsonb_typeof(proposal->'reportingWindowMinutes') is distinct from 'number'
   or proposal->>'reportingWindowMinutes'!~'^[1-9][0-9]{0,9}$' or length(note)>500 or note~'[[:cntrl:]]'
   or proposal?'handlingNote' and jsonb_typeof(proposal->'handlingNote')<>'string' then raise exception 'INVALID_TRACKING_INPUT';end if;
  requested_window:=(proposal->>'reportingWindowMinutes')::integer;
  if requested_window<30 then raise exception 'INVALID_TRACKING_INPUT';end if;
  select coalesce(max(revision),0)+1 into term_revision from public.tracking_continuity_terms where session_id=s.id;
  update public.tracking_continuity_terms set state='SUPERSEDED' where session_id=s.id and state='PROPOSED';
  insert into public.tracking_continuity_terms(session_id,revision,state,reporting_window_minutes,handling_note,
   agreement_text,shipment_snapshot,proposer_side,proposed_by,proposed_at)
  values(s.id,term_revision,'PROPOSED',requested_window,note,
   'Keep the assigned GPS tracker reporting from pickup until delivery is confirmed or the shipment is formally resolved. Contact your shipment partner and Loadgistic Support if reporting stops. If a usable GPS update does not arrive within the agreed window, Loadgistic will open a review. Verified concerns may lead to restrictions or a report through authorized channels.',
   jsonb_build_object('route',s.route,'cargoSummary',s.cargo_summary,'pickupDate',s.pickup_date,'deliveryDate',s.delivery_date,
    'trackingMode','LOCATION_AND_STATUS','requiredProof',jsonb_build_array('LOADING','UNLOADING')),proposer_side,actor_user_id,stamp);
 else
  if s.state<>'CONNECTED' then raise exception 'TRACKING_SESSION_CHANGED';end if;
  select * into t from public.tracking_continuity_terms where session_id=s.id and state='PROPOSED';
  if not found or t.revision is distinct from (command->>'termsRevision')::bigint then raise exception 'TRACKING_SESSION_CHANGED';end if;
  perform public.tracking229_lock_actor(t.proposed_by,s);
  if public.tracking_terms_counterpart(actor_user_id,s,t) is not true then raise exception 'FORBIDDEN';end if;
  term_revision:=t.revision;
  if action_name='ACCEPT_TERMS' then perform public.accept_exact_tracking_terms(actor_user_id,s,term_revision);
  else update public.tracking_continuity_terms set state='DECLINED',decided_by=actor_user_id,decided_at=stamp
   where session_id=s.id and revision=t.revision;end if;
 end if;
 update public.tracking_sessions set revision=revision+1,updated_at=stamp where id=s.id;
 insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
 values(actor_user_id,'TRACKING_'||action_name,'tracking_session',s.id,jsonb_build_object('termsRevision',term_revision));
 return public.tracking_session_terms_detail(actor_user_id,s.id);
exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'INVALID_TRACKING_INPUT';
end $$;

create function public.create_tracking_session_with_terms(actor_user_id uuid,command jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare created jsonb;
begin
 created:=public.create_tracking_session(actor_user_id,command-'continuityTerms');
 return public.manage_tracking_continuity_terms(actor_user_id,(created->>'id')::uuid,
  jsonb_build_object('action','PROPOSE_TERMS','revision',created->'revision','continuityTerms',command->'continuityTerms'));
end $$;

-- Preserve the normal acceptance path with all role/revision checks, then bind
-- explicit acceptance in the same transaction. Failure rolls back the shipment.
alter function public.accept_tracking_request(uuid,uuid,bigint,jsonb) rename to accept_tracking_request_pre306;
revoke all on function public.accept_tracking_request_pre306(uuid,uuid,bigint,jsonb) from public,anon,authenticated,service_role;
create function public.accept_tracking_request(actor_user_id uuid,target_session_id uuid,requested_revision bigint,command jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare s public.tracking_sessions%rowtype; accepted jsonb; term_revision bigint;
begin
 select * into s from public.tracking_sessions where id=target_session_id for update;
 if not found or public.tracking_request_eligible(actor_user_id,s) is not true then raise exception 'TRACKING_ACCESS_DENIED';end if;
 select revision into term_revision from public.tracking_continuity_terms where session_id=s.id and state='PROPOSED';
 if term_revision is null and command?'termsRevision' or term_revision is not null and
  (jsonb_typeof(command->'termsRevision') is distinct from 'number' or command->>'termsRevision' is distinct from term_revision::text
   or command->>'trackingMode' is distinct from 'LOCATION_AND_STATUS') then raise exception 'TRACKING_TERMS_ACCEPTANCE_REQUIRED';end if;
 accepted:=public.accept_tracking_request_pre306(actor_user_id,target_session_id,requested_revision,command-'termsRevision');
 if term_revision is null then return accepted;end if;
 select * into strict s from public.tracking_sessions where id=target_session_id;
 perform public.accept_exact_tracking_terms(actor_user_id,s,term_revision);
 insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
 values(actor_user_id,'TRACKING_ACCEPT_TERMS','tracking_session',s.id,jsonb_build_object('termsRevision',term_revision));
 return public.tracking_session_terms_detail(actor_user_id,s.id);
end $$;

revoke all on function public.tracking_terms_provider(uuid,public.tracking_sessions),public.tracking_terms_open(public.tracking_sessions),
 public.tracking_terms_counterpart(uuid,public.tracking_sessions,public.tracking_continuity_terms),public.tracking_terms_receipt(public.tracking_continuity_terms),public.tracking_terms_projection(uuid,public.tracking_sessions),
 public.accept_exact_tracking_terms(uuid,public.tracking_sessions,bigint) from public,anon,authenticated,service_role;
revoke all on function public.tracking_session_terms_detail(uuid,uuid),public.incoming_tracking_requests_with_terms(uuid),
 public.manage_tracking_continuity_terms(uuid,uuid,jsonb),public.create_tracking_session_with_terms(uuid,jsonb),
 public.accept_tracking_request(uuid,uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.tracking_session_terms_detail(uuid,uuid),public.incoming_tracking_requests_with_terms(uuid),
 public.manage_tracking_continuity_terms(uuid,uuid,jsonb),public.create_tracking_session_with_terms(uuid,jsonb),
 public.accept_tracking_request(uuid,uuid,bigint,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
