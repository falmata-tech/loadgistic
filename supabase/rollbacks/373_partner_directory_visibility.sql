-- FEAT-MKT-001. Revert the server reader first. Restore the preceding projection.
begin;
set local lock_timeout='3s';
create or replace function public.provider_business_directory(actor_user_id uuid,search_text text default '',requested_offset integer default 0,requested_limit integer default 12)
returns table(payload jsonb,total_count bigint)
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare query text:=lower(trim(coalesce(search_text,'')));
begin
 if not public.business_directory_provider(actor_user_id) then raise exception 'FORBIDDEN';end if;
 if char_length(query)>120 or requested_offset not between 0 and 100000 or requested_limit not between 1 and 30 then raise exception 'INVALID_BUSINESS_INPUT';end if;
 return query with visible as(
  select w.id,w.name,w.handle,w.kind,w.city,nullif(trim(p.first_name),'') as manager_name
  from business_workspaces w join profiles p on p.id=public.business_directory_manager(w.id)
  where w.active and w.review_workspace=public.business_review_identity(actor_user_id)
 ), matched as(
  select v.*,count(*) over() as row_total,
   case when lower(v.handle)=ltrim(query,'@') then 0 when lower(v.name)=query then 1
    when starts_with(lower(v.handle),ltrim(query,'@')) then 2 else 3 end as rank
  from visible v where query='' or not exists(
   select 1 from regexp_split_to_table(query,'[[:space:]]+') token
   where strpos(lower(concat_ws(' ',v.name,'@'||v.handle,v.manager_name)),token)=0)
 ) select jsonb_build_object('id',m.id,'name',m.name,'handle',m.handle,'kind',m.kind,
  'city',m.city,'managerName',m.manager_name,'documents',public.business_document_badges(m.id)),m.row_total
 from matched m order by m.rank,lower(m.name),m.id offset requested_offset limit requested_limit;
end $$;
drop function public.provider_business_directory_v2(uuid,text,integer,integer);
notify pgrst,'reload schema';
commit;
