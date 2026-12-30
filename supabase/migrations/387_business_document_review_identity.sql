-- FEAT-VER-001. The same submitter can represent different businesses.
-- Resolve the workspace in the trust queue rather than guessing from a
-- file name or looking up one licence registration per row in the server.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';

create or replace function public.managed_verification_review_page(
 actor_user_id uuid, requested_status text default 'ALL', search_text text default '',
 requested_offset integer default 0, requested_limit integer default 12
) returns table(payload jsonb,total_count bigint)
 language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $function$
begin
 if public.managed_actor_has_permission(actor_user_id,'TRUST') is not true then
  raise exception 'FORBIDDEN';
 end if;
 return query with page_rows as materialized (
  select request.*,submitter.full_name as submitter_name,reviewer.full_name as reviewer_name,
   workspace.name as business_name,workspace.handle as business_handle,count(*) over() as row_total,
   case request.status when 'PENDING' then 0 when 'MORE_INFO' then 1 else 2 end as priority
  from public.verification_requests request
  join public.profiles submitter on submitter.id=request.submitted_by
  left join public.profiles reviewer on reviewer.id=request.reviewed_by
  left join public.business_workspaces workspace
    on request.subject_type='BUSINESS_WORKSPACE' and workspace.id=request.subject_id
  where (upper(coalesce(requested_status,'ALL'))='ALL' or request.status::text=upper(requested_status))
   and (trim(coalesce(search_text,''))='' or concat_ws(' ',submitter.full_name,request.document_name,
    request.original_name,request.subject_type::text,request.verification_type::text,request.status::text,
    workspace.name,'@'||workspace.handle) ilike '%'||trim(search_text)||'%')
  order by priority,request.submitted_at desc,request.id
  offset greatest(0,coalesce(requested_offset,0)) limit greatest(1,least(50,coalesce(requested_limit,12)))
 )
 select jsonb_build_object('id',row.id,'subject_type',row.subject_type,'subject_id',row.subject_id,
   'verification_type',row.verification_type,'related_vehicle_id',row.related_vehicle_id,'expires_on',row.expires_on,
   'document_name',row.document_name,'original_name',row.original_name,'mime_type',row.mime_type,'has_file',true,
   'status',row.status,'submitter_name',row.submitter_name,'reviewer_name',row.reviewer_name,
   'review_note',row.review_note,'submitted_at',row.submitted_at,'reviewed_at',row.reviewed_at)
   ||case when row.subject_type='BUSINESS_WORKSPACE' then jsonb_strip_nulls(jsonb_build_object(
     'business_name',row.business_name,'business_handle',row.business_handle,
     'logistics_registration',case when row.verification_type='BUSINESS_LICENSE'
       then public.business_logistics_provider_registration(row.subject_id) end,
     'renewing_expires_on',prior.expires_on,
     'superseded',case when row.id<>loadgistic_identity.latest_business_request(row.subject_id,row.verification_type,c.identity_digest)
       and row.id is distinct from loadgistic_identity.approved_business_request(row.subject_id,row.verification_type)
       then true end))
    else '{}'::jsonb end,row.row_total
 from page_rows row
 left join public.business_verification_contexts c
   on row.subject_type='BUSINESS_WORKSPACE' and c.request_id=row.id and c.workspace_id=row.subject_id
 left join public.verification_requests prior on prior.id=c.renewal_of
 order by row.priority,row.submitted_at desc,row.id;
end;
$function$;

-- Preserve the established service-only surface and the existing Trust check.
revoke all on function public.managed_verification_review_page(uuid,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.managed_verification_review_page(uuid,text,text,integer,integer) to service_role;
notify pgrst,'reload schema';
commit;
