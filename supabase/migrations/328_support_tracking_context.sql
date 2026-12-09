begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- Separate private case context from the legacy conversation's browser surface.
create table public.support_case_contexts (
  conversation_id uuid primary key references public.support_conversations(id) on delete cascade,
  tracking_session_id uuid references public.tracking_sessions(id) on delete set null,
  provider_shipment_id uuid references public.provider_shipments(id) on delete set null,
  resolution text,
  check (num_nonnulls(tracking_session_id, provider_shipment_id) <= 1),
  check (resolution is null or char_length(btrim(resolution)) between 1 and 500)
);
create index support_case_tracking_session_idx on public.support_case_contexts(tracking_session_id) where tracking_session_id is not null;
create index support_case_provider_shipment_idx on public.support_case_contexts(provider_shipment_id) where provider_shipment_id is not null;
alter table public.support_case_contexts enable row level security;
revoke all on public.support_case_contexts from public, anon, authenticated, service_role;

create function public.support_tracking_preview(actor_id uuid, session_id uuid, shipment_id uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare
  selected_workspace uuid;
  session public.tracking_sessions%rowtype;
  shipment public.provider_shipments%rowtype;
begin
  if num_nonnulls(session_id,shipment_id) <> 1 then return null; end if;
  perform public.support_member_actor(actor_id);
  select selection.workspace_id into selected_workspace
  from public.business_workspace_selections selection
  where selection.actor_user_id=actor_id and public.business_workspace_permission(actor_id,selection.workspace_id,'ACCESS');

  if session_id is not null then
    select s.* into session from public.tracking_sessions s where s.id=session_id;
    if not found or not coalesce(public.tracking229_can_read(actor_id,session),false)
      or (session.workspace_id is not null and session.workspace_id is distinct from selected_workspace
        and not coalesce(public.provider_tracking_actor_owns_shipment(actor_id,session.shipment_id),false)
        and not coalesce(public.tracking229_owner_active(actor_id,session),false)) then return null; end if;
    select p.* into shipment from public.provider_shipments p where p.id=session.shipment_id;
    return jsonb_build_object('reference',session.reference,'status',coalesce(shipment.operational_status,session.state));
  end if;

  select p.* into shipment from public.provider_shipments p where p.id=shipment_id;
  if not found or not (
    coalesce(public.provider_tracking_actor_owns_shipment(actor_id,shipment.id),false)
    or coalesce(public.business_workspace_permission(actor_id,selected_workspace,'TRACKING')
      and public.tracking_business_share_active(shipment.id,selected_workspace),false)
  ) then return null; end if;
  return jsonb_build_object('reference',shipment.code,'status',shipment.operational_status);
end;
$$;

create function public.create_managed_tracking_support_conversation(actor_id uuid, command jsonb, session_id uuid, shipment_id uuid)
returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
  new_conversation uuid;
  session public.tracking_sessions%rowtype;
begin
  if num_nonnulls(session_id,shipment_id) <> 1 then raise exception 'NOT_FOUND'; end if;
  -- Tracking commands lock the session before its actor. Take the exclusive
  -- profile lock required by Support before the shared Tracking actor locks.
  if session_id is not null then
    select s.* into session from public.tracking_sessions s where s.id=session_id for share;
    if not found then raise exception 'NOT_FOUND'; end if;
  end if;
  perform 1 from public.profiles p where p.id=actor_id and p.active for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if session_id is not null then
    perform public.tracking229_lock_actor(actor_id,session);
  else
    perform 1 from public.provider_shipments p where p.id=shipment_id for share;
    if not found then raise exception 'NOT_FOUND'; end if;
  end if;
  -- Use the same selected workspace for validating and creating the case.
  perform 1 from public.business_workspace_selections s where s.actor_user_id=actor_id for share;
  if public.support_tracking_preview(actor_id,session_id,shipment_id) is null then raise exception 'NOT_FOUND'; end if;
  new_conversation:=public.create_managed_support_conversation(actor_id, command || '{"category":"LOAD_TRACKING"}'::jsonb);
  if session_id is not null and public.tracking229_owner_active(actor_id,session) then
    -- The owner may be working in a business workspace while opening their
    -- personal Tracking. Preserve their account scope in Support as well.
    update public.support_conversations set member_workspace_id=null,personal_request=true where id=new_conversation;
  end if;
  insert into public.support_case_contexts(conversation_id,tracking_session_id,provider_shipment_id)
  values(new_conversation,session_id,shipment_id);
  return new_conversation;
end;
$$;

create function public.managed_support_thread(actor_id uuid, target_conversation uuid, before_message uuid, message_limit integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
  thread jsonb;
  conversation public.support_conversations%rowtype;
  context public.support_case_contexts%rowtype;
  tracking jsonb;
  operations_id uuid;
  staff boolean;
begin
  -- Body, history windows and all existing membership/assignment checks stay
  -- in their shared commands. Keep the additional context out of queue reads.
  thread:=case when before_message is null then public.managed_support_conversation(actor_id,target_conversation,message_limit,false)
    else public.managed_support_history(actor_id,target_conversation,before_message,message_limit) end;
  select c.* into conversation from public.support_conversations c where c.id=target_conversation;
  select ctx.* into context from public.support_case_contexts ctx where ctx.conversation_id=target_conversation;
  if not public.support_actor_can_read(actor_id,target_conversation) then raise exception 'NOT_FOUND'; end if;
  staff:=actor_id<>conversation.customer_user_id;

  if staff and num_nonnulls(context.tracking_session_id,context.provider_shipment_id)=1 then
    if context.tracking_session_id is not null then
      select jsonb_build_object('reference',s.reference,'status',coalesce(p.operational_status,s.state)),s.shipment_id
      into tracking,operations_id from public.tracking_sessions s
      left join public.provider_shipments p on p.id=s.shipment_id where s.id=context.tracking_session_id;
    else
      select jsonb_build_object('reference',p.code,'status',p.operational_status),p.id
      into tracking,operations_id from public.provider_shipments p where p.id=context.provider_shipment_id;
    end if;
    if operations_id is not null and public.managed_actor_has_permission(actor_id,'OPERATIONS') then
      tracking:=tracking || jsonb_build_object('operationsShipmentId',operations_id);
    end if;
  elsif not staff and num_nonnulls(context.tracking_session_id,context.provider_shipment_id)=1 then
    tracking:=public.support_tracking_preview(actor_id,context.tracking_session_id,context.provider_shipment_id);
  end if;

  return thread || jsonb_build_object('trackingContext',tracking,
    'closeResult',case when conversation.status='CLOSED' then jsonb_build_object(
      'endedAt',conversation.closed_at,
      'endedBy',case when conversation.closed_by=conversation.customer_user_id then 'MEMBER' when conversation.closed_by is not null then 'TEAM' end,
      'resolution',context.resolution) end);
end;
$$;

create function public.close_managed_support_with_resolution(actor_id uuid, target_conversation uuid, resolution_note text)
returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
  conversation public.support_conversations%rowtype;
  note text:=btrim(coalesce(resolution_note,''));
begin
  perform 1 from public.profiles p where p.id=actor_id and p.active and p.role in ('SUPPORT','ADMIN') for share;
  if not found then raise exception 'NOT_FOUND'; end if;
  select c.* into conversation from public.support_conversations c where c.id=target_conversation for update;
  if not found or not public.support_actor_can_read(actor_id,target_conversation) then raise exception 'NOT_FOUND'; end if;
  if char_length(note) not between 1 and 500 then raise exception 'INVALID_SUPPORT_RESOLUTION'; end if;

  perform public.close_managed_support_conversation(actor_id,target_conversation);
  insert into public.support_case_contexts(conversation_id,resolution) values(target_conversation,note)
  on conflict(conversation_id) do update set resolution=excluded.resolution;
end;
$$;

revoke all on function public.support_tracking_preview(uuid,uuid,uuid),
  public.create_managed_tracking_support_conversation(uuid,jsonb,uuid,uuid),public.managed_support_thread(uuid,uuid,uuid,integer),
  public.close_managed_support_with_resolution(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.support_tracking_preview(uuid,uuid,uuid),
  public.create_managed_tracking_support_conversation(uuid,jsonb,uuid,uuid),public.managed_support_thread(uuid,uuid,uuid,integer),
  public.close_managed_support_with_resolution(uuid,uuid,text) to service_role;

commit;
