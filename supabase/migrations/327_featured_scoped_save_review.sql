-- FEAT-FTR-001. Limit the final save review to the selected providers and vehicles.
begin;
set local lock_timeout='3s';

do $migration$
declare
  projection text:=pg_get_functiondef('public.public_featured_provider_candidates(text[])'::regprocedure);
  signature text:='public.public_featured_provider_candidates(requested_region_codes text[])';
  page_filter text:='where page.base_region_code=any(coalesce(requested_region_codes,array[]::text[]))';
  writer text:=pg_get_functiondef('public.save_managed_featured_provider_day(uuid,jsonb)'::regprocedure);
  account_list text:='selected_accounts text[]:=array[]::text[];';
  account_append text:='selected_accounts:=array_append(selected_accounts,account_value);';
  previous_validation text:=$old$    with current_accounts as materialized (
      select provider_key from public.featured_eligible_account_links()
    )
    select 1 from unnest(selected_accounts) selected(provider_key)
    left join current_accounts current_link on current_link.provider_key=selected.provider_key
    where current_link.provider_key is null$old$;
begin
  if strpos(projection,signature)=0 or strpos(projection,page_filter)=0
    or strpos(writer,account_list)=0 or strpos(writer,account_append)=0 or strpos(writer,previous_validation)=0 then
    raise exception 'FEATURED_SCOPED_SAVE_DEFINITION_DRIFT';
  end if;

  projection:=replace(projection,signature,
    'public.featured_provider_candidates_scoped(requested_region_codes text[],requested_provider_keys text[])');
  projection:=replace(projection,page_filter,page_filter||$filter$
    and (requested_provider_keys is null or
      (case when page.organization_id is not null then 'organization:'||page.organization_id::text
        else 'profile:'||page.provider_profile_id::text end)=any(requested_provider_keys))$filter$);
  execute projection;

  writer:=replace(writer,account_list,account_list||' selected_vehicles uuid[]:=array[]::uuid[];');
  writer:=replace(writer,account_append,account_append||E'\n    selected_vehicles:=array_append(selected_vehicles,vehicle_value);');
  writer:=replace(writer,previous_validation,$next$    with selected_pages as materialized (
      select array_agg(distinct page.base_region_code) as regions
      from public.company_pages page
      join public.vehicles vehicle on vehicle.organization_id=page.organization_id
        or vehicle.provider_profile_id=page.provider_profile_id
      where vehicle.id=any(selected_vehicles) and page.base_region_code is not null
    ), current_accounts as materialized (
      select case when candidate.payload->>'provider_organization_id' is not null
        then 'organization:'||(candidate.payload->>'provider_organization_id')
        else 'profile:'||(candidate.payload->>'provider_profile_id') end as provider_key
      from selected_pages
      cross join lateral public.featured_provider_candidates_scoped(selected_pages.regions,selected_accounts) candidate(payload)
      where (candidate.payload->>'eligible')::boolean
    )
    select 1 from unnest(selected_accounts,selected_vehicles) selected(provider_key,vehicle_id)
    left join current_accounts current_link on current_link.provider_key=selected.provider_key
    where current_link.provider_key is null or not exists (
      select 1 from public.vehicles vehicle
      cross join lateral public.featured_eligible_truck_links_scoped(array[vehicle.cargo_configuration],vehicle.id) link
      where vehicle.id=selected.vehicle_id and public.public_provider_vehicle_visible(vehicle.id)
    )$next$);
  execute writer;
end $migration$;

revoke all on function public.featured_provider_candidates_scoped(text[],text[]) from public,anon,authenticated,service_role;

create or replace function public.public_featured_provider_candidates(requested_region_codes text[])
returns setof jsonb language sql stable security definer set search_path='' as $$
  select * from public.featured_provider_candidates_scoped(requested_region_codes,null)
$$;

commit;
