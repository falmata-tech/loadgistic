-- FEAT-IAM-001. An exact business username identifies its current owners in Accounts.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create or replace function public.admin_account_handle_page(
 actor_user_id uuid, requested_username text, requested_offset integer, requested_limit integer
) returns table(user_id uuid, payload jsonb, total_count bigint)
language plpgsql stable security definer set search_path='' as $$
declare
 searched_handle text:=lower(regexp_replace(btrim(coalesce(requested_username,'')),'^@',''));
begin
 if not public.managed_actor_has_permission(actor_user_id,'CUSTOMERS') then raise exception 'FORBIDDEN';end if;
 if searched_handle!~'^[a-z0-9][a-z0-9_-]{1,63}$' or requested_offset is null or requested_offset<0
  or requested_limit is null or requested_limit not between 1 and 50 then raise exception 'INVALID_USERNAME_LOOKUP';end if;
 return query
 with personal as (
  select u.user_id,u.username from public.admin_user_username_lookup(actor_user_id,null,searched_handle) u
 ), owners as (
  select m.user_id,w.handle,w.name
  from public.business_workspaces w
  join public.business_workspace_members m on m.workspace_id=w.id and m.active and m.role='OWNER'
  join public.profiles p on p.id=m.user_id and p.active
  where w.active and w.handle=searched_handle
 ), matches as (
  select coalesce(u.user_id,o.user_id) id,u.username,o.handle,o.name
  from personal u full join owners o on o.user_id=u.user_id
 ), page as materialized (
  select m.*,count(*) over() total from matches m
  order by (m.username is not null) desc,m.id limit requested_limit offset requested_offset
 )
 select p.id,jsonb_strip_nulls(jsonb_build_object('id',p.id,'username',p.username,
  'matched_business_handle',p.handle,'matched_business_name',p.name)),p.total
 from page p order by (p.username is not null) desc,p.id;
end $$;
revoke all on function public.admin_account_handle_page(uuid,text,integer,integer) from public,anon,authenticated;
grant execute on function public.admin_account_handle_page(uuid,text,integer,integer) to service_role;
notify pgrst,'reload schema';
commit;
