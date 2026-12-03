-- FEAT-MKT-001. Match the public profile summary to its opt-in fleet map.
begin;
set local lock_timeout='5s';
do $patch$
declare definition text;
begin
 definition:=pg_get_functiondef('public.public_provider_page_details(uuid,uuid)'::regprocedure);
 if strpos(definition,'return result||identity')=0 then raise exception 'DIRECTORY_PROFILE_DRIFT';end if;
 execute replace(definition,'return result||identity',$body$
  if exists(select 1 from public.company_pages c where c.published and c.directory_listed
      and (c.organization_id=requested_organization_id or c.provider_profile_id=requested_provider_profile_id))
   and public.provider_scope_can_publish(requested_organization_id,requested_provider_profile_id) then
   result:=result||jsonb_build_object('directory_truck_count',(select count(*) from public.vehicles v where v.active and v.publication_status='LIVE'
    and (v.organization_id=requested_organization_id or v.provider_profile_id=requested_provider_profile_id)));
   if requested_provider_profile_id is not null then
    -- Only the expressly configured public callback can be promoted to this directory.
    result:=result||coalesce((select jsonb_build_object('show_contact_phone',p.public_callback_phone_configured,
     'contact_phone',case when p.public_callback_phone_configured then p.public_callback_phone end)
     from public.provider_profiles owner join public.profiles p on p.id=owner.user_id and p.active
     where owner.id=requested_provider_profile_id),'{}'::jsonb);
   end if;
  end if;
  return result||identity$body$);
end $patch$;
notify pgrst,'reload schema';
commit;
