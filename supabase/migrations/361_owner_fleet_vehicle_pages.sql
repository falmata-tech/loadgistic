-- Page the owner roster before reading location, capacity and authority details.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030361);

create function public.fleet_vehicle_page(
 actor_user_id uuid,requested_page integer default 1,requested_limit integer default 10,
 search_text text default '',publication_filter text default '',reported_only boolean default false,
 exact_vehicle_id uuid default null,options_only boolean default false
) returns jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare
 scope record;
 access record;
 query text:=lower(normalize(btrim(coalesce(search_text,'')),NFKC));
 result jsonb;
begin
 if requested_page is null or requested_page not between 1 and 100000
  or requested_limit is null or requested_limit not between 1 and 30
  or char_length(coalesce(search_text,''))>80 or publication_filter is null or publication_filter not in ('','DRAFT','LIVE')
  or reported_only is null or options_only is null
 then raise exception 'INVALID_VEHICLE_PAGE';end if;
 select * into strict scope from public.fleet_provider_owner_scope(actor_user_id);
 select * into access from public.provider_capacity_actor_scope(actor_user_id);
 if not found then raise exception 'FORBIDDEN';end if;
 if not coalesce(access.workspace_access,false) then raise exception 'SUBSCRIPTION_ACCESS_REQUIRED';end if;

 with owned as materialized (
  select v.id,v.label,v.platform_number,v.plate,v.make,v.model,v.publication_status
  from public.vehicles v where v.active and (
   v.organization_id=scope.organization_id or v.provider_profile_id=scope.provider_profile_id
  )
 ), terms as materialized (
  select token from regexp_split_to_table(query,'[[:space:]]+') token where token<>''
 ), filtered as materialized (
  select v.id,v.label from owned v
  left join lateral (
   select lower(normalize(concat_ws(' ',v.platform_number,v.plate,v.make,v.model,
    (select p.full_name from public.profiles p where p.id=public.capacity_active_driver_id(v.id))),NFKC)) searchable
   where query<>''
  ) needle on true
  where (exact_vehicle_id is null or v.id=exact_vehicle_id)
   and (publication_filter='' or v.publication_status=publication_filter)
   and (not reported_only or (select coalesce(c.market_status,c.status::text) from public.capacities c
     where c.vehicle_id=v.id order by c.updated_at desc,c.id desc limit 1) in ('EMPTY','PARTIAL'))
   and (query='' or not exists(select 1 from terms where case when char_length(token)=1
     then not (token=any(regexp_split_to_array(needle.searchable,'[^[:alnum:]]+')))
     else strpos(needle.searchable,token)=0 end))
 ), totals as (
  select count(*) total,greatest(1,ceil(count(*)::numeric/requested_limit)::integer) page_count from filtered
 ), page_ids as materialized (
  select id,label from filtered order by label,id
  limit requested_limit offset ((select least(page_count,requested_page) from totals)-1)*requested_limit
 ), payload as (
  select w.label,v.id,jsonb_build_object('id',v.id,'make',v.make,'model',v.model,
   'platform_number',v.platform_number,'plate',v.plate) || case when options_only then '{}'::jsonb else
   jsonb_build_object('label',v.label,'category',v.category,'cargo_configuration',v.cargo_configuration,
    'active',v.active,'publication_status',v.publication_status,'use_basis',v.use_basis,
    'trailer_interchangeable',v.trailer_interchangeable,'supported_trailer_configurations',v.supported_trailer_configurations,
    'authority',public.provider_vehicle_authority_state(v.id),
    'assigned_driver',case when p.id is not null then jsonb_build_object('id',p.id,'name',p.full_name) end,
    'driver_location',case when phone.updated_at is not null then jsonb_build_object('area',phone.area,'updatedAt',phone.updated_at) end,
    'location_selection',case when source.vehicle_id is not null then jsonb_build_object(
      'source',case when source.source in ('MOBILE','GPS') then source.source end,'selectedAt',source.selected_at) end,
    'capacity',case when c.id is not null then jsonb_build_object('id',c.id,'vehicle_id',v.id,
       'status',coalesce(c.market_status,c.status::text),'sharing_mode',public.capacity_sharing_mode(v.id),
       'location_area',c.location_area,'location_updated_at',c.location_updated_at) end) end item
  from page_ids w join public.vehicles v on v.id=w.id
  left join public.profiles p on not options_only and p.id=public.capacity_active_driver_id(v.id)
  left join public.telematics_location_sources source on not options_only and source.vehicle_id=v.id
  left join lateral(select l.area,l.updated_at from public.vehicle_driver_locations l
   where not options_only and l.vehicle_id=v.id and l.driver_user_id=p.id order by l.updated_at desc limit 1) phone on true
  left join lateral(select c.id,c.market_status,c.status,c.location_area,c.location_updated_at from public.capacities c
   where not options_only and c.vehicle_id=v.id order by c.updated_at desc,c.id desc limit 1) c on true
 )
 select jsonb_build_object('items',coalesce((select jsonb_agg(item order by label,id) from payload),'[]'::jsonb),
  'total',totals.total,'activeTotal',(select count(*) from owned),'page',least(totals.page_count,requested_page),
  'pageCount',totals.page_count,'pageSize',requested_limit) into strict result from totals;
 return result;
end $$;
revoke all on function public.fleet_vehicle_page(uuid,integer,integer,text,text,boolean,uuid,boolean)
 from public,anon,authenticated,service_role;
grant execute on function public.fleet_vehicle_page(uuid,integer,integer,text,text,boolean,uuid,boolean) to service_role;
notify pgrst,'reload schema';
commit;
