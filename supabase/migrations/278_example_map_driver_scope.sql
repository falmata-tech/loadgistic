-- FEAT-MKT-001. Resolve current example-fleet drivers as a set for public
-- queries. Ordinary and privately shared trucks are outside this candidate set.
begin;
set local lock_timeout='5s';

create function public.example_market_assigned_drivers() returns table(vehicle_id uuid,driver_id uuid)
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select v.id,p.id from public.example_market_vehicle_ids() eligible
 join public.vehicles v on v.id=eligible.vehicle_id
 join public.driver_vehicle_assignments a on a.vehicle_id=v.id and a.active
 join public.profiles p on p.id=a.driver_user_id and p.active
 left join public.organization_members m on m.user_id=p.id and m.organization_id=v.organization_id
 left join public.provider_profiles owner on owner.id=v.provider_profile_id and owner.user_id=p.id
 left join public.drivers d on d.user_id=p.id and d.active
 where p.drives_truck and (p.role='TRANSPORTER' and m.membership_role='OWNER' or p.role='DRIVER' and owner.id is not null)
  or p.role='DRIVER' and d.id is not null
   and d.organization_id is not distinct from v.organization_id and d.provider_profile_id is not distinct from v.provider_profile_id
   and (v.provider_profile_id is not null or m.membership_role='DRIVER')
$$;
revoke all on function public.example_market_assigned_drivers() from public,anon,authenticated,service_role;

do $patch$
declare target record; definition text; original text; backup text;
 policy_test text:='candidate.vehicle_id in (select vehicle_id from public.example_market_vehicle_ids())';
 driver_test text:='public.capacity_active_driver_id(latest.vehicle_id)';
 valid_route text:='public.usable_planned_route(capacity.availability_geometry,capacity.current_route_points_json)';
begin
 for target in select proname,oid::regprocedure signature from pg_proc
  where pronamespace='public'::regnamespace and proname in('public_capacity_page','public_capacity_clusters','capacity_search_public_profile_rows')
 loop
  original:=pg_get_functiondef(target.signature);
  if strpos(original,driver_test)=0 or strpos(original,policy_test)=0 or strpos(original,'from latest where latest.latest_position=1')=0 then
   raise exception 'EXAMPLE_ACTIVE_DRIVER_SCOPE_DRIFT %',target.proname;end if;
  -- Keep a service-inaccessible baseline of each installed projection for exact
  -- tuple/ordering checks and a reversible deployment. Preserve the live OIDs.
  backup:=target.proname||'_pre_driver278';
  execute replace(original,'FUNCTION public.'||target.proname||'(','FUNCTION public.'||backup||'(');
  execute format('revoke all on function public.%I(jsonb,timestamptz,uuid,integer) from public,anon,authenticated,service_role',backup);
  definition:=replace(original,driver_test,'eligible.driver_id');
  definition:=replace(definition,'from latest where latest.latest_position=1',
   'from latest join public.example_market_assigned_drivers() eligible on eligible.vehicle_id=latest.vehicle_id where latest.latest_position=1');
  definition:=replace(definition,' and '||policy_test,'');
  if target.proname<>'public_capacity_clusters' then
   if strpos(definition,valid_route)=0 or strpos(definition,'public.usable_planned_route(candidate.availability_geometry,candidate.current_route_points_json)')=0 then
    raise exception 'EXAMPLE_PLANNED_ROUTE_SCOPE_DRIFT %',target.proname; end if;
   -- The same route is checked in the filtered CTE for every single candidate.
   definition:=replace(definition,' and '||valid_route,'');
  end if;
  execute definition;
 end loop;
end $patch$;

notify pgrst,'reload schema';
commit;
