-- The public profile rates completed shipments. Written feedback stays in the shipment workflow.
begin;
create or replace function public.public_provider_review_summary(
  requested_organization_id uuid default null,
  requested_provider_profile_id uuid default null
) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('review_count',count(*)::integer,'average_rating',round(avg(recent.rating),1))
  from (
    select review.rating
    from public.provider_reviews review
    join public.provider_shipments shipment on shipment.id=review.shipment_id
    where review.status='PUBLISHED' and review.dispute_status<>'REMOVED'
      and shipment.operational_status='COMPLETED'
      and shipment.provider_organization_id is not distinct from review.provider_organization_id
      and shipment.provider_profile_id is not distinct from review.provider_profile_id
      and ((requested_organization_id is not null and requested_provider_profile_id is null
             and review.provider_organization_id=requested_organization_id)
        or (requested_provider_profile_id is not null and requested_organization_id is null
             and review.provider_profile_id=requested_provider_profile_id))
    order by review.created_at desc,review.id desc
    limit 10
  ) recent
$$;
revoke all on function public.public_provider_review_summary(uuid,uuid) from public,anon,authenticated;
grant execute on function public.public_provider_review_summary(uuid,uuid) to service_role;
commit;
