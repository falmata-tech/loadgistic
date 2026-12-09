begin;
set local search_path=public,extensions,pg_temp;
do $test$
declare
  provider uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); profile_id uuid:=gen_random_uuid();
  identity uuid; vehicle_id uuid; cities text[]; shipment_id uuid; first_id uuid; subject_prefix text:=upper(left(replace(provider::text,'-',''),4));
  shipment_code text; oldest_reference text; result jsonb; second jsonb; i integer;
begin
  foreach identity in array array[provider,outsider] loop
    insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_user_meta_data)
    values(identity,'history-'||identity||'@example.invalid',clock_timestamp(),clock_timestamp(),'{}');
  end loop;
  update profiles set role='DRIVER', active=true, drives_truck=true where id in(provider,outsider);
  insert into provider_profiles(id,user_id,business_name,handle) values
    (profile_id,provider,'History fixture','history-'||provider),
    (gen_random_uuid(),outsider,'Unrelated history fixture','history-'||outsider);
  perform accept_content_policy(provider,'2026-10-09');
  perform accept_content_policy(outsider,'2026-10-09');
  vehicle_id:=(create_provider_vehicle(provider,'{"make":"Synthetic","model":"History","plate":"SQL-332","cargo_configuration":"Mini Box Truck","use_basis":"OWNED"}')->>'id')::uuid;
  perform update_fleet_driver_access(provider,jsonb_build_object('driver_user_id',provider,'vehicle_id',vehicle_id,'can_manage_tracking',true,'can_manage_capacity',true));
  select array_agg(id order by id) into cities from(select id from place_catalog where latitude is not null and longitude is not null order by id limit 2)c;
  for i in 1..105 loop
    shipment_id:=gen_random_uuid();
    shipment_code:='LGX-'||subject_prefix||lpad(upper(to_hex(i)),4,'0');
    if i=1 then oldest_reference:=shipment_code;first_id:=shipment_id;end if;
    perform start_tracking_without_partner(provider,jsonb_build_object('id',shipment_id,'code',shipment_code,'vehicle_id',vehicle_id,
      'origin_place_ref',cities[1],'destination_place_ref',cities[2],'cargo_summary','Provider history fixture',
      'expected_delivery_date',current_date+2,'tracking_mode','STATUS_ONLY'));
    update public.provider_shipments set updated_at=transaction_timestamp()-make_interval(mins=>105-i) where id=shipment_id;
  end loop;

  result:=provider_tracking_history(provider,1,'');
  second:=provider_tracking_history(provider,2,null);
  if jsonb_array_length(result->'shipments')<>20 or result->>'page'<>'1' or result->>'pageCount'<>'6'
     or jsonb_array_length(second->'shipments')<>20 or second->>'page'<>'2'
     or exists(select 1 from jsonb_array_elements(result->'shipments') a join jsonb_array_elements(second->'shipments') b on a->>'id'=b->>'id') then
    raise exception 'HISTORY_PAGING';
  end if;
  result:=provider_tracking_history(provider,99999,'');
  if result->>'page'<>'6' or jsonb_array_length(result->'shipments')<>5
     or result->'shipments'->4->>'id'<>first_id::text then raise exception 'HISTORY_OLDER_SHIPMENTS';end if;
  result:=provider_tracking_history(provider,6,'  '||lower(oldest_reference)||' ');
  if result->>'page'<>'1' or result->>'pageCount'<>'1' or jsonb_array_length(result->'shipments')<>1
     or result->'shipments'->0->>'id'<>first_id::text or result->'shipments'->0?'shipper_email'
     or result->'shipments'->0?'review_code_hash' then raise exception 'HISTORY_REFERENCE_PROJECTION';end if;
  if jsonb_array_length(provider_tracking_history(outsider,1,oldest_reference)->'shipments')<>0 then raise exception 'HISTORY_FOREIGN_RECORD';end if;
  if has_function_privilege('authenticated','provider_tracking_history(uuid,integer,text)','EXECUTE')
     or has_function_privilege('anon','provider_tracking_history(uuid,integer,text)','EXECUTE') then raise exception 'HISTORY_RPC_GRANT';end if;
end $test$;
rollback;
