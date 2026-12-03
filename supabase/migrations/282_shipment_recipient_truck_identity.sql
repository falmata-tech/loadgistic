-- An authorized shipment recipient can identify the assigned truck even when
-- the transporter shares capacity exclusively with its private network.
begin;
set local lock_timeout='5s';
do $migration$
declare
  definition text := pg_get_functiondef('public.tracking_public_truck_summary(uuid)'::regprocedure);
  previous text := 'where s.id=target_shipment_id and public.capacity_public_policy_allows(v.id)';
  replacement text := $scope$where s.id=target_shipment_id
    and v.organization_id is not distinct from s.provider_organization_id
    and v.provider_profile_id is not distinct from s.provider_profile_id
    and ((o.id is not null and not o.content_hidden and not o.review_workspace)
      or (p.id is not null and not p.content_hidden and not p.review_workspace))$scope$;
begin
  if (length(definition)-length(replace(definition,previous,'')))/length(previous)<>1 then
    raise exception 'SHIPMENT_TRUCK_IDENTITY_DEFINITION_CHANGED';
  end if;
  execute replace(definition,previous,replacement);
end $migration$;
revoke all on function public.tracking_public_truck_summary(uuid) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
