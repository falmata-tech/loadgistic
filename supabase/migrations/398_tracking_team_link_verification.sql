-- FEAT-TRK-001 / FEAT-VER-001. A team's external sharing authority is
-- separate from receipt of a shipment, viewing it or ending customer access.
begin;
set local lock_timeout='4s';
set local statement_timeout='20s';
set local search_path=pg_catalog,public,pg_temp;

-- The issuance RPC already locks the session and workspace, authorizes the
-- actor, checks direct-fleet evidence and rejects a stale workspace selection.
-- Check the saved team even for older callers without a workspaceId. Never
-- change customer_link_owner: existing link reads and revocation use it too.
do $migration$
declare
 issue_source text:=pg_get_functiondef('public.issue_tracking_session_link(uuid,uuid,text,text,jsonb)'::regprocedure);
 detail_source text:=pg_get_functiondef('public.tracking_session_detail(uuid,uuid)'::regprocedure);
 issue_anchor text:=$a$days:=coalesce((command->>'expiresInDays')::integer,7);$a$;
 patch record;
begin
 if length(issue_source)-length(replace(issue_source,issue_anchor,''))<>length(issue_anchor)
  or strpos(issue_source,'TRACKING_TEAM_VERIFICATION_REQUIRED')<>0
  or strpos(issue_source,'perform public.tracking229_lock_actor(actor_user_id,s);')=0
  or strpos(issue_source,'loadgistic_tracking.direct_requirements(direct_proof,s.shipment_id)')=0
  or strpos(issue_source,'loadgistic_tracking.customer_link_owner(actor_user_id,s)')=0
  or strpos(issue_source,$a$or lower(command->>'workspaceId') is distinct from s.workspace_id::text$a$)=0
 then raise exception 'TRACKING_TEAM_ISSUANCE_SOURCE_CHANGED';end if;

 issue_source:=replace(issue_source,issue_anchor,$new$if s.awaiting_partner is not true and
  (s.workspace_id is null or public.business_network_active(s.workspace_id) is distinct from true)
 then raise exception 'TRACKING_TEAM_VERIFICATION_REQUIRED';end if;
 $new$||issue_anchor);

 -- Keep the extra reason outside the strict capabilities object used by old
 -- clients. No document fields, manager identities or guest data are added.
 for patch in select * from (values
  ('manage boolean;missing text[];', 'manage boolean;team_blocked boolean:=false;missing text[];'),
  ('manage:=active and loadgistic_tracking.customer_link_owner(actor_user_id,s);',
   $new$manage:=active and loadgistic_tracking.customer_link_owner(actor_user_id,s);
 if manage then
  team_blocked:=s.workspace_id is null or public.business_network_active(s.workspace_id) is distinct from true;
 end if;$new$),
  ($a$return jsonb_build_object('id',s.id,'reference',s.reference,$a$,
   $new$return (case when team_blocked then '{"teamLinkVerificationRequired":true}'::jsonb else '{}'::jsonb end)
  ||jsonb_build_object('id',s.id,'reference',s.reference,$new$),
  ($a$'canIssueLink',manage or coalesce(cardinality(missing)=0,false)$a$,
   $new$'canIssueLink',(manage and not team_blocked) or coalesce(cardinality(missing)=0,false)$new$)
 ) as changes(anchor,replacement)
 loop
  if length(detail_source)-length(replace(detail_source,patch.anchor,''))<>length(patch.anchor)
  then raise exception 'TRACKING_TEAM_DETAIL_SOURCE_CHANGED %',left(patch.anchor,36);end if;
  detail_source:=replace(detail_source,patch.anchor,patch.replacement);
 end loop;
 execute issue_source;
 execute detail_source;
end $migration$;

notify pgrst,'reload schema';
commit;
