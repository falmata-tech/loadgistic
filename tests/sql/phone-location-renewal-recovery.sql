-- FEAT-SEC-001 / FEAT-GPS-001. Synthetic, rollback-only phone lifecycle proof.
-- No hosted project, real handset, location report, recipient notification or
-- ordinary/example marketplace record is changed by this suite.
begin;
set local statement_timeout='45s';
do $phone_history345$
declare actor uuid:=gen_random_uuid();foreign_actor uuid:=gen_random_uuid();customer uuid:=gen_random_uuid();
 provider uuid:=gen_random_uuid();foreign_provider uuid:=gen_random_uuid();vehicle uuid;foreign_vehicle uuid;
 phone uuid:=gen_random_uuid();second_phone uuid:=gen_random_uuid();shipment uuid:=gen_random_uuid();
 session1 uuid:=gen_random_uuid();session2 uuid:=gen_random_uuid();session3 uuid:=gen_random_uuid();session4 uuid:=gen_random_uuid();foreign_session uuid:=gen_random_uuid();
 secret text:=encode(gen_random_bytes(32),'hex');other_secret text:=encode(gen_random_bytes(32),'hex');
 capability1 text:=encode(gen_random_bytes(32),'hex');capability2 text:=encode(gen_random_bytes(32),'hex');
 first_binding jsonb;renewed jsonb;recovered jsonb;other_binding jsonb;current_binding jsonb;
 cities text[];old_history jsonb;stamp timestamptz;ties uuid[]:=array[gen_random_uuid(),gen_random_uuid()];
begin
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 values(actor,actor||'@example.invalid',clock_timestamp(),'{}','{}'),
 (foreign_actor,foreign_actor||'@example.invalid',clock_timestamp(),'{}','{}'),
 (customer,customer||'@example.invalid',clock_timestamp(),'{}','{}');
 update profiles set role='DRIVER',active=true,drives_truck=true,full_name='Synthetic phone renewal owner'where id=actor;
 update profiles set role='DRIVER',active=true,drives_truck=true,full_name='Synthetic foreign phone owner'where id=foreign_actor;
 update profiles set role='SHIPPER',active=true,full_name='Synthetic registered shipment owner'where id=customer;
 perform public.business_workspace_create(customer,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(customer::text,12)));
 insert into provider_profiles(id,user_id,business_name,handle)values
 (provider,actor,'Phone renewal fixture','phone-renewal-'||actor),
 (foreign_provider,foreign_actor,'Foreign phone renewal fixture','phone-foreign-'||foreign_actor);
 perform accept_content_policy(actor,'2026-10-09');perform accept_content_policy(foreign_actor,'2026-10-09');
 vehicle:=(create_provider_vehicle(actor,'{"make":"Phone renewal","model":"Box","plate":"PHONE345-ONE","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 foreign_vehicle:=(create_provider_vehicle(foreign_actor,'{"make":"Foreign renewal","model":"Box","plate":"PHONE345-TWO","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
 perform update_fleet_driver_access(actor,jsonb_build_object('driver_user_id',actor,'vehicle_id',vehicle,'can_manage_capacity',true,'can_manage_tracking',true));
 insert into auth.sessions(id,user_id,created_at,updated_at)values
 (session1,actor,clock_timestamp(),clock_timestamp()),(session2,actor,clock_timestamp(),clock_timestamp()),
 (session3,actor,clock_timestamp(),clock_timestamp()),(session4,actor,clock_timestamp(),clock_timestamp()),
 (foreign_session,foreign_actor,clock_timestamp(),clock_timestamp());
 select array_agg(id order by id)into cities from(select id from place_catalog order by id limit 3)p;
 perform create_provider_tracking_with_recipients(actor,jsonb_build_object('id',shipment,'code','LGX-'||upper(substr(replace(shipment::text,'-',''),1,8)),
  'vehicle_id',vehicle,'origin_place_ref',cities[1],'passing_place_ref',cities[2],'destination_place_ref',cities[3],
  'cargo_summary','Synthetic phone lifecycle proof','customer_email',customer||'@example.invalid','customer_email_digest',encode(gen_random_bytes(32),'hex'),
  'tracking_mode','LOCATION_AND_STATUS','expected_delivery_date',(current_date+2)::text,'tracking_code_hash',encode(gen_random_bytes(32),'hex'),'review_code_hash',encode(gen_random_bytes(32),'hex')));

 first_binding:=register_phone_location_installation(actor,phone,secret,vehicle,false,session1);
 perform issue_registered_tracking_device_lease(actor,shipment,phone,secret,capability1,10);
 -- A valid same-phone Auth-session rotation replaces the old authority.
 renewed:=register_phone_location_installation(actor,phone,secret,vehicle,false,session2);
 if renewed->>'bindingId'=first_binding->>'bindingId'or renewed->>'revision'=first_binding->>'revision'
  or phone_location_binding_is_current((first_binding->>'bindingId')::uuid)
  or not exists(select 1 from phone_location_bindings where id=(first_binding->>'bindingId')::uuid and revocation_reason='SUPERSEDED')
  or exists(select 1 from tracking_device_leases where token_digest=capability1 and revoked_at is null)
 then raise exception 'PHONE345_SESSION_ROTATION_DID_NOT_FENCE_OLD_AUTHORITY';end if;
 perform release_phone_location_installation(phone,secret,(renewed->>'bindingId')::uuid,(renewed->>'revision')::uuid);
 select jsonb_agg(to_jsonb(b)order by b.id)into old_history from phone_location_bindings b where b.installation_id=phone;
 -- Before345 this ordinary path fails because an older same-phone row was SUPERSEDED.
 begin recovered:=register_phone_location_installation(actor,phone,secret,vehicle,false,session3);
 exception when raise_exception then
  if sqlerrm='PHONE_LOCATION_SUPERSEDED'then raise exception 'PHONE345_RELEASED_SAME_PHONE_RECOVERY_MISSING';else raise;end if;
 end;
 if not phone_location_binding_is_current((recovered->>'bindingId')::uuid)
  or (select jsonb_agg(to_jsonb(b)order by b.id)from phone_location_bindings b where b.installation_id=phone and b.id<>(recovered->>'bindingId')::uuid)is distinct from old_history
  or exists(select 1 from tracking_device_leases where token_digest=capability1 and revoked_at is null)
 then raise exception 'PHONE345_RECOVERY_REWROTE_HISTORY_OR_REACTIVATED_OLD_LEASE';end if;
 begin perform report_tracking_device_location(capability1,'{}');raise exception 'PHONE345_OLD_CAPABILITY_REUSED';
 exception when raise_exception then if sqlerrm<>'TRACKING_DEVICE_UNAVAILABLE'then raise;end if;end;

 -- The latest same-phone LOGOUT is also a genuine relinquishment, not takeover.
 perform issue_registered_tracking_device_lease(actor,shipment,phone,secret,capability2,10);
 perform revoke_phone_location_auth_session(actor,session3);
 current_binding:=register_phone_location_installation(actor,phone,secret,vehicle,false,session4);
 if not phone_location_binding_is_current((current_binding->>'bindingId')::uuid)
  or exists(select 1 from tracking_device_leases where token_digest=capability2 and revoked_at is null)
 then raise exception 'PHONE345_LOGOUT_RECOVERY_OR_EXACT_LEASE_FENCE_FAILED';end if;

 -- Another genuinely current handset is never displaced by automatic registration.
 begin perform register_phone_location_installation(actor,second_phone,other_secret,vehicle,false,session4);raise exception 'PHONE345_CURRENT_OTHER_PHONE_REPLACED';
 exception when raise_exception then if sqlerrm<>'PHONE_LOCATION_IN_USE'then raise;end if;end;
 other_binding:=register_phone_location_installation(actor,second_phone,other_secret,vehicle,true,session4);
 begin perform register_phone_location_installation(actor,phone,secret,vehicle,false,session4);raise exception 'PHONE345_GENUINELY_SUPERSEDED_PHONE_RECLAIMED';
 exception when raise_exception then if sqlerrm<>'PHONE_LOCATION_SUPERSEDED'then raise;end if;end;
 perform release_phone_location_installation(second_phone,other_secret,(other_binding->>'bindingId')::uuid,(other_binding->>'revision')::uuid);
 begin perform register_phone_location_installation(actor,phone,secret,vehicle,false,session4);raise exception 'PHONE345_OLD_PHONE_RECLAIMED_AFTER_OTHER_RELEASE';
 exception when raise_exception then if sqlerrm<>'PHONE_LOCATION_SUPERSEDED'then raise;end if;end;
 current_binding:=register_phone_location_installation(actor,phone,secret,vehicle,true,session4);
 if not phone_location_binding_is_current((current_binding->>'bindingId')::uuid)then raise exception 'PHONE345_EXPLICIT_TAKEOVER_NOT_AVAILABLE';end if;

 -- Explicit takeover still cannot bypass secret, Auth-session or assignment checks.
 begin perform register_phone_location_installation(actor,phone,other_secret,vehicle,true,session4);raise exception 'PHONE345_WRONG_SECRET_RECOVERED';
 exception when raise_exception then if sqlerrm<>'PHONE_LOCATION_UNAVAILABLE'then raise;end if;end;
 begin perform register_phone_location_installation(actor,phone,secret,vehicle,true,foreign_session);raise exception 'PHONE345_FOREIGN_AUTH_SESSION_RECOVERED';
 exception when raise_exception then if sqlerrm<>'PHONE_LOCATION_UNAVAILABLE'then raise;end if;end;
 begin perform register_phone_location_installation(foreign_actor,second_phone,other_secret,vehicle,true,foreign_session);raise exception 'PHONE345_FOREIGN_ASSIGNMENT_RECOVERED';
 exception when raise_exception then if sqlerrm<>'NOT_FOUND'then raise;end if;end;
 if not phone_location_binding_is_current((current_binding->>'bindingId')::uuid)then raise exception 'PHONE345_DENIED_ATTEMPTS_CHANGED_CURRENT_PHONE';end if;
 perform release_phone_location_installation(phone,secret,(current_binding->>'bindingId')::uuid,(current_binding->>'revision')::uuid);

 -- Construct only owned local revoked fixture rows to prove timestamp ambiguity
 -- and each tuple correlation; no UUID ordering may break an equal-time tie.
 stamp:=clock_timestamp();
 insert into phone_location_bindings(id,installation_id,actor_user_id,vehicle_id,auth_session_id,created_at,expires_at,revoked_at,revocation_reason)
 values(ties[1],phone,actor,vehicle,session4,stamp,stamp+interval '1 day',stamp,'SUPERSEDED'),
 (ties[2],phone,actor,vehicle,session4,stamp,stamp+interval '1 day',stamp,'RELEASED');
 begin perform register_phone_location_installation(actor,phone,secret,vehicle,false,session4);raise exception 'PHONE345_EQUAL_TIMESTAMP_TIE_OPENED_FENCE';
 exception when raise_exception then if sqlerrm<>'PHONE_LOCATION_SUPERSEDED'then raise;end if;end;
 insert into phone_location_bindings(installation_id,actor_user_id,vehicle_id,auth_session_id,created_at,expires_at,revoked_at,revocation_reason)
 values(second_phone,actor,vehicle,session4,stamp+interval '1 microsecond',stamp+interval '1 day',stamp,'RELEASED');
 begin perform register_phone_location_installation(actor,phone,secret,vehicle,false,session4);raise exception 'PHONE345_OTHER_INSTALLATION_HISTORY_BYPASSED';
 exception when raise_exception then if sqlerrm<>'PHONE_LOCATION_SUPERSEDED'then raise;end if;end;
 insert into phone_location_bindings(installation_id,actor_user_id,vehicle_id,auth_session_id,created_at,expires_at,revoked_at,revocation_reason)
 values(phone,foreign_actor,vehicle,foreign_session,stamp+interval '1 microsecond',stamp+interval '1 day',stamp,'RELEASED');
 begin perform register_phone_location_installation(actor,phone,secret,vehicle,false,session4);raise exception 'PHONE345_OTHER_ACTOR_HISTORY_BYPASSED';
 exception when raise_exception then if sqlerrm<>'PHONE_LOCATION_SUPERSEDED'then raise;end if;end;
 insert into phone_location_bindings(installation_id,actor_user_id,vehicle_id,auth_session_id,created_at,expires_at,revoked_at,revocation_reason)
 values(phone,actor,foreign_vehicle,session4,stamp+interval '1 microsecond',stamp+interval '1 day',stamp,'RELEASED');
 begin perform register_phone_location_installation(actor,phone,secret,vehicle,false,session4);raise exception 'PHONE345_OTHER_VEHICLE_HISTORY_BYPASSED';
 exception when raise_exception then if sqlerrm<>'PHONE_LOCATION_SUPERSEDED'then raise;end if;end;
 current_binding:=register_phone_location_installation(actor,phone,secret,vehicle,true,session4);
 if not phone_location_binding_is_current((current_binding->>'bindingId')::uuid)
  or (select count(*)from phone_location_bindings where vehicle_id=vehicle and revoked_at is null)<>1
 then raise exception 'PHONE345_CONFIRMED_RECOVERY_DID_NOT_RETAIN_SINGLE_CURRENT_PHONE';end if;
 raise notice 'PASS phone345: same-phone session rotation/release/logout recovery, immutable history, exact lease/revision fences, genuine supersession, explicit takeover, wrong secret/auth/assignment, strict ties and complete tuple correlation';
end $phone_history345$;
rollback;
