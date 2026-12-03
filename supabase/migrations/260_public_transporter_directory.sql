-- FEAT-MKT-001. Directory publication is independent of private capacity grants.
begin;
set local lock_timeout='5s';
alter table public.company_pages add column directory_listed boolean not null default false;
update public.company_pages c set directory_listed=true where c.published
 and public.capacity_example_account(c.organization_id,c.provider_profile_id);

do $patch$
declare definition text;
begin
 definition:=pg_get_functiondef('public.provider_profile_workspace(uuid)'::regprocedure);
 if strpos(definition,'return result||identity')=0 then raise exception 'PROFILE_WORKSPACE_DRIFT';end if;
 execute replace(definition,'return result||identity',
  'return result||jsonb_build_object(''directory_listed'',(select c.directory_listed from public.company_pages c where c.id=(result->>''id'')::uuid))||identity');
 definition:=pg_get_functiondef('public.update_provider_profile_page(uuid,jsonb)'::regprocedure);
 if strpos(definition,'''handle'',''cover_video_id''')=0 or strpos(definition,'return result;')=0 then raise exception 'PROFILE_COMMAND_DRIFT';end if;
 definition:=replace(definition,'''handle'',''cover_video_id''','''handle'',''cover_video_id'',''directory_listed''');
 execute replace(definition,'return result;',$body$
  if command ? 'directory_listed' then
   if jsonb_typeof(command->'directory_listed') is distinct from 'boolean' then raise exception 'INVALID_PROVIDER_PROFILE_INPUT';end if;
   if result is null then result:=(public.provider_profile_workspace(actor_user_id)->>'id')::uuid;end if;
   if result is null then raise exception 'NOT_FOUND';end if;
   update public.company_pages set directory_listed=(command->>'directory_listed')::boolean where id=result and directory_listed is distinct from (command->>'directory_listed')::boolean;
   if found then insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
    values(actor_user_id,'COMPANY_PAGE_UPDATED','company_page',result,jsonb_build_object('directory_listed',command->'directory_listed'));end if;
  end if;
  return result;$body$);
end $patch$;

create function public.transporter_directory_page(after_handle text default '',only_handle text default '')
returns setof jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 with providers as materialized (
  select c.organization_id,c.provider_profile_id,coalesce(o.handle,p.handle) handle,
   coalesce(nullif(c.account_name,''),o.name,p.business_name) as name,coalesce(o.city,p.city) city,
   coalesce(o.city_lat,p.city_lat) lat,coalesce(o.city_lng,p.city_lng) lng
  from public.company_pages c left join public.organizations o on o.id=c.organization_id
  left join public.provider_profiles p on p.id=c.provider_profile_id
  where c.published and c.directory_listed and coalesce(o.public_visibility,p.public_visibility)='PUBLIC'
   and not coalesce(o.content_hidden,p.content_hidden,true) and not coalesce(o.review_workspace,p.review_workspace,true)
   and (o.id is null or o.type='TRANSPORT_COMPANY') and public.provider_scope_can_publish(c.organization_id,c.provider_profile_id)
   and coalesce(o.handle,p.handle)>after_handle and (only_handle='' or coalesce(o.handle,p.handle)=only_handle)
  order by coalesce(o.handle,p.handle) limit 40
 ) select jsonb_build_object('handle',a.handle,'name',a.name,'city',a.city,
  'base',case when a.lng is not null and a.lat is not null then jsonb_build_array(a.lng,a.lat) end,
  'company',a.organization_id is not null,'trucks',trucks.items)
 from providers a cross join lateral (
  select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'name',concat_ws(' ',v.make,v.model),
   'configuration',v.cargo_configuration,'number',v.platform_number,
   'ownership',coalesce((authority.state#>>'{ownership,verified}')::boolean,false),
   'licence',coalesce((authority.state#>>'{operatingLicence,verified}')::boolean,false),
   'permission',coalesce((authority.state#>>'{permission,verified}')::boolean,false),
   'routes',coalesce(routes.items,'[]'::jsonb)) order by v.platform_number,v.id),'[]'::jsonb) items
  from public.vehicles v
  left join lateral (select public.provider_vehicle_authority_state(v.id) state) authority on true
  left join lateral (
   select jsonb_agg(points.stops order by r.created_at,r.id) items from public.profile_routes r
   cross join lateral (select jsonb_agg(jsonb_build_object('label',pt->>'label','point',jsonb_build_array(pt->'lng',pt->'lat')) order by seq) stops
    from jsonb_array_elements(r.route_points_json) with ordinality as pts(pt,seq)
    where jsonb_typeof(pt->'lat')='number' and jsonb_typeof(pt->'lng')='number') points
   where r.assigned_vehicle_id=v.id and r.assigned_driver_user_id=public.capacity_active_driver_id(v.id)
    and r.organization_id is not distinct from v.organization_id and r.provider_profile_id is not distinct from v.provider_profile_id
    and r.geometry='ROUTE' and jsonb_array_length(points.stops)>=2
  ) routes on true
  where v.active and v.publication_status='LIVE' and (v.organization_id=a.organization_id or v.provider_profile_id=a.provider_profile_id)
 ) trucks order by a.handle
$$;
revoke all on function public.transporter_directory_page(text,text) from public,anon,authenticated;
grant execute on function public.transporter_directory_page(text,text) to service_role;
notify pgrst,'reload schema';
commit;
