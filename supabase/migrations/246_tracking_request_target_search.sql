-- FEAT-TRK-001. Resolve current assignments and directory identities once per candidate.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create or replace function public.tracking_request_targets(workspace uuid,term text,exact_vehicle uuid default null)
returns table(vehicle_id uuid, driver_id uuid, label text, connected boolean)
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 with candidates as materialized (
  select v.id,v.platform_number,v.publication_status,
   case when v.organization_id is not null then 'ORGANIZATION' else 'PROVIDER_PROFILE' end as owner_kind,
   coalesce(v.organization_id,v.provider_profile_id) as owner_id,
   public.capacity_active_driver_id(v.id) as driver_id
  from public.vehicles v
  join public.business_workspaces w on w.id=workspace and w.active
  where v.active and (exact_vehicle is null or v.id=exact_vehicle)
   and w.review_workspace=public.business_vehicle_review_scope(v.id)
 ), identities as materialized (
  select c.*,public.public_person_first_name(d.id) as driver_name,
   public.directory_account_summary(c.owner_kind,c.owner_id) as summary
  from candidates c
  join public.profiles d on d.id=c.driver_id and d.active
 )
 select i.id,i.driver_id,concat_ws(' · ',i.platform_number,nullif(i.driver_name,''),i.summary->>'name'),
  exists(select 1 from public.account_connections c where c.status='ACCEPTED' and
   ((c.requester_kind,c.requester_id)=('BUSINESS',workspace) and
      ((c.recipient_kind,c.recipient_id)=(i.owner_kind,i.owner_id) or (c.recipient_kind,c.recipient_id)=('DRIVER',i.driver_id))
    or (c.recipient_kind,c.recipient_id)=('BUSINESS',workspace) and
      ((c.requester_kind,c.requester_id)=(i.owner_kind,i.owner_id) or (c.requester_kind,c.requester_id)=('DRIVER',i.driver_id)))) as connected
 from identities i
 where ((i.publication_status='LIVE' and i.summary is not null)
   or exists(select 1 from public.account_capacity_grants g where g.vehicle_id=i.id
    and g.recipient_kind='BUSINESS' and g.recipient_id=workspace and public.account_capacity_grant_valid(g.id)))
  and (exact_vehicle is not null or position(lower(term) in lower(concat_ws(' ',i.platform_number,
   i.driver_name,i.summary->>'name',i.summary->>'handle')))>0)
 order by connected desc,i.platform_number,i.id limit 25
$$;

commit;
