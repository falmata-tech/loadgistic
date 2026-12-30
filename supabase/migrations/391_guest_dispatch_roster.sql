-- FEAT-MKT-001. A visitor explores one modest logistics team's network.
-- This is a view of existing examples. It creates no grants or connections.
begin;
set local statement_timeout='20s';
set local lock_timeout='3s';
create function public.demo_dispatch_page(
 query jsonb default '{}'::jsonb,cursor_updated_at timestamptz default null,
 cursor_id uuid default null,requested_page_size integer default 14
) returns table(payload jsonb) language sql stable security invoker
 set search_path=pg_catalog,pg_temp as $$
 with roster(handle,numbers) as (
  values
   ('sheger-freight-network-01',array['F0101','F0103','F0104','F0107','F0110']),
   ('rift-valley-haulage-02',array['F0201','F0202','F0203','F0205','F0210']),
   ('abyssinia-road-cargo-03',array['F0302','F0306','F0307','F0310']),
   ('abel-tesfaye-transport',array['O01']),
   ('dawit-mekonnen-transport',array['O03']),
   ('fikru-desta-transport',array['O05']),
   ('genet-tadesse-transport',array['O06']),
   ('kalkidan-assefa-transport',array['O09'])
 ), eligible as materialized (
   select v.id from roster r cross join lateral unnest(r.numbers) n(suffix)
   join public.vehicles v on v.platform_number='LG-VEH-'||n.suffix
   left join public.organizations o on o.id=v.organization_id
   left join public.provider_profiles p on p.id=v.provider_profile_id
   where coalesce(o.handle,p.handle)=r.handle and v.active
    and public.capacity_example_account(v.organization_id,v.provider_profile_id)
    and (not (query ? 'vehicle_ids') or query->'vehicle_ids' ? v.id::text)
    and (not (query ? 'provider_handles') or query->'provider_handles' ? r.handle)
 ), scope as (
   select jsonb_agg(id order by id) ids from eligible having count(*)>0
 )
 select item.payload from scope
 cross join lateral public.public_capacity_page(
   coalesce(query,'{}'::jsonb)||jsonb_build_object('vehicle_ids',scope.ids,'example_itineraries',true),
   cursor_updated_at,cursor_id,requested_page_size
 ) item
 where scope.ids ? (item.payload->>'vehicle_id')
$$;
revoke all on function public.demo_dispatch_page(jsonb,timestamptz,uuid,integer) from public,anon,authenticated;
grant execute on function public.demo_dispatch_page(jsonb,timestamptz,uuid,integer) to service_role;
notify pgrst,'reload schema';
commit;
