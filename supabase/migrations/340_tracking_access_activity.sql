-- FEAT-TRK-001. Customer link authority, explicit record opens, private 90-day history.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';

create schema loadgistic_tracking;
revoke all on schema loadgistic_tracking from public,anon,authenticated,service_role;

create table loadgistic_tracking.access_events (
 id uuid primary key default gen_random_uuid(),
 session_id uuid references public.tracking_sessions(id) on delete cascade,
 shipment_id uuid references public.provider_shipments(id) on delete cascade,
 link_id uuid references public.tracking_session_links(id) on delete cascade,
 kind text not null check(kind in ('LINK_SHARED','GUEST_OPENED','OWNER_OPENED','PROVIDER_OPENED','DRIVER_OPENED')),
 open_key bytea not null check(octet_length(open_key)=32),
 occurred_at timestamptz not null default clock_timestamp(),
 check(num_nonnulls(session_id,shipment_id)=1),
 check((kind in ('LINK_SHARED','GUEST_OPENED'))=(link_id is not null)),
 check(link_id is null or session_id is not null),
 unique nulls not distinct(session_id,shipment_id,link_id,kind,open_key)
);
create index tracking_activity_session on loadgistic_tracking.access_events(session_id,occurred_at desc,id desc) where session_id is not null;
create index tracking_activity_shipment on loadgistic_tracking.access_events(shipment_id,occurred_at desc,id desc) where shipment_id is not null;
create index tracking_activity_retention on loadgistic_tracking.access_events(occurred_at,id);
create index tracking_activity_link on loadgistic_tracking.access_events(link_id) where link_id is not null;
create index tracking_link_activity_created on public.tracking_session_links(session_id,created_at desc,id desc);
alter table loadgistic_tracking.access_events enable row level security;
revoke all on loadgistic_tracking.access_events from public,anon,authenticated,service_role;

-- The actual registered owner survives old UI workflows that started on the provider side.
-- An attached business receives its delegated permissions, not ownership of the shipment.
create function loadgistic_tracking.customer_link_owner(actor uuid,s public.tracking_sessions) returns boolean
language sql stable set search_path=pg_catalog,pg_temp as $$
 select coalesce(case when s.origin_kind='BROKER_REQUEST' then
  public.business_workspace_permission(actor,s.workspace_id,'TRACKING') and
  public.business_workspace_permission(actor,s.workspace_id,'TEAM')
 when s.origin_kind='AUTHORIZED_SHIPMENT' then
  public.tracking229_owner_active(actor,s) and (
   s.workspace_id is null or (public.tracking_business_share_active(s.shipment_id,s.workspace_id) and
    public.business_workspace_permission(actor,s.workspace_id,'TRACKING')))
 end,false)
$$;

-- Match the exact shipment and current recipient grant even for account views of completed work.
create function loadgistic_tracking.owner_grant_active(shipment uuid) returns boolean
language sql stable set search_path=pg_catalog,pg_temp as $$
 select exists(select 1 from public.provider_shipments p join public.shipment_party_grants g on g.shipment_id=p.id
  where p.id=shipment and g.party_role='SHIPPER' and g.revoked_at is null
   and (g.expires_at is null or g.expires_at>statement_timestamp())
   and (p.guest_expires_at is null or p.guest_expires_at>statement_timestamp()))
$$;

create function loadgistic_tracking.viewer_side(actor uuid,s public.tracking_sessions,shipment uuid) returns text
language plpgsql stable set search_path=pg_catalog,pg_temp as $$
declare side text;
begin
 if s.origin_kind='BROKER_REQUEST' and public.business_workspace_permission(actor,s.workspace_id,'TRACKING')
  or s.origin_kind='AUTHORIZED_SHIPMENT' and
   public.tracking229_owner_active(actor,s) and loadgistic_tracking.owner_grant_active(shipment) then return 'OWNER';end if;
 if public.provider_tracking_actor_owns_shipment(actor,shipment) is true then
  select case when p.role='DRIVER' or a.is_company_driver then 'DRIVER' else 'PROVIDER' end into side
  from public.profiles p cross join public.provider_tracking_actor_scope(actor) a where p.id=actor;
  return side;
 end if;
 -- Some historical operational shipments have no Tracking session. The
 -- existing exact active business share can still authorize their activity.
 if exists(select 1 from public.tracking_sharing_controls c where c.shipment_id=shipment
  and public.tracking_business_share_active(shipment,c.business_workspace_id)
  and public.business_workspace_permission(actor,c.business_workspace_id,'TRACKING')) then return 'OWNER';end if;
 return null;
end $$;

create function loadgistic_tracking.append_open(session_scope uuid,shipment_scope uuid,link_scope uuid,
 event_kind text,actor uuid,open_id uuid) returns boolean
language plpgsql set search_path=pg_catalog,pg_temp as $$
declare inserted_id uuid;
begin
 if open_id is null then raise exception 'INVALID_TRACKING_INPUT';end if;
 insert into loadgistic_tracking.access_events (session_id,shipment_id,link_id,kind,open_key)
 values (session_scope,shipment_scope,link_scope,event_kind,extensions.digest(coalesce(actor::text,'GUEST')||':'||open_id::text,'sha256'))
 on conflict do nothing returning id into inserted_id;
 return inserted_id is not null;
end $$;

create function public.tracking_access_activity(actor_user_id uuid,target_session_id uuid,target_shipment_id uuid,page_cursor uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare s public.tracking_sessions;shipment uuid;side text;cutoff timestamptz:=statement_timestamp()-interval '90 days';
 cursor_time timestamptz:='infinity';cursor_id uuid:='ffffffff-ffff-ffff-ffff-ffffffffffff';
begin
 if num_nonnulls(target_session_id,target_shipment_id)<>1 then raise exception 'INVALID_TRACKING_INPUT';end if;
 if target_session_id is not null then
  select * into s from public.tracking_sessions where id=target_session_id;
  if not found then raise exception 'NOT_FOUND';end if;
 else
  select * into s from public.tracking_sessions where shipment_id=target_shipment_id;
 end if;
 shipment:=coalesce(s.shipment_id,target_shipment_id);
 side:=loadgistic_tracking.viewer_side(actor_user_id,s,shipment);
 if side is null then raise exception 'NOT_FOUND';end if;
 if page_cursor is not null then
  select item.occurred_at into cursor_time from (
   select e.occurred_at from loadgistic_tracking.access_events e where e.id=page_cursor
    and (e.session_id=s.id or e.shipment_id=shipment) and (
     e.kind in ('GUEST_OPENED','LINK_SHARED') or side='OWNER' and e.kind in ('PROVIDER_OPENED','DRIVER_OPENED')
     or side<>'OWNER' and e.kind='OWNER_OPENED')
   union all
   select l.created_at from public.tracking_session_links l where l.id=page_cursor and l.session_id=s.id
  ) item where item.occurred_at>=cutoff limit 1;
  if not found then raise exception 'INVALID_TRACKING_INPUT';end if;
  cursor_id:=page_cursor;
 end if;
 return (
  with page as materialized (
   select candidate.* from (
    (select e.id,e.kind,e.link_id,e.occurred_at from loadgistic_tracking.access_events e
     where e.session_id=s.id and e.occurred_at>=cutoff and (e.occurred_at,e.id)<(cursor_time,cursor_id) and (
      e.kind in ('GUEST_OPENED','LINK_SHARED') or side='OWNER' and e.kind in ('PROVIDER_OPENED','DRIVER_OPENED')
      or side<>'OWNER' and e.kind='OWNER_OPENED')
     order by e.occurred_at desc,e.id desc limit 101)
    union all
    (select e.id,e.kind,e.link_id,e.occurred_at from loadgistic_tracking.access_events e
     where e.shipment_id=shipment and e.occurred_at>=cutoff and (e.occurred_at,e.id)<(cursor_time,cursor_id) and (
      side='OWNER' and e.kind in ('PROVIDER_OPENED','DRIVER_OPENED') or side<>'OWNER' and e.kind='OWNER_OPENED')
     order by e.occurred_at desc,e.id desc limit 101)
    union all
    (select l.id,'LINK_CREATED',l.id,l.created_at from public.tracking_session_links l
     where l.session_id=s.id and l.created_at>=cutoff and (l.created_at,l.id)<(cursor_time,cursor_id)
     order by l.created_at desc,l.id desc limit 101)
   ) candidate order by candidate.occurred_at desc,candidate.id desc limit 101
  )
  select jsonb_build_object('events',coalesce((
   select jsonb_agg(jsonb_build_object('id',entry.id,'kind',entry.kind,'linkId',entry.link_id,'occurredAt',entry.occurred_at)
    order by entry.occurred_at desc,entry.id desc)
   from (select * from page order by occurred_at desc,id desc limit 100) entry
  ),'[]'::jsonb),'nextCursor',case when (select count(*) from page)>100
   then (select id from page order by occurred_at desc,id desc offset 99 limit 1) end)
 );
end $$;

create function public.record_tracking_access_open(actor_user_id uuid,target_session_id uuid,target_shipment_id uuid,open_id uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare s public.tracking_sessions;shipment uuid;side text;shared_workspace uuid;sharing_owner uuid;
begin
 if num_nonnulls(target_session_id,target_shipment_id)<>1 or open_id is null then raise exception 'INVALID_TRACKING_INPUT';end if;
 if target_session_id is not null then
  select * into s from public.tracking_sessions where id=target_session_id for share;
  if not found then raise exception 'NOT_FOUND';end if;
 else
  select * into s from public.tracking_sessions where shipment_id=target_shipment_id for share;
  s.shipment_id:=coalesce(s.shipment_id,target_shipment_id);
 end if;
 shipment:=s.shipment_id;
 perform public.tracking229_lock_actor(actor_user_id,s);
 if shipment is not null then
  -- Lock the same operational shipment as attach/detach changes and the
  -- exact current assignment/access rows. Check authority after these locks.
  select c.business_workspace_id,c.owner_actor_id into shared_workspace,sharing_owner
   from public.tracking_sharing_controls c where c.shipment_id=shipment for share;
  if shared_workspace is not null then
   perform 1 from public.business_workspaces w where w.id=shared_workspace for share;
   perform 1 from public.business_workspace_members m where m.workspace_id=shared_workspace
    and m.user_id in(actor_user_id,sharing_owner) for share;
  end if;
  perform 1 from public.driver_permissions where user_id=actor_user_id for share;
  perform 1 from public.provider_tracking_recipients where shipment_id=shipment and recipient_role='OWNER' for share;
  perform 1 from public.shipment_party_grants where shipment_id=shipment and party_role='SHIPPER' for share;
 end if;
 side:=loadgistic_tracking.viewer_side(actor_user_id,s,shipment);
 if side is null then raise exception 'NOT_FOUND';end if;
 if shipment is not null then
  -- A historical shipment can gain a canonical session between retries. Keep
  -- its open on the shipment key so either authorized entry uses the same key.
  -- An open before provider acceptance is already saved under the pending session.
  if s.id is not null and exists(select 1 from loadgistic_tracking.access_events e
   where e.session_id=s.id and e.shipment_id is null and e.link_id is null and e.kind=side||'_OPENED'
    and e.open_key=extensions.digest(actor_user_id::text||':'||open_id::text,'sha256')) then return false;end if;
  return loadgistic_tracking.append_open(null,shipment,null,side||'_OPENED',actor_user_id,open_id);
 end if;
 return loadgistic_tracking.append_open(s.id,null,null,side||'_OPENED',actor_user_id,open_id);
end $$;

create function public.record_tracking_customer_share(actor_user_id uuid,target_session_id uuid,target_link_id uuid,open_id uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare s public.tracking_sessions;
begin
 select * into s from public.tracking_sessions where id=target_session_id for share;
 if not found then raise exception 'NOT_FOUND';end if;
 perform public.tracking229_lock_actor(actor_user_id,s);
 if not loadgistic_tracking.customer_link_owner(actor_user_id,s) then raise exception 'FORBIDDEN';end if;
 if public.tracking229_source_active(s) is distinct from true then raise exception 'TRACKING_ACCESS_DENIED';end if;
 perform 1 from public.tracking_session_links l where l.session_id=s.id and l.id=target_link_id
  and l.created_by=actor_user_id and l.revoked_at is null and l.expires_at>clock_timestamp() for share;
 if not found then raise exception 'NOT_FOUND';end if;
 return loadgistic_tracking.append_open(s.id,null,target_link_id,'LINK_SHARED',actor_user_id,open_id);
end $$;

-- Update only the customer-link checks. Pending provider search/acceptance,
-- registered-owner connection, proof, reviews and delegated access keep their
-- existing operational authorities and established lock order.
do $link_policy$
declare item record;definition text;
begin
 for item in select * from (values
  ('public.issue_tracking_session_link(uuid,uuid,text,text,jsonb)',
   'public.tracking229_can_manage(actor_user_id,s)','loadgistic_tracking.customer_link_owner(actor_user_id,s)'),
  ('public.revoke_tracking_session_link(uuid,uuid,uuid)',
   'public.tracking229_can_manage(actor_user_id,s)','loadgistic_tracking.customer_link_owner(actor_user_id,s)'),
  ('public.read_tracking_session_link(text,text)',
   'public.tracking229_can_manage(l.created_by,s)','loadgistic_tracking.customer_link_owner(l.created_by,s)'),
  ('public.tracking_session_detail(uuid,uuid)',
   'manage:=active and public.tracking229_can_manage(actor_user_id,s);',
   'manage:=active and loadgistic_tracking.customer_link_owner(actor_user_id,s);'),
  ('public.tracking_session_detail(uuid,uuid)',
   '''canRevokeLink'',manage','''canRevokeLink'',manage,''canManageRequest'',active and s.state=''PENDING_PROVIDER'' and public.tracking229_can_manage(actor_user_id,s)'),
  ('public.tracking_session_detail(uuid,uuid)',
   'order by l.created_at,l.id)',
   'order by l.is_active desc,l.created_at desc,l.id desc)'),
  ('public.tracking_session_detail(uuid,uuid)',
   'from public.tracking_session_links l where l.session_id=s.id)',
   'from (select x.*,x.revoked_at is null and x.expires_at>statement_timestamp() as is_active from public.tracking_session_links x
    where x.session_id=s.id order by is_active desc,x.created_at desc,x.id desc limit 100) l)')
 ) as patches(signature,anchor,replacement)
 loop
  definition:=pg_get_functiondef(item.signature::regprocedure);
  if length(definition)-length(replace(definition,item.anchor,''))<>length(item.anchor) then
   raise exception 'TRACKING_ACTIVITY_FUNCTION_DRIFT:%',item.signature;
  end if;
  execute replace(definition,item.anchor,item.replacement);
 end loop;
end $link_policy$;

-- Guest credentials are only used to authorize the same customer-safe view
-- this transaction returns. They never enter the history table or projection.
create function public.open_tracking_customer_link(link_digest text,code_digest text,target_session_id uuid,open_id uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare s public.tracking_sessions;l public.tracking_session_links;result jsonb;
begin
 if open_id is null or link_digest is null or code_digest is null or link_digest!~'^[a-f0-9]{64}$'
  or code_digest!~'^[a-f0-9]{64}$' then return null;end if;
 select * into l from public.tracking_session_links x where x.link_digest=open_tracking_customer_link.link_digest
  and x.code_digest=open_tracking_customer_link.code_digest;
 if not found or target_session_id is not null and target_session_id<>l.session_id then return null;end if;
 select * into s from public.tracking_sessions where id=l.session_id for share;
 if not found then return null;end if;
 perform public.tracking229_lock_actor(l.created_by,s);
 perform 1 from public.tracking_session_links where id=l.id for share;
 if s.shipment_id is not null then
  perform 1 from public.tracking_sharing_controls where shipment_id=s.shipment_id for share;
  perform 1 from public.provider_tracking_recipients where shipment_id=s.shipment_id and recipient_role='OWNER' for share;
  perform 1 from public.shipment_party_grants where shipment_id=s.shipment_id and party_role='SHIPPER' for share;
 end if;
 result:=public.read_tracking_session_link(link_digest,code_digest);
 if result is null or (result->>'expiresAt')::timestamptz<=clock_timestamp() then return null;end if;
 perform loadgistic_tracking.append_open(s.id,null,l.id,'GUEST_OPENED',null,open_id);
 return result;
end $$;

create function loadgistic_tracking.purge_access_events(requested_limit integer) returns void
language sql set search_path=pg_catalog,pg_temp as $$
 delete from loadgistic_tracking.access_events e using (
  select id from loadgistic_tracking.access_events where occurred_at<statement_timestamp()-interval '90 days'
  order by occurred_at,id limit greatest(1,least(coalesce(requested_limit,100),500)) for update skip locked
 ) expired where e.id=expired.id
$$;

do $retention$
declare definition text:=pg_get_functiondef('public.provider_tracking_guest_cleanup(integer)'::regprocedure);
anchor text:='  select coalesce(array_agg(expired.id),';
begin
 if length(definition)-length(replace(definition,anchor,''))<>length(anchor) then
  raise exception 'TRACKING_ACTIVITY_RETENTION_DRIFT';
 end if;
 execute replace(definition,anchor,'  perform loadgistic_tracking.purge_access_events(requested_limit);'||E'\n'||anchor);
end $retention$;

revoke all on all functions in schema loadgistic_tracking from public,anon,authenticated,service_role;
revoke all on function public.tracking_access_activity(uuid,uuid,uuid,uuid),public.record_tracking_access_open(uuid,uuid,uuid,uuid),
 public.record_tracking_customer_share(uuid,uuid,uuid,uuid),public.open_tracking_customer_link(text,text,uuid,uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.tracking_access_activity(uuid,uuid,uuid,uuid),public.record_tracking_access_open(uuid,uuid,uuid,uuid),
 public.record_tracking_customer_share(uuid,uuid,uuid,uuid),public.open_tracking_customer_link(text,text,uuid,uuid) to service_role;
notify pgrst,'reload schema';
commit;
