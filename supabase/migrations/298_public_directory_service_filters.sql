-- Provider discovery uses public account evidence and published preferred service.
begin;
set local lock_timeout='3s';

create function loadgistic_identity.directory_service_facts(owner_org uuid,owner_profile uuid)
returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 with reviewed as (
  select record->>'verification_type' as kind
  from jsonb_array_elements(public.capacity_owner_documents(
    case when owner_org is null then '{}'::uuid[] else array[owner_org] end,
    case when owner_profile is null then '{}'::uuid[] else array[owner_profile] end)) owner,
   lateral jsonb_array_elements(owner->'documents') record
  where record->>'expires_on' is null
     or (record->>'expires_on')::date >= (now() at time zone 'Africa/Addis_Ababa')::date
 ),
 corridors as (
  select r.id,r.created_at,
   (select jsonb_agg(jsonb_build_object('label',pt->>'label','point',jsonb_build_array(pt->'lng',pt->'lat')) order by seq)
    from jsonb_array_elements(r.route_points_json) with ordinality as stops(pt,seq)
    where nullif(btrim(pt->>'label'),'') is not null
     and jsonb_typeof(pt->'lat')='number' and jsonb_typeof(pt->'lng')='number') as stops
  from public.profile_routes r
  where r.provider_corridor and r.corridor_vehicles is null and r.geometry='ROUTE'
   and (r.organization_id=owner_org or r.provider_profile_id=owner_profile)
 )
 select jsonb_build_object(
  'providerDocuments',coalesce((select jsonb_agg(kind order by kind) from reviewed),'[]'::jsonb),
  'serviceRoutes',coalesce((select jsonb_agg(stops order by created_at,id) from corridors where jsonb_array_length(stops)>=2),'[]'::jsonb))
$$;
revoke all on function loadgistic_identity.directory_service_facts(uuid,uuid) from public,anon,authenticated,service_role;

-- Only hydrate the rows already admitted by the published, directory-listed,
-- owned, active, unmoderated and non-reviewer predicates of the existing page.
do $upgrade$
declare definition text:=pg_get_functiondef('public.transporter_directory_page(text,text)'::regprocedure);
 anchor text:='from providers a cross join lateral (';
begin
 if (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1 then
  raise exception 'PUBLIC_DIRECTORY_SERVICE_PROJECTION_DRIFT';
 end if;
 execute replace(definition,anchor,'|| loadgistic_identity.directory_service_facts(a.organization_id,a.provider_profile_id) '||anchor);
end $upgrade$;
notify pgrst,'reload schema';
commit;
