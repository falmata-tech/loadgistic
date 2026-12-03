-- Public example searches share a vehicle set. Verify the owner once for all
-- of its trucks within this statement, including the overview cluster query.
begin;
set local lock_timeout='5s';

create function public.example_market_vehicle_ids() returns table(vehicle_id uuid)
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 with shared as materialized (
  select v.id,v.organization_id,v.provider_profile_id
  from public.vehicle_capacity_sharing policy join public.vehicles v on v.id=policy.vehicle_id
  where policy.mode in ('PUBLIC','BOTH') and v.active and v.publication_status='LIVE'
 ), owners as materialized (
  select distinct organization_id,provider_profile_id from shared
 ), eligible as materialized (
  select organization_id,provider_profile_id from owners
  where public.capacity_example_account(organization_id,provider_profile_id)
  and public.provider_scope_can_publish(organization_id,provider_profile_id)
 )
 select s.id from shared s join eligible e on e.organization_id=s.organization_id
 union all
 select s.id from shared s join eligible e on e.provider_profile_id=s.provider_profile_id
$$;
revoke all on function public.example_market_vehicle_ids() from public,anon,authenticated,service_role;
do $patch$
declare proc regprocedure; def text;
 policy_test text:='public.capacity_sharing_mode(candidate.vehicle_id) in (''PUBLIC'',''BOTH'')';
 journey_test text:='public.capacity_journey_matches(''ROUTE'',candidate.current_route_points_json,candidate.journey_start_at,candidate.journey_end_at,jsonb_build_object(''depart_after'',null)||query)';
begin
 for proc in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in
 ('public_capacity_page','public_capacity_clusters','capacity_search_public_rows','capacity_search_public_profile_rows') loop
  def:=pg_get_functiondef(proc);
  if strpos(def,policy_test)=0 or strpos(def,journey_test)=0 then raise exception 'EXAMPLE_SCOPE_DRIFT %',proc;end if;
  def:=replace(def,policy_test,'candidate.vehicle_id in (select vehicle_id from public.example_market_vehicle_ids())');
  def:=replace(def,journey_test,'(coalesce(query->>''geometry'','''')<>''RADIUS'' and
   (coalesce(query->>''origin_lat'',query->>''destination_lat'',query->>''depart_after'',query->>''arrive_by'') is null or '||journey_test||'))');
  execute def;
 end loop;
end $patch$;
notify pgrst,'reload schema';
commit;
