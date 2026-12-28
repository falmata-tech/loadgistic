-- FEAT-NOT/TRK-001. A captured personal Tracking owner can receive their own Support push.
-- The exact outbox lease is inspected locally. All fixture writes roll back.
begin;
-- Retained personal and receiver grants must still receive support notifications.
-- Seed that pre-394 grant via the private, postgres-only historical implementation.
set local search_path=pg_catalog,public,extensions,pg_temp;
create function pg_temp.personal_push_denied(statement text) returns void language plpgsql as $$
begin
 begin execute statement;exception when raise_exception then
  if sqlerrm='FORBIDDEN' then return;end if;
  raise;
 end;
 raise exception 'PERSONAL_PUSH_EXPECTED_DENIAL';
end $$;
do $test$
declare
 driver uuid:=gen_random_uuid();provider uuid:=gen_random_uuid();shipper uuid:=gen_random_uuid();
 receiver uuid:=gen_random_uuid();support uuid:=gen_random_uuid();bare uuid:=gen_random_uuid();
 person uuid;vehicle uuid;job uuid;places text[];role_name text;
 installation uuid;binding uuid;auth_session uuid;conversation uuid;foreign_conversation uuid:=gen_random_uuid();
 event_id uuid;worker uuid:=gen_random_uuid();context jsonb;before_read jsonb;
begin
 foreach person in array array[driver,shipper,receiver,support,bare] loop
  insert into auth.users(id,email,email_confirmed_at) values(person,'personal-push-'||person||'@example.invalid',now());
  role_name:=case person when driver then 'DRIVER' when support then 'SUPPORT' when receiver then 'RECEIVER' else 'SHIPPER' end;
  update profiles set role=role_name::user_role,active=true,drives_truck=person=driver where id=person;
 end loop;
 insert into public.support_agent_profiles(user_id,active,available,max_open_conversations,can_manage_support,can_manage_brokerage)
 values(support,true,true,20,true,false);
 insert into public.provider_profiles(id,user_id,business_name,handle)
 values(provider,driver,'Personal push carrier fixture','personal-push-'||driver);
 perform public.accept_content_policy(driver,'2026-10-09');
 vehicle:=(public.create_provider_vehicle(driver,'{"make":"Local","model":"Push fixture","plate":"PUSH-342","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform public.update_fleet_driver_access(driver,jsonb_build_object('driver_user_id',driver,'vehicle_id',vehicle,
  'can_manage_capacity',true,'can_manage_tracking',true));
 select array_agg(id order by id) into places from (select id from place_catalog where latitude is not null order by id limit 2) city;
 insert into public.support_conversations(id,customer_user_id,assigned_agent_user_id,category,status,assigned_at)
 values(foreign_conversation,bare,support,'ACCOUNT','OPEN',clock_timestamp());

 foreach person in array array[shipper,receiver] loop
  job:=gen_random_uuid();installation:=gen_random_uuid();auth_session:=gen_random_uuid();conversation:=gen_random_uuid();
  insert into auth.sessions(id,user_id,created_at,updated_at) values(auth_session,person,now(),now());
  perform public.start_tracking_without_partner(driver,jsonb_build_object('id',job,'code','LGX-'||upper(left(job::text,8)),
   'vehicle_id',vehicle,'origin_place_ref',places[1],'destination_place_ref',places[2],'cargo_summary','Personal push shipment fixture',
   'expected_delivery_date',current_date+2,'tracking_mode','STATUS_ONLY'));
  perform loadgistic_tracking.attach_tracking_partner(driver,job,'personal-push-'||person||'@example.invalid',encode(gen_random_bytes(32),'hex'));
  if not public.register_native_push_workflow(installation,repeat('1',64),'ExpoPushToken[synthetic-personal-'||person||']',
   'en',person,auth_session,true) then raise exception 'PERSONAL_PUSH_REGISTER_DENIED';end if;
  select b.id into strict binding from public.native_push_bindings b where b.installation_id=installation and b.actor_user_id=person;
  if not public.native_push_binding_active(binding) then raise exception 'PERSONAL_PUSH_BINDING_INACTIVE';end if;
  perform pg_temp.personal_push_denied(format('select public.register_native_push_workflow(%L,%L,%L,%L,%L,%L,false)',
   gen_random_uuid(),repeat('1',64),'ExpoPushToken[synthetic-wrong-session-'||person||']','en',bare,auth_session));
  insert into public.support_conversations(id,customer_user_id,assigned_agent_user_id,category,status,assigned_at,personal_request)
  values(conversation,person,support,'ACCOUNT','OPEN',clock_timestamp(),true);
  insert into public.support_messages(conversation_id,sender_user_id,body) values
   (conversation,support,'Private original message'),(foreign_conversation,support,'Private foreign message');
  select id into strict event_id from public.native_push_outbox o where o.binding_id=binding and o.source_id=conversation and o.event='MESSAGE';
  if exists(select 1 from public.native_push_outbox o where o.binding_id=binding and o.source_id=foreign_conversation) then
   raise exception 'PERSONAL_UNRELATED_SUPPORT_PUSH';end if;
  before_read:=public.chat_read_state('SUPPORT',conversation,person);
  update public.native_push_outbox o set state='SENDING',lease_id=worker,leased_until=now()+interval '2 minutes' where o.id=event_id;
  context:=public.native_push_delivery_context(event_id,worker);
  if context is null or context->>'kind'<>'SUPPORT' or context->>'sourceId'<>conversation::text
   or context::text~'Private original message|@example.invalid'
   or before_read is distinct from public.chat_read_state('SUPPORT',conversation,person)
   then raise exception 'PERSONAL_PUSH_RECIPIENT_OR_PRIVACY';end if;
  update auth.sessions set not_after=now()-interval '1 minute' where id=auth_session;
  if public.native_push_binding_active(binding) then raise exception 'PERSONAL_EXPIRED_SESSION_ACTIVE';end if;
  update auth.sessions set not_after=null where id=auth_session;
  update public.shipment_party_grants g set revoked_at=clock_timestamp() where g.shipment_id=job and g.party_role='SHIPPER';
  if public.native_push_binding_active(binding) then raise exception 'PERSONAL_REVOKED_BINDING_ACTIVE';end if;
  context:=public.native_push_delivery_context(event_id,worker);
  if context is not null
   or (select state from public.native_push_outbox o where o.id=event_id)<>'CANCELLED'
   then raise exception 'PERSONAL_REVOKED_TRACKING_DELIVERY';end if;
 end loop;
 if has_function_privilege('service_role','public.native_push_personal_tracking_owner(uuid)','EXECUTE')
  or has_function_privilege('authenticated','public.native_push_personal_tracking_owner(uuid)','EXECUTE')
  then raise exception 'PERSONAL_PUSH_PRIVATE_AUTHORITY_EXPOSED';end if;
 raise notice 'PASS personal Shipper and Receiver exact ownership, Support send eligibility, recipient privacy and revocation';
end $test$;
rollback;
