-- FEAT-FTR-001. Restrict the member board read to its slots and transporter
-- sponsors. Resolve example status in the same snapshot as roster eligibility.
begin;
set local lock_timeout='3s';

create function public.featured_programme_candidates(requested_region_codes text[], requested_provider_keys text[])
returns setof jsonb language sql stable security definer set search_path='' as $$
  select candidate.payload || jsonb_build_object(
    'example',public.capacity_example_account(
      (candidate.payload->>'provider_organization_id')::uuid,
      (candidate.payload->>'provider_profile_id')::uuid
    )
  )
  from public.featured_provider_candidates_scoped(
    requested_region_codes,
    -- NULL means all candidates to the underlying staff query. Never pass it.
    -- Allow historic days with up to 15 slots plus five sponsors.
    case when cardinality(requested_provider_keys) between 1 and 20
      then requested_provider_keys else array[]::text[] end
  ) candidate(payload)
  where (candidate.payload->>'eligible')::boolean
$$;

revoke all on function public.featured_programme_candidates(text[],text[]) from public,anon,authenticated,service_role;
grant execute on function public.featured_programme_candidates(text[],text[]) to service_role;
notify pgrst,'reload schema';
commit;
