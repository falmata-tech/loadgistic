-- FEAT-GPS-001. Exercise the limits using synthetic records only.
begin;
do $test$
declare
 owner_id uuid:=gen_random_uuid(); stranger uuid:=gen_random_uuid(); org uuid:=gen_random_uuid();
 target uuid; spare uuid; gateway uuid:=gen_random_uuid(); tracker uuid;
 result jsonb; signature regprocedure:='public.vehicle_telematics_workspace(uuid,uuid)'::regprocedure;
begin
 if has_function_privilege('anon',signature,'EXECUTE') or has_function_privilege('authenticated',signature,'EXECUTE')
   or not has_function_privilege('service_role',signature,'EXECUTE') then raise exception 'FLEET_READ_GRANT';end if;
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 select id,'fleet377-'||id||'@example.invalid',now(),'{"fixture_source":"loadgistic"}','{}'
 from unnest(array[owner_id,stranger]) id;
 update public.profiles set active=true,role='TRANSPORTER' where id in (owner_id,stranger);
 insert into public.organizations(id,name,handle,type) values
  (org,'Vehicle selection','fleet-'||org,'TRANSPORT_COMPANY'),
  (stranger,'Other organization','fleet-'||stranger,'TRANSPORT_COMPANY');
 insert into public.organization_members(user_id,organization_id,membership_role)
 values(owner_id,org,'OWNER'),(stranger,stranger,'OWNER');
 insert into public.vehicles(organization_id,platform_number,label,category,make,model,cargo_configuration,plate,use_basis,active)
 select org,'LG-VEH-SCOPE377-'||lpad(i::text,3,'0'),'Van '||i,'Cargo van','Synthetic','Fleet','Cargo van','SCOPE377-'||i,'OWNED',true
 from generate_series(1,101) i;
 select id into strict target from public.vehicles where organization_id=org order by platform_number desc limit 1;
 select id into strict spare from public.vehicles where organization_id=org order by platform_number limit 1;
 insert into public.telematics_gateways(id,label,token_digest,synthetic_only)
 values(gateway,'Synthetic assignment test',encode(extensions.digest(gateway::text,'sha256'),'hex'),true);
 insert into public.telematics_devices(gateway_id,gateway_device_id,imei,protocol,protocol_device_id,organization_id,label,model_profile,synthetic)
 select gateway,i,'998377'||lpad(i::text,9,'0'),'gt06','998377'||lpad(i::text,9,'0'),org,'GPS '||lpad(i::text,2,'0'),'SYNTHETIC_GT06',true
 from generate_series(1,21) i;
 select id into strict tracker from public.telematics_devices where gateway_id=gateway and gateway_device_id=21;
 insert into public.telematics_device_assignments(device_id,vehicle_id,assigned_by) values(tracker,target,owner_id);
 result:=public.telematics_workspace(owner_id,1);
 if result->'vehicles' @> jsonb_build_array(jsonb_build_object('id',target))
    or result->'devices' @> jsonb_build_array(jsonb_build_object('id',tracker)) then raise exception 'INVALID_PAGING_FIXTURE';end if;
 result:=public.vehicle_telematics_workspace(owner_id,target);
 if jsonb_array_length(result->'vehicles')<>1 or jsonb_array_length(result->'devices')<>1
    or result#>>'{vehicles,0,id}' is distinct from target::text or result#>>'{devices,0,id}' is distinct from tracker::text
    or result#>>'{devices,0,vehicleId}' is distinct from target::text
    or result#>>'{vehicles,0,selection,deviceId}' is distinct from tracker::text then raise exception 'WRONG_BINDING';end if;
 begin
  perform public.vehicle_telematics_workspace(stranger,target);
  raise exception 'CROSS_OWNER_ACCESS';
 exception when others then if sqlerrm<>'NOT_FOUND' then raise;end if;end;
 update public.telematics_device_assignments set ended_at=clock_timestamp() where device_id=tracker;
 insert into public.telematics_device_assignments(device_id,vehicle_id,assigned_by) values(tracker,spare,owner_id);
 result:=public.vehicle_telematics_workspace(owner_id,target);
 if result->'devices' is distinct from '[]'::jsonb or result->'commands' is distinct from '[]'::jsonb
    or result#>>'{vehicles,0,selection,deviceId}' is not null then raise exception 'OLD_ASSIGNMENT_VISIBLE';end if;
 if public.vehicle_telematics_workspace(owner_id,spare)#>>'{devices,0,id}' is distinct from tracker::text then raise exception 'NEW_ASSIGNMENT_MISSING';end if;
 update public.vehicles set active=false where id=target;
 begin
  perform public.vehicle_telematics_workspace(owner_id,target);
  raise exception 'RETIRED_VEHICLE_ACCESS';
 exception when others then if sqlerrm<>'NOT_FOUND' then raise;end if;end;
end $test$;
rollback;
