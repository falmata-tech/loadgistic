-- FEAT-IAM-001. A business has a public handle; its members keep private IDs.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
create function public.admin_account_businesses(actor_user_id uuid,target_user_id uuid,requested_page integer default 1)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare total integer; actual_page integer:=coalesce(requested_page,1); items jsonb;
begin
 if not public.managed_actor_has_permission(actor_user_id,'CUSTOMERS') then raise exception 'FORBIDDEN';end if;
 if actual_page<1 or actual_page>100000 then raise exception 'INVALID_ACCOUNT_BUSINESS_PAGE';end if;
 if not exists(select from public.profiles where id=target_user_id) then raise exception 'ACCOUNT_NOT_FOUND';end if;
 select count(*)::integer into total from public.business_workspace_members where user_id=target_user_id;
 if (actual_page-1)*5>=total then actual_page:=1;end if;
 select coalesce(jsonb_agg(row.data order by row.handle,row.id),'[]'::jsonb) into items from (
  select w.handle,w.id,jsonb_build_object('id',w.id,'name',w.name,'handle',w.handle,'kind',w.kind,
   'active',w.active,'memberRole',m.role,'memberActive',m.active,
   'canViewCapacity',m.can_view_capacity,'canViewTracking',m.can_view_tracking) data
  from public.business_workspace_members m join public.business_workspaces w on w.id=m.workspace_id
  where m.user_id=target_user_id order by w.handle,w.id limit 5 offset (actual_page-1)*5
 ) row;
 return jsonb_build_object('items',items,'total',total,'page',actual_page,'pageCount',greatest(1,(total+4)/5));
end $$;
revoke all on function public.admin_account_businesses(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.admin_account_businesses(uuid,uuid,integer) to service_role;
notify pgrst,'reload schema';
commit;
