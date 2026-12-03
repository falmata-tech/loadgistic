-- Verify the ordinary read APIs with the selected local business users.
do $readback$
declare e jsonb; v uuid; w record; row_data jsonb; r record; granted boolean; directory_row jsonb; history_value jsonb; directory_count integer:=0;
begin
  for e in select value from jsonb_array_elements(current_setting('loadgistic.example_operations')::jsonb) loop
    v:=(e->'ids'->>'vehicle')::uuid;
    for w in select * from example_workspaces loop
      select q.payload into row_data from public.business_capacity_filtered_page(w.actor,w.workspace,null,null,100,'{}') q where q.payload->>'vehicle_id'=v::text;
      granted:=w.kind=e->>'viewer';
      if (row_data is not null)<>granted then raise exception 'EXAMPLE_PRIVATE_PROJECTION % %',e->>'vehicle',w.kind;end if;
      if not granted then continue;end if;
      if (row_data->>'available_percent')::integer is distinct from (e->>'space')::integer
        or jsonb_array_length(row_data->'planned_legs')<>jsonb_array_length(e->'plans')
        then raise exception 'EXAMPLE_ROUTE_PROJECTION %',e->>'vehicle';end if;
      if (e->>'space')::integer between 1 and 99 and row_data->>'partial_load_owners' is distinct from
         (case w.kind when 'broker' then 'VERIFIED' else 'UNVERIFIED' end) then raise exception 'EXAMPLE_ABOARD_PROJECTION';end if;
      for r in select * from public.cargo_photo_vehicle_routes(v) loop
        if (public.cargo_photo_business_summary(w.actor,w.workspace,v,r.route_id)->'photo'->>'id' is not null) <>
          (case when r.is_current then (e->>'currentPhoto')::boolean else coalesce((e->'plans'->(r.route_order::int-1)->>'photo')::boolean,false) end)
          then raise exception 'EXAMPLE_PHOTO_PROJECTION %',e->>'vehicle';end if;
      end loop;
    end loop;
  end loop;
  for directory_row in select x from public.transporter_directory_page('','sheger-freight-network-01')x union all select x from public.transporter_directory_page('','fikru-desta-transport')x loop
    directory_count:=directory_count+1;history_value:=directory_row->'history';
    if (history_value->>'brokers')::integer<1 or (history_value->>'deliveries')::integer<1
      or directory_row::text ~ '"(available_percent|location_lat|planned_legs|partial_load_owners|route_instance_id|storage_path|driver_user_id)"'
      then raise exception 'EXAMPLE_DIRECTORY_PROJECTION';end if;
  end loop;
  if directory_count<>2 then raise exception 'EXAMPLE_DIRECTORY_MISSING';end if;
  select * into strict w from example_workspaces where kind='broker';
  if not exists(select 1 from public.business_capacity_filtered_page(w.actor,w.workspace,null,null,100,'{"route_scope":"PLANNED","status":"FULL"}') q where q.payload->>'status'='PARTIAL')
    then raise exception 'EXAMPLE_FUTURE_FULL_FILTER';end if;
end $readback$;
