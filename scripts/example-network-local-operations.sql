-- Local exercise of customer and transporter entry points. Never run on hosted accounts.
create temporary table example_workspaces (kind text primary key, actor uuid, workspace uuid) on commit drop;
create temporary table example_assets (key text primary key, value jsonb) on commit drop;
insert into example_assets select key,value from jsonb_each(current_setting('loadgistic.example_assets')::jsonb);

do $workspaces$
declare k text; actor uuid; workspace uuid; reviewer uuid; fixture_handle text; verification uuid;
begin
  select id into strict reviewer from auth.users where raw_app_meta_data->>'fixture_source'='loadgistic'
    and raw_user_meta_data->>'fixture_key'='user-admin' and email='admin@loadgistic.local' and deleted_at is null;
  foreach k in array array['broker','enterprise'] loop
    select id into strict actor from auth.users where email='network-'||k||'@loadgistic.local' and deleted_at is null
      and raw_app_meta_data->>'fixture_source'='loadgistic' and raw_app_meta_data->>'local_example_role'=k;
    update public.profiles set role='SHIPPER',active=true,first_name='Network',last_name=initcap(k)
      where id=actor and (role::text='SHIPPER' or not active) and (not active or first_name is null or role::text<>'SHIPPER');
    perform public.accept_content_policy(actor,'2026-10-09');
    fixture_handle:='example-network-'||k;
    select w.id into workspace from public.business_workspaces w where w.handle=fixture_handle;
    if workspace is null then
      workspace:=(public.business_workspace_create(actor,jsonb_build_object('name',case k when 'broker' then 'Corridor Freight Brokerage' else 'Regional Distribution Team' end,
        'kind',case k when 'broker' then 'BROKER' else 'SHIPPER' end,'handle',fixture_handle))->>'id')::uuid;
    end if;
    if not exists(select 1 from public.business_workspace_members m where m.workspace_id=workspace and m.user_id=actor and m.active and m.role='OWNER') or exists(
      select 1 from public.business_workspace_members m where m.workspace_id=workspace and m.active and m.user_id<>actor)
      then raise exception 'LOCAL_EXAMPLE_WORKSPACE_MISMATCH %',k;end if;
    if k='broker' and not public.business_network_licence_current(workspace) then
      verification:=public.submit_managed_verification(actor,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
        'verification_type','BUSINESS_LICENSE','document_name','Fictional brokerage licence for local demonstration',
        'storage_path',(select value->>'reference' from example_assets where key='licence'),'original_name','Example-licence.jpg','mime_type','image/jpeg','expires_on',current_date+365));
      perform public.review_managed_verification(reviewer,verification,'APPROVED','Synthetic local brokerage evidence for the example network.');
    end if;
    if not exists(select 1 from public.business_workspace_selections s where s.actor_user_id=actor and s.workspace_id=workspace) then
      perform public.business_workspace_select(actor,workspace);
    end if;
    perform public.seed_example_user_username(actor);
    insert into example_workspaces values(k,actor,workspace);
  end loop;
end $workspaces$;

do $operations$
declare e jsonb; ids jsonb; v public.vehicles; c public.capacities; manager uuid; driver uuid; viewer record; relation jsonb;
  assignment uuid; trip jsonb; item record; route uuid; asset jsonb; saved_photo uuid;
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

  for item in select 0 as position where (e->>'currentPhoto')::boolean union all
    select ord::integer from jsonb_array_elements(e->'plans') with ordinality x(value,ord) where (value->>'photo')::boolean loop
    route:=(case when item.position=0 then trip->>'current_id' else trip->'legs'->(item.position-1)->>'route_id' end)::uuid;
    select value into strict asset from example_assets where key=(e->>'vehicle')||'/'||item.position;
    select id into saved_photo from public.cargo_space_photos where storage_path=asset->>'reference' and vehicle_id=v.id and uploaded_by=driver and state='ACTIVE' and route_id=route;
    if saved_photo is null then
      if exists(select 1 from public.cargo_space_photos where vehicle_id=v.id and route_id=route and state='ACTIVE')
        then raise exception 'EXAMPLE_ROUTE_PHOTO_CHANGED';end if;
      saved_photo:=public.cargo_photo_reserve_route(driver,v.id,asset->>'reference','UPLOAD',null,(asset->>'size')::int,route);
      perform public.cargo_photo_activate(driver,saved_photo);
    end if;
  end loop;

  for history_kind in select value from jsonb_array_elements_text(e->'history') loop
    reference_key:='Example '||v.platform_number||' '||history_kind;
    select id into session_id from public.tracking_sessions where workspace_id=viewer.workspace and broker_reference in(reference_key,replace(reference_key,'LG-VEH-','LG-TRK-')) and created_by=viewer.actor;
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
    end if;
  end loop;
 end loop;
end $operations$;
