begin;
do $$
declare owner_id uuid;org uuid;registered jsonb;number text;target uuid;workspace uuid;before_driver uuid;actor uuid;old_results jsonb;new_results jsonb;test_id uuid:=gen_random_uuid();
begin
 if has_function_privilege('anon','public.canonical_vehicle_number(text)','EXECUTE') or has_function_privilege('authenticated','public.set_vehicle_platform_number()','EXECUTE') then raise exception 'VEHICLE_NUMBER_HELPER_EXPOSED';end if;
 if exists(select 1 from public.vehicles where platform_number is null or platform_number !~ '^LG-VEH-[A-Z0-9]+(-[A-Z0-9]+)*$') then raise exception 'VEHICLE_NUMBER_BACKFILL_INCOMPLETE';end if;
 select m.user_id,m.organization_id into strict owner_id,org from public.organization_members m join public.profiles p on p.id=m.user_id and p.active
 join lateral public.provider_capacity_actor_scope(m.user_id) scope on scope.workspace_access where m.membership_role='OWNER' and p.role='TRANSPORTER' limit 1;
 registered:=public.create_provider_vehicle(owner_id,'{"make":"Isuzu","model":"Test","plate":"TEST-293","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}');
 if registered->>'platform_number' is distinct from 'LG-VEH-'||upper(substr(replace(registered->>'id','-',''),1,10)) then raise exception 'VEHICLE_REGISTRATION_RESPONSE_NUMBER';end if;
 insert into public.vehicles(id,organization_id,label,category,active,platform_number) values(test_id,org,'Migration fixture','Cargo van',false,'lg-trk-test293');
 if (select platform_number from public.vehicles where id=test_id) is distinct from 'LG-VEH-TEST293' then raise exception 'LEGACY_VEHICLE_INSERT';end if;
 begin
  insert into public.vehicles(organization_id,label,category,active,platform_number) values(org,'Duplicate','Cargo van',false,'LG-VEH-TEST293');
  raise exception 'DUPLICATE_VEHICLE_REFERENCE';
 exception when unique_violation then null;end;
 update public.vehicles set platform_number=null where id=test_id;
 if (select platform_number from public.vehicles where id=test_id) is distinct from 'LG-VEH-TEST293' then raise exception 'EXISTING_VEHICLE_NUMBER_CHANGED';end if;
 begin
  update public.vehicles set platform_number='LG-VEH-OTHER293' where id=test_id;
  raise exception 'ASSIGNED_SUFFIX_CHANGED';
 exception when check_violation then null;end;
 test_id:=gen_random_uuid();
 insert into public.vehicles(id,organization_id,label,category,active) values(test_id,org,'Migration fixture without number','Cargo van',false);
 if (select platform_number from public.vehicles where id=test_id) is distinct from 'LG-VEH-'||upper(replace(test_id::text,'-','')) then raise exception 'MISSING_VEHICLE_FALLBACK';end if;
 begin
  update public.vehicles set platform_number='Unexpected! legacy value' where id=test_id;
  raise exception 'UNEXPECTED_VEHICLE_NUMBER_ACCEPTED';
 exception when check_violation then null;end;
 select w.id,t.vehicle_id,t.driver_id into strict workspace,target,before_driver from public.business_workspaces w
 cross join lateral public.tracking_request_targets(w.id,'',null) t where w.active limit 1;
 select platform_number into strict number from public.vehicles where id=target;
 if not exists(select from public.tracking_request_targets(workspace,replace(lower(number),'lg-veh-','lg-trk-'),null) t where t.vehicle_id=target and t.driver_id=before_driver)
 or not exists(select from public.tracking_request_targets(workspace,number,null) t where t.vehicle_id=target and t.driver_id=before_driver) then raise exception 'TRACKING_TARGET_VEHICLE_ALIAS';end if;
 if not public.capacity_payload_matches(jsonb_build_object('platform_number',number),jsonb_build_object('q',number))
 or not public.capacity_payload_matches(jsonb_build_object('platform_number',number),jsonb_build_object('q',replace(number,'LG-VEH-','LG-TRK-'))) then raise exception 'PRIVATE_CAPACITY_VEHICLE_ALIAS';end if;
 select id into strict actor from public.profiles where active and role='ADMIN' limit 1;
 select jsonb_agg(to_jsonb(r)) into new_results from public.managed_admin_operations_page(actor,'TRUCKS',number,0,10) r;
 select jsonb_agg(to_jsonb(r)) into old_results from public.managed_admin_operations_page(actor,'TRUCKS',replace(number,'LG-VEH-','LG-TRK-'),0,10) r;
 if new_results is null or new_results is distinct from old_results or strpos(new_results::text,target::text)=0 then raise exception 'ADMIN_VEHICLE_REFERENCE_SEARCH';end if;
end $$;
rollback;
