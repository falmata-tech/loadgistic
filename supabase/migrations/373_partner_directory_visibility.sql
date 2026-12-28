-- FEAT-MKT-001. Filter before rank/count/pagination. Preserve the strict
-- response used by installed clients and existing server deployments.
begin;
set local lock_timeout='3s';

create function public.provider_business_directory_v2(actor_user_id uuid,search_text text default '',requested_offset integer default 0,requested_limit integer default 12)
returns table(payload jsonb,total_count bigint)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare
 query text:=lower(trim(coalesce(search_text,'')));
 hide_examples boolean;
begin
 if not public.business_directory_provider(actor_user_id) then raise exception 'FORBIDDEN';end if;
 if char_length(query)>120 or requested_offset not between 0 and 100000 or requested_limit not between 1 and 30
    or requested_offset is null or requested_limit is null then raise exception 'INVALID_BUSINESS_INPUT';end if;
 hide_examples:=loadgistic_identity.hides_examples(actor_user_id);
 return query with visible as (
  select w.id,w.name,w.handle,w.kind,w.city,nullif(trim(p.first_name),'') as manager_name
  from public.business_workspaces w join public.profiles p on p.id=public.business_directory_manager(w.id)
  where w.active and w.review_workspace=public.business_review_identity(actor_user_id)
   and (not hide_examples or not loadgistic_identity.is_example_subject('BUSINESS',w.id))
 ), matched as (
  select v.*,count(*) over() as row_total,
   case when lower(v.handle)=ltrim(query,'@') then 0 when lower(v.name)=query then 1
    when starts_with(lower(v.handle),ltrim(query,'@')) then 2 else 3 end as rank
  from visible v where query='' or not exists(
   select 1 from regexp_split_to_table(query,'[[:space:]]+') token
   where strpos(lower(concat_ws(' ',v.name,'@'||v.handle,v.manager_name)),token)=0)
 ), page as (
  select * from matched m order by m.rank,lower(m.name),m.id offset requested_offset limit requested_limit
 )
 select jsonb_build_object('id',m.id,'name',m.name,'handle',m.handle,'kind',m.kind,
  'city',m.city,'managerName',m.manager_name,'documents',public.business_document_badges(m.id),
  'example',not hide_examples and loadgistic_identity.is_example_subject('BUSINESS',m.id)),m.row_total
 from page m order by m.rank,lower(m.name),m.id;
end $$;

create or replace function public.provider_business_directory(actor_user_id uuid,search_text text default '',requested_offset integer default 0,requested_limit integer default 12)
returns table(payload jsonb,total_count bigint)
language sql stable security invoker set search_path=pg_catalog,pg_temp as $$
 select d.payload-'example',d.total_count
 from public.provider_business_directory_v2(actor_user_id,search_text,requested_offset,requested_limit) d
$$;

revoke all on function public.provider_business_directory_v2(uuid,text,integer,integer),
 public.provider_business_directory(uuid,text,integer,integer) from public,anon,authenticated;
grant execute on function public.provider_business_directory_v2(uuid,text,integer,integer),
 public.provider_business_directory(uuid,text,integer,integer) to service_role;
notify pgrst,'reload schema';
commit;
