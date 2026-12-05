-- FEAT-MKT-001. List eligible operators independently from capacity and full profile publication.
begin;
set local lock_timeout='3s';

create function loadgistic_identity.discovery_provider_identity(owner_org uuid,owner_profile uuid)
returns table(handle text,name text,city text,lat double precision,lng double precision,full_profile boolean)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select identity.handle,
  coalesce(case when full_profile.show then coalesce(nullif(btrim(page.account_name),''),nullif(btrim(p.business_name),'')) end,nullif(btrim(o.name),''),'@'||identity.handle),
  case when full_profile.show then coalesce(o.city,p.city) else catalog.name end,
  case when full_profile.show then coalesce(o.city_lat,p.city_lat) else catalog.latitude end,
  case when full_profile.show then coalesce(o.city_lng,p.city_lng) else catalog.longitude end,
  full_profile.show
 from public.account_public_handles identity
 left join public.organizations o on identity.subject_kind='ORGANIZATION' and identity.subject_id=o.id
 left join public.provider_profiles p on identity.subject_kind='PROVIDER_PROFILE' and identity.subject_id=p.id
 left join public.company_pages page on page.organization_id=o.id or page.provider_profile_id=p.id
 left join public.place_catalog catalog on catalog.id=coalesce(o.city_place_ref,p.city_place_ref)
 cross join lateral (select case when page.published then public.provider_scope_can_publish(o.id,p.id) else false end as show) full_profile
 where ((identity.subject_kind='ORGANIZATION' and identity.subject_id=owner_org and o.type='TRANSPORT_COMPANY')
     or (identity.subject_kind='PROVIDER_PROFILE' and identity.subject_id=owner_profile and p.id is not null))
  and identity.handle=coalesce(o.handle,p.handle)
  and coalesce(o.public_visibility,p.public_visibility)='PUBLIC'
  and not coalesce(o.content_hidden,p.content_hidden,true) and not coalesce(o.review_workspace,p.review_workspace,true)
  and loadgistic_identity.public_provider_has_owner(o.id,p.id)
  and exists(select 1 from public.profiles owner join auth.users account on account.id=owner.id
   where account.deleted_at is null and account.email_confirmed_at is not null
    and (account.banned_until is null or account.banned_until<=now()) and owner.active and owner.account_deactivated_at is null
    and ((owner.role='DRIVER' and owner.id=p.user_id) or (owner.role='TRANSPORTER' and exists(
     select 1 from public.organization_members membership where membership.organization_id=o.id
      and membership.user_id=owner.id and membership.membership_role='OWNER'))))
$$;
revoke all on function loadgistic_identity.discovery_provider_identity(uuid,uuid) from public,anon,authenticated,service_role;

create function loadgistic_identity.partner_discovery_summary(target_kind text,target_id uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare provider record;
begin
 if target_kind not in ('ORGANIZATION','PROVIDER_PROFILE') then return public.directory_account_summary(target_kind,target_id);end if;
 select * into provider from loadgistic_identity.discovery_provider_identity(
  case when target_kind='ORGANIZATION' then target_id end,
  case when target_kind='PROVIDER_PROFILE' then target_id end);
 if not found then return null;end if;
 if provider.full_profile then return public.directory_account_summary(target_kind,target_id);end if;
 return jsonb_build_object('kind',target_kind,'id',target_id,'name',provider.name,'handle',provider.handle,'managerName',null,'city',provider.city);
end $$;
revoke all on function loadgistic_identity.partner_discovery_summary(text,uuid) from public,anon,authenticated,service_role;

-- Keep the proven route, area, document and history projections. Only hydrate
-- them for a publicly published profile that meets the existing authority gate.
do $update$
declare definition text; patch record;
begin
 definition:=pg_get_functiondef('public.transporter_directory_page(text,text)'::regprocedure);
 for patch in select * from (values
  ($old$select c.organization_id,c.provider_profile_id,coalesce(o.handle,p.handle) handle,
   coalesce(nullif(c.account_name,''),o.name,p.business_name) as name,coalesce(o.city,p.city) city,
   coalesce(o.city_lat,p.city_lat) lat,coalesce(o.city_lng,p.city_lng) lng
  from public.company_pages c left join public.organizations o on o.id=c.organization_id
  left join public.provider_profiles p on p.id=c.provider_profile_id
  where c.published and c.directory_listed and coalesce(o.public_visibility,p.public_visibility)='PUBLIC'
   and not coalesce(o.content_hidden,p.content_hidden,true) and not coalesce(o.review_workspace,p.review_workspace,true)
   and (o.id is null or o.type='TRANSPORT_COMPANY') and public.provider_scope_can_publish(c.organization_id,c.provider_profile_id) and loadgistic_identity.public_provider_has_owner(c.organization_id,c.provider_profile_id)
   and coalesce(o.handle,p.handle)>after_handle and (only_handle='' or coalesce(o.handle,p.handle)=only_handle)
  order by coalesce(o.handle,p.handle) limit 40$old$,
  $new$select case when ledger.subject_kind='ORGANIZATION' then ledger.subject_id end organization_id,
   case when ledger.subject_kind='PROVIDER_PROFILE' then ledger.subject_id end provider_profile_id,provider.*
  from public.account_public_handles ledger cross join lateral loadgistic_identity.discovery_provider_identity(
   case when ledger.subject_kind='ORGANIZATION' then ledger.subject_id end,
   case when ledger.subject_kind='PROVIDER_PROFILE' then ledger.subject_id end) provider
  where ledger.subject_kind in ('ORGANIZATION','PROVIDER_PROFILE')
   and ledger.handle>after_handle and (only_handle='' or ledger.handle=only_handle)
  order by ledger.handle limit 40$new$),
  ($old$'history',public.transporter_public_history(a.organization_id,a.provider_profile_id)$old$,
   $new$'history',case when a.full_profile then public.transporter_public_history(a.organization_id,a.provider_profile_id) else '{"brokers":0,"deliveries":0}'::jsonb end,'hasPublicProfile',a.full_profile$new$),
  ($old$loadgistic_identity.directory_service_facts(a.organization_id,a.provider_profile_id)$old$,
   $new$(case when a.full_profile then loadgistic_identity.directory_service_facts(a.organization_id,a.provider_profile_id) else '{"providerDocuments":[],"serviceRoutes":[]}'::jsonb end)$new$),
  ($old$where v.active and v.publication_status='LIVE'$old$,$new$where a.full_profile and v.active and v.publication_status='LIVE'$new$)
 ) replacements(old,new) loop
  if (length(definition)-length(replace(definition,patch.old,'')))/length(patch.old)<>1 then
   raise exception 'DISCOVERY_PUBLIC_PROJECTION_DRIFT';
  end if;
  definition:=replace(definition,patch.old,patch.new);
 end loop;
 execute definition;

 -- Full profile summaries and indexing still require actual publication.
 -- They no longer depend on the retired Discover opt-in control.
 for patch in select * from (values
  ('public.public_provider_page_details(uuid,uuid)','c.published and c.directory_listed'),
  ('public.public_transporter_sitemap(text)','c.published and c.directory_listed')
 ) mirrors(signature,anchor) loop
  definition:=pg_get_functiondef(patch.signature::regprocedure);
  if (length(definition)-length(replace(definition,patch.anchor,'')))/length(patch.anchor)<>1 then
   raise exception 'DISCOVERY_PROFILE_PUBLICATION_DRIFT';
  end if;
  execute replace(definition,patch.anchor,'c.published');
 end loop;

 -- Extend partner exploration and requests only. Existing operational Tracking
 -- searches and vehicle access checks keep their publication and grant rules.
 for patch in select * from (values
  ('loadgistic_identity.account_directory_page(uuid,uuid,bigint,boolean,text,integer,integer)',
   'public.directory_account_summary(c.kind,c.id)','loadgistic_identity.partner_discovery_summary(c.kind,c.id)'),
  ('loadgistic_identity.account_connection_list(uuid,uuid,bigint,boolean)',
   'public.directory_account_summary(','loadgistic_identity.partner_discovery_summary('),
  ('loadgistic_identity.request_account_connection(uuid,uuid,bigint,boolean,text,uuid)',
   'not public.directory_account_visible(target_kind,target_id)','loadgistic_identity.partner_discovery_summary(target_kind,target_id) is null')
 ) partners(signature,anchor,replacement) loop
  definition:=pg_get_functiondef(patch.signature::regprocedure);
  if (length(definition)-length(replace(definition,patch.anchor,'')))/length(patch.anchor)<>1 then
   raise exception 'DISCOVERY_PARTNER_PROJECTION_DRIFT: %',patch.signature;
  end if;
  execute replace(definition,patch.anchor,patch.replacement);
 end loop;

 definition:=pg_get_functiondef('public.workspace_connected_transporter_handles(uuid,uuid,bigint)'::regprocedure);
 definition:=regexp_replace(definition,$old$(?s)select distinct coalesce\(o\.handle,p\.handle\) as handle from partners a.*?(?=\n \) select coalesce)$old$,
  $new$select distinct d.handle from partners a cross join lateral loadgistic_identity.discovery_provider_identity(
   case when a.kind='ORGANIZATION' then a.id end,case when a.kind='PROVIDER_PROFILE' then a.id end) d$new$);
 if position('from partners a cross join lateral loadgistic_identity.discovery_provider_identity' in definition)=0 then raise exception 'DISCOVERY_CONNECTED_PROVIDER_DRIFT';end if;
 execute definition;

 definition:=pg_get_functiondef('public.provider_visibility_issues(uuid)'::regprocedure);
 for patch in select * from (values
  ($old$left join public.organizations o on o.id=c.organization_id
  left join public.provider_profiles p on p.id=c.provider_profile_id$old$,
   $new$left join public.provider_profiles p on p.id=c.provider_profile_id
  cross join lateral loadgistic_identity.discovery_provider_identity(c.organization_id,c.provider_profile_id) d$new$),
  ($old$and c.published and c.directory_listed and coalesce(o.public_visibility,p.public_visibility)='PUBLIC'
   and not coalesce(o.content_hidden,p.content_hidden,true) and not coalesce(o.review_workspace,p.review_workspace,true)
   and (o.id is null or o.type='TRANSPORT_COMPANY') and public.provider_scope_can_publish(c.organization_id,c.provider_profile_id)
   and (coalesce(o.city_lat,p.city_lat) is null or coalesce(o.city_lng,p.city_lng) is null)$old$,
   $new$and (d.lat is null or d.lng is null)$new$),
  ($old$public.transporter_directory_page('',coalesce(o.handle,p.handle)) as d
    where jsonb_array_length(d->'trucks')=1 and jsonb_array_length(d#>'{trucks,0,routes}')>0$old$,
   $new$public.transporter_directory_page('',d.handle) as listing
    where c.organization_id is null and jsonb_array_length(listing->'trucks')=1 and jsonb_array_length(listing#>'{trucks,0,routes}')>0$new$)
 ) replacements(old,new) loop
  if (length(definition)-length(replace(definition,patch.old,'')))/length(patch.old)<>1 then
   raise exception 'DISCOVERY_BASE_REMINDER_DRIFT';
  end if;
  definition:=replace(definition,patch.old,patch.new);
 end loop;
 execute definition;
end $update$;

notify pgrst,'reload schema';
commit;
