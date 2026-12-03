-- Opt-in, withdrawal, row minimization and public/private independence.
begin;
do $affiliation$
declare listing jsonb; previous_handle text:=''; next_handle text; seen uuid[]:=array[]::uuid[]; vehicle_id uuid;
begin
 loop
  next_handle:=previous_handle;
  for listing in select * from public.transporter_directory_page(previous_handle,'') loop
   next_handle:=listing->>'handle';
   for vehicle_id in select (truck->>'id')::uuid from jsonb_array_elements(listing->'trucks') truck loop
    if vehicle_id=any(seen) then raise exception 'VEHICLE_LISTED_UNDER_MULTIPLE_ACCOUNTS';end if;
    if not exists(select from public.vehicles v
      left join public.organizations o on o.id=v.organization_id
      left join public.provider_profiles p on p.id=v.provider_profile_id
      where v.id=vehicle_id and (v.organization_id is not null)=(listing->>'company')::boolean
       and coalesce(o.handle,p.handle)=next_handle) then raise exception 'WRONG_DIRECTORY_OPERATOR';end if;
    seen:=array_append(seen,vehicle_id);
   end loop;
  end loop;
  exit when next_handle=previous_handle;
  previous_handle:=next_handle;
 end loop;
end $affiliation$;
do $test$
declare owner_id uuid; profile_id uuid; account_handle text; result jsonb; truck jsonb; original jsonb;
begin
 select p.user_id,p.id,p.handle into strict owner_id,profile_id,account_handle
 from public.provider_profiles p join public.company_pages c on c.provider_profile_id=p.id and c.published and c.directory_listed
 where public.capacity_example_account(null,p.id) and exists(select 1 from public.vehicles v where v.provider_profile_id=p.id and v.publication_status='LIVE') limit 1;
 select row into strict original from public.transporter_directory_page('',account_handle) row;
 if original->'example' is distinct from 'true'::jsonb then raise exception 'MISSING_EXAMPLE_PROVENANCE';end if;
 if original-array['handle','name','city','base','company','trucks','history','example','providerDocuments','serviceRoutes']<>'{}'::jsonb then raise exception 'EXTRA_DIRECTORY_FIELDS';end if;
 if jsonb_typeof(original->'providerDocuments')<>'array' or jsonb_typeof(original->'serviceRoutes')<>'array' then raise exception 'INVALID_PROVIDER_SERVICE_FACTS';end if;
 if exists(select from jsonb_array_elements_text(original->'providerDocuments') d where d not in('IDENTITY','DRIVER_IDENTITY')) then raise exception 'PRIVATE_PROVIDER_DOCUMENT_EXPOSED';end if;
 if exists(select from unnest(array['anon','authenticated','service_role']) caller where has_function_privilege(caller,'loadgistic_identity.directory_service_facts(uuid,uuid)','execute')) then raise exception 'UNSCOPED_SERVICE_FACTS_ACCESS';end if;
 for truck in select jsonb_array_elements(original->'trucks') loop
  if truck-array['id','name','number','configuration','ownership','permission','licence','routes']<>'{}'::jsonb then raise exception 'EXTRA_VEHICLE_FIELDS';end if;
 end loop;
 update auth.users set raw_app_meta_data=raw_app_meta_data-'fixture_source',
  raw_user_meta_data=coalesce(raw_user_meta_data,'{}'::jsonb)||'{"fixture_source":"loadgistic"}'::jsonb where id=owner_id;
 perform public.update_provider_profile_page(owner_id,jsonb_build_object('directory_listed',false,'published',true));
 if exists(select 1 from public.transporter_directory_page('',account_handle)) then raise exception 'OPT_OUT_IGNORED';end if;
 perform public.update_provider_profile_page(owner_id,jsonb_build_object('directory_listed',true,'published',true));
 select row into strict result from public.transporter_directory_page('',account_handle) row;
 if (result->'trucks') is distinct from (original->'trucks') then raise exception 'REAL_PROVIDER_EXCLUDED';end if;
 if result->'example' is distinct from 'false'::jsonb then raise exception 'USER_METADATA_CANNOT_MARK_A_PUBLIC_EXAMPLE';end if;
 original:=result;
 if exists(select 1 from public.public_capacity_page(jsonb_build_object('provider',account_handle),null,null,14) x where x.payload->>'provider_handle'=account_handle) then raise exception 'PRIVATE_CAPACITY_BECAME_PUBLIC';end if;
 update public.capacities set location_lat=0,location_lng=0,available_percent=80 where provider_profile_id=profile_id and market_status='PARTIAL';
 select row into strict result from public.transporter_directory_page('',account_handle) row;
 if result is distinct from original then raise exception 'DIRECTORY_FOLLOWS_CAPACITY';end if;
 update public.provider_profiles set content_hidden=true where id=profile_id;
 if exists(select 1 from public.transporter_directory_page('',account_handle)) then raise exception 'HIDDEN_ACCOUNT_VISIBLE';end if;
 if has_function_privilege('anon','public.transporter_directory_page(text,text)','execute') or has_function_privilege('authenticated','public.transporter_directory_page(text,text)','execute') then raise exception 'DIRECT_RPC';end if;
end $test$;
-- The public badge filter contains only reviewed document types for this
-- account today. Files, account identities and dates never enter the payload.
do $proof$
declare owner_id uuid; account_handle text; kind text; before_docs jsonb; after_docs jsonb;
begin
 select p.id,p.handle into strict owner_id,account_handle from public.provider_profiles p
 join public.company_pages c on c.provider_profile_id=p.id and c.directory_listed and c.published
 where public.capacity_example_account(null,p.id) and exists(select from public.transporter_directory_page('',p.handle) row
  where jsonb_array_length(row->'providerDocuments')>0) limit 1;
 select row->'providerDocuments' into strict before_docs from public.transporter_directory_page('',account_handle) row;
 kind:=before_docs->>0;
 update public.verification_requests set expires_on=(now() at time zone 'Africa/Addis_Ababa')::date-1
 where subject_type='PROVIDER_PROFILE' and subject_id=owner_id and verification_type::text=kind and status='APPROVED';
 select row->'providerDocuments' into strict after_docs from public.transporter_directory_page('',account_handle) row;
 if after_docs?kind then raise exception 'EXPIRED_PROVIDER_DOCUMENT_VISIBLE';end if;
 update public.verification_requests set expires_on=null,status='REJECTED'
 where subject_type='PROVIDER_PROFILE' and subject_id=owner_id and verification_type::text=kind;
 if exists(select from public.transporter_directory_page('',account_handle) row where row->'providerDocuments'?kind) then raise exception 'REJECTED_PROVIDER_DOCUMENT_VISIBLE';end if;
end $proof$;
do $corridors$
declare owner_id uuid; account_id uuid; account_handle text; foreign_vehicle uuid; ids uuid[]; points jsonb; different jsonb; a uuid; b uuid; r jsonb;
begin
 select m.user_id,c.organization_id,o.handle into strict owner_id,account_id,account_handle from public.company_pages c join public.organizations o on o.id=c.organization_id
 join public.organization_members m on m.organization_id=o.id and m.membership_role='OWNER' where c.directory_listed and c.published and
 (select count(*) from public.vehicles v where v.organization_id=o.id and v.active and v.publication_status='LIVE')>1 limit 1;
 select array_agg(id order by id) into ids from public.vehicles v where v.organization_id=account_id and v.active and v.publication_status='LIVE';
 select id into strict foreign_vehicle from public.vehicles where organization_id is distinct from account_id limit 1;
 select jsonb_agg(jsonb_build_object('placeRef',id) order by id) into points from (select id from public.place_catalog where place_type in('city','town') order by id limit 3) p;
 different:=jsonb_build_array(points->0,points->2);
 a:=public.manage_transporter_corridor(owner_id,jsonb_build_object('action','ADD','points',points,'vehicles',null));
 b:=public.manage_transporter_corridor(owner_id,jsonb_build_object('action','ADD','points',different,'vehicles',jsonb_build_array(ids[1])));
 if not exists(select from public.vehicle_preferred_corridors(ids[2]) where id=a) or exists(select from public.vehicle_preferred_corridors(ids[2]) where id=b)
  or (select count(*) from public.vehicle_preferred_corridors(ids[1]) where id in(a,b))<>2 then raise exception 'BAD_FLEET_SCOPE';end if;
 select p into strict r from public.transporter_directory_page('',account_handle) p;
 if r->'company' is distinct from 'true'::jsonb then raise exception 'WRONG_PUBLIC_PROVIDER_KIND';end if;
 if not exists(select from jsonb_array_elements(r->'serviceRoutes') stops where jsonb_array_length(stops)=3
  and stops->0->>'label'=(select route_points_json->0->>'label' from public.profile_routes where id=a)
  and stops->2->>'label'=(select route_points_json->2->>'label' from public.profile_routes where id=a)) then raise exception 'ACCOUNT_CORRIDOR_NOT_EXPOSED';end if;
 if exists(select from jsonb_array_elements(r->'serviceRoutes') stops cross join jsonb_array_elements(stops) pt where pt-array['point','label']<>'{}'::jsonb) then raise exception 'EXTRA_SERVICE_STOP_FIELDS';end if;
 if exists(select from jsonb_array_elements(r->'serviceRoutes') stops where jsonb_array_length(stops)=2
  and stops->0->>'label'=(select route_points_json->0->>'label' from public.profile_routes where id=b)
  and stops->1->>'label'=(select route_points_json->1->>'label' from public.profile_routes where id=b)) then raise exception 'VEHICLE_CORRIDOR_APPLIED_TO_WHOLE_FLEET';end if;
 select v into strict r from public.transporter_directory_page('',account_handle) p cross join jsonb_array_elements(p->'trucks') v where v->>'id'=ids[1]::text;
 if not exists(select 1 from jsonb_array_elements(r->'routes') stops where jsonb_array_length(stops)=3) then raise exception 'MULTI_CITY_ROUTE_LOST';end if;
 begin perform public.manage_transporter_corridor(owner_id,jsonb_build_object('action','ADD','points',points,'vehicles',jsonb_build_array(foreign_vehicle)));raise exception 'FOREIGN_VEHICLE_ALLOWED';
 exception when raise_exception then if sqlerrm<>'INVALID_CORRIDOR' then raise;end if;end;
 perform public.manage_transporter_corridor(owner_id,jsonb_build_object('action','EDIT','id',b,'revision',1,'vehicles',jsonb_build_array(ids[2]),'points',different));
 begin perform public.manage_transporter_corridor(owner_id,jsonb_build_object('action','REMOVE','id',b,'revision',1));raise exception 'STALE_REMOVE_ALLOWED';
 exception when raise_exception then if sqlerrm<>'CORRIDOR_CHANGED' then raise;end if;end;
 perform public.manage_transporter_corridor(owner_id,jsonb_build_object('action','REMOVE','id',b,'revision',2));
 if exists(select from public.vehicle_preferred_corridors(ids[2]) where id=b) then raise exception 'REMOVAL_NOT_APPLIED';end if;
end $corridors$;
rollback;
