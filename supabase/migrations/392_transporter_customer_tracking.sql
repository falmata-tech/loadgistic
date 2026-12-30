-- FEAT-TRK-001. A transporter owner may share an unclaimed shipment directly
-- with a customer. A registered owner or logistics team keeps its own authority.
begin;
set local lock_timeout='4s';
set local statement_timeout='30s';
set local search_path=pg_catalog,public,pg_temp;

-- Account and vehicle review IDs never enter the customer projection. Ordinary
-- owner and workspace links have no transporter evidence binding.
alter table public.tracking_session_links add column direct_evidence uuid[],
 add constraint tracking_direct_evidence_complete check (
  direct_evidence is null or (cardinality(direct_evidence)=4 and array_position(direct_evidence,null) is null)
 );

-- Null means the actor has no direct-customer role. Missing evidence is a
-- null array element so the owner can see what remains and still revoke a link.
create function loadgistic_tracking.direct_evidence(actor uuid,s public.tracking_sessions)
returns uuid[] language plpgsql stable set search_path=pg_catalog,pg_temp as $$
declare p public.provider_shipments; account_kind public.verification_subject_type; account_id uuid;
 today date:=(statement_timestamp() at time zone 'Africa/Addis_Ababa')::date;
 docs uuid[]; authority uuid;
begin
 if s.awaiting_partner is not true or s.origin_kind<>'AUTHORIZED_SHIPMENT' or s.state<>'CONNECTED'
  or s.workspace_id is not null or s.owner_user_id is not null or s.customer_access_ended_at is not null
  or not public.business_customer_identity(actor,false)
  or not public.provider_tracking_actor_owns_shipment(actor,s.shipment_id)
  or public.business_review_identity(actor) is distinct from public.business_shipment_review_scope(s.shipment_id)
 then return null;end if;
 select * into p from public.provider_shipments where id=s.shipment_id;
 if not found or p.shipper_email is not null or num_nonnulls(p.provider_organization_id,p.provider_profile_id)<>1
  or exists(select 1 from public.provider_tracking_recipients r where r.shipment_id=p.id and r.recipient_role='OWNER')
  or exists(select 1 from public.tracking_sharing_controls c where c.shipment_id=p.id and c.business_workspace_id is not null)
 then return null;end if;

 -- The assigned driver's permission to update progress never confers ownership.
 if p.provider_organization_id is not null and exists(
  select 1 from public.organization_members m join public.profiles a on a.id=m.user_id
  where m.user_id=actor and a.role='TRANSPORTER' and m.organization_id=p.provider_organization_id and m.membership_role='OWNER')
 then account_kind:='ORGANIZATION'; account_id:=p.provider_organization_id;
 elsif p.provider_profile_id is not null and exists(
  select 1 from public.provider_profiles pr join public.profiles a on a.id=pr.user_id
  where pr.user_id=actor and pr.id=p.provider_profile_id and a.role='DRIVER')
 then account_kind:='PROVIDER_PROFILE';account_id:=p.provider_profile_id;
 else return null;end if;

 select array_agg((
  select r.id from public.verification_requests r
  where r.subject_type=account_kind and r.subject_id=account_id and r.verification_type=required.kind
   and (required.kind<>'IDENTITY' or r.submitted_by=actor)
   and r.status='APPROVED' and r.reviewed_at is not null
   and (r.expires_on is null or r.expires_on>=today)
  order by r.reviewed_at desc,r.id desc limit 1
 ) order by required.seq) into docs
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']::public.verification_type[])
 with ordinality required(kind,seq);

 -- A driver's self-declaration, a general licence or a different vehicle's
 -- proof cannot substitute for a current review of this exact vehicle.
 select a.review_id into authority
 from public.current_provider_vehicle_authority_rows a
 where a.vehicle_id=p.assigned_vehicle_id and a.fact_kind in ('OWNERSHIP','PERMISSION')
  and a.organization_id is not distinct from p.provider_organization_id
  and a.provider_profile_id is not distinct from p.provider_profile_id
 order by a.reviewed_at desc,a.review_id desc limit 1;
 return array_append(docs,authority);
end $$;

create function loadgistic_tracking.direct_requirements(evidence uuid[]) returns text[]
language sql immutable strict set search_path=pg_catalog,pg_temp as $$
 select array_remove(array[
   case when evidence[1] is null then 'NATIONAL_ID' end,
   case when evidence[2] is null then 'BUSINESS_LICENSE' end,
   case when evidence[3] is null then 'BUSINESS_ADDRESS' end,
   case when evidence[4] is null then 'VEHICLE_AUTHORITY' end
 ],null)
$$;

-- Verify the exact issuing approvals on every guest read and every open or
-- share receipt. A later review cannot renew a previously distributed link.
create function loadgistic_tracking.link_issuer_current(l public.tracking_session_links,s public.tracking_sessions)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select case when l.direct_evidence is null then loadgistic_tracking.customer_link_owner(l.created_by,s)
 else not loadgistic_tracking.customer_access_closed(s)
  and coalesce(l.direct_evidence=loadgistic_tracking.direct_evidence(l.created_by,s),false) end
$$;
revoke all on function loadgistic_tracking.direct_evidence(uuid,public.tracking_sessions),
 loadgistic_tracking.direct_requirements(uuid[]),
 loadgistic_tracking.link_issuer_current(public.tracking_session_links,public.tracking_sessions)
 from public,anon,authenticated,service_role;

-- The existing trigger revokes credentials without ending the shipment. A
-- registered owner must explicitly create any new customer links after attach.
create trigger close_direct_customer_links after update of awaiting_partner on public.tracking_sessions
 for each row when (old.awaiting_partner and not new.awaiting_partner)
 execute function loadgistic_tracking.expire_customer_links();

-- Preserve each existing operation's locks, status rules, link cap, scopes,
-- grants and location consent. Fail on drift instead of patching a different rule.
do $upgrade$
declare patch record; definition text;
begin
 for patch in select * from (values
  ('public.managed_verification_center(uuid)',
   $a$'type','Transport Provider',
      'verification_types',jsonb_build_array('IDENTITY','DRIVER_IDENTITY')$a$,
   $b$'type','Transport Provider',
      'verification_types',jsonb_build_array('IDENTITY','DRIVER_IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS')$b$),
  ('public.ver_submit_pre170(uuid,jsonb)',
   $a$subject_type='PROVIDER_PROFILE' and verification_type in ('IDENTITY','DRIVER_IDENTITY','VEHICLE_AUTHORIZATION')$a$,
   $b$subject_type='PROVIDER_PROFILE' and verification_type in ('IDENTITY','DRIVER_IDENTITY','VEHICLE_AUTHORIZATION','BUSINESS_LICENSE','BUSINESS_ADDRESS')$b$),
  ('public.ver_submit_pre170(uuid,jsonb)',
   $a$else
    related_vehicle_id:=null;expires_on:=null;$a$,
   $b$elsif subject_type in ('ORGANIZATION','PROVIDER_PROFILE') and verification_type in ('IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS') then
    related_vehicle_id:=null;
    if expires_on is not null and expires_on<=(statement_timestamp() at time zone 'Africa/Addis_Ababa')::date
     then raise exception 'INVALID_VERIFICATION_TYPE';end if;
  else
    related_vehicle_id:=null;expires_on:=null;$b$),
  ('public.ver_submit_pre170(uuid,jsonb)',
   $a$request.expires_on>=current_date$a$,
   $b$request.expires_on>=(statement_timestamp() at time zone 'Africa/Addis_Ababa')::date$b$),
  ('public.issue_tracking_session_link(uuid,uuid,text,text,jsonb)',
   'days integer;location boolean;', 'days integer;location boolean;direct_proof uuid[];proof_expiry date;'),
  ('public.issue_tracking_session_link(uuid,uuid,text,text,jsonb)',
   $a$if loadgistic_tracking.customer_link_owner(actor_user_id,s) is distinct from true then raise exception 'FORBIDDEN';end if;$a$,
   $b$if s.awaiting_partner then
  direct_proof:=loadgistic_tracking.direct_evidence(actor_user_id,s);
  if loadgistic_tracking.customer_access_closed(s) or direct_proof is null or array_position(direct_proof,null) is not null
   then raise exception 'FORBIDDEN';end if;
  select min(d) into proof_expiry from (
   select r.expires_on as d from public.verification_requests r where r.id=any(direct_proof[1:3])
   union all select a.expires_on from public.provider_vehicle_authority_reviews a where a.id=direct_proof[4]
   union all select r.expires_on from public.provider_vehicle_authority_reviews a join public.verification_requests r
    on r.id=a.source_request_id where a.id=direct_proof[4]) limits;
 elsif loadgistic_tracking.customer_link_owner(actor_user_id,s) is distinct from true then raise exception 'FORBIDDEN';end if;$b$),
  ('public.issue_tracking_session_link(uuid,uuid,text,text,jsonb)',
   'expiry:=stamp+make_interval(days=>days);',
   $b$expiry:=stamp+make_interval(days=>days);
 if proof_expiry is not null then
  expiry:=least(expiry,(proof_expiry+1)::timestamp at time zone 'Africa/Addis_Ababa');
 end if;$b$),
  ('public.issue_tracking_session_link(uuid,uuid,text,text,jsonb)',
   'allow_location,created_by,created_at,expires_at)', 'allow_location,created_by,created_at,expires_at,direct_evidence)'),
  ('public.issue_tracking_session_link(uuid,uuid,text,text,jsonb)',
   'actor_user_id,stamp,expiry)', 'actor_user_id,stamp,expiry,direct_proof)'),
  ('public.read_tracking_session_link(text,text)',
   'loadgistic_tracking.customer_link_owner(l.created_by,s)', 'loadgistic_tracking.link_issuer_current(l,s)'),
  ('public.record_tracking_customer_share(uuid,uuid,uuid,uuid)',
   'if not loadgistic_tracking.customer_link_owner(actor_user_id,s) then',
   'if not s.awaiting_partner and not loadgistic_tracking.customer_link_owner(actor_user_id,s) then'),
  ('public.record_tracking_customer_share(uuid,uuid,uuid,uuid)',
   'and l.created_by=actor_user_id and l.revoked_at is null',
   'and l.created_by=actor_user_id and loadgistic_tracking.link_issuer_current(l,s) and l.revoked_at is null'),
  ('public.tracking_customer_access(uuid,uuid,uuid,boolean)',
   'and loadgistic_tracking.customer_link_manager(l.created_by,s)',
   'and ((s.awaiting_partner and l.direct_evidence is not null) or loadgistic_tracking.customer_link_manager(l.created_by,s))'),
  ('public.revoke_tracking_session_link(uuid,uuid,uuid)',
   'if loadgistic_tracking.customer_link_owner(actor_user_id,s) is distinct from true then',
   'if loadgistic_tracking.customer_link_owner(actor_user_id,s) is distinct from true and loadgistic_tracking.direct_evidence(actor_user_id,s) is null then'),
  ('public.tracking_session_detail(uuid,uuid)',
   'manage boolean;provider_actor boolean;', 'manage boolean;missing text[];provider_actor boolean;'),
  ('public.tracking_session_detail(uuid,uuid)',
   'manage:=active and loadgistic_tracking.customer_link_owner(actor_user_id,s);',
   $b$manage:=active and loadgistic_tracking.customer_link_owner(actor_user_id,s);
 if active and s.awaiting_partner and not loadgistic_tracking.customer_access_closed(s) then
  missing:=loadgistic_tracking.direct_requirements(loadgistic_tracking.direct_evidence(actor_user_id,s));
 end if;$b$),
  ('public.tracking_session_detail(uuid,uuid)',
   $a$'canIssueLink',manage,'canRevokeLink',manage$a$,
   $b$'canIssueLink',manage or coalesce(cardinality(missing)=0,false),'canRevokeLink',manage or missing is not null$b$),
  ('public.tracking_session_detail(uuid,uuid)',
   $a$'links',case when manage then$a$,
   $b$'directLinkRequirements',missing,'links',case when manage or missing is not null then$b$)
 ) as changes(signature,anchor,replacement)
 loop
  definition:=pg_get_functiondef(patch.signature::regprocedure);
  if length(definition)-length(replace(definition,patch.anchor,''))<>length(patch.anchor)
   then raise exception 'DIRECT_LINK_SOURCE_CHANGED % %',patch.signature,left(patch.anchor,40);end if;
  execute replace(definition,patch.anchor,patch.replacement);
 end loop;
end $upgrade$;
notify pgrst,'reload schema';
commit;
