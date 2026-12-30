-- FEAT-CON-001. Public marketplace examples are read-only for customer
-- accounts. Workspace identity, not the browsing preference or a person's
-- email address, determines which accounts can do business together.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create function loadgistic_identity.partner_same_scope(first_kind text,first_id uuid,second_kind text,second_id uuid)
returns boolean language sql stable strict set search_path=pg_catalog,pg_temp as $$
 select loadgistic_identity.is_example_subject(first_kind,first_id)
      = loadgistic_identity.is_example_subject(second_kind,second_id)
$$;
revoke all on function loadgistic_identity.partner_same_scope(text,uuid,text,uuid) from public,anon,authenticated,service_role;

-- Keep projected marketplace listings, reviewer isolation, workspace checks
-- and the existing decline/cancel/revoke paths. Email invites already reject
-- any example sender or recipient via invite_partner_actor. Only actionable search
-- and the ability to request, accept, share or dispatch change here.
do $guards$
declare item record; definition text;
begin
 for item in select * from (values
  ('loadgistic_identity.account_directory_page(uuid,uuid,bigint,boolean,text,integer,integer)',
   $old$where s.summary is not null and(c.kind<>actor.subject_kind or c.id<>actor.subject_id)$old$,
   $new$where s.summary is not null and(c.kind<>actor.subject_kind or c.id<>actor.subject_id)
   and loadgistic_identity.partner_same_scope(actor.subject_kind,actor.subject_id,c.kind,c.id)$new$),
  ('loadgistic_identity.request_account_connection(uuid,uuid,bigint,boolean,text,uuid)',
   $old$if public.directory_account_review_scope(actor.subject_kind,actor.subject_id) is distinct from$old$,
   $new$if not loadgistic_identity.partner_same_scope(actor.subject_kind,actor.subject_id,target_kind,target_id)
     or public.directory_account_review_scope(actor.subject_kind,actor.subject_id) is distinct from$new$),
  ('loadgistic_identity.decide_account_connection(uuid,uuid,bigint,boolean,uuid,text)',
   $old$if decision='ACCEPT' and saved.status='PENDING'$old$,
   $new$if decision='ACCEPT' and saved.status='PENDING'
  and loadgistic_identity.partner_same_scope(saved.requester_kind,saved.requester_id,saved.recipient_kind,saved.recipient_id)$new$),
  ('public.logistics_directory_connection(uuid,text,boolean)',
   $old$if not actor.can_manage then raise exception 'LOGISTICS_PROFILE_FORBIDDEN';end if;$old$,
   $new$if not actor.can_manage then raise exception 'LOGISTICS_PROFILE_FORBIDDEN';end if;
  if not loadgistic_identity.partner_same_scope(actor.subject_kind,actor.subject_id,'BUSINESS',workspace.id)
  then raise exception 'LOGISTICS_PROFILE_NOT_FOUND';end if;$new$),
  ('public.logistics_directory_connection(uuid,text,boolean)',
   $old$'canRequest',actor.can_manage and relation.id is null$old$,
   $new$'canRequest',actor.can_manage and relation.id is null
  and loadgistic_identity.partner_same_scope(actor.subject_kind,actor.subject_id,'BUSINESS',workspace.id)$new$),
  ('public.grant_account_capacity_access(uuid,uuid,uuid,boolean,integer)',
   $old$if relation.status<>'ACCEPTED' then raise exception 'DIRECTORY_FORBIDDEN';end if;$old$,
   $new$if relation.status<>'ACCEPTED' or not loadgistic_identity.partner_same_scope(
   relation.requester_kind,relation.requester_id,relation.recipient_kind,relation.recipient_id)
  then raise exception 'DIRECTORY_FORBIDDEN';end if;$new$),
  ('public.account_capacity_grant_valid(uuid)',
   $old$and public.provider_vehicle_discovery_allows(g.vehicle_id)$old$,
   $new$and loadgistic_identity.partner_same_scope(c.requester_kind,c.requester_id,c.recipient_kind,c.recipient_id)
   and public.provider_vehicle_discovery_allows(g.vehicle_id)$new$),
  ('loadgistic_identity.vehicle_partner_connection(uuid,uuid)',
   $old$where v.id=vehicle and v.active order by c.id limit 1$old$,
   $new$where v.id=vehicle and v.active
  and loadgistic_identity.partner_same_scope(c.requester_kind,c.requester_id,c.recipient_kind,c.recipient_id)
 order by c.id limit 1$new$)
 ) as changes(signature,anchor,replacement)
 loop
  definition:=pg_get_functiondef(item.signature::regprocedure);
  if length(definition)-length(replace(definition,item.anchor,''))<>length(item.anchor)
  then raise exception 'EXAMPLE_PARTNER_SOURCE_CHANGED %',item.signature;end if;
  execute replace(definition,item.anchor,item.replacement);
 end loop;
end $guards$;

commit;
