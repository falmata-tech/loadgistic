-- FEAT-TRK-001 / FEAT-ENT-001. Dispatch is an explicit office duty.
-- Never treat it as TEAM, owner, proof, link or GPS agreement authority.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create table loadgistic_tracking.dispatch_delegations (
 workspace_id uuid not null,
 user_id uuid not null,
 membership_revision bigint not null check(membership_revision>0),
 granted_at timestamptz not null default now(),
 primary key(workspace_id,user_id),
 foreign key(workspace_id,user_id) references public.business_workspace_members(workspace_id,user_id) on delete cascade
);
alter table loadgistic_tracking.dispatch_delegations enable row level security;
revoke all on loadgistic_tracking.dispatch_delegations from public,anon,authenticated,service_role;

-- The revision check below invalidates grants immediately. Also delete the
-- old grant on permission changes so reactivating a membership never revives it.
create function loadgistic_tracking.clear_dispatch_delegation() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 delete from loadgistic_tracking.dispatch_delegations d
  where d.workspace_id=old.workspace_id and d.user_id=old.user_id;
 return new;
end $$;
create trigger clear_dispatch_delegation after update on public.business_workspace_members
 for each row when (old.revision is distinct from new.revision or old.role is distinct from new.role
  or old.active is distinct from new.active or old.can_view_capacity is distinct from new.can_view_capacity
  or old.can_view_tracking is distinct from new.can_view_tracking)
 execute function loadgistic_tracking.clear_dispatch_delegation();

-- Existing managers can still prepare drafts before verification. SEARCH
-- and SELECT retain their separate, live business_network_active gate.
create function loadgistic_tracking.can_dispatch(actor uuid,workspace uuid)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select coalesce(public.business_workspace_permission(actor,workspace,'TRACKING') and (
  public.business_workspace_permission(actor,workspace,'TEAM') or exists(
   select from loadgistic_tracking.dispatch_delegations d
   join public.business_workspace_members m using(workspace_id,user_id)
   where d.workspace_id=workspace and d.user_id=actor and d.membership_revision=m.revision
    and m.active and m.role='STAFF' and m.can_view_tracking and m.can_view_capacity
    and public.business_workspace_permission(actor,workspace,'CAPACITY')
  )),false);
$$;

create function public.tracking_dispatch_access(actor_user_id uuid,target_workspace_id uuid,command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare subject uuid;member public.business_workspace_members%rowtype;manager boolean;
 enabled boolean;previous boolean;members jsonb:='[]';
begin
 if jsonb_typeof(command) is distinct from 'object' then raise exception 'INVALID_BUSINESS_INPUT';end if;
 if command<>'{}'::jsonb then
  -- Same serialization order as team edits, request creation and selection.
  perform 1 from public.business_workspaces w where w.id=target_workspace_id for update;
  perform 1 from public.business_workspace_members m where m.workspace_id=target_workspace_id and m.user_id=actor_user_id for share;
 end if;
 if public.business_workspace_permission(actor_user_id,target_workspace_id,'ACCESS') is not true
 then raise exception 'BUSINESS_FORBIDDEN';end if;
 manager:=public.business_workspace_permission(actor_user_id,target_workspace_id,'TEAM');
 if command<>'{}'::jsonb then
  if manager is not true then raise exception 'BUSINESS_FORBIDDEN';end if;
  if exists(select from jsonb_object_keys(command) k where k not in('userId','revision','enabled','expectedEnabled'))
    or jsonb_typeof(command->'userId') is distinct from 'string'
    or command->>'userId'!~*'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    or jsonb_typeof(command->'revision') is distinct from 'number' or command->>'revision'!~'^[1-9][0-9]{0,14}$'
    or jsonb_typeof(command->'enabled') is distinct from 'boolean'
    or jsonb_typeof(command->'expectedEnabled') is distinct from 'boolean'
    or command->'enabled'=command->'expectedEnabled'
  then raise exception 'INVALID_BUSINESS_INPUT';end if;
  subject:=(command->>'userId')::uuid;enabled:=(command->>'enabled')::boolean;
  select * into member from public.business_workspace_members m
    where m.workspace_id=target_workspace_id and m.user_id=subject for update;
  if not found or subject=actor_user_id or member.role<>'STAFF' then raise exception 'BUSINESS_FORBIDDEN';end if;
  select exists(select from loadgistic_tracking.dispatch_delegations d where d.workspace_id=target_workspace_id
    and d.user_id=subject and d.membership_revision=member.revision) into previous;
  if member.revision<>(command->>'revision')::bigint or previous<>(command->>'expectedEnabled')::boolean
  then raise exception 'BUSINESS_REVISION_CONFLICT';end if;
  if enabled then
   if not member.active or public.business_workspace_permission(subject,target_workspace_id,'TRACKING') is not true
     or public.business_workspace_permission(subject,target_workspace_id,'CAPACITY') is not true
     or public.business_workspace_permission(actor_user_id,target_workspace_id,'TRACKING') is not true
     or public.business_workspace_permission(actor_user_id,target_workspace_id,'CAPACITY') is not true
   then raise exception 'BUSINESS_FORBIDDEN';end if;
   perform public.require_content_policy(actor_user_id);
   insert into loadgistic_tracking.dispatch_delegations(workspace_id,user_id,membership_revision)
    values(target_workspace_id,subject,member.revision);
  else
   -- Keep security revocations available after a verification or plan lapse.
   delete from loadgistic_tracking.dispatch_delegations d where d.workspace_id=target_workspace_id and d.user_id=subject;
  end if;
  insert into public.business_workspace_audit(workspace_id,actor_user_id,action,subject_id)
   values(target_workspace_id,actor_user_id,case when enabled then 'DISPATCH_GRANTED' else 'DISPATCH_REVOKED' end,subject);
 end if;
 if manager then
  select coalesce(jsonb_agg(jsonb_build_object('userId',m.user_id,'revision',m.revision,'enabled',d.user_id is not null)
   order by m.user_id),'[]'::jsonb) into members
  from public.business_workspace_members m left join loadgistic_tracking.dispatch_delegations d
   on d.workspace_id=m.workspace_id and d.user_id=m.user_id and d.membership_revision=m.revision
  where m.workspace_id=target_workspace_id and m.user_id<>actor_user_id and m.active and m.role='STAFF'
    and m.can_view_tracking and m.can_view_capacity and public.business_workspace_permission(m.user_id,m.workspace_id,'ACCESS');
 end if;
 return jsonb_build_object('canDispatch',loadgistic_tracking.can_dispatch(actor_user_id,target_workspace_id),'members',members);
end $$;
revoke all on function loadgistic_tracking.clear_dispatch_delegation(),loadgistic_tracking.can_dispatch(uuid,uuid)
 from public,anon,authenticated,service_role;
revoke all on function public.tracking_dispatch_access(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.tracking_dispatch_access(uuid,uuid,jsonb) to service_role;

-- Narrow edits to pending requests only. Do not change tracking229_can_manage:
-- that function also protects unrelated lifecycle and management actions.
do $migration$
declare item record; definition text;
begin
 for item in select * from (values
  ('loadgistic_tracking.create_session(uuid,jsonb,boolean)',
   $old$if public.business_workspace_permission(actor_user_id,workspace,'TRACKING') is distinct from true
   or public.business_workspace_permission(actor_user_id,workspace,'TEAM') is distinct from true$old$,
   $new$if loadgistic_tracking.can_dispatch(actor_user_id,workspace) is not true
   or with_terms and public.business_workspace_permission(actor_user_id,workspace,'TEAM') is not true$new$),
  ('public.tracking_saved_stops(uuid,uuid)',
   $old$if public.business_workspace_permission(actor_user_id,target_workspace_id,'TRACKING') is not true
  or public.business_workspace_permission(actor_user_id,target_workspace_id,'TEAM') is not true$old$,
   $new$if loadgistic_tracking.can_dispatch(actor_user_id,target_workspace_id) is not true$new$),
  ('public.manage_tracking_request(uuid,uuid,jsonb)',
   $old$if public.tracking229_can_manage(actor,s) is distinct from true then$old$,
   $new$if public.tracking229_can_manage(actor,s) is distinct from true
    and (s.origin_kind<>'BROKER_REQUEST' or not loadgistic_tracking.can_dispatch(actor,s.workspace_id)) then$new$),
  ('public.tracking_session_detail(uuid,uuid)',
   $old$'canManageRequest',active and s.state='PENDING_PROVIDER' and public.tracking229_can_manage(actor_user_id,s)$old$,
   $new$'canManageRequest',active and s.state='PENDING_PROVIDER' and (public.tracking229_can_manage(actor_user_id,s)
    or s.origin_kind='BROKER_REQUEST' and loadgistic_tracking.can_dispatch(actor_user_id,s.workspace_id))$new$)
 ) change(signature,anchor,replacement) loop
  definition:=pg_get_functiondef(item.signature::regprocedure);
  if length(definition)-length(replace(definition,item.anchor,''))<>length(item.anchor)
  then raise exception 'TRACKING_DISPATCH_SOURCE_CHANGED';end if;
  execute replace(definition,item.anchor,item.replacement);
 end loop;
end $migration$;
notify pgrst,'reload schema';
commit;
