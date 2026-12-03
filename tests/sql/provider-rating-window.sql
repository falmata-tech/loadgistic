-- A real, rollback-only provider with a dozen shipments exercises the public rating window.
begin;
do $test$
declare
  owner_id uuid:=gen_random_uuid(); provider_id uuid:=gen_random_uuid(); vehicle_id uuid:=gen_random_uuid();
  shipments uuid[]:=array(select gen_random_uuid() from generate_series(1,12));
  review_id uuid; latest uuid; result jsonb; i integer;
begin
  insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
  values(owner_id,'rating-'||owner_id||'@example.test',now(),'{"full_name":"Rating test owner"}'::jsonb);
  insert into profiles(id,email,full_name,role,active)
  values(owner_id,'rating-'||owner_id||'@example.test','Rating test owner','DRIVER',true)
  on conflict(id) do update set role=excluded.role,active=true;
  insert into provider_profiles(id,user_id,business_name,handle) values(provider_id,owner_id,'Rating window','rating-'||provider_id);
  insert into vehicles(id,provider_profile_id,label,make,model,category,cargo_configuration,active,use_basis)
  values(vehicle_id,provider_id,'Rating test vehicle','Test','Box','LIGHT','Mini Box Truck',true,'OWNED');
  insert into provider_shipments(id,code,provider_profile_id,assigned_vehicle_id,assigned_driver_user_id,
    origin,origin_place_ref,origin_lat,origin_lng,destination,destination_place_ref,destination_lat,destination_lng,
    cargo_summary,shipper_email,receiver_email,operational_status,created_by,completed_at,guest_expires_at)
  select item,'RW-'||substr(md5(item::text),1,14),provider_id,vehicle_id,owner_id,
    o.name,o.id,o.latitude,o.longitude,d.name,d.id,d.latitude,d.longitude,'Synthetic review test',
    'ratings-owner@example.test','ratings-receiver@example.test','COMPLETED',owner_id,now(),now()+interval '1 day'
  from unnest(shipments) item cross join lateral(select * from place_catalog order by id limit 1)o
  cross join lateral(select * from place_catalog where id<>o.id order by id limit 1)d;
  for i in 1..12 loop
    insert into shipment_party_grants(shipment_id,party_role,code_hash,expires_at)
    values(shipments[i],'SHIPPER',md5(shipments[i]::text)||md5(shipments[i]::text),now()+interval '1 day') on conflict(shipment_id,party_role)
    do update set expires_at=excluded.expires_at,revoked_at=null;
    review_id:=submit_provider_tracking_review(shipments[i],'SHIPPER',case when i<=2 then 1 else 5 end,'Private owner feedback');
    update provider_reviews set created_at=now()+i*interval '1 minute' where id=review_id;
    if i=3 then latest:=review_id; end if;
  end loop;
  result:=public.public_provider_review_summary(null,provider_id);
  if result<>jsonb_build_object('review_count',10,'average_rating',5) then raise exception 'LATEST_TEN_FAILED: %',result;end if;
  begin perform submit_provider_tracking_review(shipments[1],'SHIPPER',1,'duplicate');
    raise exception 'DUPLICATE_ACCEPTED';exception when raise_exception then if sqlerrm<>'REVIEW_ALREADY_SUBMITTED' then raise;end if;
  end;
  update provider_reviews set status='REMOVED' where id=latest;
  result:=public.public_provider_review_summary(null,provider_id);
  if result<>jsonb_build_object('review_count',10,'average_rating',4.6) then raise exception 'MODERATION_WINDOW_FAILED: %',result;end if;
  update provider_shipments set operational_status='CANCELLED' where id=shipments[12];
  if public.public_provider_review_summary(null,provider_id)<>jsonb_build_object('review_count',10,'average_rating',4.2) then raise exception 'CANCELLED_RATING_INCLUDED';end if;
  if public.public_provider_review_summary(null,null)<>jsonb_build_object('review_count',0,'average_rating',null) then raise exception 'UNSCOPED_RATING';end if;
  if not exists(select 1 from provider_reviews where id=latest and note='Private owner feedback') then raise exception 'ORIGINAL_FEEDBACK_LOST';end if;
end $test$;
rollback;
