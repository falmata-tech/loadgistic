-- FEAT-CAP-001. Confirm against the recipient and event that are current at commit.
begin;
set local lock_timeout='5s';

create or replace function public.publish_provider_capacity(actor_user_id uuid,command jsonb)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare
 saved_id uuid;
 saved public.capacities%rowtype;
begin
 if command->>'location_source' in ('MANUAL','MANUAL_ADMIN') or command ?| array[
  'manualLatitude','manualLongitude','approximateLatitude','approximateLongitude','manual_latitude','manual_longitude'
 ] then raise exception 'INVALID_TELEMATICS_INPUT';end if;
 if command->>'location_source'='DEVICE_OBSCURED' and coalesce((command->>'location_precision_km')::integer,0) not in (1,3,5,10,20)
 then raise exception 'INVALID_LOCATION_PRIVACY';end if;

 -- This command authorizes the publisher and locks the same vehicle as Loading.
 saved_id:=public.publish_provider_capacity_pre_radius163(actor_user_id,command);
 if command->'confirm_space' is distinct from 'true'::jsonb then return saved_id;end if;
 select * into strict saved from public.capacities where id=saved_id;
 if coalesce(saved.market_status,saved.status::text)='OFF_DUTY' then return saved_id;end if;

 if command ? 'capacity_review_event' then
  delete from public.capacity_review_tasks task
  where task.vehicle_id=saved.vehicle_id and task.event_id::text=command->>'capacity_review_event'
   and task.requested_at<=saved.updated_at
   and public.capacity_review_recipient(actor_user_id,task.vehicle_id,task.recorded_by);
  if not found then raise exception 'CAPACITY_REVIEW_CHANGED';end if;
 elsif exists (
  select 1 from public.capacity_review_tasks task where task.vehicle_id=saved.vehicle_id
   and public.capacity_review_recipient(actor_user_id,task.vehicle_id,task.recorded_by)
 ) then
  -- A form opened before Loading cannot refresh an estimate as if it reviewed the load.
  raise exception 'CAPACITY_REVIEW_CHANGED';
 end if;
 return saved_id;
exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'INVALID_LOCATION_PRIVACY';
end
$$;

notify pgrst,'reload schema';
commit;
