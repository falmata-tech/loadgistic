-- FEAT-CON-001 / FEAT-NOT-001. Use the current partner actor on every poll.
-- Old app versions still receive exactly the original pending request shape.
begin;
set local lock_timeout='4s';
set local statement_timeout='30s';
create function public.partner_tasks_with_agreements(
 actor_user_id uuid,requested_workspace_id uuid,required_membership_revision bigint
) returns jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare actor record; hide_examples boolean; pending jsonb; incidents jsonb;
begin
 select * into actor from loadgistic_identity.partner_actor(actor_user_id,requested_workspace_id,required_membership_revision,false);
 if not found then raise exception 'DIRECTORY_FORBIDDEN';end if;
 if actor.can_manage is not true then return '[]'::jsonb;end if;
 pending:=public.pending_partner_task(actor_user_id,requested_workspace_id,required_membership_revision);
 if actor.subject_kind not in ('BUSINESS','ORGANIZATION','PROVIDER_PROFILE') then return pending;end if;
 hide_examples:=loadgistic_identity.hides_examples(actor_user_id);
 -- Each queue contributes at most one pointer. No route, GPS, customer,
 -- licence or review note is ever included in the notification.
 with actionable as (
  select case when a.accepted_at is null then 'VEHICLE_OFFER' else 'SHIFT_REVIEW' end kind,
   coalesce(latest.id,a.id) id,coalesce(latest.opened_at,a.proposed_at) stamp
  from public.account_connections c
  join loadgistic_tracking.vehicle_agreements a on a.connection_id=c.id
  cross join lateral (select case when c.requester_kind=actor.subject_kind and c.requester_id=actor.subject_id
    then c.recipient_kind else c.requester_kind end kind,
    case when c.requester_kind=actor.subject_kind and c.requester_id=actor.subject_id
    then c.recipient_id else c.requester_id end id) other_party
  left join lateral (
   select g.id,g.review_state,g.opened_at from loadgistic_tracking.agreement_gps_cases g
    where g.agreement_id=a.id order by g.opened_at desc limit 1
  ) latest on true
  where c.status='ACCEPTED'
   and ((c.requester_kind=actor.subject_kind and c.requester_id=actor.subject_id)
     or (c.recipient_kind=actor.subject_kind and c.recipient_id=actor.subject_id))
   and a.closed_at is null and a.expires_at>statement_timestamp()
   and ((a.accepted_at is null and a.from_team<>(actor.subject_kind='BUSINESS'))
     or (a.accepted_at is not null and latest.review_state in ('OPEN','ESCALATED')))
   and loadgistic_identity.partner_same_scope(c.requester_kind,c.requester_id,c.recipient_kind,c.recipient_id)
   and (not hide_examples or not loadgistic_identity.is_example_subject(other_party.kind,other_party.id))
   and loadgistic_identity.partner_discovery_summary(other_party.kind,other_party.id)->>'kind'
    in ('BUSINESS','ORGANIZATION','PROVIDER_PROFILE')
 ), heads as (select distinct on(kind) kind,id,stamp from actionable order by kind,stamp desc,id)
 select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'id',id,'updatedAt',stamp) order by kind),'[]'::jsonb)
  into incidents from heads;
 return pending||incidents;
end $$;
revoke all on function public.partner_tasks_with_agreements(uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.partner_tasks_with_agreements(uuid,uuid,bigint) to service_role;
notify pgrst,'reload schema';
commit;
