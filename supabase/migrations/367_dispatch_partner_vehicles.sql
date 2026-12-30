-- FEAT-CON-001 / FEAT-TRK-001. A public listing or a connection to an
-- employee cannot authorize access to a transporter's vehicles.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create function loadgistic_identity.vehicle_partner_connection(workspace uuid,vehicle uuid)
returns uuid language sql stable set search_path=pg_catalog,pg_temp as $$
 select c.id from public.vehicles v join public.account_connections c on c.status='ACCEPTED'
  and ((c.requester_kind='BUSINESS' and c.requester_id=workspace and (
      c.recipient_kind='ORGANIZATION' and c.recipient_id=v.organization_id
      or c.recipient_kind='PROVIDER_PROFILE' and c.recipient_id=v.provider_profile_id))
   or (c.recipient_kind='BUSINESS' and c.recipient_id=workspace and (
      c.requester_kind='ORGANIZATION' and c.requester_id=v.organization_id
      or c.requester_kind='PROVIDER_PROFILE' and c.requester_id=v.provider_profile_id)))
 where v.id=vehicle and v.active order by c.id limit 1
$$;

-- Keep authorized driver-managed shares, but require the fleet relationship
-- too. Keep legacy team grants readable only within that same relationship.
do $guards$
declare item record; definition text;
begin
 for item in select * from (values
  ('public.account_capacity_grant_valid(uuid)',
   $old$and public.provider_vehicle_discovery_allows(g.vehicle_id)$old$,
   $new$and (g.recipient_kind<>'BUSINESS' or (c.requester_kind<>'DRIVER' and c.recipient_kind<>'DRIVER')
    or loadgistic_identity.vehicle_partner_connection(g.recipient_id,g.vehicle_id) is not null)
   and public.provider_vehicle_discovery_allows(g.vehicle_id)$new$),
  ('public.grant_account_capacity_access(uuid,uuid,uuid,boolean,integer)',
   $old$if recipient_kind<>'BUSINESS'$old$,
   $new$if recipient_kind<>'BUSINESS'
   or (actor.subject_kind='DRIVER' and loadgistic_identity.vehicle_partner_connection(recipient_id,target_vehicle_id) is null)$new$),
  ('loadgistic_identity.account_directory_network_sizes(uuid,uuid,bigint,boolean,text[],uuid[])',
   $old$where g.workspace_id=input.account_id and g.revoked_at is null$old$,
   $new$where g.workspace_id=input.account_id and g.revoked_at is null
      and loadgistic_identity.vehicle_partner_connection(g.workspace_id,g.vehicle_id) is not null
      and public.private_capacity_actor_controls_vehicle(g.created_by,g.vehicle_id)$new$),
  ('public.business_capacity_rows(uuid,uuid,timestamptz,uuid,integer,jsonb)',
   $old$where g.workspace_id=target_workspace_id and g.revoked_at is null$old$,
   $new$where g.workspace_id=target_workspace_id and g.revoked_at is null
       and loadgistic_identity.vehicle_partner_connection(g.workspace_id,g.vehicle_id) is not null
       and public.private_capacity_actor_controls_vehicle(g.created_by,g.vehicle_id)$new$)
 ) as changes(signature,anchor,replacement)
 loop
  definition:=pg_get_functiondef(item.signature::regprocedure);
  if length(definition)-length(replace(definition,item.anchor,''))<>length(item.anchor)
  then raise exception 'DISPATCH_SOURCE_CHANGED %',item.signature;end if;
  execute replace(definition,item.anchor,item.replacement);
 end loop;
end $guards$;

-- A cargo report need not exist yet. A valid private sharing decision must.
create function loadgistic_identity.dispatch_vehicle_grant(workspace uuid,vehicle uuid)
returns uuid language sql stable set search_path=pg_catalog,pg_temp as $$
 select grants.id from (
 select g.id,0 as source,g.created_at from public.account_capacity_grants g
  where g.recipient_kind='BUSINESS' and g.recipient_id=workspace and g.vehicle_id=vehicle
   and g.revoked_at is null and public.account_capacity_grant_valid(g.id)
 union all
 select g.id,1,g.created_at from public.business_capacity_grants g
  where g.workspace_id=workspace and g.vehicle_id=vehicle and g.revoked_at is null
   and loadgistic_identity.vehicle_partner_connection(workspace,vehicle) is not null
   and public.private_capacity_actor_controls_vehicle(g.created_by,vehicle)
   and public.capacity_sharing_mode(vehicle) in ('PRIVATE','BOTH')
   and public.business_network_active(workspace)
   and public.directory_account_review_scope('BUSINESS',workspace)=public.business_vehicle_review_scope(vehicle)
   and public.provider_vehicle_discovery_allows(vehicle)
 ) grants order by grants.source,grants.created_at,grants.id limit 1
$$;
create or replace function public.cargo_photo_workspace_granted(target_workspace_id uuid,target_vehicle_id uuid)
returns boolean language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select loadgistic_identity.dispatch_vehicle_grant(target_workspace_id,target_vehicle_id) is not null
$$;
create or replace function public.business_shared_partial_load_context(target_workspace_id uuid,target_vehicle_id uuid)
returns text language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select public.partial_load_owner_context(target_vehicle_id)
 where loadgistic_identity.dispatch_vehicle_grant(target_workspace_id,target_vehicle_id) is not null
$$;

create or replace function public.tracking_request_targets(workspace uuid,term text,exact_vehicle uuid default null)
returns table(vehicle_id uuid,driver_id uuid,label text,connected boolean)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 with shared as materialized (
  select g.vehicle_id from public.account_capacity_grants g
   where g.recipient_kind='BUSINESS' and g.recipient_id=workspace and g.revoked_at is null
    and (exact_vehicle is null or g.vehicle_id=exact_vehicle)
  union
  select g.vehicle_id from public.business_capacity_grants g
   where g.workspace_id=workspace and g.revoked_at is null and (exact_vehicle is null or g.vehicle_id=exact_vehicle)
 ), candidates as materialized (
  select v.id,v.platform_number,public.capacity_active_driver_id(v.id) as driver_id,
   public.directory_account_summary(case when v.organization_id is not null then 'ORGANIZATION' else 'PROVIDER_PROFILE' end,
    coalesce(v.organization_id,v.provider_profile_id)) as summary
  from shared g join public.vehicles v on v.id=g.vehicle_id
  where loadgistic_identity.dispatch_vehicle_grant(workspace,v.id) is not null
 ), identities as (
  select c.*,public.public_person_first_name(d.id) as driver_name
  from candidates c join public.profiles d on d.id=c.driver_id and d.active
 )
 select i.id,i.driver_id,concat_ws(' · ',i.platform_number,nullif(i.driver_name,''),i.summary->>'name'),true
 from identities i where exact_vehicle is not null or position(lower(public.canonical_vehicle_number(term)) in
  lower(concat_ws(' ',i.platform_number,i.driver_name,i.summary->>'name',i.summary->>'handle')))>0
 order by i.platform_number,i.id limit 25
$$;

-- Bind the request to the original connection and share. A later reconnection
-- or a new grant cannot bring a withdrawn permission back to life.
alter table public.tracking_sessions add column requested_connection_id uuid,add column requested_grant_id uuid;
update public.tracking_sessions s set
 requested_connection_id=loadgistic_identity.vehicle_partner_connection(s.workspace_id,s.requested_vehicle_id),
 requested_grant_id=loadgistic_identity.dispatch_vehicle_grant(s.workspace_id,s.requested_vehicle_id)
where s.state='PENDING_PROVIDER' and s.requested_vehicle_id is not null;

create function loadgistic_identity.dispatch_request_current(s public.tracking_sessions)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select coalesce(s.requested_connection_id=loadgistic_identity.vehicle_partner_connection(s.workspace_id,s.requested_vehicle_id)
  and s.requested_grant_id=loadgistic_identity.dispatch_vehicle_grant(s.workspace_id,s.requested_vehicle_id)
  and s.requested_driver_id=public.capacity_active_driver_id(s.requested_vehicle_id)
  and exists(select 1 from public.profiles p where p.id=s.requested_driver_id and p.active),false)
$$;

create function loadgistic_identity.bind_dispatch_request() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare relation uuid;share_id uuid;failure text;
begin
 if old.state<>'PENDING_PROVIDER' or new.state='CANCELLED' then return new;end if;
 if new.requested_vehicle_id is null and new.state='PENDING_PROVIDER' then
  new.requested_connection_id:=null;new.requested_grant_id:=null;return new;
 end if;
 failure:=case when new.state='CONNECTED' then 'TRACKING_ACCESS_DENIED' else 'TRACKING_SESSION_CHANGED' end;
 relation:=loadgistic_identity.vehicle_partner_connection(new.workspace_id,new.requested_vehicle_id);
 perform 1 from public.account_connections c where c.id=relation and c.status='ACCEPTED' for share;
 if not found then raise exception '%',failure;end if;
 perform 1 from public.vehicles v where v.id=new.requested_vehicle_id for share;
 perform 1 from public.driver_vehicle_assignments a where a.vehicle_id=new.requested_vehicle_id and a.active for share;
 share_id:=loadgistic_identity.dispatch_vehicle_grant(new.workspace_id,new.requested_vehicle_id);
 perform 1 from public.account_capacity_grants g join public.account_connections c on c.id=g.connection_id
  where g.id=share_id for share of g,c;
 if not found then
  perform 1 from public.business_capacity_grants g where g.id=share_id for share;
 end if;
 new.requested_connection_id:=relation;
 new.requested_grant_id:=share_id;
 if not loadgistic_identity.dispatch_request_current(new)
  or (new.state='CONNECTED' and (old.requested_connection_id is distinct from relation or old.requested_grant_id is distinct from share_id))
 then raise exception '%',failure;end if;
 return new;
end $$;
create trigger bind_dispatch_request before update of requested_vehicle_id,state on public.tracking_sessions
 for each row execute function loadgistic_identity.bind_dispatch_request();

-- Preserve the existing assignment checks for declining stale requests.
-- Only a still-shared vehicle can receive a pending request or accept it.
do $eligibility$
declare definition text;
begin
 definition:=pg_get_functiondef('public.tracking_request_eligible(uuid,public.tracking_sessions)'::regprocedure);
 execute replace(definition,'FUNCTION public.tracking_request_eligible(','FUNCTION loadgistic_identity.request_actor_eligible(');
 definition:=pg_get_functiondef('public.decline_tracking_request(uuid,uuid,bigint)'::regprocedure);
 if strpos(definition,'public.tracking_request_eligible(')=0 then raise exception 'DECLINE_REQUEST_SOURCE_CHANGED';end if;
 execute replace(definition,'public.tracking_request_eligible(','loadgistic_identity.request_actor_eligible(');
 -- Hide stale labels and partial-load information. A fresh selection uses
 -- the original shipment and revision and requires a new provider decision.
 definition:=pg_get_functiondef('public.manage_tracking_request(uuid,uuid,jsonb)'::regprocedure);
 if strpos(definition,$anchor$case action_name
 when 'SEARCH' then$anchor$)=0 then raise exception 'SEARCH_REQUEST_SOURCE_CHANGED';end if;
 execute replace(definition,$anchor$case action_name
 when 'SEARCH' then$anchor$,$fixed$case action_name
 when 'SEARCH' then
  if s.requested_vehicle_id is not null and not loadgistic_identity.dispatch_request_current(s) then
   s.requested_vehicle_id:=null;s.requested_label:=null;s.request_resolution:='WITHDRAWN';
  end if;$fixed$);
end $eligibility$;
create or replace function public.tracking_request_eligible(actor uuid,s public.tracking_sessions)
returns boolean language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select coalesce(loadgistic_identity.request_actor_eligible(actor,s)
  and loadgistic_identity.dispatch_request_current(s),false)
$$;

revoke all on function loadgistic_identity.vehicle_partner_connection(uuid,uuid),
 loadgistic_identity.dispatch_vehicle_grant(uuid,uuid),loadgistic_identity.bind_dispatch_request(),
 loadgistic_identity.dispatch_request_current(public.tracking_sessions),
 loadgistic_identity.request_actor_eligible(uuid,public.tracking_sessions) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
