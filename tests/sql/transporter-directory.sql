-- Automatic directory membership, full profile withdrawal and public/private independence.
begin;
do $affiliation$
declare listing jsonb; previous_handle text:=''; next_handle text; seen uuid[]:=array[]::uuid[]; vehicle_id uuid;
begin
 loop
  next_handle:=previous_handle;
  for listing in select * from public.transporter_directory_page(previous_handle,'') loop
   if listing->>'handle'<=next_handle then raise exception 'NON_CANONICAL_OR_DUPLICATE_DIRECTORY_CURSOR';end if;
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
do $rename$
declare owner uuid:=gen_random_uuid(); provider uuid:=gen_random_uuid();
 original text:='zz-discover-retired-'||left(owner::text,8);
 canonical text:='zy-discover-current-'||left(owner::text,8);
begin
 insert into auth.users(id,email,email_confirmed_at) values(owner,'directory-rename-'||owner||'@example.invalid',now());
 update public.profiles set active=true,role='DRIVER' where id=owner;
 insert into public.provider_profiles(id,user_id,business_name,handle) values(provider,owner,'Directory rename fixture',original);
 insert into public.company_pages(provider_profile_id,published) values(provider,false);
 update public.provider_profiles set handle=canonical where id=provider;
 if not exists(select 1 from public.account_public_handles where handle=original and subject_id=provider) then
  raise exception 'RENAMED_TEST_HANDLE_RESERVATION_MISSING';end if;
 if (select count(*) from public.transporter_directory_page('',canonical) d where d->>'handle'=canonical)<>1
  or exists(select 1 from public.transporter_directory_page('',original))
  or exists(select 1 from public.transporter_directory_page(canonical,'') d where d->>'handle'=canonical)
  then raise exception 'RETIRED_HANDLE_DUPLICATES_DISCOVERY_PROVIDER';end if;
end $rename$;
do $test$
declare owner_id uuid; profile_id uuid; account_handle text; result jsonb; truck jsonb; original jsonb;
 buyer uuid:=gen_random_uuid();buyer_workspace uuid;provider_connection uuid;member_revision bigint;
begin
 select p.user_id,p.id,p.handle into strict owner_id,profile_id,account_handle
 from public.provider_profiles p join public.company_pages c on c.provider_profile_id=p.id and c.published and c.directory_listed
 where public.capacity_example_account(null,p.id) and exists(select 1 from public.vehicles v where v.provider_profile_id=p.id and v.publication_status='LIVE') limit 1;
 select row into strict original from public.transporter_directory_page('',account_handle) row;
 if original->'example' is distinct from 'true'::jsonb then raise exception 'MISSING_EXAMPLE_PROVENANCE';end if;
 if original-array['handle','name','city','base','company','trucks','history','example','providerDocuments','serviceRoutes','hasPublicProfile','operatingModel']<>'{}'::jsonb then raise exception 'EXTRA_DIRECTORY_FIELDS';end if;
 if original->'hasPublicProfile' is distinct from 'true'::jsonb then raise exception 'PUBLISHED_PROFILE_LINK_MISSING';end if;
 if jsonb_typeof(original->'providerDocuments')<>'array' or jsonb_typeof(original->'serviceRoutes')<>'array' then raise exception 'INVALID_PROVIDER_SERVICE_FACTS';end if;
 if exists(select from jsonb_array_elements_text(original->'providerDocuments') d where d not in('IDENTITY','DRIVER_IDENTITY')) then raise exception 'PRIVATE_PROVIDER_DOCUMENT_EXPOSED';end if;
 if exists(select from unnest(array['anon','authenticated','service_role']) caller where has_function_privilege(caller,'loadgistic_identity.directory_service_facts(uuid,uuid)','execute')) then raise exception 'UNSCOPED_SERVICE_FACTS_ACCESS';end if;
 for truck in select jsonb_array_elements(original->'trucks') loop
  if truck-array['id','name','number','configuration','ownership','permission','licence','routes','areas']<>'{}'::jsonb then raise exception 'EXTRA_VEHICLE_FIELDS';end if;
  if jsonb_typeof(truck->'areas') is distinct from 'array' then raise exception 'INVALID_VEHICLE_AREA_FACTS';end if;
 end loop;
 update auth.users set raw_app_meta_data=raw_app_meta_data-'fixture_source',
  raw_user_meta_data=coalesce(raw_user_meta_data,'{}'::jsonb)||'{"fixture_source":"loadgistic"}'::jsonb where id=owner_id;
 perform public.update_provider_profile_page(owner_id,jsonb_build_object('directory_listed',false,'published',true));
 select row into strict result from public.transporter_directory_page('',account_handle) row;
 if (result->'trucks') is distinct from (original->'trucks') then raise exception 'REAL_PROVIDER_EXCLUDED';end if;
 if result->'example' is distinct from 'false'::jsonb then raise exception 'USER_METADATA_CANNOT_MARK_A_PUBLIC_EXAMPLE';end if;
 original:=result;
 if exists(select 1 from public.public_capacity_page(jsonb_build_object('provider',account_handle),null,null,14) x where x.payload->>'provider_handle'=account_handle) then raise exception 'PRIVATE_CAPACITY_BECAME_PUBLIC';end if;
 update public.capacities set location_lat=0,location_lng=0,available_percent=80 where provider_profile_id=profile_id and market_status='PARTIAL';
 select row into strict result from public.transporter_directory_page('',account_handle) row;
 if result is distinct from original then raise exception 'DIRECTORY_FOLLOWS_CAPACITY';end if;
 update public.company_pages set published=false,account_name='Private draft account name',headline='Private draft headline',
  show_contact_phone=true,contact_phone='+12025550150' where provider_profile_id=profile_id;
 select row into strict result from public.transporter_directory_page('',account_handle) row;
 if result->'hasPublicProfile' is distinct from 'false'::jsonb or result->>'name' is distinct from '@'||account_handle
  or result->'trucks' is distinct from '[]'::jsonb or result->'providerDocuments' is distinct from '[]'::jsonb
  or result->'serviceRoutes' is distinct from '[]'::jsonb or result->'history' is distinct from '{"brokers":0,"deliveries":0}'::jsonb
  then raise exception 'UNPUBLISHED_PROFILE_FIELDS_EXPOSED';end if;
 if public.resolve_public_provider_handle(account_handle) is not null then raise exception 'UNPUBLISHED_PROFILE_URL_RESOLVED';end if;
 result:=loadgistic_identity.partner_discovery_summary('PROVIDER_PROFILE',profile_id);
 if result->>'name' is distinct from '@'||account_handle or result->>'managerName' is not null
  then raise exception 'PARTNER_DIRECTORY_SUMMARY_EXPOSED_DRAFT';end if;
 if public.directory_account_summary('PROVIDER_PROFILE',profile_id) is not null then raise exception 'OPERATIONAL_DIRECTORY_SCOPE_EXPANDED';end if;
 insert into auth.users(id,email,email_confirmed_at) values(buyer,'directory-basic-'||buyer||'@example.invalid',now());
 update public.profiles set active=true,role='SHIPPER' where id=buyer;
 buyer_workspace:=(public.business_workspace_create(buyer,jsonb_build_object('name','Directory test enterprise','handle','directory-basic-'||buyer,'kind','BROKER'))->>'id')::uuid;
 -- Eligible fixture: all three current owner-bound business documents, not an activation bypass.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=buyer;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(buyer,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',buyer_workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||buyer_workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(buyer_workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 select revision into strict member_revision from public.business_workspace_members where user_id=buyer and workspace_id=buyer_workspace;
 provider_connection:=(public.workspace_request_account_connection(buyer,buyer_workspace,member_revision,'PROVIDER_PROFILE',profile_id)->>'id')::uuid;
 perform public.decide_account_connection(owner_id,provider_connection,'ACCEPT');
 if public.workspace_connected_transporter_handles(buyer,buyer_workspace,member_revision) is distinct from jsonb_build_array(account_handle)
  or exists(select 1 from public.account_capacity_grants g where g.connection_id=provider_connection)
  then raise exception 'BASIC_PROVIDER_CONNECTION_FAILED_OR_GRANTED_CAPACITY';end if;
 update public.provider_profiles set public_visibility='PRIVATE' where id=profile_id;
 if exists(select 1 from public.transporter_directory_page('',account_handle)) then raise exception 'RESTRICTED_ACCOUNT_VISIBLE';end if;
 update public.provider_profiles set public_visibility='PUBLIC' where id=profile_id;
 update public.provider_profiles set content_hidden=true where id=profile_id;
 if exists(select 1 from public.transporter_directory_page('',account_handle)) then raise exception 'HIDDEN_ACCOUNT_VISIBLE';end if;
 if has_function_privilege('anon','public.transporter_directory_page(text,text)','execute') or has_function_privilege('authenticated','public.transporter_directory_page(text,text)','execute') then raise exception 'DIRECT_RPC';end if;
end $test$;

do $areas$
declare owner_id uuid; selected_vehicle uuid; account_handle text; area_id uuid; payload jsonb; expected jsonb;
 command jsonb:='{"geometry":"RADIUS","area_center_place_ref":"builtin:addis ababa","area_boundary_places":[{"place_ref":"builtin:holeta"},{"place_ref":"builtin:sebeta"},{"place_ref":"builtin:bishoftu"},{"place_ref":"builtin:sululta"}]}'::jsonb;
begin
 select profile.user_id,v.id,profile.handle into strict owner_id,selected_vehicle,account_handle
 from public.provider_profiles profile join public.company_pages page on page.provider_profile_id=profile.id
 join public.vehicles v on v.provider_profile_id=profile.id and v.active and v.publication_status='LIVE'
 where page.published and page.directory_listed and public.capacity_example_account(null,profile.id)
  and public.capacity_active_driver_id(v.id)=profile.user_id order by v.id limit 1;
 command:=command||jsonb_build_object('vehicle_id',selected_vehicle,'expected_driver_id',owner_id);
 select route.id into area_id from public.vehicle_preferred_corridors(selected_vehicle) route
  where route.assigned_vehicle_id=selected_vehicle and route.assigned_driver_user_id=owner_id;
 if area_id is null then area_id:=public.add_provider_regular_capacity(owner_id,command);
 else area_id:=public.replace_provider_regular_capacity(owner_id,area_id,command);end if;
 select jsonb_agg(jsonb_build_object('label',pt->>'label','point',jsonb_build_array(pt->'lng',pt->'lat')) order by n)
 into strict expected from public.profile_routes route
 cross join lateral jsonb_array_elements(route.area_boundary_json) with ordinality as p(pt,n) where route.id=area_id;
 select vehicle into strict payload from public.transporter_directory_page('',account_handle) listing
 cross join lateral jsonb_array_elements(listing->'trucks') vehicle where vehicle->>'id'=selected_vehicle::text;
 if payload->'areas' is distinct from jsonb_build_array(expected)
 or exists(select from jsonb_array_elements(payload->'routes') stops where stops=expected)
 then raise exception 'PUBLISHED_AREA_BOUNDARY_MISSING_OR_MISREPRESENTED';end if;
 update public.driver_vehicle_assignments assignment set active=false where assignment.vehicle_id=selected_vehicle and assignment.active;
 if exists(select from public.transporter_directory_page('',account_handle) listing
  cross join lateral jsonb_array_elements(listing->'trucks') vehicle where vehicle->>'id'=selected_vehicle::text and vehicle->'areas'<>'[]'::jsonb)
 then raise exception 'FORMER_VEHICLE_ASSIGNMENT_AREA_EXPOSED';end if;
end $areas$;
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
 -- Live alone is not sufficient for a vehicle to appear in Discovery.
 select m.user_id,o.id,o.handle,array_agg(v.id order by v.id)
 into strict owner_id,account_id,account_handle,ids
 from public.company_pages c join public.organizations o on o.id=c.organization_id
 join public.organization_members m on m.organization_id=o.id and m.membership_role='OWNER'
 join public.vehicles v on v.organization_id=o.id and v.active and v.publication_status='LIVE'
 where c.directory_listed and c.published and public.capacity_example_account(o.id,null)
  and (public.provider_vehicle_discovery_allows(v.id) or loadgistic_identity.example_fleet_preview_allows(v.id))
 group by m.user_id,o.id,o.handle having count(*)>1 order by o.handle limit 1;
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
