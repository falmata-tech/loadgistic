-- FEAT-FLT-001. Database paging uses the whole owned filter scope and returns
-- only one authorized slice. This scenario leaves no saved fixture.
begin;
do $fleet_test$
declare owner_id uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
 owned uuid:=gen_random_uuid(); foreign_profile uuid:=gen_random_uuid(); fixture uuid;
 last_id uuid; foreign_vehicle uuid; first_id uuid; item jsonb; a jsonb; b jsonb; c jsonb;
 command jsonb:='{"make":"Isuzu","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}';
begin
 foreach fixture in array array[owner_id,other_id,outsider] loop
  insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
   values(fixture,fixture||'@example.test',now(),'{}','{}');
 end loop;
 update public.profiles set active=true,role='DRIVER',drives_truck=true,full_name='Synthetic ዋና Driver' where id in(owner_id,other_id);
 insert into public.provider_profiles(id,user_id,business_name,handle,transporter_account_type) values
  (owned,owner_id,'Synthetic owner page','fleet-page-'||owner_id,'OWNER_OPERATOR'),
  (foreign_profile,other_id,'Other synthetic owner','fleet-page-'||other_id,'OWNER_OPERATOR');
 perform public.accept_content_policy(owner_id,'2026-10-09');perform public.accept_content_policy(other_id,'2026-10-09');
 for i in 1..25 loop
  item:=public.create_provider_vehicle(owner_id,command||jsonb_build_object('model',case i when 25 then 'Zeta FTR' else 'Model '||i end,
   'plate','PAGE-'||i));
  if i=1 then first_id:=(item->>'id')::uuid;end if;
  if i=25 then last_id:=(item->>'id')::uuid;end if;
 end loop;
 foreign_vehicle:=(public.create_provider_vehicle(other_id,command||'{"model":"Outside","plate":"PAGE-OUTSIDE"}')->>'id')::uuid;
 a:=public.fleet_vehicle_page(owner_id,1,10);
 b:=public.fleet_vehicle_page(owner_id,2,10);
 c:=public.fleet_vehicle_page(owner_id,99,10);
 if a->>'activeTotal'<>'25' or a->>'total'<>'25' or a->>'pageCount'<>'3'
  or jsonb_array_length(a->'items')<>10 or jsonb_array_length(b->'items')<>10
  or c->>'page'<>'3' or jsonb_array_length(c->'items')<>5
  or (select count(distinct row->>'id') from jsonb_array_elements((a->'items')||(b->'items')||(c->'items')) row)<>25
 then raise exception 'FLEET_PAGE_SIZE_OR_ORDER_CHANGED';end if;
 a:=public.fleet_vehicle_page(owner_id,1,10,'ISUZU FTR','DRAFT',false,null,true);
 if a->>'activeTotal'<>'25' or a->>'total'<>'1' or a#>>'{items,0,id}'<>last_id::text
  or (select count(*) from jsonb_object_keys(a#>'{items,0}'))<>5
 then raise exception 'FLEET_FILTER_OR_LIGHTWEIGHT_CHOICE_CHANGED';end if;
 if public.fleet_vehicle_page(owner_id,1,10,'Z') ->>'total'<>'0'
  or public.fleet_vehicle_page(owner_id,1,10,'', '',false,foreign_vehicle)->>'total'<>'0'
  or public.fleet_vehicle_page(owner_id,1,10,'', '',false,last_id)#>>'{items,0,id}'<>last_id::text
 then raise exception 'FLEET_EXACT_OR_WHOLE_TOKEN_SCOPE_CHANGED';end if;
 perform public.update_fleet_driver_access(owner_id,jsonb_build_object('driver_user_id',owner_id,'vehicle_id',first_id,
  'can_manage_capacity',true,'can_manage_tracking',true));
 perform public.set_provider_vehicle_publication(owner_id,first_id,'LIVE');
 perform public.publish_provider_capacity(owner_id,jsonb_build_object('vehicle_id',first_id,'status','EMPTY','accepted_loads','FTL',
  'visibility','PRIVATE','sharing_mode','PRIVATE','availability_geometry','ROUTE','current_route_places',
  '[{"place_ref":"builtin:adama"},{"place_ref":"builtin:addis ababa"}]'::jsonb,'location_source','DEVICE_OBSCURED',
  'approximate_lat',9.03,'approximate_lng',38.74,'location_precision_km',20));
 a:=public.fleet_vehicle_page(owner_id,1,10,'ዋና','LIVE',true);
 if a->>'activeTotal'<>'25' or a->>'total'<>'1' or a#>>'{items,0,id}'<>first_id::text
  or a#>>'{items,0,capacity,status}'<>'EMPTY' or (a#>'{items,0,capacity}') ? 'location_lat'
 then raise exception 'FLEET_REPORT_FILTER_OR_PRIVATE_LOCATION_CHANGED';end if;
 begin
  perform public.fleet_vehicle_page(outsider);raise exception 'FLEET_UNAUTHORIZED_READ_ACCEPTED';
 exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;
 end;
 if has_function_privilege('authenticated','public.fleet_vehicle_page(uuid,integer,integer,text,text,boolean,uuid,boolean)','EXECUTE')
  or has_function_privilege('anon','public.fleet_vehicle_page(uuid,integer,integer,text,text,boolean,uuid,boolean)','EXECUTE')
 then raise exception 'FLEET_BROWSER_EXECUTE_LEAK';end if;
 raise notice 'PASS: scoped database fleet pages, exact IDs, filters, role isolation and lightweight choices';
end $fleet_test$;
rollback;
