-- FEAT-CON-001. Owner-controlled public discovery of verified logistics providers.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

alter table public.business_workspaces
 add column public_profile_published boolean not null default false,
 add column public_profile_bio text not null default ''
  check(char_length(public_profile_bio)<=280 and public_profile_bio !~ '[[:cntrl:]]'),
 add column public_profile_coverage text not null default ''
  check(char_length(public_profile_coverage)<=120 and public_profile_coverage !~ '[[:cntrl:]]'),
 add column public_profile_phone text
  check(public_profile_phone is null or public_profile_phone ~ '^\+[1-9][0-9]{6,14}$');

create index business_public_directory_handle_idx on public.business_workspaces(handle collate "C")
 where public_profile_published and active and kind='BROKER' and not review_workspace;
create index business_public_directory_name_idx on public.business_workspaces using gin(lower(name) extensions.gin_trgm_ops)
 where public_profile_published and active and kind='BROKER' and not review_workspace;
create index business_public_directory_phone_idx on public.business_workspaces(public_profile_phone)
 where public_profile_published and active and kind='BROKER' and not review_workspace and public_profile_phone is not null;

create function loadgistic_identity.logistics_public_eligible(workspace public.business_workspaces)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select workspace.active and workspace.kind='BROKER' and not workspace.review_workspace
  and exists(select 1 from public.place_catalog p where p.id=workspace.city_place_ref and p.place_type in('city','town'))
  and public.business_network_active(workspace.id)
$$;

create function loadgistic_identity.logistics_public_settings(workspace public.business_workspaces)
returns jsonb language sql stable set search_path=pg_catalog,pg_temp as $$
 select jsonb_build_object('published',workspace.public_profile_published,'bio',workspace.public_profile_bio,
  'coverage',workspace.public_profile_coverage,'phone',workspace.public_profile_phone,'version',workspace.version,
  'eligible',loadgistic_identity.logistics_public_eligible(workspace))
$$;

create function public.logistics_public_profile_settings(actor_user_id uuid,target_workspace_id uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare workspace public.business_workspaces;
begin
 select w.* into workspace from public.business_workspaces w where w.id=target_workspace_id and w.kind='BROKER' and not w.review_workspace;
 if not found or not public.business_workspace_permission(actor_user_id,target_workspace_id,'OWNER')
 then raise exception 'LOGISTICS_PROFILE_FORBIDDEN';end if;
 return loadgistic_identity.logistics_public_settings(workspace);
end $$;

create function public.save_logistics_public_profile(actor_user_id uuid,target_workspace_id uuid,expected_revision bigint,
 published boolean,bio text,coverage text,phone text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare workspace public.business_workspaces;
begin
 if expected_revision is null or expected_revision<1 or published is null or bio is null or coverage is null
  or char_length(bio)>280 or bio~'[[:cntrl:]]' or char_length(coverage)>120 or coverage~'[[:cntrl:]]'
  or (phone is not null and phone !~ '^\+[1-9][0-9]{6,14}$')
 then raise exception 'LOGISTICS_PROFILE_INVALID_INPUT';end if;
 select w.* into workspace from public.business_workspaces w
 where w.id=target_workspace_id and w.kind='BROKER' and not w.review_workspace for update;
 if not found or not public.business_workspace_permission(actor_user_id,target_workspace_id,'OWNER')
 then raise exception 'LOGISTICS_PROFILE_FORBIDDEN';end if;
 if workspace.version<>expected_revision then raise exception 'LOGISTICS_PROFILE_REVISION_CONFLICT';end if;
 if published and not loadgistic_identity.logistics_public_eligible(workspace)
 then raise exception 'LOGISTICS_PROFILE_INELIGIBLE';end if;
 if (workspace.public_profile_published,workspace.public_profile_bio,workspace.public_profile_coverage,workspace.public_profile_phone)
  is distinct from (published,bio,coverage,phone) then
  update public.business_workspaces set public_profile_published=published,public_profile_bio=bio,
   public_profile_coverage=coverage,public_profile_phone=phone,version=version+1,updated_at=clock_timestamp()
  where id=workspace.id returning * into workspace;
  insert into public.business_workspace_audit(workspace_id,actor_user_id,action)
  values(target_workspace_id,actor_user_id,'PUBLIC_LOGISTICS_PROFILE_CHANGED');
 end if;
 return loadgistic_identity.logistics_public_settings(workspace);
end $$;

create function public.logistics_directory_page(search_text text,after_handle text,only_handle text,hide_examples boolean)
returns setof jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare query text:=lower(search_text);
 escaped_query text:=replace(replace(replace(query,'\','\\'),'%','\%'),'_','\_');
 digits text:=case when query ~ '^\+?[0-9 ().-]+$' then regexp_replace(query,'[^0-9]','','g') end;
 handle_query text:=ltrim(escaped_query,'@');
begin
 if query is null or char_length(query)>100 or query~'[[:cntrl:]]' or after_handle is null or only_handle is null
  or (after_handle<>'' and after_handle !~ '^[a-z0-9][a-z0-9_-]{2,59}$')
  or (only_handle<>'' and (only_handle !~ '^[a-z0-9][a-z0-9_-]{2,59}$' or query<>'' or after_handle<>''))
  or hide_examples is null then raise exception 'LOGISTICS_PROFILE_INVALID_INPUT';end if;
 return query
 select jsonb_build_object('handle',w.handle,'name',w.name,'city',concat_ws(', ',p.name,p.country_name),
  'bio',w.public_profile_bio,'coverage',w.public_profile_coverage,'phone',w.public_profile_phone,'example',flags.example)
 from public.business_workspaces w
 join public.place_catalog p on p.id=w.city_place_ref and p.place_type in('city','town')
 cross join lateral (select loadgistic_identity.is_example_subject('BUSINESS',w.id) as example) flags
 where w.public_profile_published and w.active and w.kind='BROKER' and not w.review_workspace
  and w.handle collate "C">after_handle and (only_handle='' or w.handle=only_handle)
  and (query='' or (handle_query<>'' and w.handle collate "C" like handle_query||'%')
   or (query not like '@%' and lower(w.name) like '%'||escaped_query||'%')
   or (length(digits) between 7 and 15 and w.public_profile_phone='+'||digits))
  and public.business_network_active(w.id) and (not hide_examples or not flags.example)
 order by w.handle collate "C" limit 13;
end $$;

-- This entry point permits outbound transporter requests only for the exact
-- eligible, opted-in public profile. It uses the existing pair lock, history,
-- approval and audit contract. The public lookup reveals no workspace UUID.
create function public.logistics_directory_connection(actor_user_id uuid,target_handle text,request_connection boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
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
 if not found or not workspace.public_profile_published or not loadgistic_identity.logistics_public_eligible(workspace)
  or (loadgistic_identity.hides_examples(actor_user_id) and loadgistic_identity.is_example_subject('BUSINESS',workspace.id))
 then raise exception 'LOGISTICS_PROFILE_NOT_FOUND';end if;
 actor_key:=actor.subject_kind||':'||actor.subject_id;
 target_key:='BUSINESS:'||workspace.id;
 pair:=least(actor_key,target_key)||'|'||greatest(actor_key,target_key);
 if request_connection then
  if not actor.can_manage then raise exception 'LOGISTICS_PROFILE_FORBIDDEN';end if;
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
 return jsonb_build_object('status',relation.status,'canRequest',actor.can_manage and relation.id is null);
end $$;

revoke all on function loadgistic_identity.logistics_public_eligible(public.business_workspaces),
 loadgistic_identity.logistics_public_settings(public.business_workspaces),public.logistics_directory_page(text,text,text,boolean),
 public.logistics_public_profile_settings(uuid,uuid),public.save_logistics_public_profile(uuid,uuid,bigint,boolean,text,text,text),
 public.logistics_directory_connection(uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.logistics_directory_page(text,text,text,boolean),public.logistics_public_profile_settings(uuid,uuid),
 public.save_logistics_public_profile(uuid,uuid,bigint,boolean,text,text,text),public.logistics_directory_connection(uuid,text,boolean) to service_role;
notify pgrst,'reload schema';
commit;
