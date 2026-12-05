-- Search discovery follows publication consent and excludes examples/reviewers.
begin;
set local statement_timeout='30s';
do $sitemap$
declare owner_id uuid; provider_id uuid; account_handle text; item record; previous text:='';
begin
 if has_function_privilege('anon','public.public_transporter_sitemap(text)','execute')
   or has_function_privilege('authenticated','public.public_transporter_sitemap(text)','execute')
   or not has_function_privilege('service_role','public.public_transporter_sitemap(text)','execute')
 then raise exception 'SITEMAP_RPC_PRIVILEGES';end if;
 select p.user_id,p.id,p.handle into strict owner_id,provider_id,account_handle
 from public.provider_profiles p join public.company_pages c on c.provider_profile_id=p.id and c.published and c.directory_listed
 where public.capacity_example_account(null,p.id)
  and exists(select from public.transporter_directory_page('',p.handle)) limit 1;
 if exists(select from public.public_transporter_sitemap('') where handle=account_handle)
 then raise exception 'EXAMPLE_ACCOUNT_INDEXED';end if;
 -- Rollback-only transformation of an approved local fixture into an ordinary
 -- published provider, using the installed server-owned example predicate.
 update auth.users set raw_app_meta_data=raw_app_meta_data-'fixture_source' where id=owner_id;
 if not exists(select from public.public_transporter_sitemap('') where handle=account_handle)
 then raise exception 'PUBLISHED_REAL_ACCOUNT_MISSING';end if;
 if exists(select from public.public_transporter_sitemap(account_handle) where handle<=account_handle)
 then raise exception 'INVALID_SITEMAP_CURSOR';end if;
 if exists(select from public.public_transporter_sitemap('../invalid')) then raise exception 'INVALID_CURSOR_ACCEPTED';end if;
 for item in select * from public.public_transporter_sitemap('') loop
  if item.handle<=previous or item.handle!~'^[a-z0-9][a-z0-9_-]{1,63}$' then raise exception 'INVALID_SITEMAP_IDENTITY';end if;
  previous:=item.handle;
 end loop;
 update public.company_pages set directory_listed=false where provider_profile_id=provider_id;
 if not exists(select from public.public_transporter_sitemap('') where handle=account_handle) then raise exception 'LEGACY_DIRECTORY_FLAG_STILL_CONTROLS_INDEX';end if;
 update public.company_pages set directory_listed=true,published=false where provider_profile_id=provider_id;
 if exists(select from public.public_transporter_sitemap('') where handle=account_handle) then raise exception 'UNPUBLISHED_ACCOUNT_INDEXED';end if;
 update public.company_pages set published=true where provider_profile_id=provider_id;
 update public.provider_profiles set content_hidden=true where id=provider_id;
 if exists(select from public.public_transporter_sitemap('') where handle=account_handle) then raise exception 'HIDDEN_ACCOUNT_INDEXED';end if;
 update public.provider_profiles set content_hidden=false,review_workspace=true where id=provider_id;
 if exists(select from public.public_transporter_sitemap('') where handle=account_handle) then raise exception 'REVIEWER_ACCOUNT_INDEXED';end if;
 update public.provider_profiles set review_workspace=false where id=provider_id;
 update public.profiles set active=false where id=owner_id;
 if exists(select from public.public_transporter_sitemap('') where handle=account_handle) then raise exception 'INACTIVE_ACCOUNT_INDEXED';end if;
end $sitemap$;
rollback;
