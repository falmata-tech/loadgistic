-- FEAT-VER-001. Keep the previous approval only for an explicit advance
-- renewal. Never infer that two historical submissions were renewals.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';

alter table public.business_verification_contexts add column renewal_of uuid
 references public.verification_requests(id) on delete set null
 check(renewal_of is distinct from request_id);
create index business_verification_renewal_idx on public.business_verification_contexts(renewal_of)
 where renewal_of is not null;

-- Latest approved renewal wins permanently, even after it expires. During
-- review or correction, only its explicitly linked predecessor can count.
create or replace function loadgistic_identity.approved_business_request(
 target uuid,kind public.verification_type
) returns uuid language sql stable strict security invoker set search_path=pg_catalog,pg_temp as $$
 with identity_value as materialized (
  select public.business_document_identity(target,kind::text) digest
 )
 select r.id
 from identity_value i
 join public.verification_requests latest
  on latest.id=loadgistic_identity.latest_business_request(target,kind,i.digest)
 join public.business_verification_contexts submitted on submitted.request_id=latest.id
 join public.verification_requests r
  on r.id=case when latest.status='APPROVED' then latest.id else submitted.renewal_of end
 join public.business_verification_contexts c on c.request_id=r.id
 where r.subject_type='BUSINESS_WORKSPACE' and r.subject_id=target and r.verification_type=kind
  and c.workspace_id=target and c.identity_digest=i.digest
  and r.status='APPROVED' and (r.expires_on is null or r.expires_on>=current_date)
  and (kind<>'IDENTITY' or c.manager_user_id=public.business_directory_manager(target))
$$;

-- Keep the existing upload checks, actor locks, identity binding and audit
-- events. Derive the predecessor on the server, inside the workspace lock.
do $migration$
declare
 source text;
 before_change text;
 after_change text;
begin
 select pg_get_functiondef('public.submit_managed_verification(uuid,jsonb)'::regprocedure) into strict source;
 before_change:=$old$request_uuid uuid:=gen_random_uuid();identity_value text;manager uuid;$old$;
 after_change:=$new$request_uuid uuid:=gen_random_uuid();identity_value text;manager uuid;
 prior_id uuid; prior_expiry date;$new$;
 if strpos(source,before_change)=0 then raise exception 'BUSINESS_RENEWAL_DECLARATION_CHANGED';end if;
 source:=replace(source,before_change,after_change);
 before_change:=$old$ if exists(select 1 from public.verification_requests r
  where r.id=loadgistic_identity.latest_business_request(target_business_id,kind::public.verification_type,identity_value)
   and r.status in('PENDING','APPROVED') and(r.expires_on is null or r.expires_on>=current_date))
 then raise exception 'VERIFICATION_ALREADY_SUBMITTED';end if;$old$;
 after_change:=$new$ if exists(select 1 from public.verification_requests r
  where r.id=loadgistic_identity.latest_business_request(target_business_id,kind::public.verification_type,identity_value)
   and r.status='PENDING' and(r.expires_on is null or r.expires_on>=current_date))
 then raise exception 'VERIFICATION_ALREADY_SUBMITTED';end if;
 select r.id,r.expires_on into prior_id,prior_expiry from public.verification_requests r
 where r.id=loadgistic_identity.approved_business_request(target_business_id,kind::public.verification_type);
 if command ? 'renewing_expires_on' then
  if prior_expiry is null or command->>'renewing_expires_on' is distinct from prior_expiry::text
   or expiry is null or expiry<=prior_expiry
  then raise exception 'VERIFICATION_RENEWAL_CHANGED';end if;
 elsif prior_id is not null then raise exception 'VERIFICATION_ALREADY_SUBMITTED';
 end if;$new$;
 if strpos(source,before_change)=0 then raise exception 'BUSINESS_RENEWAL_GUARD_CHANGED';end if;
 source:=replace(source,before_change,after_change);
 before_change:=$old$insert into business_verification_contexts(request_id,workspace_id,manager_user_id,identity_digest)
 values(request_uuid,target_business_id,manager,identity_value);$old$;
 after_change:=$new$insert into business_verification_contexts(request_id,workspace_id,manager_user_id,identity_digest,renewal_of)
 values(request_uuid,target_business_id,manager,identity_value,prior_id);$new$;
 if strpos(source,before_change)=0 then raise exception 'BUSINESS_RENEWAL_WRITE_CHANGED';end if;
 execute replace(source,before_change,after_change);

 -- Staff need to distinguish a renewal from a replacement. Only the
 -- authorized Trust queue receives the predecessor's expiry, never its ID.
 select pg_get_functiondef('public.managed_verification_review_page(uuid,text,text,integer,integer)'::regprocedure)
 into strict source;
 before_change:=$old$||case when row.subject_type='BUSINESS_WORKSPACE' and exists(
      select 1 from public.business_verification_contexts c where c.request_id=row.id and c.workspace_id=row.subject_id
       and row.id<>loadgistic_identity.latest_business_request(row.subject_id,row.verification_type,c.identity_digest)
    ) then '{"superseded":true}'::jsonb else '{}'::jsonb end,row.row_total$old$;
 after_change:=$new$||case when row.subject_type='BUSINESS_WORKSPACE' then coalesce((
      select jsonb_strip_nulls(jsonb_build_object(
       'renewing_expires_on',prior.expires_on,
       'superseded',case when row.id<>loadgistic_identity.latest_business_request(row.subject_id,row.verification_type,c.identity_digest)
         and row.id is distinct from loadgistic_identity.approved_business_request(row.subject_id,row.verification_type)
         then true end))
      from public.business_verification_contexts c
      left join public.verification_requests prior on prior.id=c.renewal_of
      where c.request_id=row.id and c.workspace_id=row.subject_id
    ),'{}'::jsonb) else '{}'::jsonb end,row.row_total$new$;
 if strpos(source,before_change)=0 then raise exception 'BUSINESS_RENEWAL_QUEUE_CHANGED';end if;
 execute replace(source,before_change,after_change);
end $migration$;
notify pgrst,'reload schema';
commit;
