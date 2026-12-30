-- FEAT-VER-001. A replacement becomes the only reviewable request for the
-- same workspace, document type and evidence identity. Retain every older
-- decision, receipt and private file. Do not change transporter reviews.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';

-- Use the 362 type/time index and the history pager's tie-breaker. A newer
-- rejection or expiry must never revive an earlier submission.
create function loadgistic_identity.latest_business_request(
 target uuid,kind public.verification_type,digest text
) returns uuid language sql stable strict security invoker set search_path=pg_catalog,pg_temp as $$
 select r.id
 from public.verification_requests r
 join public.business_verification_contexts c on c.request_id=r.id
 where r.subject_type='BUSINESS_WORKSPACE' and r.subject_id=target
  and r.verification_type=kind and c.workspace_id=target and c.identity_digest=digest
 order by r.submitted_at desc,r.id limit 1
$$;

-- Re-evaluate ownership, expiry and identity at read time, including for
-- historical rows approved before this migration. No history rewrite.
create function loadgistic_identity.approved_business_request(
 target uuid,kind public.verification_type
) returns uuid language sql stable strict security invoker set search_path=pg_catalog,pg_temp as $$
 select r.id
 from public.verification_requests r
 join public.business_verification_contexts c on c.request_id=r.id
 where r.id=loadgistic_identity.latest_business_request(target,kind,public.business_document_identity(target,kind::text))
  and r.status='APPROVED' and (r.expires_on is null or r.expires_on>=current_date)
  and (kind<>'IDENTITY' or c.manager_user_id=public.business_directory_manager(target))
$$;
revoke all on function loadgistic_identity.latest_business_request(uuid,public.verification_type,text),
 loadgistic_identity.approved_business_request(uuid,public.verification_type)
 from public,anon,authenticated,service_role;

create or replace function public.business_document_badges(target_workspace_id uuid)
returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select jsonb_agg(jsonb_build_object('type',kind,'verified',r.id is not null,
  'expired',false,'reviewedAt',r.reviewed_at,'expiresOn',r.expires_on) order by position)
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']::public.verification_type[])
  with ordinality types(kind,position)
 left join public.verification_requests r
  on r.id=loadgistic_identity.approved_business_request(target_workspace_id,types.kind)
$$;

create or replace function public.business_network_active(target_workspace_id uuid)
returns boolean language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select exists(
  select 1 from public.business_workspaces w
  where w.id=target_workspace_id and w.active and w.kind in('BROKER','SHIPPER')
   and public.business_directory_manager(w.id) is not null
   and not exists(
    select 1 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']::public.verification_type[]) required(kind)
    where loadgistic_identity.approved_business_request(w.id,required.kind) is null
   )
 )
$$;

create or replace function public.business_network_licence_current(target_workspace_id uuid)
returns boolean language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select loadgistic_identity.approved_business_request(target_workspace_id,'BUSINESS_LICENSE') is not null
$$;

-- Both submission and review already lock the workspace before acting. Make
-- the check AFTER acquiring that lock, so a waiting reviewer sees the latest
-- committed replacement. A review already open in an older client also fails.
create or replace function public.review_managed_verification(
 actor_user_id uuid,request_id uuid,review_status text,review_note text default ''
) returns void language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare r public.verification_requests%rowtype;c public.business_verification_contexts%rowtype;
begin
 if not public.managed_actor_has_permission(actor_user_id,'TRUST') then raise exception 'FORBIDDEN';end if;
 if upper(trim(review_status)) in ('MORE_INFO','REJECTED') and coalesce(trim(review_note),'')='' then raise exception 'VERIFICATION_REVIEW_NOTE_REQUIRED';end if;
 select * into r from public.verification_requests v where v.id=request_id;
 if not found then raise exception 'NOT_FOUND';end if;
 if r.subject_type='BUSINESS_WORKSPACE' then
  perform 1 from public.business_workspaces where id=r.subject_id and active for update;
  if not found then raise exception 'VERIFICATION_SUBJECT_CHANGED';end if;
  select * into c from public.business_verification_contexts v where v.request_id=r.id and v.workspace_id=r.subject_id;
  if not found or r.id is distinct from loadgistic_identity.latest_business_request(r.subject_id,r.verification_type,c.identity_digest)
  then raise exception 'VERIFICATION_SUBJECT_CHANGED';end if;
  perform 1 from public.profiles where id=public.business_directory_manager(c.workspace_id) for update;
  if upper(trim(review_status))='APPROVED' and r.verification_type='BUSINESS_LICENSE'
   and exists(select 1 from public.business_workspaces w where w.id=c.workspace_id and w.kind='BROKER')
   and coalesce(trim(review_note),'')='' then raise exception 'VERIFICATION_REVIEW_NOTE_REQUIRED';end if;
  if upper(trim(review_status))='APPROVED' and(c.identity_digest is distinct from public.business_document_identity(c.workspace_id,r.verification_type::text)
   or r.expires_on<current_date) then raise exception 'VERIFICATION_SUBJECT_CHANGED';end if;
 end if;
 perform public.ver_review_pre170(actor_user_id,request_id,review_status,review_note);
end $$;

-- Retain version-specific submission validation, history, and queue paging
-- verbatim. Refuse an unexpected installed definition rather than skipping a
-- consumer or replacing an unrelated workflow.
do $migration$
declare
 source text;
 before_change text;
 after_change text;
begin
 select pg_get_functiondef('public.submit_managed_verification(uuid,jsonb)'::regprocedure) into strict source;
 before_change:=$old$ if exists(select 1 from verification_requests r join business_verification_contexts c on c.request_id=r.id
  where r.subject_type='BUSINESS_WORKSPACE' and r.subject_id=target_business_id and r.verification_type::text=kind
   and r.status in('PENDING','APPROVED') and(r.expires_on is null or r.expires_on>=current_date)
   and c.identity_digest=identity_value) then raise exception 'VERIFICATION_ALREADY_SUBMITTED';end if;$old$;
 after_change:=$new$ if exists(select 1 from public.verification_requests r
  where r.id=loadgistic_identity.latest_business_request(target_business_id,kind::public.verification_type,identity_value)
   and r.status in('PENDING','APPROVED') and(r.expires_on is null or r.expires_on>=current_date))
 then raise exception 'VERIFICATION_ALREADY_SUBMITTED';end if;$new$;
 if strpos(source,before_change)=0 then raise exception 'BUSINESS_SUBMISSION_UNEXPECTED_DEFINITION';end if;
 source:=replace(source,before_change,after_change);

 -- The workspace row lock serializes submissions. Keep the new timestamp
 -- strictly later even if the database clock repeats a microsecond.
 before_change:=$old$original,mime,'PENDING',actor_user_id,clock_timestamp());$old$;
 after_change:=$new$original,mime,'PENDING',actor_user_id,
  greatest(clock_timestamp(),(select r.submitted_at+interval '1 microsecond'
   from public.verification_requests r
   where r.id=loadgistic_identity.latest_business_request(target_business_id,kind::public.verification_type,identity_value))));$new$;
 if strpos(source,before_change)=0 then raise exception 'BUSINESS_TIMESTAMP_UNEXPECTED_DEFINITION';end if;
 execute replace(source,before_change,after_change);

 select pg_get_functiondef('public.business_verification_center(uuid,uuid)'::regprocedure) into strict source;
 before_change:=$old$and c.identity_digest=public.business_document_identity(target_workspace_id,r.verification_type::text);$old$;
 after_change:=$new$and r.id=loadgistic_identity.approved_business_request(target_workspace_id,r.verification_type);$new$;
 if strpos(source,before_change)=0 then raise exception 'BUSINESS_CENTER_UNEXPECTED_DEFINITION';end if;
 execute replace(source,before_change,after_change);

 -- Keep exact receipts and historical status intact. Current and pending
 -- summaries must agree with the authoritative badges even on old records.
 select pg_get_functiondef('public.business_verification_documents(uuid,uuid,uuid,integer)'::regprocedure) into strict source;
 before_change:=$old$and case state.value
       when 'current' then c.identity_digest=identities.digest$old$;
 after_change:=$new$and (state.value not in ('current','pending')
       or r.id=loadgistic_identity.latest_business_request(target_workspace_id,identities.kind,identities.digest))
      and case state.value
       when 'current' then c.identity_digest=identities.digest$new$;
 if strpos(source,before_change)=0 then raise exception 'BUSINESS_SUMMARY_UNEXPECTED_DEFINITION';end if;
 execute replace(source,before_change,after_change);

 -- A historical item is visible in the TRUST queue, with no new attributes
 -- on other subjects or active decisions. Never expose the identity digest.
 select pg_get_functiondef('public.managed_verification_review_page(uuid,text,text,integer,integer)'::regprocedure) into strict source;
 before_change:=$old$'reviewed_at',row.reviewed_at),row.row_total$old$;
 after_change:=$new$'reviewed_at',row.reviewed_at)
    ||case when row.subject_type='BUSINESS_WORKSPACE' and exists(
      select 1 from public.business_verification_contexts c where c.request_id=row.id and c.workspace_id=row.subject_id
       and row.id<>loadgistic_identity.latest_business_request(row.subject_id,row.verification_type,c.identity_digest)
    ) then '{"superseded":true}'::jsonb else '{}'::jsonb end,row.row_total$new$;
 if strpos(source,before_change)=0 then raise exception 'BUSINESS_QUEUE_UNEXPECTED_DEFINITION';end if;
 execute replace(source,before_change,after_change);
end $migration$;
commit;
