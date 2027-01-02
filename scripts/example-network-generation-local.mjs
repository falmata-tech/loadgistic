import market from '../resources/fixtures/managed-market.json' with {type:'json'};
import {buildExampleNetworkGeneration} from './example-network-generation.mjs';
import {FREIGHT_EXAMPLE_REPLACEMENTS,freightExampleReplacementSql} from './freight-vehicle-catalog.mjs';
import {exampleFleetPreferences,localExampleUuid} from './example-network-fixtures.mjs';

const localParcelKeys=new Set(FREIGHT_EXAMPLE_REPLACEMENTS.filter(entry=>
  entry.scope==='local'&&['Courier car','Courier motorcycle'].includes(entry.next.cargo_configuration)
).map(entry=>entry.key));

const localOnlyPreferences=new Map([['veh-trans-2',{
  organizationId:localExampleUuid('org-transporter'),
  preferred:[{key:'addis-local-distribution',scope:'TRUCK',stops:['osm:node/837433823','builtin:addis ababa']}]
}]]);

export function localExampleFreightSql(quote){
  const replacements=FREIGHT_EXAMPLE_REPLACEMENTS.filter(row=>row.scope==='local');
  return freightExampleReplacementSql()+`
select pg_temp.replace_example_freight_vehicles(coalesce(jsonb_agg(
  entry||jsonb_build_object('vehicle_id',v.id,'organization_id',v.organization_id,'provider_profile_id',v.provider_profile_id,
   'controller_id',(select u.id from auth.users u where u.deleted_at is null and u.raw_app_meta_data->>'fixture_source'='loadgistic'
   and (exists(select 1 from public.organization_members m where m.organization_id=v.organization_id and m.membership_role='OWNER' and m.user_id=u.id)
      or exists(select 1 from public.provider_profiles p where p.id=v.provider_profile_id and p.user_id=u.id))))),'[]'))
from jsonb_array_elements(${quote(JSON.stringify(replacements))}::jsonb) entry
join public.vehicles v on v.id=(entry->'vehicle_ids'->>0)::uuid and v.active;
`;
}

export function localExampleGenerationSql({anchor,releaseId,quote}){
  const sourceInventory=market.tables.vehicles.map(vehicle=>{
    const report=market.tables.capacities.find(row=>row.vehicle_id===vehicle.id);
    return {key:vehicle.id,status:report.market_status??report.status,available_percent:report.available_percent};
  });
  const generation=buildExampleNetworkGeneration({asOf:anchor,releaseId,inventory:sourceInventory});
  const preferences=exampleFleetPreferences();
  const rows=generation.vehicles.map(row=>{
    const local=localOnlyPreferences.get(row.vehicle);
    // Small couriers return along their local delivery route. Never borrow a
    // long intercity trip from the freight catalogue for a parcel vehicle.
    const parcel=localParcelKeys.has(row.vehicle);
    const plans=parcel && row.current ? row.plans.map(leg=>({
      ...leg,stops:[...row.current.stops].reverse(),arrivalHour:leg.departureHour+2,
    })) : row.plans;
    return {...row,plans,vehicle_id:localExampleUuid(row.vehicle),preferred:local?.preferred??preferences.get(row.vehicle),preferredOrganization:local?.organizationId};
  });
  return `
select id from public.demo_world_control where id=1 for update;
do $generation$
declare e jsonb; bound jsonb; v public.vehicles; c public.capacities; pairing public.driver_vehicle_assignments;
 owner_id uuid; driver uuid; result jsonb; count_active int:=0; count_retired int:=0; stamp timestamptz:=${quote(generation.asOf)};
begin
 select coalesce(min((a.details->>'asOf')::timestamptz),stamp) into stamp
 from public.audit_logs a where a.action='EXAMPLE_NETWORK_GENERATION' and a.details->>'generation'=${quote(releaseId)};
 for e in select value from jsonb_array_elements(${quote(JSON.stringify(rows))}::jsonb) order by value->>'vehicle_id' loop
  select * into strict v from public.vehicles where id=(e->>'vehicle_id')::uuid for update;
  if not v.active then count_retired:=count_retired+1;continue;end if;
  select * into strict c from public.capacities where vehicle_id=v.id order by updated_at desc,id desc limit 1;
  driver:=public.capacity_active_driver_id(v.id);
  select id into strict owner_id from auth.users u where u.deleted_at is null and u.raw_app_meta_data->>'fixture_source'='loadgistic'
   and (exists(select 1 from public.organization_members m where m.organization_id=v.organization_id and m.membership_role='OWNER' and m.user_id=u.id)
    or exists(select 1 from public.provider_profiles p where p.id=v.provider_profile_id and p.user_id=u.id));
  select * into strict pairing from public.driver_vehicle_assignments a where a.vehicle_id=v.id and a.driver_user_id=driver and a.active;
  if not exists(select 1 from auth.users u where u.id=c.updated_by and u.deleted_at is null and u.raw_app_meta_data->>'fixture_source'='loadgistic') then
   raise exception 'LOCAL_EXAMPLE_REPORTER_CHANGED %',e->>'vehicle';end if;
  bound:=e||jsonb_build_object('ids',jsonb_build_object('vehicle',v.id,'owner',owner_id,'driver',driver,'organization',v.organization_id,'profile',v.provider_profile_id));
  if e?'preferred' then
   if e?'preferredOrganization' and v.organization_id is distinct from (e->>'preferredOrganization')::uuid then
    raise exception 'LOCAL_EXAMPLE_CORRIDOR_OWNER_CHANGED %',e->>'vehicle';end if;
   perform pg_temp.apply_example_network_corridors(bound,array[v.id]);
  end if;
  if coalesce(c.market_status,c.status::text)='OFF_DUTY' then bound:=bound||'{"current":null,"plans":[],"preview":false}'::jsonb;
  else bound:=jsonb_set(bound,'{current,status}',to_jsonb(coalesce(c.market_status,c.status::text)));end if;
  result:=pg_temp.apply_example_network_generation(bound,stamp,${quote(releaseId)},pairing.id,c.id);
  if not exists(select 1 from public.capacities n where n.id=(result->>'report')::uuid and n.vehicle_id=v.id
   and n.visibility=c.visibility and n.updated_at>=stamp and n.updated_at<=clock_timestamp()+interval '2 minutes')
   or (coalesce(c.market_status,c.status::text)<>'OFF_DUTY' and (result->>'planned')::int<>1) then
   raise exception 'LOCAL_EXAMPLE_GENERATION_READBACK %',e->>'vehicle';end if;
  count_active:=count_active+1;
 end loop;
 if count_active+count_retired<>${rows.length} then raise exception 'LOCAL_EXAMPLE_GENERATION_INCOMPLETE';end if;
 raise notice 'Confirmed % active vehicle reports and % retired vehicles for generation %',count_active,count_retired,${quote(releaseId)};
end $generation$;
`;
}
