-- Vehicle authority is checked per vehicle at each external read boundary.
-- Existing partner grants, operational reports and agreed Tracking stay stored.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030352);

do $visibility$
declare patch record; routine regprocedure; definition text; metadata jsonb;
begin
 for patch in select * from (values
  ('public.provider_scope_can_publish(uuid,uuid)', 'e2334aab44407b55c59ff4d012b2ca5a', 'ab74f7056eb156cbdc457aeed370e814',
   $before$    where owner.id=target_provider_profile_id))
 and (exists(select 1 from public.current_provider_vehicle_authority_rows a
  where a.organization_id is not distinct from target_organization_id and a.provider_profile_id is not distinct from target_provider_profile_id
  and (a.fact_kind='OWNERSHIP' or a.fact_kind='OPERATING_LICENCE' and a.holder_basis in ('OWNED','FINANCED')))
  or (target_provider_profile_id is null and loadgistic_identity.example_fleet_can_publish(target_organization_id))
  or (select count(*) from public.vehicles v where v.active and v.publication_status='LIVE'
    and(v.organization_id=target_organization_id or v.provider_profile_id=target_provider_profile_id))<=1)$before$,
   $after$    where owner.id=target_provider_profile_id))$after$),
  ('public.provider_vehicle_discovery_allows(uuid)', 'b129e914cddf4b42ed2f62be1760fec3', '461666d43abe33e3e7477dbb2f4097fe',
   $before$ select exists(select 1 from public.vehicles v where v.id=target_vehicle_id and v.active and v.publication_status='LIVE'
  and public.provider_scope_can_publish(v.organization_id,v.provider_profile_id))$before$,
   $after$ select exists(select 1 from public.vehicles v
 left join public.organizations organization on organization.id=v.organization_id
 left join public.provider_profiles provider on provider.id=v.provider_profile_id
 where v.id=target_vehicle_id and v.active and v.publication_status='LIVE'
  and public.provider_scope_can_publish(v.organization_id,v.provider_profile_id)
  and not coalesce(organization.content_hidden,provider.content_hidden,false)
  and (
   exists(select 1 from public.current_provider_vehicle_authority_rows proof
    where proof.vehicle_id=v.id
     and (proof.fact_kind in ('OWNERSHIP','PERMISSION')
      or proof.fact_kind='OPERATING_LICENCE' and proof.holder_basis in ('OWNED','FINANCED')))
   or (public.transporter_operating_model(v.organization_id,v.provider_profile_id)='SELF_MANAGED_DRIVER'
    and (public.capacity_active_driver_id(v.id)=provider.user_id
     or public.capacity_active_driver_id(v.id) is null and not exists(select 1 from public.vehicles other
      where other.active and other.provider_profile_id=v.provider_profile_id and other.id<>v.id)))
  ))$after$),
  ('public.set_provider_vehicle_publication(uuid,uuid,text)', '960450bd35ae0c7ab87d2e8a5b0949f6', '4af6a2da5284902d27a8c559a7945873',
   $before$ -- Serialize the single unreviewed slot across different target trucks. The
 -- shared owner lock is acquired before the target truck, then authority is
 -- rechecked by fleet_lock_provider_owner after any concurrent closure/change.$before$,
   $after$ -- Serialize against changes to the owner scope before locking the vehicle.
 -- LIVE enables provider operations. External projections apply vehicle authority.$after$),
  ('public.set_provider_vehicle_publication(uuid,uuid,text)', '4af6a2da5284902d27a8c559a7945873', 'b5f174e75e824c34cdba81f74091a232',
   $before$ if requested_state='LIVE' and v.publication_status<>'LIVE'
 and exists(select 1 from public.vehicles other where other.active and other.publication_status='LIVE' and other.id<>v.id
  and(other.organization_id=scope.organization_id or other.provider_profile_id=scope.provider_profile_id))
 and not exists(select 1 from public.current_provider_vehicle_authority() a
  where a.organization_id is not distinct from scope.organization_id and a.provider_profile_id is not distinct from scope.provider_profile_id
  and(a.fact_kind='OWNERSHIP' or a.fact_kind='OPERATING_LICENCE' and a.holder_basis in('OWNED','FINANCED')))
 then raise exception 'PROVIDER_VERIFICATION_REQUIRED';end if;
 if v.publication_status<>requested_state$before$,
   $after$ if v.publication_status<>requested_state$after$),
  ('public.keep_provider_capacity_publication()', '6ed0d517678fde99264feae54b589b09', 'b3ef4148b6d836ec5e59a58e0971d67d',
   $before$  if not public.provider_vehicle_discovery_allows(new.vehicle_id) then raise exception 'PROVIDER_VERIFICATION_REQUIRED';end if;$before$,
   $after$  -- Saving operational signals is independent of external access.
  if not exists(select 1 from public.vehicles v where v.id=new.vehicle_id
   and public.provider_scope_can_publish(v.organization_id,v.provider_profile_id))
  then raise exception 'PROVIDER_VERIFICATION_REQUIRED';end if;$after$),
  ('public.provider_vehicle_authority_state(uuid)', 'd5a2d88382086bdc14eb88c34f634e90', '3e853042d73a8a8d5b4ce21cf5ef598b',
   $before$ ) select jsonb_build_object(
  'ownership',$before$,
   $after$ ) select jsonb_build_object(
  'externallyShareable',public.provider_vehicle_discovery_allows(target_vehicle_id),
  'ownership',$after$),
  ('public.provider_capacity_workspace(uuid)', '2b887ce26e78293e992aa294e73bb816', '2fcf2a6fda1a1c10f3106ac79d7d6666',
   $before$    'platform_number',vehicle.platform_number,'active',vehicle.active,'publication_status',vehicle.publication_status,$before$,
   $after$    'platform_number',vehicle.platform_number,'active',vehicle.active,'publication_status',vehicle.publication_status,
    'external_sharing_permitted',public.provider_vehicle_discovery_allows(vehicle.id),$after$),
  ('public.private_capacity_network(uuid)', '8652b637bcfbfdc54cacfeb317a6ac0f', 'ac6aa6193f9ea88edf87e238aa5d3ef8',
   $before$ select row.payload||jsonb_build_object('account_grants',$before$,
   $after$ select row.payload||jsonb_build_object(
  'external_sharing_permitted',public.provider_vehicle_discovery_allows((row.payload->>'id')::uuid),
  'account_grants',$after$),
  ('public.public_provider_vehicle_visible(uuid)', '9f34488b4519df4801529c9ed5d62bc2', '04aab62756c0a7ce92dea61148c30213',
   $before$   and public.provider_scope_can_publish(v.organization_id,v.provider_profile_id)$before$,
   $after$   and public.provider_vehicle_discovery_allows(v.id)$after$),
  ('public.transporter_directory_page(text,text)', 'bf360bb636aff523a0aa0e5777178fc6', 'db5b7ee626d26ee0a4ff0ace90cacee2',
   $before$  where a.full_profile and v.active and v.publication_status='LIVE' $before$,
   $after$  where a.full_profile and public.provider_vehicle_discovery_allows(v.id) $after$),
  ('public.public_provider_page_details(uuid,uuid)', '606f8ed5b4417e1126c88753abea6f2d', '494dfe9bffdbdc317feaf27d76b51e50',
   $before$from public.vehicles v where v.active and v.publication_status='LIVE'
    and (v.organization_id=requested_organization_id$before$,
   $after$from public.vehicles v where public.provider_vehicle_discovery_allows(v.id)
    and (v.organization_id=requested_organization_id$after$),
  ('public.example_market_vehicle_ids()', 'd30b4ba2b80523c2f602b43b788bbc89', 'deb11a201792f5b3d4985fd6ff0b5ac9',
   $before$  where policy.mode in ('PUBLIC','BOTH') and v.active and v.publication_status='LIVE'$before$,
   $after$  where policy.mode in ('PUBLIC','BOTH') and public.provider_vehicle_discovery_allows(v.id)$after$),
  ('public.authored_example_route_snapshots()', '4cc5c52fa06a20bb0e56bf17a129224b', '93ca5e96b313cb8672f4b6a352fdeb50',
   $before$  join public.vehicles v on v.id=s.vehicle_id and v.active and v.publication_status='LIVE'$before$,
   $after$  join public.vehicles v on v.id=s.vehicle_id and public.provider_vehicle_discovery_allows(v.id)$after$),
  ('public.featured_eligible_truck_links_scoped(text[],uuid)', 'da3daa72208827719568e511a0bcdd5a', '79697d0102efa0415a986d69602e294a',
   $before$      and vehicle.active and vehicle.publication_status='LIVE'$before$,
   $after$      and public.provider_vehicle_discovery_allows(vehicle.id)$after$),
  ('public.account_capacity_grant_valid(uuid)', '84a9ad13978dd2d55f27bf36ed666061', 'd65793f99766d0fb813d9cd8356e7acf',
   $before$   and public.capacity_sharing_mode(g.vehicle_id) in('PRIVATE','BOTH')$before$,
   $after$   and public.provider_vehicle_discovery_allows(g.vehicle_id)
   and public.capacity_sharing_mode(g.vehicle_id) in('PRIVATE','BOTH')$after$),
  ('public.business_capacity_rows(uuid,uuid,timestamptz,uuid,integer,jsonb)', 'b68c116603d3e4ed5bf9201deb1d0198', '6fa53851a793f47447d71232636b1c5f',
   $before$ and public.provider_scope_can_publish(vehicle.organization_id,vehicle.provider_profile_id)$before$,
   $after$ and public.provider_vehicle_discovery_allows(vehicle.id)$after$),
  ('public.account_capacity_rows(uuid,text,timestamptz,uuid,integer,jsonb)', 'b0f28bfc421d5743689f0d1956f15649', '285111f85898cd3e35b573b0c159f498',
   $before$ and public.provider_scope_can_publish(vehicle.organization_id,vehicle.provider_profile_id)$before$,
   $after$ and public.provider_vehicle_discovery_allows(vehicle.id)$after$),
  ('public.cargo_photo_workspace_granted(uuid,uuid)', '3ae3ce47c9591e259c438d7dc148e9b3', '9040d4e326fc2cf797b44ddc0ef8a11f',
   $before$  and w.review_workspace=public.business_vehicle_review_scope(target_vehicle_id)$before$,
   $after$  and w.review_workspace=public.business_vehicle_review_scope(target_vehicle_id)
  and public.provider_vehicle_discovery_allows(target_vehicle_id)$after$),
  ('loadgistic_identity.account_directory_network_sizes(uuid,uuid,bigint,boolean,text[],uuid[])', '88e1a21b985ec2a329386d2a481d321e', '152fe60114885e9560a441f8444eef31',
   $before$     where g.workspace_id=input.account_id and g.revoked_at is null
      and public.capacity_sharing_mode$before$,
   $after$     where g.workspace_id=input.account_id and g.revoked_at is null
      and public.provider_vehicle_discovery_allows(g.vehicle_id)
      and public.capacity_sharing_mode$after$),
  ('public.tracking_request_targets(uuid,text,uuid)', '86a1a8b8fd2bd9a4568591769e421478', '6ed20c94e7a00aff8edc420298aa0d53',
   $before$  where v.active and (exact_vehicle is null or v.id=exact_vehicle)$before$,
   $after$  where public.provider_vehicle_discovery_allows(v.id) and (exact_vehicle is null or v.id=exact_vehicle)$after$),
  ('public.provider_visibility_issues(uuid)', '09d2a63686952e4d38a38245906b0a99', 'e5cc77052995418f060baea6c890d0d2',
   $before$   and public.provider_scope_can_publish(v.organization_id,v.provider_profile_id)$before$,
   $after$   and public.provider_vehicle_discovery_allows(v.id)$after$),
  ('public.grant_account_capacity_access(uuid,uuid,uuid,boolean,integer)', 'b0217be3a9934a309e9020aa99a8bb29', '60751f1cd6ea405b94604f0c1eebb6c3',
   $before$  then raise exception 'DIRECTORY_FORBIDDEN';end if;
  mode:=public.capacity_sharing_mode(target_vehicle_id);$before$,
   $after$  then raise exception 'DIRECTORY_FORBIDDEN';end if;
  if not public.provider_vehicle_discovery_allows(target_vehicle_id)
  then raise exception 'PROVIDER_VERIFICATION_REQUIRED';end if;
  mode:=public.capacity_sharing_mode(target_vehicle_id);$after$),
  ('public.grant_business_capacity_access(uuid,uuid,uuid)', '93495dba20034f7399475cea93ec5edb', '5239194dbf6146b4ca6ad07b436106ca',
   $before$ if not found then raise exception 'BUSINESS_FORBIDDEN';end if;
 if public.capacity_sharing_mode(target_vehicle_id)='EXCLUSIVE'$before$,
   $after$ if not found then raise exception 'BUSINESS_FORBIDDEN';end if;
 if not public.provider_vehicle_discovery_allows(target_vehicle_id)
 then raise exception 'PROVIDER_VERIFICATION_REQUIRED';end if;
 if public.capacity_sharing_mode(target_vehicle_id)='EXCLUSIVE'$after$)
 ) edits(signature,expected_md5,updated_md5,before_text,after_text) loop
  routine := patch.signature::regprocedure;
  select pg_get_functiondef(p.oid), to_jsonb(p)-'prosrc'
   into strict definition,metadata from pg_proc p where p.oid=routine;
  if (select md5(p.prosrc) from pg_proc p where p.oid=routine) is distinct from patch.expected_md5
   or position(patch.before_text in definition)=0
  then raise exception 'VEHICLE_VISIBILITY_SOURCE_DRIFT: %',patch.signature;end if;
  execute replace(definition,patch.before_text,patch.after_text);
  if (select md5(p.prosrc) from pg_proc p where p.oid=routine) is distinct from patch.updated_md5
   or (select to_jsonb(p)-'prosrc' from pg_proc p where p.oid=routine) is distinct from metadata
  then raise exception 'VEHICLE_VISIBILITY_POSTCONDITION: %',patch.signature;end if;
 end loop;
end $visibility$;

notify pgrst,'reload schema';
commit;
