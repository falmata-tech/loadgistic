-- FEAT-CON-001. Keep all scoped partner records reachable in small pages.
begin;
set local lock_timeout='5s';

create or replace function public.workspace_account_connection_page(
 actor_user_id uuid,requested_workspace_id uuid,required_membership_revision bigint,
 requested_page integer,accepted_only boolean
) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare actor record;
 size_per_page integer:=case when accepted_only then 100 else 8 end;
 hide_examples boolean;
begin
 if requested_page is null or requested_page not between 1 and 10000 or accepted_only is null
 then raise exception 'DIRECTORY_INVALID_INPUT';end if;
 select * into actor from loadgistic_identity.partner_actor(actor_user_id,requested_workspace_id,required_membership_revision,false);
 if not found then raise exception 'DIRECTORY_FORBIDDEN';end if;
 hide_examples:=loadgistic_identity.hides_examples(actor_user_id);
 return (
  with scoped as materialized (
   select c.id,c.status,c.created_at,c.updated_at,true as outgoing,c.recipient_kind as other_kind,c.recipient_id as other_id
   from public.account_connections c
   where c.requester_kind=actor.subject_kind and c.requester_id=actor.subject_id
    and (not accepted_only or c.status='ACCEPTED')
   union all
   select c.id,c.status,c.created_at,c.updated_at,false,c.requester_kind,c.requester_id
   from public.account_connections c
   where c.recipient_kind=actor.subject_kind and c.recipient_id=actor.subject_id
    and (not accepted_only or c.status='ACCEPTED')
  ), visible as materialized (
   select entry.*,case when status in ('PENDING','ACCEPTED') then 0 else 1 end as bucket
   from scoped entry
   where not hide_examples or not loadgistic_identity.is_example_subject(entry.other_kind,entry.other_id)
  ), counts as (
   select count(*) as total,greatest(1,(count(*)+size_per_page-1)/size_per_page) as page_count from visible
  ), bounds as (
   select counts.*,least(requested_page,page_count) as actual_page from counts
  ), selected as (
   select v.* from visible v order by v.bucket,v.created_at desc,v.id desc
   offset (select (actual_page-1)*size_per_page from bounds) limit size_per_page
  )
  select jsonb_build_object('total',b.total,'page',b.actual_page,'pageCount',b.page_count,'pageSize',size_per_page,
   'items',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'status',c.status,
    'direction',case when c.outgoing then 'OUTGOING' else 'INCOMING' end,
    'canManage',actor.can_manage,'account',coalesce(loadgistic_identity.partner_discovery_summary(c.other_kind,c.other_id),
     jsonb_build_object('kind','UNAVAILABLE','id',null,'name','Unavailable account','handle',null,'managerName',null,'city',null)),
    'createdAt',c.created_at,'updatedAt',c.updated_at) order by c.bucket,c.created_at desc,c.id desc) from selected c),'[]'::jsonb))
  from bounds b
 );
end $$;
revoke all on function public.workspace_account_connection_page(uuid,uuid,bigint,integer,boolean)
 from public,anon,authenticated,service_role;
grant execute on function public.workspace_account_connection_page(uuid,uuid,bigint,integer,boolean) to service_role;
notify pgrst,'reload schema';
commit;
