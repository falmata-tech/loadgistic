-- FEAT-SEO-001. Crawl only deliberately published, real transporter identities.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create function public.public_transporter_sitemap(after_handle text default '')
returns table(handle text)
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(o.handle,p.handle) as handle
 from public.company_pages c
 left join public.organizations o on o.id=c.organization_id
 left join public.provider_profiles p on p.id=c.provider_profile_id
 where (after_handle='' or after_handle~'^[a-z0-9][a-z0-9_-]{1,63}$')
  and c.published and c.directory_listed
  and coalesce(o.public_visibility,p.public_visibility)='PUBLIC'
  and not coalesce(o.content_hidden,p.content_hidden,true)
  and not coalesce(o.review_workspace,p.review_workspace,true)
  and (o.id is null or o.type='TRANSPORT_COMPANY')
  and public.provider_scope_can_publish(c.organization_id,c.provider_profile_id)
  and loadgistic_identity.public_provider_has_owner(c.organization_id,c.provider_profile_id)
  and not public.capacity_example_account(c.organization_id,c.provider_profile_id)
  and coalesce(o.handle,p.handle)~'^[a-z0-9][a-z0-9_-]{1,63}$'
  and coalesce(o.handle,p.handle)>after_handle
 order by coalesce(o.handle,p.handle)
 limit 500
$$;
revoke all on function public.public_transporter_sitemap(text) from public,anon,authenticated;
grant execute on function public.public_transporter_sitemap(text) to service_role;
notify pgrst,'reload schema';
commit;
