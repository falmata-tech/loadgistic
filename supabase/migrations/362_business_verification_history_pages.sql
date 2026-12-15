-- Business document overview evidence and owner-only history use separate bounded reads.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030362);

create index verification_requests_business_history_idx
 on public.verification_requests(subject_id,submitted_at desc,id)
 where subject_type='BUSINESS_WORKSPACE';
create index verification_requests_business_document_idx
 on public.verification_requests(subject_id,verification_type,submitted_at desc,id)
 where subject_type='BUSINESS_WORKSPACE';

create function public.business_verification_documents(
 actor_user_id uuid,target_workspace_id uuid,receipt_request_id uuid default null,history_page integer default null
) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare
 workspace public.business_workspaces%rowtype;
 owner_access boolean;
 badges jsonb;
 subjects jsonb:='[]';
 requests jsonb:='[]';
 selected_ids uuid[];
 has_next boolean:=false;
 page_size constant integer:=10;
 today date:=(now() at time zone 'UTC')::date;
begin
 if not public.business_workspace_permission(actor_user_id,target_workspace_id,'ACCESS')
 then raise exception 'FORBIDDEN';end if;
 owner_access:=public.business_workspace_permission(actor_user_id,target_workspace_id,'OWNER');
 if history_page is not null then
  if not owner_access then raise exception 'FORBIDDEN';end if;
  if history_page not between 1 and 9999 or receipt_request_id is not null
  then raise exception 'INVALID_BUSINESS_INPUT';end if;
  select array_agg(p.id order by p.submitted_at desc,p.id) into selected_ids
  from (
   select r.id,r.submitted_at
   from public.verification_requests r join public.business_verification_contexts c on c.request_id=r.id
   where r.subject_type='BUSINESS_WORKSPACE' and r.subject_id=target_workspace_id and c.workspace_id=target_workspace_id
    and (r.verification_type<>'IDENTITY' or c.manager_user_id=actor_user_id)
   order by r.submitted_at desc,r.id
   offset (history_page-1)*page_size limit page_size+1
  ) p;
  has_next:=coalesce(cardinality(selected_ids)>page_size,false);
  selected_ids:=selected_ids[1:page_size];
 else
  select * into workspace from public.business_workspaces where id=target_workspace_id;
  badges:=public.business_document_badges(target_workspace_id);
  if owner_access then
   subjects:=jsonb_build_array(jsonb_build_object('subject_type','BUSINESS_WORKSPACE',
    'subject_id',workspace.id,'name',workspace.name,'type','Business account',
    'verification_types',jsonb_build_array('IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'),
    'vehicles','[]'::jsonb,'approved_documents',coalesce((
      select jsonb_agg(jsonb_build_object('verification_type',badge->'type','reviewed_at',badge->'reviewedAt',
       'expires_on',badge->'expiresOn','related_vehicle_id',null))
      from jsonb_array_elements(badges) badge where badge->>'verified'='true'
    ),'[]'::jsonb)));

   -- The overview needs one representative for each review outcome, plus an exact
   -- upload acknowledgement when requested. Index probes stop at the first match.
   with identities as materialized (
    select kind,public.business_document_identity(target_workspace_id,kind::text) digest
    from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']::public.verification_type[]) kind
   )
   select array_agg(distinct selection.id) into selected_ids from (
    select candidate.id
    from identities
    cross join (values ('current'),('pending'),('expired'),('stale')) state(value)
    cross join lateral (
     select r.id
     from public.verification_requests r join public.business_verification_contexts c on c.request_id=r.id
     where r.subject_type='BUSINESS_WORKSPACE' and r.subject_id=target_workspace_id and c.workspace_id=target_workspace_id
      and r.verification_type=identities.kind and (identities.kind<>'IDENTITY' or c.manager_user_id=actor_user_id)
      and case state.value
       when 'current' then c.identity_digest=identities.digest
        and (r.expires_on is null or r.expires_on>=today)
       when 'pending' then c.identity_digest=identities.digest
        and r.status='PENDING' and (r.expires_on is null or r.expires_on>=today)
       when 'expired' then c.identity_digest=identities.digest
        and r.expires_on<today
       when 'stale' then c.identity_digest is distinct from identities.digest
      end
     order by r.submitted_at desc,r.id limit 1
    ) candidate
    union all select receipt_request_id where receipt_request_id is not null
   ) selection;
  end if;
 end if;

 if cardinality(selected_ids)>0 then
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'subject_type',r.subject_type,'subject_id',r.subject_id,
   'verification_type',r.verification_type,'status',r.status,'document_name',r.document_name,
   'submitted_at',r.submitted_at,'reviewed_at',r.reviewed_at,'expires_on',r.expires_on,
   'review_note',r.review_note,'has_file',r.storage_path is not null,
   'stale',c.identity_digest is distinct from public.business_document_identity(target_workspace_id,r.verification_type::text))
   order by r.submitted_at desc,r.id),'[]')
  into requests from public.verification_requests r join public.business_verification_contexts c on c.request_id=r.id
  where r.id=any(selected_ids) and r.subject_type='BUSINESS_WORKSPACE' and r.subject_id=target_workspace_id and c.workspace_id=target_workspace_id
   and (r.verification_type<>'IDENTITY' or c.manager_user_id=actor_user_id);
 end if;

 if history_page is not null then
  return jsonb_build_object('workspaceId',target_workspace_id,'page',history_page,'hasNext',has_next,'requests',requests);
 end if;
 return jsonb_build_object('workspaceId',workspace.id,'name',workspace.name,'handle',workspace.handle,
  'managerName',(select nullif(trim(first_name),'') from public.profiles
   where id=public.business_directory_manager(target_workspace_id)),
  'canManage',owner_access,'documents',badges,'subjects',subjects,'requests',requests);
end $$;

revoke all on function public.business_verification_documents(uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.business_verification_documents(uuid,uuid,uuid,integer) to service_role;
notify pgrst,'reload schema';
commit;
