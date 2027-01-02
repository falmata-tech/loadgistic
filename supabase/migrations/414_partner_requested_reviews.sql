-- FEAT-CON-001 / FEAT-TRK-001. A gap and a complaint are separate events.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- Preserve prior referrals and staff decisions, including in-progress cases.
alter table loadgistic_tracking.agreement_gps_cases
 drop constraint agreement_gps_cases_review_state_check,
 alter column review_state set default 'RECORDED',
 add column requested_by uuid,
 add column requested_at timestamptz,
 add constraint agreement_gps_cases_review_state_check
   check(review_state in ('RECORDED','OPEN','RESOLVED','ESCALATED')),
 add constraint shift_request_complete check(
   (requested_at is null)=(requested_by is null)
   and (requested_at is null or review_state<>'RECORDED'));
create index agreement_review_requested on loadgistic_tracking.agreement_gps_cases
 ((case review_state when 'OPEN' then 0 when 'ESCALATED' then 1 else 2 end),opened_at desc,id)
 where review_state<>'RECORDED';

-- Reuse the manager listing so the exact connection, role, active vehicle
-- grant and membership revision get the same checks for reads and writes.
alter function public.manage_vehicle_agreements_v2(uuid,uuid,bigint,uuid,integer,jsonb,boolean)
 rename to vehicle_agreements_before_report;
revoke all on function public.vehicle_agreements_before_report(uuid,uuid,bigint,uuid,integer,jsonb,boolean)
 from public,anon,authenticated,service_role;

create function public.manage_vehicle_agreements_v2(actor_user_id uuid,requested_workspace_id uuid,required_membership_revision bigint,
 partner_id uuid,requested_page integer,command jsonb,gps_enabled boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare
 listing jsonb; current_case loadgistic_tracking.agreement_gps_cases;
 agreement_key uuid; case_key uuid;
begin
 if command->>'action'='REPORT' then
  if command-'{action,caseId,agreementId}'::text[]<>'{}'::jsonb or not command?&array['caseId','agreementId']
    or jsonb_typeof(command->'agreementId')<>'string' or jsonb_typeof(command->'caseId')<>'string'
   then raise exception 'DIRECTORY_INVALID_INPUT';end if;
  agreement_key:=(command->>'agreementId')::uuid;
  case_key:=(command->>'caseId')::uuid;
  if requested_workspace_id is not null then
   perform 1 from public.business_workspaces where id=requested_workspace_id for share;
   perform 1 from public.business_workspace_members where workspace_id=requested_workspace_id and user_id=actor_user_id for share;
  end if;
  listing:=public.vehicle_agreements_before_report(actor_user_id,requested_workspace_id,required_membership_revision,
    partner_id,requested_page,'{}',gps_enabled);
  if not exists(select from jsonb_array_elements(listing->'items') entry
    where entry#>>'{agreement,id}'=agreement_key::text and entry#>>'{agreement,status}'='ACTIVE'
     and entry#>>'{agreement,gpsCase,id}'=case_key::text)
   then raise exception 'AGREEMENT_CONFLICT';end if;
  select c.* into current_case from loadgistic_tracking.vehicle_agreements a
   join loadgistic_tracking.agreement_gps_cases c on c.agreement_id=a.id and c.vehicle_id=a.vehicle_id
   where a.connection_id=partner_id and a.id=agreement_key and a.accepted_at is not null
    and a.closed_at is null and a.expires_at>clock_timestamp() and c.id=case_key for share of a for update of c;
  if not found then raise exception 'AGREEMENT_CONFLICT';end if;
  -- A repeat or concurrent request cannot reopen a case or change the author.
  if current_case.review_state='RECORDED' then
   update loadgistic_tracking.agreement_gps_cases set review_state='OPEN',
      requested_by=actor_user_id,requested_at=clock_timestamp() where id=case_key;
  end if;
  command:='{}';
 end if;
 return public.vehicle_agreements_before_report(actor_user_id,requested_workspace_id,required_membership_revision,
     partner_id,requested_page,command,gps_enabled);
exception when invalid_text_representation then raise exception 'DIRECTORY_INVALID_INPUT';
end $$;
revoke all on function public.manage_vehicle_agreements_v2(uuid,uuid,bigint,uuid,integer,jsonb,boolean)
 from public,anon,authenticated;
grant execute on function public.manage_vehicle_agreements_v2(uuid,uuid,bigint,uuid,integer,jsonb,boolean) to service_role;

-- Filter before pagination, and enforce the same rule on direct staff decisions.
create or replace function public.agreement_interruption_queue(actor_user_id uuid, requested_page integer)
returns jsonb language plpgsql security definer stable set search_path='' as $$
begin
 if public.managed_actor_has_permission(actor_user_id,'TRUST') is not true then raise exception 'FORBIDDEN';end if;
 if requested_page is null or requested_page not between 1 and 9999 then raise exception 'INVALID_PAGE';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object(
  'id',q.id,'version',q.version,'vehicle',v.platform_number,'state',q.review_state,
  'source',coalesce(a.reporting_source,'GPS'),'requestedAt',q.requested_at,
  'minutes',a.reporting_window_minutes,'shiftStart',q.shift_start,'shiftEnd',q.shift_end,
  'gapStarted',q.gap_started_at,'deadline',q.deadline_at,'opened',q.opened_at,
  'recovered',q.recovered_at,'ended',q.tracking_ended_at,'reason',note.reason
 ) order by q.priority,q.opened_at desc,q.id),'[]'::jsonb)
 from (
  select c.*,case c.review_state when 'OPEN' then 0 when 'ESCALATED' then 1 else 2 end as priority
  from loadgistic_tracking.agreement_gps_cases c where c.review_state<>'RECORDED'
  order by priority,c.opened_at desc,c.id limit 21 offset (requested_page-1)*20
 ) q
 join loadgistic_tracking.vehicle_agreements a on a.id=q.agreement_id
 left join public.vehicles v on v.id=q.vehicle_id
 left join lateral (
  select r.reason from loadgistic_tracking.agreement_case_reviews r where r.case_id=q.id order by r.version desc limit 1
 ) note on true);
end $$;

create or replace function public.review_agreement_interruption(actor_user_id uuid,target_case uuid,expected_version integer,outcome text,explanation text)
returns integer language plpgsql security definer set search_path='' as $$
declare
 prior loadgistic_tracking.agreement_gps_cases;
 next_version integer;
 note text:=btrim(explanation);
begin
 if public.managed_actor_has_permission(actor_user_id,'TRUST') is not true then raise exception 'FORBIDDEN';end if;
 if note is null or length(note) not between 8 and 1000 or note~'[[:cntrl:]]'
  or outcome is null or outcome not in ('RESOLVED','ESCALATED') then raise exception 'INVALID_REVIEW';end if;
 select * into prior from loadgistic_tracking.agreement_gps_cases where id=target_case for update;
 if not found or prior.version is distinct from expected_version or prior.review_state='RECORDED' or prior.review_state=outcome
  then raise exception 'AGREEMENT_CASE_CHANGED';end if;
 if exists(select from loadgistic_tracking.vehicle_agreements a where a.id=prior.agreement_id
   and actor_user_id in (a.proposed_by,a.accepted_by,prior.requested_by))
  or exists(select from public.business_workspace_members m where m.user_id=actor_user_id and m.workspace_id=prior.workspace_id and m.active)
  then raise exception 'FORBIDDEN';end if;
 update loadgistic_tracking.agreement_gps_cases set review_state=outcome where id=prior.id returning version into next_version;
 insert into loadgistic_tracking.agreement_case_reviews(case_id,version,reviewer,previous_state,decision,reason)
 values(prior.id,next_version,actor_user_id,prior.review_state,outcome,note);
 return next_version;
end $$;

-- A recorded interruption does not change the status of a partnership.
create or replace function public.workspace_partner_agreements_page(actor_user_id uuid,requested_workspace_id uuid,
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
    select case when latest.review_state in ('OPEN','ESCALATED') then 'REVIEW' when a.accepted_at is not null then 'ACTIVE'
     when a.from_team=(requested_workspace_id is not null) then 'OUTGOING' else 'INCOMING' end label
    from loadgistic_tracking.vehicle_agreements a
    left join lateral (select c.review_state from loadgistic_tracking.agreement_gps_cases c
       where c.agreement_id=a.id order by c.opened_at desc limit 1) latest on true
    where a.connection_id=(entry->>'id')::uuid
      and entry->>'canManage'='true' and entry->>'status'='ACCEPTED' and entry#>>'{account,kind}'<>'UNAVAILABLE'
      and a.closed_at is null and a.expires_at>statement_timestamp()
    order by case when latest.review_state in ('OPEN','ESCALATED') then 0
     when a.accepted_at is null and a.from_team<>(requested_workspace_id is not null) then 1
     when a.accepted_at is null then 2 else 3 end limit 1
   ) offer on true
  ),'[]'::jsonb));
end $$;

-- Alert the two partners to ongoing gaps. Recovered logs require no action.
create or replace function public.partner_tasks_with_agreements(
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
   select g.id,g.review_state,g.opened_at,g.recovered_at,g.tracking_ended_at from loadgistic_tracking.agreement_gps_cases g
    where g.agreement_id=a.id order by g.opened_at desc limit 1
  ) latest on true
  where c.status='ACCEPTED'
   and ((c.requester_kind=actor.subject_kind and c.requester_id=actor.subject_id)
     or (c.recipient_kind=actor.subject_kind and c.recipient_id=actor.subject_id))
   and a.closed_at is null and a.expires_at>statement_timestamp()
   and ((a.accepted_at is null and a.from_team<>(actor.subject_kind='BUSINESS'))
     or (a.accepted_at is not null and (latest.review_state in ('OPEN','ESCALATED') or
      (latest.review_state='RECORDED' and latest.recovered_at is null and latest.tracking_ended_at is null))))
   and loadgistic_identity.partner_same_scope(c.requester_kind,c.requester_id,c.recipient_kind,c.recipient_id)
   and (not hide_examples or not loadgistic_identity.is_example_subject(other_party.kind,other_party.id))
   and loadgistic_identity.partner_discovery_summary(other_party.kind,other_party.id)->>'kind'
    in ('BUSINESS','ORGANIZATION','PROVIDER_PROFILE')
 ), heads as (select distinct on(kind) kind,id,stamp from actionable order by kind,stamp desc,id)
 select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'id',id,'updatedAt',stamp) order by kind),'[]'::jsonb)
  into incidents from heads;
 return pending||incidents;
end $$;

notify pgrst,'reload schema';
commit;
