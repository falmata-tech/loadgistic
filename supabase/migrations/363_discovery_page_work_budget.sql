-- FEAT-MKT-001. Bound each Discovery map request without changing visibility or cursor semantics.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030363);

do $guard$
begin
 if (select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') from pg_proc p
     where p.oid='public.transporter_directory_page(text,text)'::regprocedure) is distinct from '8a88c56a6f0bc9160661bd20b0551f35a0398c2397b006fe81309ec7dafdf973'
 then raise exception 'DISCOVERY_PAGE_SOURCE_CHANGED';end if;
end $guard$;

CREATE OR REPLACE FUNCTION public.transporter_directory_page(after_handle text, only_handle text, page_size integer)
 RETURNS SETOF jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
 with provider_candidates as materialized (
 select ledger.*
 from public.account_public_handles ledger
 left join public.organizations organization on ledger.subject_kind='ORGANIZATION' and organization.id=ledger.subject_id
 left join public.provider_profiles profile on ledger.subject_kind='PROVIDER_PROFILE' and profile.id=ledger.subject_id
 where ledger.handle>after_handle and (only_handle='' or ledger.handle=only_handle)
  and ((organization.type='TRANSPORT_COMPANY' and organization.handle=ledger.handle)
    or (profile.id is not null and profile.handle=ledger.handle))
  and coalesce(organization.public_visibility,profile.public_visibility)='PUBLIC'
  and not coalesce(organization.content_hidden,profile.content_hidden,true)
  and not coalesce(organization.review_workspace,profile.review_workspace,true)
 ), providers as materialized (
  select case when ledger.subject_kind='ORGANIZATION' then ledger.subject_id end organization_id,
   case when ledger.subject_kind='PROVIDER_PROFILE' then ledger.subject_id end provider_profile_id,provider.*
  from provider_candidates ledger cross join lateral loadgistic_identity.discovery_provider_identity(
   case when ledger.subject_kind='ORGANIZATION' then ledger.subject_id end,
   case when ledger.subject_kind='PROVIDER_PROFILE' then ledger.subject_id end) provider
  where ledger.subject_kind in ('ORGANIZATION','PROVIDER_PROFILE')
   and provider.handle=ledger.handle
   and ledger.handle>after_handle and (only_handle='' or ledger.handle=only_handle)
  order by ledger.handle limit least(greatest(coalesce(page_size,12),1),40)
 ) select jsonb_build_object('handle',a.handle,'name',a.name,'city',a.city,'example',public.capacity_example_account(a.organization_id,a.provider_profile_id),
  'base',case when a.lng is not null and a.lat is not null then jsonb_build_array(a.lng,a.lat) end,
  'history',case when a.full_profile then public.transporter_public_history(a.organization_id,a.provider_profile_id) else '{"brokers":0,"deliveries":0}'::jsonb end,'hasPublicProfile',a.full_profile,'company',a.organization_id is not null,
  'operatingModel',public.transporter_operating_model(a.organization_id,a.provider_profile_id),'trucks',trucks.items)
 || (case when a.full_profile then loadgistic_identity.directory_service_facts(a.organization_id,a.provider_profile_id) else '{"providerDocuments":[],"serviceRoutes":[]}'::jsonb end) from providers a cross join lateral (
  select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'name',concat_ws(' ',v.make,v.model),
   'configuration',v.cargo_configuration,'number',v.platform_number,
   'ownership',coalesce((authority.state#>>'{ownership,verified}')::boolean,false),
   'licence',coalesce((authority.state#>>'{operatingLicence,verified}')::boolean,false),
   'permission',coalesce((authority.state#>>'{permission,verified}')::boolean,false),
   'routes',coalesce(preferred.routes,'[]'::jsonb),
   'areas',coalesce(preferred.areas,'[]'::jsonb)) order by v.platform_number,v.id),'[]'::jsonb) items
  from lateral (
   select candidate.id,candidate.make,candidate.model,candidate.cargo_configuration,candidate.platform_number,
    candidate.organization_id,candidate.provider_profile_id
   from public.vehicles candidate
   where candidate.active and candidate.publication_status='LIVE'
    and (candidate.organization_id=a.organization_id or candidate.provider_profile_id=a.provider_profile_id)
   offset 0
  ) v
  left join lateral (select public.provider_vehicle_authority_state(v.id) state offset 0) authority on true
  left join lateral (
   with preferences as materialized (
    select r.id,r.geometry,r.provider_corridor,r.corridor_vehicles,r.created_at,r.route_points_json,r.area_boundary_json
    from public.vehicle_preferred_corridors(v.id) r
    where r.organization_id is not distinct from v.organization_id and r.provider_profile_id is not distinct from v.provider_profile_id
   ), shapes as (
    select r.*, points.items
    from preferences r
    cross join lateral (
     select jsonb_agg(jsonb_build_object('label',pt->>'label','point',jsonb_build_array(pt->'lng',pt->'lat')) order by seq) items
     from jsonb_array_elements(case when r.geometry='RADIUS' then r.area_boundary_json else r.route_points_json end) with ordinality as pts(pt,seq)
     where r.geometry='RADIUS' or (jsonb_typeof(pt->'lat')='number' and jsonb_typeof(pt->'lng')='number')
    ) points
    where (r.geometry='ROUTE' and jsonb_array_length(points.items)>=2)
     or (r.geometry='RADIUS' and public.capacity_area_polygon(r.area_boundary_json) is not null)
   )
   select jsonb_agg(shapes.items order by shapes.provider_corridor,shapes.corridor_vehicles is null,shapes.created_at,shapes.id)
     filter(where shapes.geometry='ROUTE') routes,
    jsonb_agg(shapes.items order by shapes.created_at,shapes.id) filter(where shapes.geometry='RADIUS') areas
   from shapes
  ) preferred on true
  where a.full_profile and (coalesce((authority.state->>'externallyShareable')::boolean,false)
    or loadgistic_identity.example_fleet_preview_allows(v.id))
 ) trucks order by a.handle
$function$;
revoke all on function public.transporter_directory_page(text,text,integer) from public,anon,authenticated;
grant execute on function public.transporter_directory_page(text,text,integer) to service_role;

CREATE OR REPLACE FUNCTION public.transporter_directory_page(after_handle text DEFAULT ''::text, only_handle text DEFAULT ''::text)
 RETURNS SETOF jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
 select result from public.transporter_directory_page(after_handle,only_handle,40) result
$function$;

notify pgrst,'reload schema';
commit;
