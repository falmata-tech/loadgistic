-- FEAT-CON-001. Identity is visible to members by default. Publishing
-- controls the office, introduction, coverage and contact phone together.
-- Older clients only understand published cards with a populated city.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';

CREATE OR REPLACE FUNCTION public.logistics_directory_page(search_text text, after_handle text, only_handle text, hide_examples boolean, viewer_id uuid, include_basic boolean)
 RETURNS SETOF jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare query text:=lower(search_text);
 escaped_query text:=replace(replace(replace(query,'\','\\'),'%','\%'),'_','\_');
 digits text:=case when query ~ '^\+?[0-9 ().-]+$' then regexp_replace(query,'[^0-9]','','g') end;
 handle_query text:=ltrim(escaped_query,'@');
 service_pattern text:=loadgistic_identity.logistics_service_pattern(query);
begin
 if query is null or char_length(query)>100 or query~'[[:cntrl:]]' or after_handle is null or only_handle is null
  or (after_handle<>'' and after_handle !~ '^[a-z0-9][a-z0-9_-]{2,59}$')
  or (only_handle<>'' and (only_handle !~ '^[a-z0-9][a-z0-9_-]{2,59}$' or query<>'' or after_handle<>''))
  or include_basic is null or hide_examples is null then raise exception 'LOGISTICS_PROFILE_INVALID_INPUT';end if;
 return query
 -- Discard nonmatches before checking ownership and three documents.
 -- A match on private text cannot qualify a basic card. OFFSET 0 keeps
 -- each expensive projection from being expanded once per JSON field.
 select jsonb_build_object('handle',w.handle,'name',w.name,'example',flags.example,
  'city',case when flags.detailed then concat_ws(', ',p.name,p.country_name) else '' end,
  'bio',case when flags.detailed then w.public_profile_bio else '' end,
  'coverage',case when flags.detailed then w.public_profile_coverage else '' end,
  'phone',case when flags.detailed and not flags.example then w.public_profile_phone end)
 from public.business_workspaces w
 left join public.place_catalog p on p.id=w.city_place_ref and p.place_type in ('city','town')
 cross join lateral (
  select query='' or (handle_query<>'' and w.handle collate "C" like handle_query||'%')
   or (query not like '@%' and strpos(lower(w.name),query)>0)
   or (service_pattern is not null and lower(w.name) ~ service_pattern) as identity_match,
   (query not like '@%' and digits is null and (
      strpos(lower(p.name),query)>0
      or strpos(lower(w.public_profile_coverage),query)>0
      or strpos(lower(w.public_profile_bio),query)>0))
   or (service_pattern is not null and lower(w.public_profile_bio) ~ service_pattern) as details_match,
   length(digits) between 7 and 15 and w.public_profile_phone='+'||digits as phone_match
  offset 0
 ) matches
 cross join lateral (
  select loadgistic_identity.is_example_subject('BUSINESS',w.id) as example,
   case when w.public_profile_published and p.id is not null
    then public.business_network_active(w.id) else false end as detailed
  where (matches.identity_match or (w.public_profile_published and (matches.details_match or matches.phone_match)))
   and loadgistic_identity.logistics_directory_identity(w)
  offset 0
 ) flags
 where w.active and w.kind='BROKER' and not w.review_workspace
  and w.handle collate "C">after_handle and (only_handle='' or w.handle=only_handle)
  and (flags.detailed or (include_basic and viewer_id is not null))
  and (matches.identity_match or (flags.detailed and (matches.details_match or (matches.phone_match and not flags.example))))
  and case (select loadgistic_identity.directory_audience(viewer_id))
   when 'ALL' then (not hide_examples or not flags.example)
   when 'REAL' then not flags.example
   when 'DEMO' then flags.example and flags.detailed
   else false end
 order by w.handle collate "C" limit 13;
end $function$;

revoke all on function public.logistics_directory_page(text,text,text,boolean,uuid,boolean)
 from public,anon,authenticated,service_role;
grant execute on function public.logistics_directory_page(text,text,text,boolean,uuid,boolean) to service_role;

create or replace function public.logistics_directory_page(search_text text, after_handle text, only_handle text, hide_examples boolean, viewer_id uuid)
returns setof jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select * from public.logistics_directory_page($1,$2,$3,$4,$5,false)
$$;

-- Without a viewer, even a legacy service caller gets the guest view only.
create or replace function public.logistics_directory_page(search_text text, after_handle text, only_handle text, hide_examples boolean)
returns setof jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select * from public.logistics_directory_page($1,$2,$3,$4,null,false)
$$;

-- Publication is not a prerequisite for a relationship. Current business
-- verification, the existing pair lock and cross-audience checks still apply.
CREATE OR REPLACE FUNCTION public.logistics_directory_connection(actor_user_id uuid, target_handle text, request_connection boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare actor record; workspace public.business_workspaces; relation public.account_connections;
 actor_key text; target_key text; pair text;
begin
 if request_connection is null or target_handle is null or target_handle !~ '^[a-z0-9][a-z0-9_-]{2,59}$'
 then raise exception 'LOGISTICS_PROFILE_INVALID_INPUT';end if;
 select * into actor from public.directory_actor_account(actor_user_id);
 if not found or actor.subject_kind not in('ORGANIZATION','PROVIDER_PROFILE','DRIVER')
  or coalesce(public.directory_account_review_scope(actor.subject_kind,actor.subject_id),true)
 then raise exception 'LOGISTICS_PROFILE_FORBIDDEN';end if;
 if request_connection then
  select w.* into workspace from public.business_workspaces w where w.handle=target_handle for share;
 else
  select w.* into workspace from public.business_workspaces w where w.handle=target_handle;
 end if;
 if not found or workspace.review_workspace
  or not loadgistic_identity.logistics_directory_identity(workspace)
  or (loadgistic_identity.hides_examples(actor_user_id) and loadgistic_identity.is_example_subject('BUSINESS',workspace.id))
 then raise exception 'LOGISTICS_PROFILE_NOT_FOUND';end if;
 if not public.business_network_active(workspace.id) then
  if request_connection then raise exception 'LOGISTICS_PROFILE_NOT_FOUND';end if;
  return jsonb_build_object('status',null,'canRequest',false);
 end if;
 actor_key:=actor.subject_kind||':'||actor.subject_id;
 target_key:='BUSINESS:'||workspace.id;
 pair:=least(actor_key,target_key)||'|'||greatest(actor_key,target_key);
 if request_connection then
  if not actor.can_manage then raise exception 'LOGISTICS_PROFILE_FORBIDDEN';end if;
  if not loadgistic_identity.partner_same_scope(actor.subject_kind,actor.subject_id,'BUSINESS',workspace.id)
  then raise exception 'LOGISTICS_PROFILE_NOT_FOUND';end if;
  perform pg_advisory_xact_lock(hashtextextended('account-connection:'||pair,0));
 end if;
 select c.* into relation from public.account_connections c where c.pair_key=pair and c.status in('PENDING','ACCEPTED');
 if request_connection and not found then
  insert into public.account_connections(requester_kind,requester_id,recipient_kind,recipient_id,pair_key,status,requested_by)
  values(actor.subject_kind,actor.subject_id,'BUSINESS',workspace.id,pair,'PENDING',actor_user_id) returning * into relation;
  insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
  values(actor_user_id,'ACCOUNT_CONNECTION_REQUESTED','account_connection',relation.id,
   jsonb_build_object('requesterKind',actor.subject_kind,'requesterId',actor.subject_id,'recipientKind','BUSINESS','recipientId',workspace.id));
 end if;
 return jsonb_build_object('status',relation.status,'canRequest',actor.can_manage and relation.id is null
  and loadgistic_identity.partner_same_scope(actor.subject_kind,actor.subject_id,'BUSINESS',workspace.id));
end $function$;

notify pgrst,'reload schema';
commit;
