-- Evaluate example ownership once per provider and shortlist a selected profile
-- before running the public projection on its scheduled trips.
begin;
set local lock_timeout='5s';
create or replace function public.authored_example_route_snapshots() returns table(vehicle_id uuid,legs jsonb)
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 with snapshots as materialized(
  select s.* from public.example_capacity_route_previews s
  join public.vehicles v on v.id=s.vehicle_id and v.active and v.publication_status='LIVE'
   and v.organization_id is not distinct from s.organization_id and v.provider_profile_id is not distinct from s.provider_profile_id
  join public.vehicle_capacity_sharing policy on policy.vehicle_id=v.id and policy.mode in ('PUBLIC','BOTH')
  join public.driver_vehicle_assignments a on a.id=s.assignment_id and a.active and a.vehicle_id=v.id and a.driver_user_id=s.driver_id
  join public.vehicle_trip_plans p on p.assignment_id=a.id and p.revision=s.plan_revision
  join auth.users u on u.id=s.driver_id and u.deleted_at is null and u.raw_app_meta_data->>'fixture_source' in('loadgistic','loadgistic-production-pilot-v1')
  where not exists(select 1 from public.organizations o where o.id=s.organization_id and (o.content_hidden or o.review_workspace))
   and not exists(select 1 from public.provider_profiles d where d.id=s.provider_profile_id and (d.content_hidden or d.review_workspace))
 ), owners as materialized(select distinct organization_id,provider_profile_id from snapshots),
 approved as materialized(select * from owners o where public.capacity_example_account(o.organization_id,o.provider_profile_id))
 select s.vehicle_id,x.legs from snapshots s join approved o on
  o.organization_id is not distinct from s.organization_id and o.provider_profile_id is not distinct from s.provider_profile_id
 cross join lateral(select jsonb_agg(j order by n) legs from jsonb_array_elements(s.legs) with ordinality r(j,n)
  where j->>'ends' is null or (j->>'ends')::timestamptz>=now()) x where x.legs is not null
$$;
do $patch$
declare def text:=pg_get_functiondef('public.public_capacity_page(jsonb,timestamptz,uuid,integer)'::regprocedure);
 needle text:='select s.* from public.authored_example_route_snapshots()s where not(query?''vehicle_ids'') or query->''vehicle_ids'' ? s.vehicle_id::text';
begin
 if strpos(def,needle)=0 then raise exception 'EXAMPLE_ITINERARY_SHORTLIST_DRIFT';end if;
 execute replace(def,needle,$new$select s.* from public.authored_example_route_snapshots()s
  join public.vehicles v on v.id=s.vehicle_id
  where (not(query?'vehicle_ids') or query->'vehicle_ids' ? s.vehicle_id::text)
    and (nullif(query->>'provider','') is null or
      exists(select 1 from public.organizations o where o.id=v.organization_id and lower(o.handle)=lower(query->>'provider')) or
      exists(select 1 from public.provider_profiles p where p.id=v.provider_profile_id and lower(p.handle)=lower(query->>'provider')))
    and (nullif(query->>'provider_organization_id','') is null or v.organization_id=(query->>'provider_organization_id')::uuid)
    and (nullif(query->>'provider_profile_id','') is null or v.provider_profile_id=(query->>'provider_profile_id')::uuid)
    and (nullif(query->>'capacity_id','') is null or exists(select 1 from public.capacities target
      where target.id=(query->>'capacity_id')::uuid and target.vehicle_id=v.id))$new$);
end $patch$;
revoke all on function public.authored_example_route_snapshots() from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
