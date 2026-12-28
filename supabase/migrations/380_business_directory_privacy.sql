-- FEAT-ENT-001. Signed-in discovery of an account is separate from publishing
-- profile details, verification, permission to connect and existing relationships.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';

-- Require a current owner and the workspace's current reserved business handle.
-- business_directory_manager checks membership, owner role, review scope,
-- confirmed email, account status and bans. A first name is not required here.
-- The caller must still select the viewer audience and review scope.
create function loadgistic_identity.logistics_directory_identity(w public.business_workspaces)
returns boolean language sql stable strict security invoker set search_path=pg_catalog,pg_temp as $$
 select w.active and w.kind='BROKER' and nullif(btrim(w.name),'') is not null
  and exists(select from public.account_public_handles h
   where h.handle=w.handle and h.subject_kind='BUSINESS' and h.subject_id=w.id)
  and exists(select from public.profiles owner
   where owner.id=public.business_directory_manager(w.id) and owner.account_deactivated_at is null)
$$;

-- Return only fields that may also participate in matching. In particular a
-- search for an unpublished owner's first name must not match the business.
-- This helper is private to authenticated RPCs with their own actor checks.
create function loadgistic_identity.logistics_directory_rows(viewer uuid,needle text,allow_manager boolean)
returns table(id uuid,name text,handle text,kind text,example boolean,details boolean,city text,manager_name text)
language sql stable strict security invoker set search_path=pg_catalog,pg_temp as $$
 -- Check a cheap superset first. Only matching candidates need their
 -- owner, canonical handle and three current proof records resolved.
 with candidates as materialized (
  select w.* from public.business_workspaces w
  where w.active and w.kind='BROKER' and w.review_workspace=(select public.business_review_identity(viewer))
   and (needle='' or not exists (
    select 1 from regexp_split_to_table(needle,'[[:space:]]+') token
    where strpos(lower(w.name||' @'||w.handle),token)=0)
    or (allow_manager and loadgistic_identity.logistics_service_pattern(needle) is not null
     and lower(w.name) ~ loadgistic_identity.logistics_service_pattern(needle))
    or (allow_manager and w.public_profile_published and exists(
     select from public.business_workspace_members m join public.profiles p on p.id=m.user_id
     where m.workspace_id=w.id and m.active and m.role='OWNER' and not exists(
      select from regexp_split_to_table(needle,'[[:space:]]+') token
       where strpos(lower(concat_ws(' ',w.name,'@'||w.handle,p.first_name)),token)=0))))
 ),eligible as materialized (
  select w.id,w.name,w.handle,w.kind,w.city,
   loadgistic_identity.is_example_subject('BUSINESS',w.id) as example,
   case when w.public_profile_published then loadgistic_identity.logistics_public_eligible(w::public.business_workspaces)
    else false end as details
  from candidates w
  where loadgistic_identity.logistics_directory_identity(w::public.business_workspaces)
 )
 select e.id,e.name,e.handle,e.kind,e.example,e.details,
  case when e.details then e.city end,
  case when e.details then (select nullif(btrim(p.first_name),'') from public.profiles p
   where p.id=public.business_directory_manager(e.id)) end
 from eligible e where not e.example or not (select loadgistic_identity.hides_examples(viewer))
$$;

-- Legacy clients require manager, city and badge fields. Restrict those
-- clients to full listings before counting and paging. v3 also accepts the
-- five-field identity, with no placeholders for personal or verification data.
create function loadgistic_identity.provider_business_directory_page(
 actor_user_id uuid,search_text text,requested_offset integer,requested_limit integer,include_basic boolean
) returns table(payload jsonb,total_count bigint)
language plpgsql stable security invoker set search_path=pg_catalog,pg_temp as $$
declare
 query text:=lower(trim(coalesce(search_text,'')));
 service_pattern text:=loadgistic_identity.logistics_service_pattern(query);
begin
 if not public.business_directory_provider(actor_user_id) then raise exception 'FORBIDDEN';end if;
 if char_length(query)>120 or query~'[[:cntrl:]]' or requested_offset not between 0 and 100000
  or requested_limit not between 1 and 30 or requested_offset is null or requested_limit is null
 then raise exception 'INVALID_BUSINESS_INPUT';end if;
 return query with matched as (
  select v.*,count(*) over() as row_total,
   case when v.handle=ltrim(query,'@') then 0 when lower(v.name)=query then 1
    when starts_with(v.handle,ltrim(query,'@')) then 2 else 3 end as rank
  from loadgistic_identity.logistics_directory_rows(actor_user_id,query,true) v
  where (include_basic or v.details) and (query=''
   or (service_pattern is not null and lower(v.name) ~ service_pattern)
   or not exists(select 1 from regexp_split_to_table(query,'[[:space:]]+') token
    where strpos(lower(concat_ws(' ',v.name,'@'||v.handle,v.manager_name)),token)=0))
 ), page as (
  select * from matched m order by m.rank,lower(m.name),m.id offset requested_offset limit requested_limit
 )
 select jsonb_build_object('id',m.id,'name',m.name,'handle',m.handle,'kind',m.kind,'example',m.example)
  ||case when m.details then jsonb_build_object('city',m.city,'managerName',m.manager_name,
   'documents',public.business_document_badges(m.id)) else '{}'::jsonb end,m.row_total
 from page m order by m.rank,lower(m.name),m.id;
end $$;

revoke all on function loadgistic_identity.logistics_directory_identity(public.business_workspaces),
 loadgistic_identity.logistics_directory_rows(uuid,text,boolean),
 loadgistic_identity.provider_business_directory_page(uuid,text,integer,integer,boolean)
 from public,anon,authenticated,service_role;

create or replace function public.provider_business_directory_v2(actor_user_id uuid,search_text text default '',
 requested_offset integer default 0,requested_limit integer default 12)
returns table(payload jsonb,total_count bigint)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select * from loadgistic_identity.provider_business_directory_page($1,$2,$3,$4,false)
$$;

create function public.provider_business_directory_v3(actor_user_id uuid,search_text text default '',
 requested_offset integer default 0,requested_limit integer default 12)
returns table(payload jsonb,total_count bigint)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select * from loadgistic_identity.provider_business_directory_page($1,$2,$3,$4,true)
$$;

-- Recipient search retains the existing nullable city contract and customer
-- authorization. It does not grant access to the matching account or its data.
create or replace function public.business_workspace_search(actor_user_id uuid,search_text text,requested_limit integer default 10)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare needle text:=lower(trim(search_text)); result jsonb;
begin
 if not public.business_customer_identity(actor_user_id,false) then raise exception 'BUSINESS_IDENTITY_REQUIRED';end if;
 if needle is null or length(needle)<2 or length(needle)>80 then return '[]';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'handle',r.handle,'kind',r.kind,'city',r.city)
   order by r.rank,r.name,r.id),'[]') into result
 from(select w.*,case when w.handle=needle or '@'||w.handle=needle then 0
    when starts_with(lower(w.name),needle) then 1 else 2 end rank
  from loadgistic_identity.logistics_directory_rows(actor_user_id,needle,false) w
  where strpos(lower(w.name),needle)>0 or strpos('@'||w.handle,needle)>0
  order by rank,w.name,w.id limit greatest(1,least(coalesce(requested_limit,10),20))) r;
 return result;
end $$;

-- Keep transporter discovery and relation history independent. Only the
-- discovery query uses this privacy-aware summary for logistics teams.
create or replace function loadgistic_identity.account_directory_page(actor_user_id uuid,
 requested_workspace_id uuid,required_membership_revision bigint,allow_legacy_selection boolean,
 search_text text default '',requested_offset integer default 0,requested_limit integer default 12)
returns table(payload jsonb,total_count bigint)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare actor record;query text:=lower(trim(coalesce(search_text,'')));
begin
 select * into actor from loadgistic_identity.partner_actor(actor_user_id,requested_workspace_id,required_membership_revision,allow_legacy_selection);
 if not found or actor.subject_kind<>'BUSINESS' or not public.business_workspace_permission(actor_user_id,actor.subject_id,'CAPACITY')
 then raise exception 'DIRECTORY_FORBIDDEN';end if;
 if char_length(query)>120 or requested_offset not between 0 and 100000 or requested_limit not between 1 and 30
    or requested_offset is null or requested_limit is null then raise exception 'DIRECTORY_INVALID_INPUT';end if;
 return query with transporters as (
  select 'ORGANIZATION'::text kind,id,handle from public.organizations where type='TRANSPORT_COMPANY'
  union all select 'PROVIDER_PROFILE',id,handle from public.provider_profiles
 ),candidates as (
  select t.kind,t.id,t.handle,loadgistic_identity.partner_discovery_summary(t.kind,t.id) summary from transporters t
  union all
  select 'BUSINESS',w.id,w.handle,jsonb_build_object('kind','BUSINESS','id',w.id,'name',w.name,
   'handle',w.handle,'managerName',w.manager_name,'city',w.city)
  from loadgistic_identity.logistics_directory_rows(actor_user_id,query,true) w
  where not public.business_review_identity(actor_user_id)
 ),visible as (
  select c.* from candidates c
  where c.summary is not null and(c.kind<>actor.subject_kind or c.id<>actor.subject_id)
   and loadgistic_identity.partner_same_scope(actor.subject_kind,actor.subject_id,c.kind,c.id)
   and (not loadgistic_identity.hides_examples(actor_user_id) or not loadgistic_identity.is_example_subject(c.kind,c.id))
   and public.directory_account_review_scope(c.kind,c.id)=public.directory_account_review_scope(actor.subject_kind,actor.subject_id)
 ),matched as (
  select v.*,count(*) over() row_total,
   case when lower(coalesce(v.handle,''))=ltrim(query,'@') then 0
    when lower(v.summary->>'name')=query then 1
    when starts_with(lower(coalesce(v.handle,'')),ltrim(query,'@')) then 2 else 3 end rank
  from visible v where query='' or not exists(select 1 from regexp_split_to_table(query,'[[:space:]]+') token
   where strpos(lower(concat_ws(' ',v.summary->>'name','@'||v.handle,v.summary->>'managerName')),token)=0)
 )
 select m.summary||jsonb_build_object('connectionStatus',relation.status,
  'connectionDirection',case when relation.id is null then null
   when relation.requester_kind=actor.subject_kind and relation.requester_id=actor.subject_id then 'OUTGOING' else 'INCOMING' end),m.row_total
 from matched m left join lateral(select c.id,c.status,c.requester_kind,c.requester_id
  from public.account_connections c where c.pair_key=least(actor.subject_kind||':'||actor.subject_id,m.kind||':'||m.id)||'|'||
   greatest(actor.subject_kind||':'||actor.subject_id,m.kind||':'||m.id)
  and c.status in('PENDING','ACCEPTED') limit 1) relation on true
 order by m.rank,lower(m.summary->>'name'),m.id
 offset requested_offset limit requested_limit;
end $$;

-- A separate aggregate accompanies legacy account-directory pages. A team
-- must also consent to this metric. Never attach it to a basic listing.
create or replace function loadgistic_identity.account_directory_network_sizes(
 actor_user_id uuid,requested_workspace_id uuid,required_membership_revision bigint,allow_legacy_selection boolean,
 account_kinds text[],account_ids uuid[])
returns table(kind text,id uuid,network_size bigint)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare actor record;
begin
 select * into actor from loadgistic_identity.partner_actor(actor_user_id,requested_workspace_id,required_membership_revision,allow_legacy_selection);
 if not found then raise exception 'DIRECTORY_FORBIDDEN';end if;
 if account_kinds is null or account_ids is null
  or cardinality(account_kinds)<>cardinality(account_ids)
  or cardinality(account_ids)>8 or array_position(account_kinds,null) is not null
  or array_position(account_ids,null) is not null
 then raise exception 'DIRECTORY_INVALID_INPUT';end if;
 return query
 select input.account_kind,input.account_id,
  case when input.account_kind='BUSINESS' and w.show_network_size and w.public_profile_published
   and loadgistic_identity.logistics_directory_identity(w)
   and loadgistic_identity.logistics_public_eligible(w)
   and (not loadgistic_identity.hides_examples(actor_user_id) or not loadgistic_identity.is_example_subject('BUSINESS',w.id))
   and public.directory_account_review_scope('BUSINESS',input.account_id)
       =public.directory_account_review_scope(actor.subject_kind,actor.subject_id)
   then (select count(distinct grants.vehicle_id) from (
    select g.vehicle_id from public.account_capacity_grants g
     where g.recipient_kind='BUSINESS' and g.recipient_id=input.account_id
      and public.account_capacity_grant_valid(g.id)
    union
    select g.vehicle_id from public.business_capacity_grants g
     where g.workspace_id=input.account_id and g.revoked_at is null
      and loadgistic_identity.vehicle_partner_connection(g.workspace_id,g.vehicle_id) is not null
      and public.private_capacity_actor_controls_vehicle(g.created_by,g.vehicle_id)
      and public.provider_vehicle_discovery_allows(g.vehicle_id)
      and public.capacity_sharing_mode(g.vehicle_id) in('PRIVATE','BOTH')
   ) grants)
   else null::bigint end
 from unnest(account_kinds,account_ids) with ordinality
  as input(account_kind,account_id,position)
 left join public.business_workspaces w on w.id=input.account_id and input.account_kind='BUSINESS'
 order by input.position;
end $$;

revoke all on function public.provider_business_directory_v3(uuid,text,integer,integer),
 public.provider_business_directory_v2(uuid,text,integer,integer),
 public.provider_business_directory(uuid,text,integer,integer),
 public.business_workspace_search(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.provider_business_directory_v3(uuid,text,integer,integer),
 public.provider_business_directory_v2(uuid,text,integer,integer),
 public.provider_business_directory(uuid,text,integer,integer),
 public.business_workspace_search(uuid,text,integer) to service_role;
notify pgrst,'reload schema';
commit;
