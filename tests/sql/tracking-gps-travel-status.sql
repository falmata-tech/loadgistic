-- FEAT-TRK-001. Private source remains truthful with no hardware packets or phone.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='45s';
create function pg_temp.ok309(ok boolean,label text) returns void language plpgsql as $$
begin if ok is not true then raise exception '309: %',label;end if;end $$;
create function pg_temp.denied309(command text,expected text) returns void language plpgsql as $$
begin
  begin execute command;exception when raise_exception then if sqlerrm=expected then return;end if;raise;end;
  raise exception '309: expected %',expected;
end $$;
do $test$
declare
  admin_id uuid; driver uuid:=gen_random_uuid(); manager uuid:=gen_random_uuid(); customer uuid:=gen_random_uuid();
  org uuid:=gen_random_uuid(); gateway uuid:=gen_random_uuid(); hardware uuid; assignment uuid; vehicle uuid; actor uuid;
  phone_shipment uuid:=gen_random_uuid(); gps_shipment uuid:=gen_random_uuid(); old_app uuid:=gen_random_uuid(); sid uuid;
  places text[]; base jsonb; result jsonb; latlng jsonb:='{"area":"Phone area","lat":9.01,"lng":38.76,"precision_km":10,"source":"DEVICE_OBSCURED"}';
  photo jsonb:='{"path":"supabase://shipment-proof/local309.jpg","original_name":"loading.jpg","mime_type":"image/jpeg"}';
  imei text:='309'||lpad(floor(random()*999999999999)::bigint::text,12,'0');
begin
  select id into strict admin_id from profiles where role='ADMIN' and active order by id limit 1;
  foreach actor in array array[driver,manager,customer] loop
    insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values(actor,actor||'@example.invalid',now(),now());
    update profiles set role=(case when id=driver then 'DRIVER' when id=manager then 'TRANSPORTER' else 'SHIPPER' end)::user_role,active=true where id=actor;
    perform accept_content_policy(actor,'2026-10-09');
  end loop;
  perform public.business_workspace_create(customer,jsonb_build_object('name','Tracking partner','kind','BROKER','handle','partner-'||left(customer::text,12)));
  insert into organizations(id,name,handle,type) values(org,'Local GPS fleet','travel309-'||manager,'TRANSPORT_COMPANY');
  insert into organization_members(user_id,organization_id,membership_role) values(manager,org,'OWNER'),(driver,org,'DRIVER');
  insert into drivers(user_id,organization_id,name,active) values(driver,org,'Local driver',true);
  vehicle:=(create_provider_vehicle(manager,'{"make":"Test","model":"Van","plate":"TRAVEL-309","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
  perform update_fleet_driver_access(manager,jsonb_build_object('driver_user_id',driver,'vehicle_id',vehicle,'can_manage_tracking',true,'can_manage_capacity',true));
  select array_agg(id order by id) into places from(select id from place_catalog where latitude is not null order by id limit 2) p;
  base:=jsonb_build_object('vehicle_id',vehicle,'origin_place_ref',places[1],'destination_place_ref',places[2],
    'cargo_summary','Private travel status','tracking_mode','LOCATION_AND_STATUS','expected_delivery_date',current_date+2,
    'customer_email',customer||'@example.invalid');
  foreach sid in array array[phone_shipment,gps_shipment,old_app] loop
    if sid=gps_shipment then
      perform register_telematics_gateway(admin_id,gateway,'Local GPS travel gateway',encode(gen_random_bytes(32),'hex'),false);
      result:=provision_telematics_device(admin_id,jsonb_build_object('gatewayId',gateway,'gatewayDeviceId',309,
        'imei',imei,'protocol','gt06','protocolDeviceId',imei,'ownerOrganizationId',org,'label','Local hardware','synthetic',false,'modelProfile','UNVERIFIED'));
      hardware:=(result->>'id')::uuid;
      perform assign_telematics_device(manager,jsonb_build_object('deviceId',hardware,'vehicleId',vehicle,'expectedRevision',result->>'revision'));
      select id into strict assignment from telematics_device_assignments a where a.device_id=hardware and ended_at is null;
      perform select_telematics_location_source(manager,jsonb_build_object('vehicleId',vehicle,'source','GPS','precisionKm',10,'expectedRevision','1970-01-01T00:00:00Z'));
    end if;
    perform create_provider_tracking_with_recipients(manager,base||jsonb_build_object('id',sid,
      'customer_email_digest',encode(gen_random_bytes(32),'hex'),'tracking_code_hash',encode(gen_random_bytes(32),'hex'),
      'review_code_hash',encode(gen_random_bytes(32),'hex'),'code','LGX-'||upper(substr(replace(sid::text,'-',''),1,8))));
  end loop;
  perform pg_temp.ok309(provider_tracking_detail(driver,gps_shipment::text)->>'tracking_location_source'='GPS'
    and provider_tracking_detail(manager,phone_shipment::text)->>'tracking_location_source'='MOBILE','original source before any packet');
  perform pg_temp.denied309(format('select update_provider_tracking_status(%L,%L,%L::jsonb)',customer,gps_shipment,'{"next_status":"TO_PICKUP"}'),'NOT_FOUND');
  perform pg_temp.denied309(format('select update_provider_tracking_status(%L,%L,%L::jsonb)',manager,gps_shipment,'{"next_status":"TO_PICKUP"}'),'ASSIGNED_DRIVER_LOCATION_REQUIRED');
  perform pg_temp.denied309(format('select update_provider_tracking_status(%L,%L,%L::jsonb)',driver,phone_shipment,'{"next_status":"TO_PICKUP"}'),'TRACKING_DEVICE_LOCATION_REQUIRED');
  perform pg_temp.denied309(format('select update_provider_tracking_location(%L,%L,%L::jsonb)',driver,gps_shipment,latlng),'TRACKING_GPS_LOCATION_AUTOMATIC');
  perform pg_temp.denied309(format('select update_provider_tracking_location(%L,%L,%L::jsonb)',customer,gps_shipment,latlng),'NOT_FOUND');
  perform update_provider_tracking_status(driver,gps_shipment,'{"next_status":"TO_PICKUP"}');
  perform pg_temp.denied309(format('select update_provider_tracking_status(%L,%L,%L::jsonb)',driver,gps_shipment,'{"next_status":"LOADING"}'),'TRACKING_HANDOVER_PROOF_REQUIRED');
  perform update_provider_tracking_status(driver,gps_shipment,jsonb_build_object('next_status','LOADING','proof',photo));
  perform update_provider_tracking_status(driver,gps_shipment,'{"next_status":"IN_TRANSIT","location":null}');
  -- Old releases supplied a phone proof (which can now be stale). It must never enter phone binding/position reporting.
  perform update_provider_tracking_status(driver,old_app,jsonb_build_object('next_status','TO_PICKUP','location',latlng||jsonb_build_object('phone_installation',jsonb_build_object('binding_id',gen_random_uuid()))));
  perform pg_temp.ok309((select count(*)=3 from provider_shipment_events e where e.shipment_id in(gps_shipment,old_app)
    and e.event_type='STATUS' and e.status in('TO_PICKUP','IN_TRANSIT') and e.location_source is null and e.location_lat is null and e.location_lng is null and e.phone_binding_id is null),
    'travel events contain no phone point or fabricated GPS observation');
  perform pg_temp.ok309((select count(*)=2 from provider_shipments p where p.id in(gps_shipment,old_app) and p.tracking_location_source='GPS'
    and p.tracking_gps_assignment_id=assignment) and tracking_selected_location(gps_shipment) is null,'pinned hardware remained unchanged with no packet');
  perform update_provider_tracking_status(driver,phone_shipment,jsonb_build_object('next_status','TO_PICKUP','location',latlng));
  perform pg_temp.ok309(exists(select 1 from provider_shipment_events where shipment_id=phone_shipment and location_source='DEVICE_OBSCURED'),'phone-mode travel retained its genuine point');
  perform pg_temp.ok309(not has_function_privilege('service_role','tracking_phone_report_source(uuid,uuid)','execute') and not has_function_privilege('authenticated','update_provider_tracking_status(uuid,uuid,jsonb)','execute'),'no new caller authority');
end;
$test$;
rollback;
