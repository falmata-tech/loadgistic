-- FEAT-TRK-001. A missing work-hours report permits a private investigation.
-- It never establishes a breach or creates a shipment hold.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

alter table loadgistic_tracking.agreement_gps_cases add column version integer not null default 1 check(version>0);
create index agreement_gps_cases_review on loadgistic_tracking.agreement_gps_cases
 ((case review_state when 'OPEN' then 0 when 'ESCALATED' then 1 else 2 end),opened_at desc,id);
create table loadgistic_tracking.agreement_case_reviews(
 case_id uuid not null references loadgistic_tracking.agreement_gps_cases(id) on delete cascade,
 version integer not null, reviewer uuid not null, reviewed_at timestamptz not null default clock_timestamp(),
 previous_state text not null, decision text not null check(decision in ('RESOLVED','ESCALATED')),
 reason text not null check(length(reason) between 8 and 1000 and reason!~'[[:cntrl:]]'),
 primary key(case_id,version)
);
alter table loadgistic_tracking.agreement_case_reviews enable row level security;
revoke all on loadgistic_tracking.agreement_case_reviews from public,anon,authenticated,service_role;

-- Re-read after a recovery, shift closure or a decision in another window.
create function loadgistic_tracking.agreement_case_version() returns trigger
language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
 new.version:=old.version+1;
 return new;
end $$;
revoke all on function loadgistic_tracking.agreement_case_version() from public,anon,authenticated,service_role;
create trigger agreement_evidence_revision before update on loadgistic_tracking.agreement_gps_cases
 for each row execute function loadgistic_tracking.agreement_case_version();

create function public.agreement_interruption_queue(actor_user_id uuid, requested_page integer)
returns jsonb language plpgsql security definer stable set search_path='' as $$
begin
 if public.managed_actor_has_permission(actor_user_id,'TRUST') is not true then raise exception 'FORBIDDEN';end if;
 if requested_page is null or requested_page not between 1 and 9999 then raise exception 'INVALID_PAGE';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object(
  'id',q.id,'version',q.version,'vehicle',v.platform_number,'state',q.review_state,
  'minutes',a.reporting_window_minutes,'shiftStart',q.shift_start,'shiftEnd',q.shift_end,
  'gapStarted',q.gap_started_at,'deadline',q.deadline_at,'opened',q.opened_at,
  'recovered',q.recovered_at,'ended',q.tracking_ended_at,'reason',note.reason
 ) order by q.priority,q.opened_at desc,q.id),'[]'::jsonb)
 from (
  select c.*,case c.review_state when 'OPEN' then 0 when 'ESCALATED' then 1 else 2 end as priority
  from loadgistic_tracking.agreement_gps_cases c
  order by priority,c.opened_at desc,c.id limit 21 offset (requested_page-1)*20
 ) q
 join loadgistic_tracking.vehicle_agreements a on a.id=q.agreement_id
 left join public.vehicles v on v.id=q.vehicle_id
 left join lateral (
  select r.reason from loadgistic_tracking.agreement_case_reviews r where r.case_id=q.id order by r.version desc limit 1
 ) note on true);
end $$;

create function public.review_agreement_interruption(actor_user_id uuid,target_case uuid,expected_version integer,outcome text,explanation text)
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
 if not found or prior.version is distinct from expected_version or prior.review_state=outcome
  then raise exception 'AGREEMENT_CASE_CHANGED';end if;
 if exists(select from loadgistic_tracking.vehicle_agreements a where a.id=prior.agreement_id
   and actor_user_id in (a.proposed_by,a.accepted_by))
  or exists(select from public.business_workspace_members m where m.user_id=actor_user_id and m.workspace_id=prior.workspace_id and m.active)
  then raise exception 'FORBIDDEN';end if;
 update loadgistic_tracking.agreement_gps_cases set review_state=outcome where id=prior.id returning version into next_version;
 insert into loadgistic_tracking.agreement_case_reviews(case_id,version,reviewer,previous_state,decision,reason)
 values(prior.id,next_version,actor_user_id,prior.review_state,outcome,note);
 return next_version;
end $$;
revoke all on function public.agreement_interruption_queue(uuid,integer),public.review_agreement_interruption(uuid,uuid,integer,text,text)
 from public,anon,authenticated;
grant execute on function public.agreement_interruption_queue(uuid,integer),public.review_agreement_interruption(uuid,uuid,integer,text,text)
 to service_role;
commit;
