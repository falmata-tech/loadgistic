-- FEAT-MKT-001. Discovery needs outstanding requests in both directions as
-- well as accepted handles. Only the current workspace can resolve this list.
begin;
set local statement_timeout='20s';
set local lock_timeout='3s';
create function public.workspace_discovery_relationships(
 actor_user_id uuid,requested_workspace_id uuid,required_membership_revision bigint
) returns jsonb language sql stable security definer
set search_path=pg_catalog,pg_temp as $$
 with actor as materialized (
   select subject_kind,subject_id from loadgistic_identity.partner_actor($1,$2,$3,false)
   where subject_kind='BUSINESS' and $2 is not null
 ), partners as (
   select c.recipient_kind as kind,c.recipient_id as id,c.status
   from actor a join public.account_connections c
     on c.requester_kind=a.subject_kind and c.requester_id=a.subject_id
   where c.status in ('ACCEPTED','PENDING') and c.recipient_kind in ('ORGANIZATION','PROVIDER_PROFILE')
   union all
   select c.requester_kind,c.requester_id,c.status
   from actor a join public.account_connections c
     on c.recipient_kind=a.subject_kind and c.recipient_id=a.subject_id
   where c.status in ('ACCEPTED','PENDING') and c.requester_kind in ('ORGANIZATION','PROVIDER_PROFILE')
 ), visible as (
   select d.handle,bool_or(p.status='ACCEPTED') as accepted from partners p
   cross join lateral loadgistic_identity.discovery_provider_identity(
    case when p.kind='ORGANIZATION' then p.id end,
    case when p.kind='PROVIDER_PROFILE' then p.id end) d
   where d.handle is not null group by d.handle
 )
 select jsonb_build_object(
   'handles',coalesce(jsonb_agg(handle order by handle) filter(where accepted),'[]'::jsonb),
   'pendingHandles',coalesce(jsonb_agg(handle order by handle) filter(where not accepted),'[]'::jsonb)
 ) from visible
$$;
revoke all on function public.workspace_discovery_relationships(uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.workspace_discovery_relationships(uuid,uuid,bigint) to service_role;
notify pgrst,'reload schema';
commit;
