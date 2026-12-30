-- Emergency stop. The original unscoped readers must never be exposed to
-- guests by a rolled-back client. Keep the scoped functions in place and
-- disable direct service access to both new and legacy entrypoints.
begin;
set local lock_timeout='5s';
revoke execute on function public.directory_provider_handle(text,uuid),
 public.directory_driver_portrait_file(uuid,uuid),
 public.demo_transporter_profile_images(text[]),
 public.resolve_public_provider_handle(text),
 public.public_driver_portrait_file(uuid),
 public.public_transporter_sitemap(text) from service_role;
notify pgrst,'reload schema';
commit;
-- Restore these exact grants after the guest endpoints use scoped readers
-- again. The legacy sitemap must remain disconnected from guest requests.
