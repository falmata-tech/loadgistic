-- Local exercise of logistics-provider and transporter entry points. Never run on hosted accounts.
create temporary table example_workspaces (kind text primary key, actor uuid, workspace uuid) on commit drop;
create temporary table example_assets (key text primary key, value jsonb) on commit drop;
insert into example_assets select key,value from jsonb_each(current_setting('loadgistic.example_assets')::jsonb);

-- New businesses start with an opt-in profile and no grants, shipments or
-- vehicle access. Only the original two exercise the authored private network.
create temporary table example_logistics_directory (kind text primary key, profile jsonb not null) on commit drop;
insert into example_logistics_directory select key,value from jsonb_each(current_setting('loadgistic.example_logistics_directory')::jsonb);

do $workspaces$
declare k text; actor uuid; workspace uuid; reviewer uuid; fixture_handle text; verification uuid; document_type text; asset_key text;
  listing jsonb; offering jsonb; saved jsonb; delivery_services text[];
  structured boolean:=to_regprocedure('public.logistics_public_profile_settings(uuid,uuid,boolean)') is not null;
  logistics_registration boolean:=to_regprocedure('public.logistics_workspace_create(uuid,jsonb)') is not null;
  logistics_directory boolean:=to_regprocedure('public.save_logistics_public_profile(uuid,uuid,bigint,boolean,text,text,text)') is not null;
begin
  if logistics_registration is distinct from (to_regclass('loadgistic_identity.logistics_provider_registrations') is not null)
    then raise exception 'LOCAL_EXAMPLE_LOGISTICS_SCHEMA_INCOMPLETE';end if;
  select id into strict reviewer from auth.users where raw_app_meta_data->>'fixture_source'='loadgistic'
    and raw_user_meta_data->>'fixture_key'='user-admin' and email='admin@loadgistic.local' and deleted_at is null;
  foreach k in array array['broker','enterprise'] || array(select kind from example_logistics_directory order by kind) loop
    select d.profile into listing from example_logistics_directory d where d.kind=k;
    if listing is not null and (not logistics_registration or not logistics_directory or
        k is distinct from 'directory-'||(listing->>'handle')) then raise exception 'LOCAL_LOGISTICS_FIXTURE_INVALID';end if;
    select id into strict actor from auth.users where email='network-'||k||'@loadgistic.local' and deleted_at is null
      and email_confirmed_at is not null and (banned_until is null or banned_until<=now())
      and raw_app_meta_data->>'fixture_source'='loadgistic' and raw_app_meta_data->>'local_example_role'=k;
    update public.profiles set role='SHIPPER',active=true,first_name=coalesce(split_part(listing->>'owner',' ',1),'Network'),
      last_name=coalesce(split_part(listing->>'owner',' ',2),initcap(k))
      where id=actor and (role::text='SHIPPER' or not active) and (not active or first_name is null or role::text<>'SHIPPER');
    perform public.accept_content_policy(actor,'2026-10-09');
    fixture_handle:=coalesce(listing->>'handle','example-network-'||k);
    select w.id into workspace from public.business_workspaces w where w.handle=fixture_handle for update;
    if workspace is null then
      if listing is not null then
        if exists(select 1 from public.business_workspace_members m where m.user_id=actor) then
          raise exception 'LOCAL_LOGISTICS_FIXTURE_OWNER_CHANGED %',k;end if;
        workspace:=(public.logistics_workspace_create(actor,jsonb_build_object('name',listing->>'name',
          'kind','LOGISTICS_PROVIDER','handle',fixture_handle,'cityPlaceRef',listing->>'city'))->>'id')::uuid;
      elsif k='enterprise' and logistics_registration then
        workspace:=(public.logistics_workspace_create(actor,jsonb_build_object('name','Regional Logistics Services',
          'kind','LOGISTICS_PROVIDER','handle',fixture_handle))->>'id')::uuid;
      else
        -- Keep the local seed runnable on 345–348, before the additive 349 command.
        workspace:=(public.business_workspace_create(actor,jsonb_build_object('name',case k when 'broker' then 'Corridor Freight Brokerage' else 'Regional Distribution Team' end,
          'kind',case k when 'broker' then 'BROKER' else 'SHIPPER' end,'handle',fixture_handle))->>'id')::uuid;
      end if;
    end if;
    if not exists(select 1 from public.business_workspaces w where w.id=workspace and w.handle=fixture_handle and w.active)
      or not exists(select 1 from public.business_workspace_members m where m.workspace_id=workspace and m.user_id=actor and m.active and m.role='OWNER') or exists(
      select 1 from public.business_workspace_members m where m.workspace_id=workspace and m.active and m.user_id<>actor
      and not (k='broker' and m.role in ('ADMIN','STAFF') and exists(
        select from auth.users member where member.id=m.user_id and member.deleted_at is null
         and member.raw_app_meta_data->>'fixture_source'='loadgistic'
         and member.raw_app_meta_data->>'local_example_role' in ('broker-dispatcher','broker-manager')
         and member.email='network-'||(member.raw_app_meta_data->>'local_example_role')||'@loadgistic.local')))
      then raise exception 'LOCAL_EXAMPLE_WORKSPACE_MISMATCH %',k;end if;
    if listing is not null then
      if not public.business_logistics_provider_registration(workspace)
        or not loadgistic_identity.is_example_subject('BUSINESS',workspace)
        or not exists(select 1 from public.business_workspaces w where w.id=workspace
          and w.kind='BROKER' and not w.review_workspace and w.city_place_ref=listing->>'city' and w.name=listing->>'name')
        then raise exception 'LOCAL_LOGISTICS_FIXTURE_SCOPE_CHANGED %',k;end if;
    end if;
    if k='enterprise' and logistics_registration then
      -- This stable fixture key/email is retained for local testers, not a new
      -- enterprise acquisition persona. Only its exact trusted local workspace
      -- can move one way; do not recreate memberships, grants or saved Tracking.
      if exists(select 1 from public.business_workspaces w where w.id=workspace and w.kind='SHIPPER')
        and not exists(select 1 from loadgistic_identity.logistics_provider_registrations r where r.workspace_id=workspace) then
        update public.business_workspaces set kind='BROKER'
          where id=workspace and handle='example-network-enterprise' and kind='SHIPPER';
        if not found then raise exception 'LOCAL_EXAMPLE_LOGISTICS_SCOPE_CHANGED';end if;
        insert into loadgistic_identity.logistics_provider_registrations(workspace_id) values(workspace);
      end if;
      if not exists(select 1 from public.business_workspaces w
        join loadgistic_identity.logistics_provider_registrations r on r.workspace_id=w.id
        where w.id=workspace and w.kind='BROKER' and w.handle='example-network-enterprise')
        then raise exception 'LOCAL_EXAMPLE_LOGISTICS_REGISTRATION_MISMATCH';end if;
    end if;
    if logistics_directory and listing is null then
      perform public.business_workspace_command(actor,workspace,jsonb_build_object('action','UPDATE_DETAILS','expectedVersion',w.version,
        'name',w.name,'cityPlaceRef',case k when 'broker' then 'builtin:addis ababa' else 'builtin:dire dawa' end))
      from public.business_workspaces w where w.id=workspace and w.city_place_ref is null;
    end if;
    foreach document_type in array array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'] loop
      if not exists(select 1 from jsonb_array_elements(public.business_document_badges(workspace)) badge
          where badge->>'type'=document_type and(badge->>'verified')::boolean) then
        asset_key:=case document_type when 'IDENTITY' then 'owner-id' when 'BUSINESS_ADDRESS' then 'business-location'
          -- 349 changes the licence fingerprint, so the normal reviewer below
          -- approves new current evidence without changing old documents/assets.
          else case when k='broker' or logistics_registration then 'licence' else 'enterprise-licence' end end;
        verification:=public.submit_managed_verification(actor,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
          'verification_type',document_type,'document_name','Fictional '||document_type||' for local demonstration',
          'storage_path',(select value->>'reference' from example_assets where key=asset_key),'original_name','Example-'||asset_key||'.jpg','mime_type','image/jpeg','expires_on',current_date+365));
        perform public.review_managed_verification(reviewer,verification,'APPROVED','Synthetic owner-bound business evidence for the local example network.');
      end if;
    end loop;
    if not public.business_network_active(workspace) then raise exception 'LOCAL_EXAMPLE_BUSINESS_VERIFICATION_INCOMPLETE %',k;end if;
    if logistics_directory and not exists(select 1 from public.business_workspace_audit a
      where a.workspace_id=workspace and a.action='PUBLIC_LOGISTICS_PROFILE_CHANGED') then
      perform public.save_logistics_public_profile(actor,workspace,w.version,true,
        case when listing is not null then listing->>'bio' when k='broker' then 'Coordinates general freight and repeat deliveries for regional distributors.'
         else 'Arranges consolidated freight and scheduled deliveries for businesses along the eastern corridor.' end,
        case when listing is not null then listing->>'coverage' when k='broker' then 'Addis Ababa, Adama and central routes' else 'Dire Dawa, Awash and eastern routes' end,null)
       from public.business_workspaces w where w.id=workspace;
    end if;
    -- Extend only the original unedited service list for these two local fixtures.
    delivery_services:='{}';
    if structured and fixture_handle in ('kora-3pl','chilalo-3pl') then
      if loadgistic_identity.valid_logistics_choices(array['Courier delivery'],'{}') then
        delivery_services:=case when fixture_handle='kora-3pl' then array['Courier delivery','Local distribution']
          else array['Local distribution'] end;
      end if;
    end if;
    -- Enrich only the untouched, already published local examples. Never
    -- undo a withdrawal, override an owner edit or infer lanes from loads.
    if structured and loadgistic_identity.is_example_subject('BUSINESS',workspace)
      and ((select count(*) from public.business_workspace_audit a where a.workspace_id=workspace
          and a.action='PUBLIC_LOGISTICS_PROFILE_CHANGED')=1
        or (cardinality(delivery_services)>0
         and (select count(*) from public.business_workspace_audit a where a.workspace_id=workspace and a.action='PUBLIC_LOGISTICS_PROFILE_CHANGED')=2
         and exists(select from loadgistic_identity.logistics_offerings o join public.business_workspaces w on w.id=o.workspace_id
          where o.workspace_id=workspace and w.public_profile_coverage=listing->>'coverage'
           and o.services=array['Third-party logistics']
           and ((w.public_profile_bio=listing->>'bio' and o.vehicles=array(select jsonb_array_elements_text(listing->'vehicles')))
             -- Exact pre-courier fixture. Any other bio or vehicle edit must survive.
             or (fixture_handle='kora-3pl'
              and w.public_profile_bio='We receive packaged household goods at our depot and split them into store orders. Our routes involve several drops, with returns collected on the last stop.'
              and o.vehicles=array['Cargo van','Light Box Truck','Medium Box Truck']))
           and (select jsonb_agg(c.origin order by c.ordinal) from loadgistic_identity.logistics_coverage c
                where c.workspace_id=o.workspace_id and not c.lane)=listing->'areas'
           and (select jsonb_agg(jsonb_build_object('from',c.origin,'to',c.destination) order by c.ordinal)
                from loadgistic_identity.logistics_coverage c where c.workspace_id=o.workspace_id and c.lane)=listing->'lanes')))
      and exists(select from public.business_workspaces w where w.id=workspace and w.public_profile_published
         and w.kind='BROKER' and not w.review_workspace and w.public_profile_phone is null) then
      offering:=coalesce(listing,case when k='broker' then
       '{"service":"brokerage","vehicles":["Medium Box Truck","Medium Stake Body Truck"],"areas":["builtin:addis ababa"],"lanes":[{"from":"builtin:addis ababa","to":"builtin:adama"}]}'::jsonb
       else '{"service":"3pl","vehicles":["Light Box Truck","Cargo van"],"areas":["builtin:dire dawa"],"lanes":[{"from":"builtin:dire dawa","to":"builtin:awash"}]}'::jsonb end);
      select public.save_logistics_public_profile(actor,workspace,w.version,true,
        case when fixture_handle='kora-3pl' then listing->>'bio' else w.public_profile_bio end,w.public_profile_coverage,null,
        array[case offering->>'service' when 'brokerage' then 'Freight brokerage' when 'forwarding' then 'Freight forwarding'
          when '3pl' then 'Third-party logistics' end]||delivery_services,
        array(select jsonb_array_elements_text(offering->'vehicles')),
        array(select jsonb_array_elements_text(offering->'areas')),
        array(select lane->>'from' from jsonb_array_elements(offering->'lanes') lane),
        array(select lane->>'to' from jsonb_array_elements(offering->'lanes') lane))
      into strict saved from public.business_workspaces w where w.id=workspace;
      if not exists(select from public.logistics_directory_page('','',fixture_handle,false,null,false,'{}','{}',null,null,null) p
        where p->'services'=saved->'services' and p->'vehicles'=saved->'vehicles' and p->'lanes'=saved->'lanes'
          and p->'areas'=saved->'areas' and p->'example'='true'::jsonb and p->'phone'='null'::jsonb)
      then raise exception 'LOCAL_LOGISTICS_OFFER_MISSING %',k;end if;
    end if;
    if not exists(select 1 from public.business_workspace_selections s where s.actor_user_id=actor and s.workspace_id=workspace) then
      perform public.business_workspace_select(actor,workspace);
    end if;
    if listing is null then
      insert into example_workspaces values(k,actor,workspace);
    elsif exists(select from public.business_workspaces w where w.id=workspace and w.public_profile_published)
       and not exists(select from public.logistics_directory_page('','',fixture_handle,false,null) p
         where p->>'handle'=fixture_handle and (p->>'example')::boolean and p->'phone'='null'::jsonb) then
      raise exception 'LOCAL_LOGISTICS_DIRECTORY_PROJECTION_MISSING %',k;
    end if;
  end loop;
end $workspaces$;

-- Invite the two controlled local colleagues only on their first visit.
-- Preserve subsequent owner edits, including a revoked assignment grant.
do $shift$
declare office record; person record; login uuid; invitation jsonb; rev integer;
begin
 if to_regprocedure('public.tracking_dispatch_access(uuid,uuid,jsonb)') is null then return;end if;
 select * into strict office from example_workspaces where kind='broker';
 for person in select * from (values
    ('broker-manager','ADMIN','Hanna','Tesfaye'),
    ('broker-dispatcher','STAFF','Solomon','Ali')
 ) as team(kind,member_role,given_name,family_name) loop
   select id into strict login from auth.users
   where email='network-'||person.kind||'@loadgistic.local' and deleted_at is null
    and email_confirmed_at is not null and coalesce(banned_until<=now(),true)
    and raw_app_meta_data->>'fixture_source'='loadgistic'
    and raw_app_meta_data->>'local_example_role'=person.kind;
   if exists(select from public.business_workspace_members m where m.user_id=login)
    or exists(select from public.business_workspace_invitations i where i.workspace_id=office.workspace
      and i.email='network-'||person.kind||'@loadgistic.local') then continue;end if;
   update public.profiles set role='SHIPPER',active=true,first_name=person.given_name,last_name=person.family_name
    where id=login and (role='SHIPPER' or not active) and account_deactivated_at is null;
   if not found then raise exception 'LOCAL_SHIFT_PROFILE_CHANGED';end if;
   perform public.accept_content_policy(login,'2026-10-09');
   select public.business_workspace_command(office.actor,office.workspace,jsonb_build_object(
     'action','INVITE','expectedVersion',w.version,'email','network-'||person.kind||'@loadgistic.local',
     'role',person.member_role,'capacity',true,'tracking',true)) into strict invitation
     from public.business_workspaces w where w.id=office.workspace;
   perform public.business_workspace_accept_invitation(login,(invitation->>'invitationId')::uuid);
   if person.member_role='STAFF' then
    select m.revision into strict rev from public.business_workspace_members m where m.user_id=login and m.workspace_id=office.workspace;
    perform public.tracking_dispatch_access(office.actor,office.workspace,
      jsonb_build_object('userId',login,'revision',rev,'enabled',true,'expectedEnabled',false));
   end if;
   if loadgistic_tracking.can_dispatch(login,office.workspace) is not true then raise exception 'LOCAL_SHIFT_ACCESS_MISSING';end if;
 end loop;
end $shift$;

-- 401+. Only the local Addis dispatch office gets a private address book.
-- Resolve these fictional stops through the same catalogue and quota checks
-- as dispatch, without creating a shipment, assigning a vehicle or granting access.
do $tracking_stops$
declare office record; saved jsonb; stops constant jsonb:='[
  {"placeRef":"builtin:addis ababa","pin":{"label":"Merkato wholesale pickup","latitude":9.0328,"longitude":38.7371,"saveAs":"PICKUP"}},
  {"placeRef":"builtin:addis ababa","pin":{"label":"Kera transfer yard","latitude":8.9902,"longitude":38.7494,"saveAs":"CONSOLIDATION"}},
  {"placeRef":"builtin:addis ababa","pin":{"label":"Bole delivery bay","latitude":8.9975,"longitude":38.7898,"saveAs":"DELIVERY"}}
]';
begin
  if to_regprocedure('public.tracking_saved_stops(uuid,uuid)') is null then return;end if;
  select x.* into strict office from example_workspaces x
   where x.kind='broker' and loadgistic_identity.is_example_subject('BUSINESS',x.workspace);
  perform loadgistic_tracking.resolve_stops(office.workspace,stops);
  saved:=public.tracking_saved_stops(office.actor,office.workspace);
  if exists(select from jsonb_array_elements(stops) s
    where not saved @> jsonb_build_array((s->'pin')||jsonb_build_object('placeRef',s->>'placeRef')))
  then raise exception 'LOCAL_EXAMPLE_SAVED_STOP_MISSING';end if;
end $tracking_stops$;

do $operations$
declare e jsonb; ids jsonb; v public.vehicles; c public.capacities; manager uuid; driver uuid; viewer record; relation jsonb;
  assignment uuid; trip jsonb; route uuid; asset jsonb; saved_photo uuid;
  generation_report boolean; revision_key text; history_kind text; reference_key text; session_id uuid; shipment uuid; tracking jsonb; report_status text;
  stops jsonb; space integer; anchor date:=current_setting('loadgistic.example_day')::date;
begin
 for e in select value from jsonb_array_elements(current_setting('loadgistic.example_operations')::jsonb) loop
  ids:=e->'ids';manager:=(ids->>'owner')::uuid;driver:=(ids->>'driver')::uuid;
  select * into strict v from public.vehicles where id=(ids->>'vehicle')::uuid and active for update;
  if v.organization_id is distinct from (ids->>'organization')::uuid or v.provider_profile_id is distinct from (ids->>'profile')::uuid
   or not public.capacity_example_account(v.organization_id,v.provider_profile_id) or public.capacity_active_driver_id(v.id) is distinct from driver
   or not public.private_capacity_actor_controls_vehicle(manager,v.id) or not exists(select 1 from auth.users u where u.id=manager and u.raw_app_meta_data->>'fixture_source'='loadgistic'
    and u.raw_user_meta_data->>'fixture_key'=e->>'owner') or not exists(select 1 from auth.users u where u.id=driver and u.raw_app_meta_data->>'fixture_source'='loadgistic'
    and u.raw_user_meta_data->>'fixture_key'=e->>'driver') then raise exception 'LOCAL_EXAMPLE_PAIR_CHANGED %',e->>'vehicle';end if;
  select * into strict viewer from example_workspaces where kind=e->>'viewer';
  relation:=public.request_account_connection(viewer.actor,case when v.organization_id is null then 'PROVIDER_PROFILE' else 'ORGANIZATION' end,coalesce(v.organization_id,v.provider_profile_id));
  if relation->>'status'='PENDING' then perform public.decide_account_connection(manager,(relation->>'id')::uuid,'ACCEPT');end if;
  if not exists(select 1 from public.account_capacity_grants g where g.connection_id=(relation->>'id')::uuid and g.vehicle_id=v.id and g.revoked_at is null)
    then perform public.grant_account_capacity_access(manager,(relation->>'id')::uuid,v.id);end if;

  if public.capacity_sharing_mode(v.id)='PUBLIC' then perform public.set_provider_capacity_sharing(manager,v.id,'BOTH');end if;
  select * into strict c from public.capacities where vehicle_id=v.id order by updated_at desc,id desc limit 1 for update;
  revision_key:='local-example-network-v1/'||(e->>'vehicle');
  select jsonb_agg(jsonb_build_object('place_ref',value) order by ord) into stops from jsonb_array_elements_text(e->'current') with ordinality x(value,ord);
  space:=(e->>'space')::integer;
  select exists(select 1 from public.audit_logs where action='EXAMPLE_NETWORK_GENERATION' and entity_id=v.id and details->>'report'=c.id::text)
    into generation_report;
  if not generation_report and not exists(select 1 from public.audit_logs where action='LOCAL_EXAMPLE_NETWORK_REPORT' and entity_id=c.id and details->>'source'=revision_key) then
    if c.id<>(ids->>'report')::uuid then raise exception 'CURRENT_EXAMPLE_REPORT_CHANGED %',e->>'vehicle';end if;
    report_status:=case when space=100 then 'EMPTY' when space=0 then 'FULL' else 'PARTIAL' end;
    shipment:=public.publish_provider_capacity(driver,jsonb_build_object('vehicle_id',v.id,'expected_report_id',c.id,'status',report_status,
      'available_percent',case when space between 1 and 99 then space end,'confirm_space',true,'accepted_loads',case when space=100 then 'BOTH' else 'PTL' end,
      'visibility',c.visibility,'sharing_mode',public.capacity_sharing_mode(v.id),'availability_geometry','ROUTE','current_route_places',stops,'location_source','DEVICE_OBSCURED','approximate_lat',e->'position'->'lat','approximate_lng',e->'position'->'lng','location_precision_km',e->'position'->'radiusKm',
      'accepts_multi_pick',c.accepts_multi_pick,'accepts_multi_drop',c.accepts_multi_drop));
    insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details) values(driver,'LOCAL_EXAMPLE_NETWORK_REPORT','capacity',shipment,jsonb_build_object('source',revision_key));
  end if;
  select a.id into strict assignment from public.driver_vehicle_assignments a where a.vehicle_id=v.id and a.active and a.driver_user_id=driver;
  select * into strict c from public.capacities where vehicle_id=v.id order by updated_at desc,id desc limit 1;
  trip:=case when generation_report then public.vehicle_trip_workspace(driver,v.id)
    else pg_temp.apply_example_network_trip(e,anchor,assignment,c.id) end;
  perform pg_temp.apply_example_network_corridors(e,array(select value::uuid from jsonb_array_elements_text(e->'approved_scope_vehicles')));

  if (e->>'currentPhoto')::boolean then
    route:=(trip->>'current_id')::uuid;
    select value into strict asset from example_assets where key=(e->>'vehicle')||'/0';
    select id into saved_photo from public.cargo_space_photos where storage_path=asset->>'reference' and vehicle_id=v.id and uploaded_by=driver and state='ACTIVE' and route_id=route;
    if saved_photo is null then
      if exists(select 1 from public.cargo_space_photos where vehicle_id=v.id and route_id=route and state='ACTIVE')
        then raise exception 'EXAMPLE_ROUTE_PHOTO_CHANGED';end if;
      saved_photo:=public.cargo_photo_reserve_route(driver,v.id,asset->>'reference','UPLOAD',null,(asset->>'size')::int,route);
      perform public.cargo_photo_activate(driver,saved_photo);
    end if;
  end if;

  for history_kind in select value from jsonb_array_elements_text(e->'history') loop
    reference_key:='Example '||v.platform_number||' '||history_kind;
    select id into session_id from public.tracking_sessions
      where workspace_id=viewer.workspace and broker_reference in(reference_key,replace(reference_key,'LG-VEH-','LG-TRK-')) and created_by=viewer.actor
      order by (broker_reference=reference_key) desc,id limit 1;
    if session_id is null then
      select jsonb_agg(jsonb_build_object('placeRef',value) order by ord) into stops from jsonb_array_elements_text(e->'current') with ordinality x(value,ord);
      tracking:=public.create_tracking_session(viewer.actor,jsonb_build_object('workspaceId',viewer.workspace,'route',stops,'brokerReference',reference_key,
        'cargoDescription',case history_kind when 'delivered' then 'Palletized packaging supplies' else 'Palletized retail stock' end,
        'deliveryDate',current_date+1));
      session_id:=(tracking->>'id')::uuid;
      tracking:=public.manage_tracking_request(viewer.actor,session_id,jsonb_build_object('action','SELECT','vehicleId',v.id,'driverId',driver,'revision',tracking->'revision'));
      tracking:=public.accept_tracking_request(driver,session_id,(tracking->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
      shipment:=(tracking->>'shipmentId')::uuid;
      perform public.update_provider_tracking_status(driver,shipment,'{"next_status":"TO_PICKUP"}');
      perform public.update_provider_tracking_status(driver,shipment,jsonb_build_object('next_status','LOADING','proof',jsonb_build_object('path',(select value->>'reference' from example_assets where key='loading'),'original_name','Example loading receipt.jpg','mime_type','image/jpeg')));
      perform public.update_provider_tracking_status(driver,shipment,'{"next_status":"IN_TRANSIT"}');
      if history_kind='delivered' then
        perform public.update_provider_tracking_status(driver,shipment,jsonb_build_object('next_status','UNLOADING','proof',jsonb_build_object('path',(select value->>'reference' from example_assets where key='unloading'),'original_name','Example unloading receipt.jpg','mime_type','image/jpeg')));
        perform public.approve_tracking_session_handover(viewer.actor,session_id);
      end if;
    else
      -- A managed local Tracking preview can predate current vehicle numbers.
      -- Keep its identity and saved events while refreshing the authored reference.
      update public.tracking_sessions set broker_reference=reference_key
        where id=session_id and workspace_id=viewer.workspace and created_by=viewer.actor
          and broker_reference=replace(reference_key,'LG-VEH-','LG-TRK-') and broker_reference<>reference_key;
    end if;
  end loop;
 end loop;
end $operations$;

-- 405+. A private, ordered morning run for the brokerage. The operations
-- loop above has checked the bound owner, driver, vehicle and their grants.
-- Fixed request IDs distinguish our two assignments from every manual job.
-- On the next refresh keep deliberate changes, even if the team ungrouped
-- the run, reassigned a shipment or finished a delivery.
do $delivery_run$
declare
 office record; scenario jsonb; van uuid; assigned_driver uuid;
 request_ids constant uuid[]:=array['d9aa0d1c-7e04-45bf-8715-6785488c5a1a','77e51559-e995-4069-bb98-f453a1cb8d64']::uuid[];
 pickup uuid; destination uuid; previous integer; shipment_session uuid; response jsonb; entry record;
 members jsonb:='[]'; published jsonb;
begin
 if to_regprocedure('public.tracking_manifests(uuid,jsonb,jsonb)') is null then return;end if;
 select x.* into strict office from example_workspaces x
  where x.kind='broker' and loadgistic_identity.is_example_subject('BUSINESS',x.workspace);
 select e into strict scenario from jsonb_array_elements(current_setting('loadgistic.example_operations')::jsonb) e
  where e->>'vehicle'='veh-public-fleet-01-2' and e->>'owner'='user-public-fleet-01'
    and e->>'driver'='user-public-fleet-driver-002' and e->>'viewer'='broker';
 van:=(scenario->'ids'->>'vehicle')::uuid;
 assigned_driver:=(scenario->'ids'->>'driver')::uuid;
 if not exists(select from public.vehicles v where v.id=van and v.platform_number='LG-VEH-F0102'
    and public.capacity_example_account(v.organization_id,v.provider_profile_id)
    and public.capacity_active_driver_id(v.id)=assigned_driver)
 then raise exception 'LOCAL_RUN_VEHICLE_CHANGED';end if;

 select count(*) into previous from loadgistic_tracking.stop_snapshots z
  join public.tracking_sessions s on s.id=z.session_id and s.workspace_id=z.workspace_id and s.created_by=z.actor_id
  where z.workspace_id=office.workspace and z.actor_id=office.actor and z.request_id=any(request_ids);
 if previous=2 then return;end if;
 if previous<>0 or exists(select from public.tracking_sessions s where s.workspace_id=office.workspace
    and lower(s.broker_reference) in('kr-4821','bl-4822'))
 then raise exception 'LOCAL_RUN_SCOPE_CHANGED';end if;

 select id into strict pickup from loadgistic_tracking.saved_stops where workspace_id=office.workspace
  and label='Merkato wholesale pickup' and latitude=9.0328 and longitude=38.7371 and save_as='PICKUP';
 for entry in select * from (values
   (1,'KR-4821','Kera transfer yard',8.9902,38.7494,'CONSOLIDATION','Kera Trading','Two cartons of printed packaging','09:00','10:30'),
   (2,'BL-4822','Bole delivery bay',8.9975,38.7898,'DELIVERY','Bole Coffee House','Six boxes of roasted coffee','11:00','12:30')
  ) stops(position,reference,landmark,lat,lng,kind,recipient,cargo,opens,closes) order by position
 loop
  select id into strict destination from loadgistic_tracking.saved_stops where workspace_id=office.workspace
    and label=entry.landmark and latitude=entry.lat and longitude=entry.lng and save_as=entry.kind;
  response:=public.create_tracking_session(office.actor,jsonb_build_object('workspaceId',office.workspace,
    'clientRequestId',request_ids[entry.position],'brokerReference',entry.reference,
    'cargoDescription',entry.cargo,'pickupDate',current_date+1,'deliveryDate',current_date+1,
    'route',jsonb_build_array(
     jsonb_build_object('placeRef','builtin:addis ababa','savedStopId',pickup,'windowStart','07:30','windowEnd','08:30'),
     jsonb_build_object('placeRef','builtin:addis ababa','savedStopId',destination,'windowStart',entry.opens,'windowEnd',entry.closes)))||
    case when exists(select from pg_attribute where attrelid='public.tracking_sessions'::regclass
      and attname='dispatch_operation' and not attisdropped)
     then '{"dispatchOperation":"LOCAL"}'::jsonb else '{}'::jsonb end);
  shipment_session:=(response->>'id')::uuid;
  response:=public.manage_tracking_request(office.actor,shipment_session,jsonb_build_object(
   'action','SELECT','vehicleId',van,'driverId',assigned_driver,'revision',response->'revision'));
  response:=public.accept_tracking_request(assigned_driver,shipment_session,(response->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
  if response->>'state' is distinct from 'CONNECTED' then raise exception 'LOCAL_RUN_ASSIGNMENT_FAILED';end if;
  members:=members||jsonb_build_array(jsonb_build_object('sessionId',shipment_session,'recipient',entry.recipient));
 end loop;
 published:=public.tracking_manifests(office.actor,jsonb_build_object('workspaceId',office.workspace),
   jsonb_build_object('action','CREATE','title','Addis morning deliveries','stops',members));
 if published#>>'{manifests,0,stops,0,sessionId}' is distinct from members#>>'{0,sessionId}'
    or published#>>'{manifests,0,stops,1,sessionId}' is distinct from members#>>'{1,sessionId}'
    or published#>>'{manifests,0,stops,0,point,kind}' is distinct from 'PIN'
    or published#>>'{manifests,0,stops,1,point,kind}' is distinct from 'PIN'
    or public.tracking_manifests(assigned_driver,jsonb_build_object('shipmentId',published#>>'{manifests,0,stops,0,shipmentId}'),'{}')
       #>>'{manifests,0,stops,1,recipient}' is distinct from 'Bole Coffee House'
 then raise exception 'LOCAL_RUN_PRIVATE_PROJECTION';end if;
end $delivery_run$;

-- 411+. Example filters in the Addis logistics office use only existing
-- private partner grants. Do not recreate a group the owner edited or deleted.
do $dispatch_groups$
declare office record; lane record; candidate uuid; group_key uuid; response jsonb;
begin
 if to_regprocedure('public.business_dispatch_groups(uuid,uuid,jsonb)') is null then return;end if;
 select x.* into strict office from example_workspaces x
  where x.kind='broker' and loadgistic_identity.is_example_subject('BUSINESS',x.workspace);
 if exists(select from public.business_workspace_audit a where a.workspace_id=office.workspace
    and a.action='DISPATCH_GROUP_CREATE') then return;end if;

 for lane in select * from (values
   ('veh-public-fleet-01-2','Addis deliveries','LOCAL'),
   ('veh-public-owner-05','Semera to Kombolcha','SHARED')
 ) t(fixture,title,operation) loop
  select v.id into strict candidate
  from jsonb_array_elements(current_setting('loadgistic.example_operations')::jsonb) e
  join public.vehicles v on v.id=(e#>>'{ids,vehicle}')::uuid and v.active
  where e->>'viewer'='broker' and e->>'vehicle'=lane.fixture
    and public.capacity_example_account(v.organization_id,v.provider_profile_id)
    and loadgistic_identity.dispatch_vehicle_grant(office.workspace,v.id) is not null;
  if not loadgistic_tracking.dispatch_available(candidate,office.workspace)
   or loadgistic_identity.hides_examples(office.actor) then continue;end if;
  response:=public.business_dispatch_groups(office.actor,office.workspace,
   jsonb_build_object('action','CREATE','name',lane.title,'vehicleIds',jsonb_build_array(candidate)) ||
   case when exists(select from pg_attribute where attrelid='loadgistic_tracking.dispatch_groups'::regclass
     and attname='operation' and not attisdropped) then jsonb_build_object('operation',lane.operation,'withOperation',true)
   else '{}'::jsonb end);
  select (item->>'id')::uuid into strict group_key from jsonb_array_elements(response->'groups') item
    where item->>'name'=lane.title and item->'vehicleIds'=jsonb_build_array(candidate);
  if (select array_agg(q.payload->>'vehicle_id') from public.business_capacity_filtered_page(
     office.actor,office.workspace,null,null,12,jsonb_build_object('dispatch_group',group_key)) q)
      is distinct from array[candidate::text]
   then raise exception 'LOCAL_DISPATCH_GROUP_PROJECTION_MISMATCH';end if;
 end loop;
end $dispatch_groups$;
