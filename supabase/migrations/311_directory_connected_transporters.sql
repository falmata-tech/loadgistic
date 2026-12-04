begin;
set local lock_timeout='3s';

-- Discovery needs the accepted set independent of the capped connection history.
create function public.workspace_connected_transporter_handles(
 actor_user_id uuid, requested_workspace_id uuid, required_membership_revision bigint
) returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 with actor as materialized (
  select * from loadgistic_identity.partner_actor($1,$2,$3,false)
  where subject_kind='BUSINESS' and $2 is not null
 ), partners as (
  select c.recipient_kind as kind,c.recipient_id as id from actor a
  join public.account_connections c on c.requester_kind=a.subject_kind and c.requester_id=a.subject_id
  where c.status='ACCEPTED' and c.recipient_kind in ('ORGANIZATION','PROVIDER_PROFILE')
  union
  select c.requester_kind,c.requester_id from actor a
  join public.account_connections c on c.recipient_kind=a.subject_kind and c.recipient_id=a.subject_id
  where c.status='ACCEPTED' and c.requester_kind in ('ORGANIZATION','PROVIDER_PROFILE')
 ), visible_handles as (
  select distinct coalesce(o.handle,p.handle) as handle from partners a
  left join public.organizations o on a.kind='ORGANIZATION' and o.id=a.id and o.type='TRANSPORT_COMPANY'
  left join public.provider_profiles p on a.kind='PROVIDER_PROFILE' and p.id=a.id
  join public.company_pages c on c.organization_id=o.id or c.provider_profile_id=p.id
  where c.published and c.directory_listed and coalesce(o.public_visibility,p.public_visibility)='PUBLIC'
   and not coalesce(o.content_hidden,p.content_hidden,true) and not coalesce(o.review_workspace,p.review_workspace,true)
   and coalesce(o.handle,p.handle) is not null
   and public.provider_scope_can_publish(o.id,p.id)
   and loadgistic_identity.public_provider_has_owner(o.id,p.id)
 ) select coalesce(jsonb_agg(handle order by handle),'[]'::jsonb) from visible_handles
$$;
revoke all on function public.workspace_connected_transporter_handles(uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.workspace_connected_transporter_handles(uuid,uuid,bigint) to service_role;
notify pgrst,'reload schema';
commit;
