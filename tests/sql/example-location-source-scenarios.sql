-- Exercise an opted-in managed example through the regular reader, filter and
-- provider workspace. No existing source or location survives this transaction.
begin;
do $test$
declare fixture record; source text; wanted text; other text; selected jsonb; got jsonb; criteria jsonb; denied boolean:=false;
begin
 select row.id,row.vehicle_id,row.provider_handle into strict fixture
 from public.public_capacity_page('{"example_itineraries":true}',null,null,16) data
 cross join lateral jsonb_to_record(data.payload) as row(id uuid,vehicle_id uuid,provider_handle text,location_source text)
 where exists(select 1 from public.example_market_vehicle_ids() v where v.vehicle_id=row.vehicle_id) limit 1;
 criteria:=jsonb_build_object('vehicle_ids',jsonb_build_array(fixture.vehicle_id));
 update public.capacities set location_source='EXAMPLE',location_lat=9.03,location_lng=38.74 where id=fixture.id;
 foreach source in array array['GPS','MOBILE'] loop
  other:=case when source='GPS' then 'MOBILE' else 'GPS' end;
  update public.capacities set example_location_source=source where id=fixture.id;
  foreach wanted in array array[source,other] loop
   select payload into got from public.public_capacity_page(criteria||jsonb_build_object('location_source',wanted),null,null,16)
    where payload->>'id'=fixture.id::text;
   if (wanted=source) is distinct from (got is not null) or got is not null and (got->>'example_location_source'<>source or got->>'location_source'<>'EXAMPLE' or (got->>'location_is_demo')::boolean is not true)
    then raise exception 'EXAMPLE_LOCATION_FILTER_OR_PROVENANCE_MISMATCH %',wanted;end if;
  end loop;
 end loop;
 select payload into selected from public.public_capacity_page(criteria,null,null,16) where payload->>'id'=fixture.id::text;
 if not public.capacity_published_source_matches(selected,'{"location_source":"MOBILE"}') or public.capacity_published_source_matches(selected-'location_lat','{"location_source":"MOBILE"}')
 or public.capacity_published_source_matches(selected-'example_location_source','{"location_source":"GPS,MOBILE"}') then raise exception 'UNCERTAIN_OR_HIDDEN_SOURCE_MATCHED';end if;
 if exists(select 1 from public.transporter_directory_page('',fixture.provider_handle) p where to_jsonb(p)::text like '%"example_location_source"%') then raise exception 'DIRECTORY_CONTAINS_OPERATIONAL_SOURCE';end if;
 -- A normal telemetry write can replace the stationary position directly.
 update public.capacities set location_source='TELEMATICS' where id=fixture.id;
 if exists(select 1 from public.capacities where id=fixture.id and example_location_source is not null) then raise exception 'REAL_SOURCE_RETAINED_ILLUSTRATION';end if;
 begin update public.capacities set example_location_source='MOBILE' where id=fixture.id;
 exception when check_violation then denied:=true;end;
 if not denied then raise exception 'REAL_SOURCE_ACCEPTED_ILLUSTRATION';end if;
 if public.capacity_published_source_matches('{"location_source":"TELEMATICS","example_location_source":"MOBILE"}','{"location_source":"MOBILE"}') or
  not public.capacity_published_source_matches('{"location_source":"DEVICE_OBSCURED"}','{"location_source":"MOBILE"}') then raise exception 'DEVICE_SOURCE_FILTER_CHANGED';end if;
 raise notice 'PASS public filters, source provenance, device takeover and private directory boundaries';
end $test$;
rollback;
