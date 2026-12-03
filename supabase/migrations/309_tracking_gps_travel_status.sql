-- FEAT-TRK-001. Travel progress and GPS observations are independent events.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- Inspect the authorized source before a legacy payload reaches the phone
-- wrappers. The private writers repeat the source check under their existing
-- shipment row lock, preserving the demo/telematics acquisition order.
create function public.tracking_phone_report_source(actor_id uuid, shipment_id uuid)
returns text language plpgsql stable security definer set search_path='' as $$
begin
  if public.provider_tracking_actor_owns_shipment(actor_id,shipment_id) is not true then raise exception 'NOT_FOUND';end if;
  return (select p.tracking_location_source from public.provider_shipments p
    where p.id=shipment_id and p.tracking_mode='LOCATION_AND_STATUS');
end;
$$;
revoke all on function public.tracking_phone_report_source(uuid,uuid) from public,anon,authenticated,service_role;

do $migration$
declare item record; definition text;
begin
  for item in select * from (values
    ('public.update_provider_tracking_status_pre_phone157(uuid,uuid,jsonb)','e50a109d348689d70e30725fa14c51da'),
    ('public.update_provider_tracking_status(uuid,uuid,jsonb)','088dfa3a65af950386a79cfe5a648be7'),
    ('public.update_provider_tracking_location_pre_phone157(uuid,uuid,jsonb)','6900b2b0ddf2223a750ef9848f1cbe31'),
    ('public.update_provider_tracking_location(uuid,uuid,jsonb)','174330754664ab0ff854db7b9ae5defc'),
    ('public.provider_tracking_detail(uuid,text)','6f4bac40f16e9bc5ad90b5ff5eeff6e4')
  ) as original(signature, digest) loop
    if (select md5(prosrc) from pg_proc where oid=to_regprocedure(item.signature)) is distinct from item.digest then
      raise exception 'TRACKING_TRAVEL_SOURCE_DRIFT: %',item.signature;
    end if;
  end loop;

  -- The inner transition already locks the shipment, validates the assigned
  -- driver, journey sequence and loading proof, and saves its status and audit.
  -- Skip only the mobile observation block when the agreement selects hardware.
  definition:=pg_get_functiondef('public.update_provider_tracking_status_pre_phone157(uuid,uuid,jsonb)'::regprocedure);
  definition:=replace(definition,$old$  if not found then raise exception 'NOT_FOUND'; end if;$old$,
    $new$  if not found then raise exception 'NOT_FOUND'; end if;
  if shipment.tracking_mode='LOCATION_AND_STATUS' and shipment.tracking_location_source='GPS'
     and location is not null and location<>'null'::jsonb then raise exception 'TRACKING_CHANGED';end if;$new$);

  definition:=replace(definition,
    '    location_area:=left(trim(coalesce(location->>''area'','''')),120);',
    E'    if shipment.tracking_location_source=''MOBILE'' then\n    location_area:=left(trim(coalesce(location->>''area'','''')),120);');
  definition:=replace(definition,E'    end if;\n  end if;\n\n  select greatest(clock_timestamp()',
    E'    end if;\n    end if;\n  end if;\n\n  select greatest(clock_timestamp()');
  execute definition;

  definition:=pg_get_functiondef('public.update_provider_tracking_location_pre_phone157(uuid,uuid,jsonb)'::regprocedure);
  definition:=replace(definition,$old$  if shipment.assigned_driver_user_id<>actor_user_id then$old$,
    $replacement$  if shipment.tracking_mode='LOCATION_AND_STATUS' and shipment.tracking_location_source='GPS' then
    raise exception 'TRACKING_GPS_LOCATION_AUTOMATIC';
  end if;
  if shipment.assigned_driver_user_id<>actor_user_id then$replacement$);
  execute definition;

  -- The source is private provider command context, even before any device fix.
  -- The existing detail resolver establishes actor authority first.
  definition:=pg_get_functiondef('public.provider_tracking_detail(uuid,text)'::regprocedure);
  definition:=replace(definition,$old$return result||jsonb_build_object('partial_load_owners',$old$,
    $new$return result||jsonb_build_object('tracking_location_source',(select p.tracking_location_source from public.provider_shipments p
      where p.id=shipment_id and p.tracking_mode='LOCATION_AND_STATUS'),'partial_load_owners',$new$);
  execute definition;
end;
$migration$;

create or replace function public.update_provider_tracking_status(actor_user_id uuid,target_shipment_id uuid,command jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if command->'location' is not null and command->'location'<>'null'::jsonb then
    if public.tracking_phone_report_source(actor_user_id,target_shipment_id)='GPS' then
      command:=command-'location';
    elsif coalesce((command->'location'->>'precision_km')::integer,0) not in(1,3,5,10) then
      raise exception 'TRACKING_DEVICE_LOCATION_REQUIRED';
    end if;
  end if;
  return public.update_provider_tracking_status_pre_radius163(actor_user_id,target_shipment_id,command);
exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'TRACKING_DEVICE_LOCATION_REQUIRED';
end;
$$;

create or replace function public.update_provider_tracking_location(actor_user_id uuid,target_shipment_id uuid,command jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if public.tracking_phone_report_source(actor_user_id,target_shipment_id)='GPS' then
    raise exception 'TRACKING_GPS_LOCATION_AUTOMATIC';
  end if;
  if coalesce((command->>'precision_km')::integer,0) not in(1,3,5,10) then raise exception 'TRACKING_DEVICE_LOCATION_REQUIRED';end if;
  return public.update_provider_tracking_location_pre_radius163(actor_user_id,target_shipment_id,command);
exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'TRACKING_DEVICE_LOCATION_REQUIRED';
end;
$$;
commit;
