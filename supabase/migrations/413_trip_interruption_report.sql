-- FEAT-TRK-001. A missed trip update is evidence, not a staff referral.
-- Preserve the promise on every pre-existing proposal, even after acceptance.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030307);

alter table public.tracking_continuity_terms
 add column review_policy text not null default 'AUTOMATIC'
 check (review_policy in ('AUTOMATIC','PARTNER_REPORT'));
alter table public.tracking_continuity_terms alter column review_policy set default 'PARTNER_REPORT';
alter table public.tracking_continuity_cases
 add column reported_at timestamptz,
 add column reported_by uuid references public.profiles(id) on delete set null,
 add constraint trip_report_has_time check (reported_by is null or reported_at is not null);
create index tracking_interruption_reporter_idx on public.tracking_continuity_cases(reported_by) where reported_by is not null;

-- Target the existing proposal writer, retaining the bilateral consent, active
-- assignment, handling-note, permission, audit and revision checks. Receipts
-- always use the original stored text, never a re-rendered agreement.
do $proposal$
declare
 definition text:=pg_get_functiondef('public.manage_tracking_continuity_terms(uuid,uuid,jsonb)'::regprocedure);
 prior text:='Keep the assigned GPS tracker reporting from pickup until delivery is confirmed or the shipment is formally resolved. Contact your shipment partner and Loadgistic Support if reporting stops. If a usable GPS update does not arrive within the agreed window, Loadgistic will open a review. Verified concerns may lead to restrictions or a report through authorized channels.';
 updated text:='Keep the assigned GPS tracker reporting during this shipment. Missed reports are saved privately. The shipment owner can request a review.';
begin
 if length(definition)-length(replace(definition,prior,''))<>length(prior)
 then raise exception 'TRACKING_TERMS_PROPOSAL_CHANGED';end if;
 execute replace(definition,prior,updated);
end $proposal$;

-- The exact load owner already entitled to negotiate terms decides whether
-- to involve TRUST. A partner, driver, dispatcher or reader cannot substitute.
create function loadgistic_tracking.can_report_trip(actor uuid,s public.tracking_sessions)
returns boolean language sql stable set search_path='' as $$
 select s.state='CONNECTED' and public.tracking229_source_active(s) is true
   and public.tracking229_actual_owner(actor,s) is true
   and public.provider_tracking_actor_owns_shipment(actor,s.shipment_id) is not true
$$;
revoke all on function loadgistic_tracking.can_report_trip(uuid,public.tracking_sessions)
 from public,anon,authenticated,service_role;

create function public.report_tracking_interruption(actor_user_id uuid,target_session_id uuid,target_case_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 s public.tracking_sessions%rowtype;
 c public.tracking_continuity_cases%rowtype;
begin
 select * into s from public.tracking_sessions where id=target_session_id for update;
 if not found or public.tracking229_can_read(actor_user_id,s) is not true then raise exception 'NOT_FOUND'; end if;
 perform public.tracking229_lock_actor(actor_user_id,s);
 if s.origin_kind='AUTHORIZED_SHIPMENT' then
  perform 1 from public.shipment_party_grants where shipment_id=s.shipment_id and party_role='SHIPPER' and revoked_at is null for share;
  perform 1 from public.provider_tracking_recipients where shipment_id=s.shipment_id and recipient_role='OWNER' and revoked_at is null for share;
 end if;
 if public.tracking229_can_read(actor_user_id,s) is not true then raise exception 'NOT_FOUND'; end if;
 if loadgistic_tracking.can_report_trip(actor_user_id,s) is not true then raise exception 'FORBIDDEN'; end if;
 select * into c from public.tracking_continuity_cases
  where id=target_case_id and session_id=s.id and shipment_id=s.shipment_id for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 -- The case is the idempotency key. A lost response or an already reviewed
 -- report must not reset a decision, notify again, or generate a second audit.
 if c.reported_at is null then
  if c.review_state<>'NEEDS_REVIEW' or not exists(
   select from public.tracking_continuity_terms t where t.session_id=c.session_id and t.revision=c.terms_revision
    and t.review_policy='PARTNER_REPORT' and t.accepted_at is not null
  ) then raise exception 'TRACKING_CONTINUITY_CASE_CHANGED';end if;
  update public.tracking_continuity_cases set reported_at=clock_timestamp(),reported_by=actor_user_id
   where id=c.id returning reported_at into c.reported_at;
  insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
   values(actor_user_id,'TRACKING_INTERRUPTION_REPORTED','tracking_continuity_case',c.id,
    jsonb_build_object('termsRevision',c.terms_revision));
 end if;
 return jsonb_build_object('caseId',c.id,'reportedAt',c.reported_at);
end $$;
revoke all on function public.report_tracking_interruption(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.report_tracking_interruption(uuid,uuid,uuid) to service_role;

-- Keep 321's private interruption alerts independent from staff review.
-- Show no account identifier, phone, location, staff note or other shipment.
create or replace function public.tracking_continuity_session_case(actor_user_id uuid,target_session_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s public.tracking_sessions%rowtype;result jsonb;
begin
 select * into s from public.tracking_sessions where id=target_session_id;
 if not found or public.tracking229_can_read(actor_user_id,s) is not true then raise exception 'NOT_FOUND';end if;
 select jsonb_build_object('id',c.id,'termsRevision',c.terms_revision,
   'openedAt',c.opened_at,'deadlineAt',c.deadline_at,'lastUsableFixAt',c.last_usable_fix_at,
   'recoveredAt',c.recovered_at,'trackingEndedAt',c.tracking_ended_at,'reviewState',c.review_state,
   'reviewPolicy',t.review_policy,'reportedAt',c.reported_at,
   'canReport',t.review_policy='PARTNER_REPORT' and t.accepted_at is not null
    and c.reported_at is null and c.review_state='NEEDS_REVIEW'
    and loadgistic_tracking.can_report_trip(actor_user_id,s) is true)
 into result from public.tracking_continuity_cases c
 join public.tracking_continuity_terms t on t.session_id=c.session_id and t.revision=c.terms_revision
 where c.session_id=s.id and c.shipment_id=s.shipment_id
 order by (c.review_state='ON_HOLD') desc,c.opened_at desc,c.id limit 1;
 return result;
end $$;

-- Eligibility is checked before paging. A new request for an older gap should
-- enter the queue in request order. Existing agreements keep their own clock.
create or replace function public.tracking_continuity_review_queue(actor_user_id uuid,requested_page integer default 1)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if public.managed_actor_has_permission(actor_user_id,'TRUST') is not true then raise exception 'FORBIDDEN';end if;
 if requested_page is null or requested_page not between 1 and 10000 then raise exception 'INVALID_TRACKING_CONTINUITY_PAGE';end if;
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',q.id,'reference',q.reference,'vehicleNumber',q.vehicle_number,'deadlineAt',q.deadline_at,
   'openedAt',q.opened_at,'lastUsableFixAt',q.last_usable_fix_at,'recoveredAt',q.recovered_at,
   'trackingEndedAt',q.tracking_ended_at,'reviewState',q.review_state,'reviewReason',q.review_reason,
   'reportingWindowMinutes',q.reporting_window_minutes,'reportedAt',q.reported_at
  ) order by q.queue_order,q.queue_time desc,q.id),'[]'::jsonb) into result
 from (
  select c.*,s.reference,v.platform_number vehicle_number,t.reporting_window_minutes,
   case c.review_state when 'NEEDS_REVIEW' then 0 when 'ON_HOLD' then 1 else 2 end queue_order,
   coalesce(c.reported_at,c.opened_at) queue_time
  from public.tracking_continuity_cases c
  join public.tracking_sessions s on s.id=c.session_id
  join public.vehicles v on v.id=c.vehicle_id
  join public.tracking_continuity_terms t on t.session_id=c.session_id and t.revision=c.terms_revision
  where t.review_policy='AUTOMATIC' or c.reported_at is not null
  order by queue_order,queue_time desc,c.id limit 20 offset (requested_page-1)*20
 ) q;
 return result;
end $$;

-- Protect the underlying writer too, including direct calls by case ID. Keep
-- 408's evidence snapshot guard in front of this check and its grants intact.
do $review$
declare
 definition text:=pg_get_functiondef('public.review_tracking_continuity_case(uuid,uuid,text,text,text)'::regprocedure);
 anchor text:='if not found or current_case.review_state is distinct from expected_state then';
begin
 if length(definition)-length(replace(definition,anchor,''))<>length(anchor)
 then raise exception 'TRACKING_REVIEW_WRITER_CHANGED';end if;
 execute replace(definition,anchor,$new$if not found or current_case.review_state is distinct from expected_state
    or (current_case.reported_at is null and not exists(
      select from public.tracking_continuity_terms t
       where t.session_id=current_case.session_id and t.revision=current_case.terms_revision
        and t.review_policy='AUTOMATIC'
    )) then$new$);
end $review$;
notify pgrst,'reload schema';
commit;
