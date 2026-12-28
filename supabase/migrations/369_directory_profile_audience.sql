-- FEAT-PRV-001. Apply the existing directory audience before resolving a
-- profile, reading an upload or returning a demo portrait for Featured.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create function public.directory_provider_handle(requested_handle text,viewer_id uuid)
returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 with resolved as materialized (
  select public.resolve_public_provider_handle(requested_handle) as owner
 ), classified as materialized (
  select owner,loadgistic_identity.is_example_subject(owner->>'kind',(owner->>'id')::uuid) as example
  from resolved where owner is not null
 )
 select owner || jsonb_build_object('example',example) from classified
 where case loadgistic_identity.directory_audience(viewer_id)
  when 'ALL' then true
  when 'REAL' then not example
  when 'DEMO' then example
  else false end
$$;

-- Preserve the published portrait's consent, review, active driver and
-- replacement rules. A signed-in driver's own photo is an account resource.
create function public.directory_driver_portrait_file(portrait_id uuid,viewer_id uuid)
returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select public.public_driver_portrait_file(image.id)
 from public.driver_portrait_uploads image
 where image.id=portrait_id and image.state='ACTIVE'
 and case loadgistic_identity.directory_audience(viewer_id)
  when 'ALL' then true
  when 'REAL' then image.user_id=viewer_id or not loadgistic_identity.is_example_subject('DRIVER',image.user_id)
  when 'DEMO' then loadgistic_identity.is_example_subject('DRIVER',image.user_id)
  else false end
$$;

-- One small image lookup per Featured shelf. Limit work before expanding
-- the array, reject aliases and keep Storage references out of the result.
create function public.demo_transporter_profile_images(requested_handles text[])
returns table(handle text,profile_image_preset text,has_profile_image boolean)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 with handles as materialized (
  select distinct h from unnest(case when cardinality(requested_handles) between 1 and 8
   then requested_handles else array[]::text[] end) as request(h)
  where h ~ '^[a-z0-9][a-z0-9_-]{1,63}$'
 ), resolved as materialized (
  select h,public.directory_provider_handle(h,null) as owner from handles
 )
 select r.h,c.profile_image_preset,c.profile_image_path is not null
 from resolved r join public.company_pages c on c.published and (
  (r.owner->>'kind'='ORGANIZATION' and c.organization_id=(r.owner->>'id')::uuid)
  or (r.owner->>'kind'='PROVIDER_PROFILE' and c.provider_profile_id=(r.owner->>'id')::uuid))
 where r.h=r.owner->>'handle'
$$;

revoke all on function public.directory_provider_handle(text,uuid),
 public.directory_driver_portrait_file(uuid,uuid),
 public.demo_transporter_profile_images(text[]) from public,anon,authenticated;
grant execute on function public.directory_provider_handle(text,uuid),
 public.directory_driver_portrait_file(uuid,uuid),
 public.demo_transporter_profile_images(text[]) to service_role;
notify pgrst,'reload schema';
commit;
