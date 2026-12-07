-- FEAT-SUP-001. Fresh local identities and records, with all writes rolled back.
begin;
set local search_path=public,extensions,pg_temp;
create function pg_temp.expect_unavailable(statement text,expected text) returns void language plpgsql as $$
begin
  begin execute statement;
  exception when others then if sqlerrm=expected then return; end if; raise; end;
  raise exception 'Expected %',expected;
end;
$$;
do $test$
declare
  broker uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); provider_actor uuid:=gen_random_uuid();
  support_actor uuid:=gen_random_uuid(); admin_actor uuid:=gen_random_uuid(); actor uuid;
  workspace uuid; other_workspace uuid; provider uuid:=gen_random_uuid(); vehicle uuid; shipment uuid:=gen_random_uuid();
  session_id uuid; conversation_id uuid; provider_conversation uuid; session_reference text; result jsonb; original_count int;
  personal_shipment uuid:=gen_random_uuid(); personal_session uuid:=gen_random_uuid(); personal_conversation uuid;
  places text[];
begin
  foreach actor in array array[broker,outsider,provider_actor,support_actor,admin_actor] loop
    insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(actor,'support-context-'||actor||'@example.test',now(),now());
  end loop;
  update profiles set active=true,role='SHIPPER' where id in(broker,outsider);
  update profiles set active=true,role='DRIVER',drives_truck=true where id=provider_actor;
  update profiles set active=true,role='SUPPORT' where id=support_actor;
  update profiles set active=true,role='ADMIN' where id=admin_actor;
  insert into support_agent_profiles(user_id,active,available,max_open_conversations,can_manage_support,can_manage_operations)
  values(support_actor,true,true,20,true,false);
  workspace:=(business_workspace_create(broker,jsonb_build_object('name','Synthetic support broker','handle','support-context-'||left(broker::text,12),'kind','SHIPPER'))->>'id')::uuid;
  perform accept_content_policy(broker,'2026-10-09');
  select array_agg(id order by id) into places from(select id from place_catalog where latitude is not null and longitude is not null order by id limit 2)cities;
  result:=create_tracking_session(broker,jsonb_build_object('workspaceId',workspace,
    'route',jsonb_build_array(jsonb_build_object('placeRef',places[1]),jsonb_build_object('placeRef',places[2])),
    'cargoDescription','Synthetic cargo must not appear in Support context','deliveryDate',current_date+1));
  session_id:=(result->>'id')::uuid;
  session_reference:=result->>'reference';
  if support_tracking_preview(broker,session_id,null) is distinct from jsonb_build_object('reference',session_reference,'status','PENDING_PROVIDER')
    or support_tracking_preview(outsider,session_id,null) is not null then raise exception 'TRACKING_PREVIEW_SCOPE';end if;
  select count(*) into original_count from support_conversations where customer_user_id in(broker,outsider);
  perform pg_temp.expect_unavailable(format('select create_managed_tracking_support_conversation(%L,%L::jsonb,%L,null)',outsider,'{"category":"LOAD_TRACKING","body":"Forged request"}',session_id),'NOT_FOUND');
  if original_count<>(select count(*) from support_conversations where customer_user_id in(broker,outsider)) then raise exception 'FORGED_REQUEST_WROTE_CHAT'; end if;
  other_workspace:=(business_workspace_create(broker,jsonb_build_object('name','Other synthetic workspace','handle','support-context-other-'||left(broker::text,12),'kind','SHIPPER'))->>'id')::uuid;
  if not tracking229_can_read(broker,(select s from tracking_sessions s where s.id=session_id))
    or support_tracking_preview(broker,session_id,null) is not null then raise exception 'WORKSPACE_SELECTION_DID_NOT_SCOPE_CONTEXT'; end if;
  perform pg_temp.expect_unavailable(format('select create_managed_tracking_support_conversation(%L,%L::jsonb,%L,null)',broker,'{"category":"LOAD_TRACKING","body":"Other workspace context"}',session_id),'NOT_FOUND');
  perform business_workspace_select(broker,workspace);
  insert into business_workspace_members(workspace_id,user_id,role,can_view_capacity,can_view_tracking)
  values(workspace,outsider,'STAFF',true,false);
  perform business_workspace_select(outsider,workspace);
  if support_tracking_preview(outsider,session_id,null) is not null then raise exception 'CAPACITY_AUTHORITY_LEAKED_TRACKING_CONTEXT';end if;

  conversation_id:=create_managed_tracking_support_conversation(broker,'{"category":"ACCOUNT","body":"Help with this synthetic shipment."}',session_id,null);
  if (select category from support_conversations where id=conversation_id) is distinct from 'LOAD_TRACKING' then raise exception 'TRACKING_TOPIC_NOT_BOUND';end if;
  perform pg_temp.expect_unavailable(format('select managed_support_thread(%L,%L,null,50)',outsider,conversation_id),'NOT_FOUND');
  update support_conversations set assigned_agent_user_id=support_actor,status='OPEN' where id=conversation_id;
  result:=managed_support_thread(support_actor,conversation_id,null,50)->'trackingContext';
  if result is distinct from jsonb_build_object('reference',session_reference,'status','PENDING_PROVIDER') then raise exception 'SUPPORT_TRACKING_CONTEXT_OVEREXPOSED'; end if;

  insert into provider_profiles(id,user_id,business_name,handle) values(provider,provider_actor,'Synthetic support provider','support-context-'||left(provider_actor::text,12));
  vehicle:=(create_provider_vehicle(provider_actor,'{"make":"Synthetic","model":"Support vehicle","plate":"SUPPORT-328","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
  perform update_fleet_driver_access(provider_actor,jsonb_build_object('driver_user_id',provider_actor,'vehicle_id',vehicle,'can_manage_capacity',true,'can_manage_tracking',true));
  insert into provider_shipments(id,code,provider_profile_id,assigned_vehicle_id,assigned_driver_user_id,origin,origin_place_ref,origin_lat,origin_lng,
    destination,destination_place_ref,destination_lat,destination_lng,cargo_summary,shipper_email,receiver_email,operational_status,created_by,review_code_hash)
  select shipment,'LGX-'||upper(substr(md5(shipment::text),1,8)),provider,vehicle,provider_actor,
    o.name,o.id,o.latitude,o.longitude,d.name,d.id,d.latitude,d.longitude,
    'Synthetic data stays out of Support','shipper@example.test','receiver@example.test','CREATED',provider_actor,md5(shipment::text)||md5(shipment::text)
  from place_catalog o,place_catalog d where o.id=places[1] and d.id=places[2];
  update tracking_sessions set shipment_id=shipment,state='CONNECTED' where id=session_id;
  result:=managed_support_thread(support_actor,conversation_id,null,50)->'trackingContext';
  if result is distinct from jsonb_build_object('reference',session_reference,'status','CREATED') then raise exception 'SUPPORT_ONLY_RECEIVED_OPERATIONS_LINK'; end if;
  if support_tracking_preview(provider_actor,null,shipment)->>'status' is distinct from 'CREATED' then raise exception 'ASSIGNED_DRIVER_PREVIEW_UNAVAILABLE';end if;
  if support_tracking_preview(provider_actor,session_id,null) is distinct from jsonb_build_object('reference',session_reference,'status','CREATED')
    then raise exception 'BROKER_SESSION_UNAVAILABLE_TO_ASSIGNED_PROVIDER';end if;
  perform accept_content_policy(provider_actor,'2026-10-09');
  provider_conversation:=create_managed_tracking_support_conversation(provider_actor,'{"category":"LOAD_TRACKING","body":"Assigned provider continuity question."}',session_id,null);
  if not exists(select 1 from support_conversations c join support_case_contexts context on context.conversation_id=c.id
     where c.id=provider_conversation and c.customer_user_id=provider_actor and c.member_workspace_id is null and context.tracking_session_id=session_id)
    or (managed_support_thread(provider_actor,provider_conversation,null,50)->'trackingContext'->>'reference') is distinct from session_reference
    then raise exception 'ASSIGNED_PROVIDER_CASE_WRONGLY_SCOPED';end if;
  perform pg_temp.expect_unavailable(format('select support_tracking_preview(%L,%L,null)',support_actor,session_id),'FORBIDDEN');
  update support_agent_profiles set can_manage_operations=true where user_id=support_actor;
  result:=managed_support_thread(support_actor,conversation_id,null,50)->'trackingContext';
  if result->>'operationsShipmentId' is distinct from shipment::text then raise exception 'OPERATIONS_LINK_MISSING'; end if;
  if (managed_support_thread(broker,conversation_id,null,50)->'trackingContext')?'operationsShipmentId' then raise exception 'CUSTOMER_RECEIVED_OPERATIONS_LINK';end if;

  perform pg_temp.expect_unavailable(format('select close_managed_support_with_resolution(%L,%L,%L)',outsider,conversation_id,'Forged resolution'),'NOT_FOUND');
  perform pg_temp.expect_unavailable(format('select close_managed_support_with_resolution(%L,%L,%L)',support_actor,conversation_id,' '),'INVALID_SUPPORT_RESOLUTION');
  if (select status from support_conversations where id=conversation_id) is distinct from 'OPEN' then raise exception 'EMPTY_RESOLUTION_CLOSED_CASE';end if;
  perform close_managed_support_with_resolution(support_actor,conversation_id,'Driver update confirmed. Refresh Tracking for the latest status.');
  result:=managed_support_thread(broker,conversation_id,null,50);
  if result->>'status' is distinct from 'CLOSED' or result->'closeResult'->>'endedBy' is distinct from 'TEAM'
    or result->'closeResult'->>'resolution' is distinct from 'Driver update confirmed. Refresh Tracking for the latest status.' then raise exception 'CUSTOMER_CLOSURE_RESULT_MISSING';end if;
  update support_agent_profiles set can_manage_support=false where user_id=support_actor;
  perform pg_temp.expect_unavailable(format('select managed_support_thread(%L,%L,null,50)',support_actor,conversation_id),'NOT_FOUND');
  if (managed_support_thread(admin_actor,conversation_id,null,50)->'trackingContext'->>'operationsShipmentId') is distinct from shipment::text then raise exception 'ADMIN_OPERATIONS_SHORTCUT_MISSING';end if;
  insert into provider_shipments(id,code,provider_profile_id,assigned_vehicle_id,assigned_driver_user_id,origin,origin_place_ref,origin_lat,origin_lng,
    destination,destination_place_ref,destination_lat,destination_lng,cargo_summary,shipper_email,receiver_email,operational_status,created_by,review_code_hash)
  select personal_shipment,'LGX-'||upper(substr(md5(personal_shipment::text),1,8)),provider_profile_id,assigned_vehicle_id,assigned_driver_user_id,origin,origin_place_ref,origin_lat,origin_lng,
    destination,destination_place_ref,destination_lat,destination_lng,'Synthetic owned personal shipment','support-context-'||broker||'@example.test',receiver_email,
    operational_status,created_by,md5(personal_shipment::text)||md5(personal_shipment::text) from provider_shipments where id=shipment;
  insert into provider_tracking_recipients(shipment_id,recipient_role,recipient_email,recipient_email_digest,created_by)
  values(personal_shipment,'OWNER','support-context-'||broker||'@example.test',md5(personal_shipment::text)||md5(personal_shipment::text),provider_actor);
  insert into tracking_sessions(id,state,owner_user_id,origin_kind,shipment_id,route,cargo_summary,delivery_date)
  select personal_session,'CONNECTED',broker,'AUTHORIZED_SHIPMENT',personal_shipment,route,'Synthetic owned personal shipment',delivery_date
  from tracking_sessions where id=session_id;
  if not exists(select 1 from business_workspace_selections where actor_user_id=broker and workspace_id=workspace)
    or support_tracking_preview(broker,personal_session,null)->>'status' is distinct from 'CREATED' then raise exception 'PERSONAL_TRACKING_UNAVAILABLE_WITH_SELECTED_WORKSPACE';end if;
  update tracking_sessions set workspace_id=other_workspace where id=personal_session;
  if support_tracking_preview(broker,personal_session,null)->>'status' is distinct from 'CREATED' then raise exception 'PERSONAL_TRACKING_UNAVAILABLE_IN_ANOTHER_WORKSPACE';end if;
  personal_conversation:=create_managed_tracking_support_conversation(broker,'{"category":"LOAD_TRACKING","body":"Personal shipment question."}',personal_session,null);
  if not exists(select 1 from support_conversations where id=personal_conversation and member_workspace_id is null and personal_request)
    then raise exception 'PERSONAL_CASE_WRONGLY_SHARED_WITH_WORKSPACE';end if;
  perform close_managed_support_conversation(broker,personal_conversation);
  if managed_support_thread(broker,personal_conversation,null,50)->'closeResult'->>'endedBy' is distinct from 'MEMBER' then raise exception 'PERSONAL_CUSTOMER_CLOSURE_NOT_RETAINED';end if;
  if has_table_privilege('authenticated','public.support_case_contexts','select')
    or has_function_privilege('authenticated','public.managed_support_thread(uuid,uuid,uuid,integer)','execute')
    or has_function_privilege('anon','public.support_tracking_preview(uuid,uuid,uuid)','execute')
    or has_function_privilege('authenticated','public.create_managed_tracking_support_conversation(uuid,jsonb,uuid,uuid)','execute')
    or has_function_privilege('authenticated','public.close_managed_support_with_resolution(uuid,uuid,text)','execute')
    then raise exception 'SUPPORT_CONTEXT_BROWSER_GRANT';end if;
  raise notice 'PASS: scoped Tracking preview including owned sessions and assigned providers, forged attach/close denied, linked status, independent Operations permission, closed outcome, browser RPC denial.';
end;
$test$;
rollback;
