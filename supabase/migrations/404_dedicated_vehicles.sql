-- FEAT-CON-001 / FEAT-TRK-001. A dispatch commitment grants no access.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- Store both decisions and the original relationship. Keep the audit trail
-- independent of personal accounts, deleted shares and future reconnections.
create table loadgistic_tracking.vehicle_agreements (
 id uuid primary key default gen_random_uuid(),
 connection_id uuid not null,
 workspace_id uuid not null,
 vehicle_id uuid not null,
 grant_id uuid not null,
 days smallint not null check(days in (1,7,30)),
 proposed_by uuid not null,
 from_team boolean not null,
 proposer_revision bigint,
 proposed_at timestamptz not null,
 accepted_by uuid,
 accepted_at timestamptz,
 expires_at timestamptz not null,
 closed_by uuid,
 closed_at timestamptz,
 reason text check(reason in ('END','CANCEL','DECLINE','SUPERSEDED','DISCONNECT','REVOKED')),
 check((accepted_by is null)=(accepted_at is null)),
 check(accepted_by is distinct from proposed_by),
 check((closed_at is null)=(reason is null)),
 check(expires_at>proposed_at)
);
alter table loadgistic_tracking.vehicle_agreements enable row level security;
revoke all on loadgistic_tracking.vehicle_agreements from public,anon,authenticated,service_role;
create index agreements_by_vehicle on loadgistic_tracking.vehicle_agreements(vehicle_id,expires_at) where closed_at is null;
create index agreements_by_connection on loadgistic_tracking.vehicle_agreements(connection_id,vehicle_id,expires_at) where closed_at is null;
create index agreements_by_grant on loadgistic_tracking.vehicle_agreements(grant_id) where closed_at is null;

create function loadgistic_tracking.release_vehicle_agreement() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 if tg_table_name='account_connections' then
  update loadgistic_tracking.vehicle_agreements set closed_at=clock_timestamp(),reason='DISCONNECT'
   where connection_id=old.id and closed_at is null and expires_at>clock_timestamp();
 else
  if tg_op='UPDATE' and new.revoked_at is null then return null;end if;
  update loadgistic_tracking.vehicle_agreements set closed_at=clock_timestamp(),reason='REVOKED'
   where grant_id=old.id and closed_at is null and expires_at>clock_timestamp();
 end if;
 return null;
end $$;
create trigger agreement_disconnect after update of status on public.account_connections
 for each row when (old.status='ACCEPTED' and new.status<>'ACCEPTED')
 execute function loadgistic_tracking.release_vehicle_agreement();
create trigger agreement_connection_removed after delete on public.account_connections
 for each row execute function loadgistic_tracking.release_vehicle_agreement();
create trigger agreement_private_share_removed after update of revoked_at or delete on public.account_capacity_grants
 for each row execute function loadgistic_tracking.release_vehicle_agreement();
create trigger agreement_legacy_share_removed after update of revoked_at or delete on public.business_capacity_grants
 for each row execute function loadgistic_tracking.release_vehicle_agreement();

-- All assignment paths and agreement decisions serialize on the same vehicle.
-- Do not put this restriction inside the capacity grant. Sharing, tracking
-- already agreed freight and the right to start new work have separate rules.
create function loadgistic_tracking.dispatch_available(vehicle uuid,team uuid)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select not exists(select from loadgistic_tracking.vehicle_agreements a
  where a.vehicle_id=vehicle and a.workspace_id is distinct from team
   and a.accepted_at is not null and a.closed_at is null and a.expires_at>statement_timestamp())
$$;

create function loadgistic_tracking.guard_vehicle_dispatch() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare vehicle uuid; team uuid;
begin
 if tg_table_name='tracking_sessions' then
  if new.state not in ('PENDING_PROVIDER','CONNECTED') or new.requested_vehicle_id is null then return null;end if;
  vehicle:=new.requested_vehicle_id;
  team:=new.workspace_id;
 else
  if tg_op='UPDATE' and old.assigned_vehicle_id is not distinct from new.assigned_vehicle_id then return null;end if;
  -- An initiated shipment is registered first, then attached to its team.
  -- Check the final binding at commit time. NULL also conflicts when reserved.
  select p.assigned_vehicle_id,s.workspace_id into vehicle,team from public.provider_shipments p
   left join public.tracking_sessions s on s.shipment_id=p.id where p.id=new.id;
  if vehicle is null then return null;end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended('dedicated:'||vehicle,0));
 if not loadgistic_tracking.dispatch_available(vehicle,team) then raise exception 'VEHICLE_DEDICATED';end if;
 return null;
end $$;
create trigger dedicated_request after insert or update of state,requested_vehicle_id,workspace_id on public.tracking_sessions
 for each row execute function loadgistic_tracking.guard_vehicle_dispatch();
create constraint trigger dedicated_shipment after insert or update of assigned_vehicle_id on public.provider_shipments
 deferrable initially deferred for each row execute function loadgistic_tracking.guard_vehicle_dispatch();

-- Exclude conflicting matches before the 25-result cap. The triggers remain
-- authoritative for requests selected before the agreement became effective.
do $targets$
declare def text:=pg_get_functiondef('public.tracking_request_targets(uuid,text,uuid)'::regprocedure);
 anchor text:='where loadgistic_identity.dispatch_vehicle_grant(workspace,v.id) is not null';
begin
 if length(def)-length(replace(def,anchor,''))<>length(anchor) then raise exception 'TRACKING_TARGETS_CHANGED';end if;
 execute replace(def,anchor,anchor||' and loadgistic_tracking.dispatch_available(v.id,workspace)');
end $targets$;

create function public.manage_vehicle_agreements(actor_user_id uuid,requested_workspace_id uuid,required_membership_revision bigint,
 partner_id uuid,requested_page integer,command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare
 actor record; partner public.account_connections%rowtype; offer loadgistic_tracking.vehicle_agreements%rowtype;
 team uuid; vehicle uuid; grant_key uuid; team_side boolean; action_name text:=command->>'action';
 stamp timestamptz; size_per_page constant integer:=8;
begin
 if requested_page is null or requested_page not between 1 and 10000 or jsonb_typeof(command) is distinct from 'object'
 then raise exception 'DIRECTORY_INVALID_INPUT';end if;
 if command<>'{}'::jsonb and (
  action_name is null or case when action_name='PROPOSE' then
   command-'{action,vehicleId,days}'::text[]<>'{}'::jsonb or not command?'vehicleId'
   or jsonb_typeof(command->'days') is distinct from 'number' or command->>'days' not in ('1','7','30')
  else action_name not in ('ACCEPT','DECLINE','CANCEL','END') or command-'{action,agreementId}'::text[]<>'{}'::jsonb
   or not command?'agreementId' end)
 then raise exception 'DIRECTORY_INVALID_INPUT';end if;
 if action_name is not null and requested_workspace_id is not null then
  perform 1 from public.business_workspaces where id=requested_workspace_id for share;
  perform 1 from public.business_workspace_members where workspace_id=requested_workspace_id and user_id=actor_user_id for share;
 end if;
 select * into actor from loadgistic_identity.partner_actor(actor_user_id,requested_workspace_id,required_membership_revision,false);
 if not found or actor.can_manage is not true or actor.subject_kind not in ('BUSINESS','ORGANIZATION','PROVIDER_PROFILE')
 then raise exception 'DIRECTORY_FORBIDDEN';end if;
 select * into partner from public.account_connections c where c.id=partner_id and c.status='ACCEPTED'
  and ((c.requester_kind=actor.subject_kind and c.requester_id=actor.subject_id)
   or (c.recipient_kind=actor.subject_kind and c.recipient_id=actor.subject_id))
  and ((c.requester_kind='BUSINESS' and c.recipient_kind in ('ORGANIZATION','PROVIDER_PROFILE'))
   or (c.recipient_kind='BUSINESS' and c.requester_kind in ('ORGANIZATION','PROVIDER_PROFILE')))
  and loadgistic_identity.partner_same_scope(c.requester_kind,c.requester_id,c.recipient_kind,c.recipient_id)
  for share;
 if not found then raise exception 'DIRECTORY_FORBIDDEN';end if;
 team:=case when partner.requester_kind='BUSINESS' then partner.requester_id else partner.recipient_id end;
 team_side:=actor.subject_kind='BUSINESS';
 if action_name is not null then
  if action_name='PROPOSE' then vehicle:=(command->>'vehicleId')::uuid;
  else select a.vehicle_id into vehicle from loadgistic_tracking.vehicle_agreements a
    where a.connection_id=partner_id and a.id=(command->>'agreementId')::uuid;
  end if;
  if vehicle is null then raise exception 'AGREEMENT_CONFLICT';end if;
  if action_name in ('PROPOSE','ACCEPT') then
   perform 1 from public.vehicles where id=vehicle and active for share;
   if not found or public.business_network_active(team) is not true
    or loadgistic_identity.vehicle_partner_connection(team,vehicle) is distinct from partner_id
   then raise exception 'DIRECTORY_FORBIDDEN';end if;
   grant_key:=loadgistic_identity.dispatch_vehicle_grant(team,vehicle);
   perform 1 from public.account_capacity_grants where id=grant_key and revoked_at is null for share;
   if not found then
    perform 1 from public.business_capacity_grants where id=grant_key and revoked_at is null for share;
    if not found then raise exception 'DIRECTORY_FORBIDDEN';end if;
   end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('dedicated:'||vehicle,0));
  stamp:=clock_timestamp();
  if action_name='PROPOSE' then
   if exists(select from loadgistic_tracking.vehicle_agreements a where a.vehicle_id=vehicle
    and a.closed_at is null and a.expires_at>stamp and (a.connection_id=partner_id or a.accepted_at is not null))
   then raise exception 'AGREEMENT_CONFLICT';end if;
   insert into loadgistic_tracking.vehicle_agreements(connection_id,workspace_id,vehicle_id,grant_id,days,proposed_by,from_team,proposer_revision,proposed_at,expires_at)
    values(partner_id,team,vehicle,grant_key,(command->>'days')::smallint,actor_user_id,team_side,required_membership_revision,stamp,stamp+interval '48 hours');
  else
   select * into offer from loadgistic_tracking.vehicle_agreements a
    where a.id=(command->>'agreementId')::uuid and a.connection_id=partner_id and a.closed_at is null and a.expires_at>stamp for update;
   if not found then raise exception 'AGREEMENT_CONFLICT';end if;
   if (offer.accepted_at is not null)<>(action_name='END')
    or (action_name='CANCEL' and offer.from_team<>team_side)
    or (action_name in ('ACCEPT','DECLINE') and (offer.from_team=team_side or offer.proposed_by=actor_user_id))
   then raise exception 'DIRECTORY_FORBIDDEN';end if;
   if action_name='ACCEPT' then
    -- A removed manager's unaccepted offer cannot bind the other account.
    if offer.from_team then
     perform 1 from public.business_workspace_members m where m.user_id=offer.proposed_by and m.workspace_id=team
      and m.active and m.revision=offer.proposer_revision and public.business_workspace_permission(m.user_id,team,'TEAM') for share;
    else
     perform 1 from public.directory_actor_account(offer.proposed_by) a where a.can_manage and
      ((a.subject_kind=partner.requester_kind and a.subject_id=partner.requester_id)
       or (a.subject_kind=partner.recipient_kind and a.subject_id=partner.recipient_id)) and a.subject_kind<>'BUSINESS';
    end if;
    if not found then raise exception 'AGREEMENT_CONFLICT';end if;
    if offer.grant_id<>grant_key or exists(select from public.provider_shipments p
      left join public.tracking_sessions s on s.shipment_id=p.id
      where p.assigned_vehicle_id=vehicle and p.operational_status not in ('COMPLETED','CANCELLED')
       and s.workspace_id is distinct from team)
      or not loadgistic_tracking.dispatch_available(vehicle,team)
    then raise exception 'AGREEMENT_CONFLICT';end if;
    update loadgistic_tracking.vehicle_agreements set accepted_by=actor_user_id,accepted_at=stamp,
     expires_at=stamp+offer.days*interval '24 hours' where id=offer.id;
    update loadgistic_tracking.vehicle_agreements set closed_at=stamp,reason='SUPERSEDED'
     where vehicle_id=vehicle and id<>offer.id and accepted_at is null and closed_at is null and expires_at>stamp;
   else
    update loadgistic_tracking.vehicle_agreements set closed_at=stamp,closed_by=actor_user_id,reason=action_name where id=offer.id;
   end if;
  end if;
 end if;

 return (
  with shared as materialized (
   select g.vehicle_id from public.account_capacity_grants g
    where g.connection_id=partner_id and g.recipient_kind='BUSINESS' and g.recipient_id=team and g.revoked_at is null
   union
   select g.vehicle_id from public.business_capacity_grants g where g.workspace_id=team and g.revoked_at is null
  ), eligible as (
   select v.id,v.platform_number from shared join public.vehicles v on v.id=shared.vehicle_id
    where loadgistic_identity.vehicle_partner_connection(team,v.id)=partner_id
     and loadgistic_identity.dispatch_vehicle_grant(team,v.id) is not null
  ), rows as materialized (
   select case when a.accepted_at is null and a.from_team<>team_side then 0 when a.id is not null then 1 else 2 end as priority,
    coalesce(v.id,a.vehicle_id) as vehicle_id,v.platform_number,a.id,a.days,a.expires_at,a.accepted_at,a.from_team
    from eligible v full join (select * from loadgistic_tracking.vehicle_agreements
     where connection_id=partner_id and closed_at is null and expires_at>clock_timestamp()) a on a.vehicle_id=v.id
  ), bounds as (
   select count(*) total,greatest(1,(count(*)+size_per_page-1)/size_per_page) pages from rows
  ), numbered as (
   select b.*,least(requested_page,b.pages) pn from bounds b
  )
  select jsonb_build_object('total',n.total,'pageCount',n.pages,'page',n.pn,'items',
    coalesce((select jsonb_agg(jsonb_build_object('vehicleId',r.vehicle_id,'number',coalesce(r.platform_number,''),
     'agreement',case when r.id is not null then jsonb_build_object('id',r.id,'days',r.days,'expiresAt',r.expires_at,
      'status',case when r.accepted_at is not null then 'ACTIVE' when r.from_team=team_side then 'OUTGOING' else 'INCOMING' end) end)
      order by r.priority,r.platform_number,r.vehicle_id) from (
       select * from rows order by priority,platform_number,vehicle_id
       offset (n.pn-1)*size_per_page limit size_per_page
      ) r),'[]'::jsonb)) from numbered n
 );
exception when invalid_text_representation then raise exception 'DIRECTORY_INVALID_INPUT';
end $$;

revoke all on function loadgistic_tracking.dispatch_available(uuid,uuid),loadgistic_tracking.guard_vehicle_dispatch(),
 loadgistic_tracking.release_vehicle_agreement(),public.manage_vehicle_agreements(uuid,uuid,bigint,uuid,integer,jsonb)
 from public,anon,authenticated,service_role;
grant execute on function public.manage_vehicle_agreements(uuid,uuid,bigint,uuid,integer,jsonb) to service_role;
-- Reuse the authorized connection page. Only managers get a task cue.
-- Older clients and partner selectors retain the original strict payload.
create function public.workspace_partner_agreements_page(actor_user_id uuid,requested_workspace_id uuid,
 required_membership_revision bigint,requested_page integer,accepted_only boolean)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare listing jsonb;
begin
 if accepted_only is not false then raise exception 'DIRECTORY_INVALID_INPUT';end if;
 listing:=public.workspace_account_connection_page(actor_user_id,requested_workspace_id,required_membership_revision,requested_page,false);
 return jsonb_set(listing,'{items}',coalesce((
   select jsonb_agg(case when offer.label is null then entry else entry||jsonb_build_object('agreementStatus',offer.label) end order by ordinal)
   from jsonb_array_elements(listing->'items') with ordinality rows(entry,ordinal)
   left join lateral (
    select case when a.accepted_at is not null then 'ACTIVE'
     when a.from_team=(requested_workspace_id is not null) then 'OUTGOING' else 'INCOMING' end label
    from loadgistic_tracking.vehicle_agreements a where a.connection_id=(entry->>'id')::uuid
      and entry->>'canManage'='true' and entry->>'status'='ACCEPTED' and entry#>>'{account,kind}'<>'UNAVAILABLE'
      and a.closed_at is null and a.expires_at>statement_timestamp()
    order by case when a.accepted_at is null and a.from_team<>(requested_workspace_id is not null) then 0
     when a.accepted_at is null then 1 else 2 end limit 1
   ) offer on true
  ),'[]'::jsonb));
end $$;
revoke all on function public.workspace_partner_agreements_page(uuid,uuid,bigint,integer,boolean) from public,anon,authenticated,service_role;
grant execute on function public.workspace_partner_agreements_page(uuid,uuid,bigint,integer,boolean) to service_role;
notify pgrst,'reload schema';
commit;
