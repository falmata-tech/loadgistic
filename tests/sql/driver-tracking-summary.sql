-- FEAT-TRK-001. Real driver assignments and both active tracking modes.
begin;
set local search_path=public,extensions,pg_temp;
set local statement_timeout='30s';
do $test$
declare
 owner_id uuid; driver_id uuid; identity uuid; account uuid; truck uuid; sid uuid;
 cities text[];empty_result jsonb; result jsonb; second jsonb; expected_statuses text[];
 active_states text[]:=array['CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','ISSUE'];
begin
 select array_agg(id order by id) into cities from (select id from place_catalog
  where latitude is not null and longitude is not null order by id limit 2)c;
 for scenario in 1..4 loop
  owner_id:=gen_random_uuid(); account:=gen_random_uuid(); sid:=gen_random_uuid();
  driver_id:=case when scenario=4 then gen_random_uuid() else owner_id end;
  for identity in select distinct unnest(array[owner_id,driver_id]) loop
   insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_user_meta_data)
    values(identity,'driver-home-'||identity||'@example.invalid',now(),now(),'{}');
   update profiles set active=true,drives_truck=(identity=owner_id and scenario<>4),
    role=(case when identity=owner_id and scenario>=3 then 'TRANSPORTER' else 'DRIVER' end)::user_role
    where id=identity;
   perform accept_content_policy(identity,'2026-10-09');
  end loop;
  if scenario>=3 then
   insert into organizations(id,name,handle,type) values(account,'Driver home','driver-home-'||owner_id,'TRANSPORT_COMPANY');
   insert into organization_members(user_id,organization_id,membership_role) values(owner_id,account,'OWNER');
   if scenario=4 then
    insert into organization_members(user_id,organization_id,membership_role) values(driver_id,account,'DRIVER');
    insert into drivers(user_id,organization_id,name,active) values(driver_id,account,'Assigned test driver',true);
   end if;
  else
   insert into provider_profiles(id,user_id,business_name,handle,transporter_account_type)
    values(account,owner_id,'Driver home','driver-home-'||owner_id,case when scenario=1 then 'SELF_MANAGED_DRIVER' else 'OWNER_OPERATOR' end);
  end if;
  truck:=(create_provider_vehicle(owner_id,jsonb_build_object('make','Synthetic','model','Test','plate','HOME-397-'||scenario,
    'cargo_configuration','Mini Box Truck','use_basis','OWNED'))->>'id')::uuid;
  perform update_fleet_driver_access(owner_id,jsonb_build_object('driver_user_id',driver_id,
   'vehicle_id',truck,'can_manage_tracking',true,'can_manage_capacity',true));
  empty_result:=jsonb_build_object('actorId',driver_id,'vehicleId',truck,'activeCount',0,'page',1,'pageCount',1,'items','[]'::jsonb);
  if driver_tracking_summary(driver_id,truck,1) is distinct from empty_result then raise exception 'HOME_EMPTY_%',scenario;end if;
  perform start_tracking_without_partner(owner_id,jsonb_build_object('id',sid,'code','LGX-'||upper(left(sid::text,8)),
   'vehicle_id',truck,'origin_place_ref',cities[1],'destination_place_ref',cities[2],'cargo_summary','Private test cargo',
   'expected_delivery_date',current_date+2,'tracking_mode','STATUS_ONLY'));
  if not exists(select 1 from tracking_sessions where shipment_id=sid) then raise exception 'HOME_SESSION_REQUIRED';end if;
  result:=driver_tracking_summary(driver_id,truck,1);
  if result->>'activeCount' is distinct from '1' or result->'items'->0->>'id' is distinct from sid::text
   or result->'items'->0->>'deliveryDate' is distinct from (current_date+2)::text
   or (result->'items'->0)-array['id','code','origin','destination','status','pickupDate','deliveryDate','updatedAt']::text[]<>'{}'::jsonb
  then raise exception 'HOME_SINGLE_%',scenario;end if;
  if driver_tracking_summary(driver_id,gen_random_uuid(),1)->>'vehicleId' is not null
   then raise exception 'HOME_TARGET_MISMATCH';end if;
  if scenario=1 then
   -- Active work older than 100 terminal rows cannot be recovered by filtering history.
   insert into provider_shipments(code,provider_profile_id,assigned_vehicle_id,assigned_driver_user_id,
    origin,origin_place_ref,origin_lat,origin_lng,destination,destination_place_ref,destination_lat,destination_lng,
    cargo_summary,shipper_email,receiver_email,operational_status,created_by,tracking_mode,created_at,updated_at)
   select 'HOME-'||n||'-'||left(sid::text,8),account,truck,driver_id,
    o.name,o.id,o.latitude,o.longitude,d.name,d.id,d.latitude,d.longitude,
    'Private test cargo','test@example.invalid','test@example.invalid',
    case when n<=6 then active_states[n] when n%2=0 then 'CANCELLED' else 'COMPLETED' end,
    owner_id,(case when n=2 then 'LOCATION_AND_STATUS' else 'STATUS_ONLY' end)::tracking_mode,
    transaction_timestamp()+make_interval(mins=>n),transaction_timestamp()+make_interval(mins=>n)
   from generate_series(1,111) n join place_catalog o on o.id=cities[1] join place_catalog d on d.id=cities[2];
   -- A later booking must not push a current problem off the first page.
   update provider_shipments set created_at=transaction_timestamp()+interval '1 day' where id=sid;
   result:=driver_tracking_summary(driver_id,truck,1);
   if result#>>'{items,0,status}' is distinct from 'ISSUE' or
     exists(select from jsonb_array_elements(result->'items') i where i->>'status'='CREATED' or i ?| array['due_day','priority'])
     then raise exception 'HOME_WORK_PRIORITY';end if;
   second:=driver_tracking_summary(driver_id,truck,1000000);
   if driver_tracking_summary_with_brief(driver_id,truck,1) is distinct from result
    or driver_tracking_summary_with_brief(driver_id,truck,1000000) is distinct from second
    then raise exception 'HOME_BRIEF_CHANGED_UNSCHEDULED_WORK';end if;
   if result->>'activeCount' is distinct from '7' or result->>'pageCount'<>'2' or second->>'page'<>'2'
    or jsonb_array_length(result->'items')<>5 or jsonb_array_length(second->'items')<>2
    or exists(select 1 from jsonb_array_elements(result->'items') a join jsonb_array_elements(second->'items') b on a->>'id'=b->>'id')
    then raise exception 'HOME_MULTIPLE_PAGES';end if;
   select array_agg(i->>'status' order by i->>'status') into expected_statuses
    from jsonb_array_elements((result->'items')||(second->'items')) i;
   if expected_statuses is distinct from array['CREATED','CREATED','IN_TRANSIT','ISSUE','LOADING','TO_PICKUP','UNLOADING']
    then raise exception 'HOME_STATES';end if;
   update provider_shipments set updated_at=transaction_timestamp()+interval '2 days' where id=sid;
   if driver_tracking_summary(driver_id,truck,1) is distinct from result then raise exception 'HOME_ORDER_DRIFT';end if;
  elsif scenario=4 then
   if driver_tracking_summary(owner_id,truck,1)->>'vehicleId' is not null then raise exception 'HOME_OTHER_DRIVER';end if;
   update driver_permissions set can_manage_tracking=false where user_id=driver_id;
   if driver_tracking_summary_with_brief(driver_id,truck,1) is distinct from empty_result||'{"vehicleId":null}'::jsonb
    then raise exception 'HOME_BRIEF_REVOKED';end if;
   if driver_tracking_summary(driver_id,truck,1) is distinct from empty_result||'{"vehicleId":null}'::jsonb
    then raise exception 'HOME_REVOKED';end if;
   update driver_permissions set can_manage_tracking=true where user_id=driver_id;
   update driver_vehicle_assignments set active=false where driver_user_id=driver_id and vehicle_id=truck;
   if driver_tracking_summary_with_brief(driver_id,truck,1) is distinct from empty_result||'{"vehicleId":null}'::jsonb
    then raise exception 'HOME_BRIEF_UNASSIGNED';end if;
   if driver_tracking_summary(driver_id,truck,1) is distinct from empty_result||'{"vehicleId":null}'::jsonb
    then raise exception 'HOME_UNASSIGNED';end if;
  end if;
 end loop;
 if has_function_privilege('authenticated','public.driver_tracking_summary(uuid,uuid,integer)','EXECUTE')
  or has_function_privilege('anon','public.driver_tracking_summary(uuid,uuid,integer)','EXECUTE')
  or not has_function_privilege('service_role','public.driver_tracking_summary(uuid,uuid,integer)','EXECUTE')
 then raise exception 'HOME_SUMMARY_GRANTS';end if;
 if has_function_privilege('authenticated','public.driver_tracking_summary_with_brief(uuid,uuid,integer)','EXECUTE')
  or has_function_privilege('anon','public.driver_tracking_summary_with_brief(uuid,uuid,integer)','EXECUTE')
  or not has_function_privilege('service_role','public.driver_tracking_summary_with_brief(uuid,uuid,integer)','EXECUTE')
 then raise exception 'HOME_BRIEF_GRANTS';end if;
 raise notice 'PASS Driver Home active tracking counts, scopes, dates, bounded pages, permissions and reassignment';
end $test$;
rollback;
