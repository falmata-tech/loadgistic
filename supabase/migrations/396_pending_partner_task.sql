-- FEAT-NOT-001 / FEAT-CON-001. Keep the actionable request reachable even
-- when newer accepted partners or outgoing invitations fill the first page.
begin;
set local lock_timeout='4s';
set local statement_timeout='30s';
set local search_path=pg_catalog,public,pg_temp;

-- Read the newest actionable incoming request in recipient index order.
-- Returning an empty array is distinct from a missing RPC response.
create or replace function public.pending_partner_task(
 actor_user_id uuid,requested_workspace_id uuid,required_membership_revision bigint
) returns jsonb language plpgsql stable security definer
set search_path=pg_catalog,pg_temp as $$
declare actor record; hide_examples boolean; task jsonb;
begin
 select * into actor from loadgistic_identity.partner_actor(
  actor_user_id,requested_workspace_id,required_membership_revision,false);
 if not found then raise exception 'DIRECTORY_FORBIDDEN';end if;
 if actor.can_manage is not true then return '[]'::jsonb;end if;
 hide_examples:=loadgistic_identity.hides_examples(actor_user_id);
 select jsonb_build_object('id',c.id,'updatedAt',c.updated_at) into task
 from public.account_connections c
 where c.recipient_kind=actor.subject_kind and c.recipient_id=actor.subject_id
  and c.status='PENDING'
  and (not hide_examples or not loadgistic_identity.is_example_subject(c.requester_kind,c.requester_id))
  and loadgistic_identity.partner_discovery_summary(c.requester_kind,c.requester_id)->>'kind'
   in ('BUSINESS','ORGANIZATION','PROVIDER_PROFILE','DRIVER')
 order by c.created_at desc,c.id desc limit 1;
 return case when task is null then '[]'::jsonb else jsonb_build_array(task) end;
end $$;
revoke all on function public.pending_partner_task(uuid,uuid,bigint)
 from public,anon,authenticated,service_role;
grant execute on function public.pending_partner_task(uuid,uuid,bigint) to service_role;

-- Keep page boundaries stable by applying the same priority on every page.
-- Do not run the additional lookup for the accepted-only vehicle selectors.
do $upgrade$
declare
 source text:=pg_get_functiondef('public.workspace_account_connection_page(uuid,uuid,bigint,integer,boolean)'::regprocedure);
 declaration text:='hide_examples boolean;';
 lookup text:='hide_examples:=loadgistic_identity.hides_examples(actor_user_id);';
 ranking text:='select entry.*,case when status in';
 anchor text;
begin
 if strpos(source,'when entry.id=task_id then -1')>0 and strpos(source,'public.pending_partner_task(')>0 then return;end if;
 foreach anchor in array array[declaration,lookup,ranking] loop
  if length(source)-length(replace(source,anchor,''))<>length(anchor)
   then raise exception 'PARTNER_PAGE_SOURCE_CHANGED';end if;
 end loop;
 source:=replace(source,declaration,declaration||' task_id uuid;');
 source:=replace(source,lookup,lookup||$sql$
 if not accepted_only and actor.can_manage then
  task_id:=(public.pending_partner_task(actor_user_id,requested_workspace_id,required_membership_revision)->0->>'id')::uuid;
 end if;$sql$);
 execute replace(source,ranking,'select entry.*,case when entry.id=task_id then -1 when status in');
end $upgrade$;

notify pgrst,'reload schema';
commit;
