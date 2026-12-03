-- FEAT-CON-001 / FEAT-VER-001. Preserve ordinary Tracking and document access.
begin;
set local lock_timeout='5s';

-- Broker licence decisions use the existing private licence document workflow.
-- Its new evidence context prevents old general business registrations from
-- becoming freight-broker authority without a review under the new rule.
do $change$
declare definition text;
begin
 definition:=pg_get_functiondef('public.business_document_identity(uuid,text)'::regprocedure);
 if strpos(definition,$old$)::text,'UTF8')),'hex')$old$)=0
 then raise exception 'BROKER_LICENCE_CONTEXT_DRIFT';end if;
 execute replace(definition,$old$)::text,'UTF8')),'hex')$old$,
 $new$)::text || case when document_type='BUSINESS_LICENSE' and w.kind='BROKER' then '/freight-broker-review-v1' else '' end,'UTF8')),'hex')$new$);
end
$change$;

create function public.business_network_licence_current(target_workspace_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select exists(
  select 1 from public.verification_requests r join public.business_verification_contexts c on c.request_id=r.id
  where r.subject_type='BUSINESS_WORKSPACE' and r.subject_id=target_workspace_id and c.workspace_id=target_workspace_id
   and r.verification_type='BUSINESS_LICENSE' and r.status='APPROVED'
   and (r.expires_on is null or r.expires_on>=current_date)
   and c.identity_digest=public.business_document_identity(target_workspace_id,'BUSINESS_LICENSE')
 )
$$;

create function public.business_network_active(target_workspace_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select exists(select 1 from public.business_workspaces w
 where w.id=target_workspace_id and w.active and
  (w.kind='SHIPPER' or w.kind='BROKER' and public.business_network_licence_current(w.id)))
$$;

do $change$
declare target record; definition text; original text;
begin
 for target in select * from (values
 ('public.business_workspace_permission(uuid,uuid,text)',
  $old$when 'CAPACITY' then m.can_view_capacity$old$,
  $new$when 'CAPACITY' then m.can_view_capacity and public.business_network_active(w.id)$new$),
 ('public.business_workspace_summary(uuid,uuid)',
  $old$'capacity',m.can_view_capacity,$old$,
  $new$'capacity',m.can_view_capacity and public.business_network_active(w.id),$new$),
 ('public.review_managed_verification(uuid,uuid,text,text)',
  $old$  if upper(trim(review_status))='APPROVED' and(c.identity_digest$old$,
  $new$  if upper(trim(review_status))='APPROVED' and r.verification_type='BUSINESS_LICENSE'
   and exists(select 1 from public.business_workspaces w where w.id=c.workspace_id and w.kind='BROKER')
   and coalesce(trim(review_note),'')='' then raise exception 'VERIFICATION_REVIEW_NOTE_REQUIRED';end if;
  if upper(trim(review_status))='APPROVED' and(c.identity_digest$new$),
 ('public.business_workspace_create(uuid,jsonb)',
  $old$kind_value not in('BROKER','SHIPPER','RECEIVER')$old$,
  $new$kind_value not in('BROKER','SHIPPER')$new$),
 ('public.account_directory_page(uuid,text,integer,integer)',
  $old$select * into actor from public.directory_actor_account(actor_user_id);$old$,
  $new$select * into actor from public.directory_actor_account(actor_user_id);
   if not found or actor.subject_kind<>'BUSINESS' or not public.business_workspace_permission(actor_user_id,actor.subject_id,'CAPACITY')
   then raise exception 'DIRECTORY_FORBIDDEN';end if;$new$),
 ('public.request_account_connection(uuid,text,uuid)',
  $old$if not found or not actor.can_manage then raise exception 'DIRECTORY_FORBIDDEN';end if;$old$,
  $new$if not found or not actor.can_manage or actor.subject_kind<>'BUSINESS'
    or not public.business_workspace_permission(actor_user_id,actor.subject_id,'CAPACITY') then raise exception 'DIRECTORY_FORBIDDEN';end if;
   if target_kind='BUSINESS' and not public.business_network_active(target_id)
   then raise exception 'DIRECTORY_INVALID_TARGET';end if;$new$),
 ('public.decide_account_connection(uuid,uuid,text)',
  $old$and public.directory_account_visible(saved.requester_kind,saved.requester_id) then$old$,
  $new$and (saved.requester_kind<>'BUSINESS' or public.business_network_active(saved.requester_id))
  and (saved.recipient_kind<>'BUSINESS' or public.business_network_active(saved.recipient_id))
  and public.directory_account_visible(saved.requester_kind,saved.requester_id) then$new$),
 ('public.account_capacity_grant_valid(uuid)',
  $old$and public.capacity_sharing_mode(g.vehicle_id) in('PRIVATE','BOTH')$old$,
  $new$and public.capacity_sharing_mode(g.vehicle_id) in('PRIVATE','BOTH')
   and (g.recipient_kind<>'BUSINESS' or public.business_network_active(g.recipient_id))$new$),
 ('public.manage_tracking_request(uuid,uuid,jsonb)',
  $old$case action_name$old$,
  $new$if action_name in('SEARCH','SELECT') and not public.business_network_active(s.workspace_id)
   then raise exception 'BUSINESS_FORBIDDEN';end if;
  case action_name$new$),
 ('public.tracking_request_eligible(uuid,public.tracking_sessions)',
  $old$select s.state='PENDING_PROVIDER' and public.tracking229_source_active(s)$old$,
  $new$select s.state='PENDING_PROVIDER' and public.tracking229_source_active(s) and public.business_network_active(s.workspace_id)$new$)
 ) t(signature,anchor,replacement) loop
  definition:=pg_get_functiondef(to_regprocedure(target.signature)); original:=definition;
  if definition is null or strpos(definition,target.anchor)=0 then
   raise exception 'PRIVATE_NETWORK_POLICY_DRIFT: %',target.signature;
  end if;
  definition:=replace(definition,target.anchor,target.replacement);
  execute definition;
 end loop;
end
$change$;

revoke all on function public.business_network_licence_current(uuid),public.business_network_active(uuid) from public,anon,authenticated,service_role;
commit;
