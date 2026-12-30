begin;
-- Retained pre229 viewer history only. The live ADD_VIEWER command is denied.
create function pg_temp.seed_legacy_tracking_viewer(target_shipment_id uuid,target_email text,target_digest text,target_name text)returns uuid language plpgsql as $$
declare actual_owner uuid;viewer uuid;
begin
 select r.id into strict actual_owner from public.provider_tracking_recipients r where r.shipment_id=target_shipment_id and r.recipient_role='OWNER'and r.revoked_at is null;
 insert into public.provider_tracking_recipients(shipment_id,recipient_role,recipient_email,recipient_email_digest,display_name,shared_by_recipient_id)
 values(target_shipment_id,'TRACKING_PARTY',target_email,target_digest,target_name,actual_owner)returning id into viewer;
 insert into public.tracking_sharing_controls(shipment_id,owner_recipient_id,revision)values(target_shipment_id,actual_owner,1)
 on conflict(shipment_id)do update set revision=public.tracking_sharing_controls.revision+1;
 return viewer;
end$$;
--229 fixture: real confirmed synthetic customer accounts; no product auto-registration.
do $registered229$
declare fixture_email text;fixture_id uuid;
begin
 foreach fixture_email in array array['handover-owner@example.invalid']loop
  if exists(select 1 from auth.users u where lower(trim(u.email))=fixture_email)then raise exception 'REGISTERED_TRACKING_FIXTURE_COLLISION';end if;
  fixture_id:=gen_random_uuid();
  insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
  values(fixture_id,fixture_email,clock_timestamp(),'{}','{"fixture_key":"sql229-registered-customer"}');
  update public.profiles set role='SHIPPER',active=true,full_name='Synthetic registered customer'where id=fixture_id;
  perform public.business_workspace_create(fixture_id,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(fixture_id::text,12)));
 end loop;
end $registered229$;
do $test$
<<fixture>>
declare owner_id uuid;driver_id uuid:=gen_random_uuid();other_driver uuid;org_id uuid;truck_id uuid;shipment_id uuid;admin_id uuid;
 route_points jsonb;command jsonb;proof jsonb;data jsonb;appeal_id uuid;recipient_id uuid;before_count integer;mode_value text;
 digest_owner text:=repeat('a',64);digest_viewer text:=repeat('b',64);
begin
 select m.user_id,m.organization_id into strict owner_id,org_id
 from organization_members m join profiles p on p.id=m.user_id and p.active and p.role='TRANSPORTER'
 join lateral provider_capacity_actor_scope(m.user_id) a on a.workspace_access
 where m.membership_role='OWNER' limit 1;
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 values(driver_id,'tracking-handover-'||driver_id||'@loadgistic.local',clock_timestamp(),'{"fixture_source":"loadgistic"}','{}');
 perform fleet_accept_invitation(driver_id,fleet_invite_driver(owner_id,jsonb_build_object('email','tracking-handover-'||driver_id||'@loadgistic.local','name','Synthetic handover driver','phone','+251900000001')));
 perform accept_content_policy(driver_id,'2026-10-09');
 select id into strict other_driver from profiles where role='DRIVER' and active and id<>driver_id limit 1;
 select id into strict admin_id from profiles where role='ADMIN' and active limit 1;
 data:=create_provider_vehicle(owner_id,'{"make":"Handover audit","model":"Test","plate":"AUDIT-TRACKING-HANDOVER","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}');truck_id:=(data->>'id')::uuid;
 perform update_fleet_driver_access(owner_id,jsonb_build_object('driver_user_id',driver_id,'vehicle_id',truck_id,'can_manage_capacity',true,'can_manage_tracking',true));
 select current_route_points_json into strict route_points from capacities where availability_geometry='ROUTE' and jsonb_array_length(current_route_points_json)>=2 limit 1;
 command:=jsonb_build_object('vehicle_id',truck_id,'origin_place_ref',route_points->0->>'place_ref','destination_place_ref',route_points->1->>'place_ref','passing_place_ref',(select id from place_catalog where id not in(route_points->0->>'place_ref',route_points->1->>'place_ref') order by id limit 1),'cargo_summary','Synthetic handover regression',
 'customer_email','handover-owner@example.invalid','customer_email_digest',digest_owner,'additional_recipients','[]'::jsonb,
 'expected_delivery_date',(current_date+2)::text,'tracking_mode','LOCATION_AND_STATUS','tracking_code_hash',encode(gen_random_bytes(32),'hex'),'review_code_hash',encode(gen_random_bytes(32),'hex'));
 proof:='{"path":"supabase://shipment-proof/synthetic-handover.jpg","original_name":"proof.jpg","mime_type":"image/jpeg"}';
 foreach mode_value in array array['OWNER','STAFF','RELEASED','DISMISSED'] loop
  shipment_id:=gen_random_uuid();perform create_provider_tracking_with_recipients(owner_id,command||jsonb_build_object('tracking_code_hash',encode(gen_random_bytes(32),'hex'),'review_code_hash',encode(gen_random_bytes(32),'hex'),'id',shipment_id,'code','LGX-'||upper(substr(replace(shipment_id::text,'-',''),1,8))));
  -- The provider chooses a registered owner; only retained pre229 viewer history is seeded.
  data:=tracking_owner_sharing(shipment_id,digest_owner,clock_timestamp());
  perform pg_temp.seed_legacy_tracking_viewer(shipment_id,'handover-viewer@example.invalid',digest_viewer,'Synthetic receiver');
  -- Mode is immutable even through direct owner/service update paths.
  begin update provider_shipments set tracking_mode='STATUS_ONLY' where id=shipment_id;raise exception 'TRACKING_MODE_MUTABLE';exception when raise_exception then if sqlerrm<>'TRACKING_MODE_LOCKED' then raise;end if;end;
  data:=update_provider_tracking_location(driver_id,shipment_id,'{"area":"Around current device area","lat":41,"lng":-87,"precision_km":10,"source":"DEVICE_OBSCURED"}');
  if data->>'recorded' is distinct from 'true' then raise exception 'INITIAL_AUTO_LOCATION_MISSING';end if;
  begin perform update_provider_tracking_location(driver_id,shipment_id,'{"area":"Around current device area","lat":41,"lng":-87,"precision_km":40,"source":"DEVICE_OBSCURED"}');raise exception 'WIDE_TRACKING_RADIUS_ALLOWED';exception when raise_exception then if sqlerrm<>'TRACKING_DEVICE_LOCATION_REQUIRED' then raise;end if;end;
  begin perform update_provider_tracking_location(driver_id,shipment_id,'{"area":"Around current device area","lat":null,"lng":-87,"precision_km":10,"source":"DEVICE_OBSCURED"}');raise exception 'NULL_TRACKING_FIX_ALLOWED';exception when raise_exception then if sqlerrm<>'TRACKING_DEVICE_LOCATION_REQUIRED' then raise;end if;end;
  begin perform update_provider_tracking_status(driver_id,shipment_id,'{"next_status":"LOADING"}');raise exception 'LOADING_WITHOUT_PROOF';exception when raise_exception then if sqlerrm<>'TRACKING_HANDOVER_PROOF_REQUIRED' then raise;end if;end;
  perform update_provider_tracking_status(driver_id,shipment_id,jsonb_build_object('next_status','LOADING','proof',proof));
  perform update_provider_tracking_status(driver_id,shipment_id,jsonb_build_object('next_status','IN_TRANSIT','location','{"area":"Around current device area","lat":41,"lng":-87,"precision_km":10,"source":"DEVICE_OBSCURED"}'::jsonb));
  begin perform update_provider_tracking_status(driver_id,shipment_id,'{"next_status":"UNLOADING"}');raise exception 'UNLOADING_WITHOUT_PROOF';exception when raise_exception then if sqlerrm<>'TRACKING_HANDOVER_PROOF_REQUIRED' then raise;end if;end;
  perform update_provider_tracking_status(driver_id,shipment_id,jsonb_build_object('next_status','UNLOADING','proof',proof));
  begin perform update_provider_tracking_status(driver_id,shipment_id,'{"next_status":"COMPLETED"}');raise exception 'DRIVER_SELF_COMPLETED';exception when raise_exception then if sqlerrm<>'TRACKING_OWNER_APPROVAL_REQUIRED' then raise;end if;end;
  data:=provider_guest_tracking_for_recipient(shipment_id,digest_owner);
  if data->>'can_approve' is distinct from 'true' or jsonb_typeof(data->'current_location') is distinct from 'object' then raise exception 'OWNER_APPROVAL_OR_WAITING_LOCATION_MISSING';end if;
  data:=provider_guest_tracking_for_recipient(shipment_id,digest_viewer);
  if data->>'can_approve' is distinct from 'false' or data->'current_location' is distinct from 'null'::jsonb then raise exception 'VIEWER_APPROVAL_OR_LOCATION_EXPOSED';end if;
  begin perform approve_provider_handover(shipment_id,digest_viewer,clock_timestamp());raise exception 'VIEWER_APPROVED';exception when raise_exception then if sqlerrm<>'TRACKING_APPROVAL_FORBIDDEN' then raise;end if;end;
  begin perform approve_provider_handover(shipment_id,digest_owner,clock_timestamp()-interval '5 minutes');raise exception 'EXPIRED_OWNER_APPROVED';exception when raise_exception then if sqlerrm<>'TRACKING_SESSION_EXPIRED' then raise;end if;end;
  begin perform approve_provider_handover(shipment_id,digest_owner,null);raise exception 'MISSING_SESSION_APPROVED';exception when raise_exception then if sqlerrm<>'TRACKING_SESSION_EXPIRED' then raise;end if;end;
  begin perform approve_provider_handover(shipment_id,digest_owner,clock_timestamp()+interval '1 minute');raise exception 'FUTURE_SESSION_APPROVED';exception when raise_exception then if sqlerrm<>'TRACKING_SESSION_EXPIRED' then raise;end if;end;
  begin perform submit_provider_tracking_appeal(other_driver,shipment_id,'Unrelated driver appeal');raise exception 'FOREIGN_DRIVER_APPEALED';exception when raise_exception then if sqlerrm<>'NOT_FOUND' then raise;end if;end;
  appeal_id:=submit_provider_tracking_appeal(driver_id,shipment_id,'Waiting for shipment owner to approve unloading');
  if submit_provider_tracking_appeal(driver_id,shipment_id,'Repeated submission')<>appeal_id then raise exception 'DUPLICATE_OPEN_APPEAL';end if;
  begin perform resolve_provider_tracking_appeal(owner_id,appeal_id,'APPROVED','Owner acting as staff');raise exception 'PROVIDER_STAFF_RESOLUTION';exception when raise_exception then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
  begin perform resolve_provider_tracking_appeal(admin_id,appeal_id,'APPROVED','');raise exception 'STAFF_UNEXPLAINED_RELEASE';exception when raise_exception then if sqlerrm<>'TRACKING_INVESTIGATION_REQUIRED' then raise;end if;end;
  if mode_value='OWNER' then
   data:=approve_provider_handover(shipment_id,digest_owner,clock_timestamp());if data->>'approved' is distinct from 'true' then raise exception 'OWNER_APPROVAL_FAILED';end if;
   select count(*) into before_count from provider_shipment_events where provider_shipment_events.shipment_id=fixture.shipment_id;
   data:=approve_provider_handover(shipment_id,digest_owner,clock_timestamp());
   if data->>'alreadyApproved' is distinct from 'true' or (select count(*) from provider_shipment_events where provider_shipment_events.shipment_id=fixture.shipment_id)<>before_count then raise exception 'APPROVAL_REPLAY_NOT_IDEMPOTENT';end if;
  else perform resolve_provider_tracking_appeal(admin_id,appeal_id,case mode_value when 'STAFF' then 'APPROVED' else mode_value end,'Investigated phone confirmation and retained shipment proof');end if;
  if mode_value in ('OWNER','STAFF') then
   if not exists(select 1 from provider_shipments where id=shipment_id and operational_status='COMPLETED' and handover_approved_at is not null and handover_approval_kind=mode_value) then raise exception 'HANDOVER_RESULT_NOT_SAVED';end if;
   if (select count(*) from email_deliveries where email_deliveries.shipment_id=fixture.shipment_id and delivery_kind='COMPLETION')<>1 then raise exception 'COMPLETION_OUTBOX_NOT_ONCE';end if;
  elsif mode_value='RELEASED' then if not exists(select 1 from provider_shipments where id=shipment_id and operational_status='CANCELLED' and handover_approved_at is null) then raise exception 'STAFF_RELEASE_FALSE_APPROVAL';end if;
  else if not exists(select 1 from provider_shipments where id=shipment_id and operational_status='UNLOADING') then raise exception 'DISMISSED_APPEAL_CLOSED_TRACKING';end if;end if;
  if mode_value<>'DISMISSED' then begin perform update_provider_tracking_location(driver_id,shipment_id,'{"area":"Around current device area","lat":41,"lng":-87,"precision_km":10,"source":"DEVICE_OBSCURED"}');raise exception 'TERMINAL_TRACKING_CONTINUED';exception when raise_exception then if sqlerrm<>'TRACKING_LOCATION_NOT_ENABLED' then raise;end if;end;end if;
 end loop;
 if has_function_privilege('service_role','complete_provider_handover(uuid,uuid,text,uuid)','EXECUTE') or has_function_privilege('authenticated','approve_provider_handover(uuid,text,timestamptz)','EXECUTE')
  or has_table_privilege('anon','provider_tracking_appeals','SELECT') or not(select relrowsecurity from pg_class where oid='provider_tracking_appeals'::regclass) then raise exception 'HANDOVER_BROWSER_BYPASS';end if;
 raise notice 'PASS: required proofs, immutable mode, world/10-km location, fresh owner approval, replay, appeals and audited staff decisions';
end $test$;
rollback;
