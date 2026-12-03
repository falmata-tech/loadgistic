-- FEAT-MKT-001. Public profile identity and private operational capacity have distinct audiences.
begin;
set local lock_timeout='5s';

create function public.public_provider_vehicle_visible(target_vehicle_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select exists(
  select 1 from public.vehicles v
  left join public.organizations o on o.id=v.organization_id
  left join public.provider_profiles p on p.id=v.provider_profile_id
  where v.id=target_vehicle_id and v.active and v.publication_status='LIVE'
   and ((o.type='TRANSPORT_COMPANY' and o.public_visibility='PUBLIC' and not o.content_hidden and not o.review_workspace)
     or (p.id is not null and p.public_visibility='PUBLIC' and not p.content_hidden and not p.review_workspace))
   and exists(select 1 from public.company_pages page where page.published
       and (page.organization_id=v.organization_id or page.provider_profile_id=v.provider_profile_id))
   and public.provider_scope_can_publish(v.organization_id,v.provider_profile_id)
 )
$$;
revoke all on function public.public_provider_vehicle_visible(uuid) from public,anon,authenticated,service_role;

do $patch$
declare change record; definition text;
begin
 for change in select * from (values
  ('public.directory_account_status(text,uuid)', 'public.capacity_public_policy_allows(v.id)', 'public.public_provider_vehicle_visible(v.id)'),
  ('public.provider_fleet_authority_summary(uuid,uuid)', 'public.capacity_public_policy_allows(v.id)', 'public.public_provider_vehicle_visible(v.id)'),
  ('public.public_provider_fleet_page(uuid,uuid,integer)', 'public.capacity_public_policy_allows(v.id)', 'public.public_provider_vehicle_visible(v.id)'),
  ('public.save_managed_featured_provider_day(uuid,jsonb)', 'public.capacity_public_policy_allows(vehicle_value)', 'public.public_provider_vehicle_visible(vehicle_value)'),
  ('public.generate_managed_featured_days_for_date(date)', 'public.capacity_public_policy_allows(choice.vehicle_id)', 'public.public_provider_vehicle_visible(choice.vehicle_id)'),
  ('public.public_featured_provider_candidates(text[])',
    'public.capacity_public_policy_allows(vehicle.id))::integer as fleet_size',
    'public.public_provider_vehicle_visible(vehicle.id))::integer as fleet_size'),
  ('public.public_featured_provider_candidates(text[])',
    'select current_capacity.market_status,current_capacity.status',
    'select current_capacity.market_status,current_capacity.status,current_capacity.visibility,current_capacity.availability_geometry,current_capacity.current_route_points_json'),
  ('public.public_featured_provider_candidates(text[])',
    'public.capacity_public_policy_allows(vehicle.id)',
    $gate$public.public_provider_vehicle_visible(vehicle.id)
        and vehicle.id in (select e.vehicle_id from public.example_market_assigned_drivers() e)
        and capacity.visibility='OPEN'
        and public.usable_planned_route(capacity.availability_geometry,capacity.current_route_points_json)$gate$)
 ) updates(signature,previous,replacement) loop
  definition:=pg_get_functiondef(change.signature::regprocedure);
  if (length(definition)-length(replace(definition,change.previous,'')))/length(change.previous)<>1 then
    raise exception 'PUBLIC_PROVIDER_IDENTITY_DEFINITION_CHANGED %',change.signature;
  end if;
  execute replace(definition,change.previous,change.replacement);
 end loop;
end $patch$;
notify pgrst,'reload schema';
commit;
