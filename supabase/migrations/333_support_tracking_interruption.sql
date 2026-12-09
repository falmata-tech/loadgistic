begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

alter table public.support_case_contexts add column tracking_case_id uuid
  references public.tracking_continuity_cases(id) on delete set null;
create index support_case_tracking_interruption_idx on public.support_case_contexts(tracking_case_id) where tracking_case_id is not null;

create function public.support_tracking_interruption_preview(actor_id uuid, session_id uuid, case_id uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare
  shipment jsonb;
begin
  shipment:=public.support_tracking_preview(actor_id,session_id,null);
  if shipment is null or not exists(
    select 1 from public.tracking_continuity_cases c where c.id=case_id and c.session_id=support_tracking_interruption_preview.session_id
  ) then return null;end if;
  return shipment||jsonb_build_object('trackingCase',case_id);
end $$;

create function public.create_managed_tracking_interruption_support_conversation(actor_id uuid, command jsonb, session_id uuid, case_id uuid)
returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
  conversation uuid;
begin
  if public.support_tracking_interruption_preview(actor_id,session_id,case_id) is null then raise exception 'NOT_FOUND';end if;
  conversation:=public.create_managed_tracking_support_conversation(actor_id,command,session_id,null);
  -- The existing command holds the session and actor locks and validates access.
  perform 1 from public.tracking_continuity_cases c
  where c.id=case_id and c.session_id=create_managed_tracking_interruption_support_conversation.session_id for key share;
  if not found then raise exception 'NOT_FOUND';end if;
  update public.support_case_contexts set tracking_case_id=case_id where conversation_id=conversation;
  return conversation;
end $$;

create function public.managed_support_thread_with_interruption(actor_id uuid, target_conversation uuid, before_message uuid, message_limit integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
  thread jsonb;
  case_id uuid;
begin
  thread:=public.managed_support_thread(actor_id,target_conversation,before_message,message_limit);
  -- Existing thread access controls who can see the linked shipment. Expose
  -- only the exact reference here. Review data stays in the Trust workflow.
  if jsonb_typeof(thread->'trackingContext')='object' then
    select c.tracking_case_id into case_id from public.support_case_contexts c where c.conversation_id=target_conversation;
    if case_id is not null then
      thread:=jsonb_set(thread,'{trackingContext,trackingCase}',to_jsonb(case_id));
    end if;
  end if;
  return thread;
end $$;

revoke all on function public.support_tracking_interruption_preview(uuid,uuid,uuid),
  public.create_managed_tracking_interruption_support_conversation(uuid,jsonb,uuid,uuid),
  public.managed_support_thread_with_interruption(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.support_tracking_interruption_preview(uuid,uuid,uuid),
  public.create_managed_tracking_interruption_support_conversation(uuid,jsonb,uuid,uuid),
  public.managed_support_thread_with_interruption(uuid,uuid,uuid,integer) to service_role;
commit;
