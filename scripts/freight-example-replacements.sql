-- Compile using freightExampleReplacementSql(). Only the private operator
-- session can invoke the temp function. It neither sends mail nor changes Auth.
create or replace function pg_temp.replace_example_freight_vehicles(bindings jsonb,restore boolean default false) returns jsonb
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare manifest constant jsonb:=/*FREIGHT_EXAMPLE_MANIFEST*/;
 b jsonb; spec jsonb; actual jsonb; desired jsonb; original jsonb; vehicle public.vehicles; touched integer:=0;
begin
 if jsonb_typeof(bindings) is distinct from 'array' or jsonb_array_length(bindings)>jsonb_array_length(manifest)
  or (select count(*)<>count(distinct value->>'key') from jsonb_array_elements(bindings)) then raise exception 'EXACT_FREIGHT_BINDINGS_REQUIRED';end if;
 for b in select value from jsonb_array_elements(bindings) order by value->>'vehicle_id' loop
  select value into strict spec from jsonb_array_elements(manifest) where value->>'key'=b->>'key' and (value->'vehicle_ids')?(b->>'vehicle_id');
  if spec->'expected' is distinct from b->'expected' or spec->'next' is distinct from b->'next'
   or public.canonical_vehicle_number(spec->>'platform_number') is distinct from public.canonical_vehicle_number(b->>'platform_number') or not ((spec->'vehicle_ids') ? (b->>'vehicle_id'))
   then raise exception 'EXAMPLE_FREIGHT_BINDING_CHANGED';end if;
  select * into strict vehicle from public.vehicles v where v.id=(b->>'vehicle_id')::uuid
   and v.platform_number=public.canonical_vehicle_number(b->>'platform_number') and v.organization_id is not distinct from (b->>'organization_id')::uuid
   and v.provider_profile_id is not distinct from (b->>'provider_profile_id')::uuid and v.active for update;
  if not public.capacity_example_account(vehicle.organization_id,vehicle.provider_profile_id)
   or not exists(select 1 from public.profiles p join auth.users a on a.id=p.id
    where p.id=(b->>'controller_id')::uuid and p.active and a.deleted_at is null
     and a.raw_app_meta_data->>'fixture_source' in('loadgistic','loadgistic-production-pilot-v1')
     and (exists(select 1 from public.organization_members m where m.user_id=p.id and m.organization_id=vehicle.organization_id and m.membership_role='OWNER')
      or exists(select 1 from public.provider_profiles pr where pr.user_id=p.id and pr.id=vehicle.provider_profile_id)))
   then raise exception 'EXAMPLE_FREIGHT_OWNER_CHANGED';end if;
  original:=case when restore then spec->'next' else spec->'expected' end;desired:=case when restore then spec->'expected' else spec->'next' end;
  select jsonb_object_agg(k,to_jsonb(vehicle)->k) into actual from jsonb_object_keys(desired) k;
  if actual=desired then continue;end if;
  if actual is distinct from original then raise exception 'EXAMPLE_FREIGHT_IDENTITY_CHANGED';end if;
  update public.vehicles set make=desired->>'make',model=desired->>'model',label=desired->>'label',category=desired->>'category',
   cargo_configuration=desired->>'cargo_configuration',trailer_interchangeable=(desired->>'trailer_interchangeable')::boolean,
   supported_trailer_configurations=array(select jsonb_array_elements_text(desired->'supported_trailer_configurations')) where id=vehicle.id
   returning * into vehicle;
  select jsonb_object_agg(k,to_jsonb(vehicle)->k) into actual from jsonb_object_keys(desired) k;
  if actual is distinct from desired then raise exception 'EXAMPLE_FREIGHT_WRITE_MISMATCH';end if;
  touched:=touched+1;
 end loop;
 return jsonb_build_object('matched',jsonb_array_length(bindings),'changed',touched);
end $$;
