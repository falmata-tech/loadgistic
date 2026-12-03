-- A personal username and a fleet driving assignment do not publish a provider.
-- Public handles and profile files must respect suspension immediately, just as
-- the directory already does. A separately owned, published business is valid.
begin;
set local lock_timeout='5s';

create function loadgistic_identity.public_provider_has_owner(org uuid,provider uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select (org is null)<>(provider is null) and (
  exists(select 1 from public.organizations o
   join public.organization_members m on m.organization_id=o.id and m.membership_role='OWNER'
   join public.profiles p on p.id=m.user_id and p.active and p.role='TRANSPORTER' and p.account_deactivated_at is null
   join auth.users u on u.id=p.id and u.deleted_at is null
   where o.id=org and o.type='TRANSPORT_COMPANY')
  or exists(select 1 from public.provider_profiles pp
   join public.profiles p on p.id=pp.user_id and p.active and p.role='DRIVER' and p.account_deactivated_at is null
   join auth.users u on u.id=p.id and u.deleted_at is null
   where pp.id=provider and (
    not exists(select 1 from public.drivers d where d.user_id=p.id and d.active and d.provider_profile_id is distinct from pp.id)
    or exists(select 1 from public.applications a where a.user_id=p.id and a.application_type::text in ('OWNER_OPERATOR','SELF_MANAGED_DRIVER') and a.status::text<>'REJECTED')
    or exists(select 1 from public.vehicles v where v.provider_profile_id=pp.id and v.active)
   ))
 )
$$;
revoke all on function loadgistic_identity.public_provider_has_owner(uuid,uuid) from public,anon,authenticated,service_role;

create or replace function public.resolve_public_provider_handle(requested_handle text)
returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select jsonb_build_object('kind',r.subject_kind,'id',r.subject_id,'handle',coalesce(o.handle,p.handle))
 from public.account_public_handles r left join public.organizations o on r.subject_kind='ORGANIZATION' and o.id=r.subject_id
 left join public.provider_profiles p on r.subject_kind='PROVIDER_PROFILE' and p.id=r.subject_id
 join public.company_pages c on(c.organization_id=o.id or c.provider_profile_id=p.id) and c.published
 where r.handle=lower(trim(requested_handle)) and r.subject_kind<>'BUSINESS'
 and coalesce(o.public_visibility,p.public_visibility)='PUBLIC' and not coalesce(o.content_hidden,p.content_hidden,true)
 and not coalesce(o.review_workspace,p.review_workspace,true) and loadgistic_identity.public_provider_has_owner(o.id,p.id)
$$;

-- Keep the complete document, contact, cover and directory projections in one
-- place. Run the ownership check before their existing scoped hydration.
do $upgrade$
declare definition text; anchor text:='result:=public.public_provider_page_details_pre_social167(requested_organization_id,requested_provider_profile_id);';
begin
 definition:=pg_get_functiondef('public.public_provider_page_details(uuid,uuid)'::regprocedure);
 if (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1 then raise exception 'PUBLIC_PROFILE_OWNER_GUARD_ANCHOR_CHANGED';end if;
 execute replace(definition,anchor,
  'if (requested_organization_id is null)<>(requested_provider_profile_id is null) and not loadgistic_identity.public_provider_has_owner(requested_organization_id,requested_provider_profile_id) then return null;end if; '||anchor);
 anchor:='and public.provider_scope_can_publish(c.organization_id,c.provider_profile_id)';
 definition:=pg_get_functiondef('public.transporter_directory_page(text,text)'::regprocedure);
 if (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1 then raise exception 'PUBLIC_DIRECTORY_OWNER_GUARD_ANCHOR_CHANGED';end if;
 execute replace(definition,anchor,anchor||' and loadgistic_identity.public_provider_has_owner(c.organization_id,c.provider_profile_id)');
end $upgrade$;
notify pgrst,'reload schema';
commit;
