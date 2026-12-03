// Produce SQL for review. This script has no network access and never executes SQL.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import market from '../resources/fixtures/managed-market.json' with {type:'json'};
import {exampleNetworkManifest,bindExampleNetwork} from './example-network-fixtures.mjs';
import {importableFixtureCapacity} from './fixture-capacity-plans.mjs';
import {pilotUuid,PRODUCTION_PILOT_SOURCE} from './production-pilot-policy.mjs';
import {ensureIndependentVehicleAssignments} from './fixture-market-policy.mjs';

const tables=market.tables;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const hostedId=key=>key==null?null:uuid.test(key)?key:pilotUuid(key);
const literal=value=>"'"+String(value).replaceAll("'","''")+"'";
const assignments=ensureIndependentVehicleAssignments(tables.vehicles,tables.provider_profiles,tables.driver_vehicle_assignments);
const reportByVehicle=new Map(tables.capacities.map(report=>[report.vehicle_id,report]));
const inventory=tables.vehicles.map(vehicle=>{
  const owner=vehicle.organization_id
    ?tables.memberships.find(m=>m.organization_id===vehicle.organization_id&&m.membership_role==='OWNER')?.user_id
    :tables.provider_profiles.find(p=>p.id===vehicle.provider_profile_id)?.user_id;
  const driver=assignments.find(a=>a.vehicle_id===vehicle.id&&Number(a.active)===1)?.driver_user_id;
  if(!owner||!driver||!reportByVehicle.has(vehicle.id))throw Error('INCOMPLETE_EXAMPLE_SOURCE '+vehicle.id);
  return {key:vehicle.id,vehicle:hostedId(vehicle.id),organization:hostedId(vehicle.organization_id),
    profile:hostedId(vehicle.provider_profile_id),owner,driver};
});

const expected=`jsonb_to_recordset(${literal(JSON.stringify(inventory))}::jsonb)
 as expected(key text,vehicle uuid,organization uuid,profile uuid,owner text,driver text)`;
const owners=[...new Map(inventory.map(row=>[row.organization||row.profile,
  {organization:row.organization,profile:row.profile,owner:row.owner}])).values()];
const knownOwners=`jsonb_to_recordset(${literal(JSON.stringify(owners))}::jsonb)
 as scope(organization uuid,profile uuid,owner text)`;
const trusted=`u.deleted_at is null and u.raw_app_meta_data->>'fixture_source'=${literal(PRODUCTION_PILOT_SOURCE)}`;

// This query also works before the directory migration. Only a known vehicle,
// its reviewed example owner and the matching provider report can return data.
const snapshot=`select expected.key,v.id as vehicle_id,v.organization_id,v.provider_profile_id as profile_id,owner_actor.fixture_key as owner_key,
  exists(select 1 from public.company_pages page where page.organization_id is not distinct from v.organization_id
   and page.provider_profile_id is not distinct from v.provider_profile_id) as has_profile_page,c.id as report_id,c.updated_at as updated_at,
 coalesce(c.market_status,c.status::text) as status, v.active, v.publication_status,
 c.updated_by as reporter_id,reporter.raw_user_meta_data->>'fixture_key' as reporter_key,
 driver.id as driver_id,driver.raw_user_meta_data->>'fixture_key' as driver_key,
 assignment.id as assignment_id, owner_actor.id as owner_id,
 case when c.availability_geometry='ROUTE' and jsonb_typeof(c.current_route_points_json)='array' then
  jsonb_array_length(c.current_route_points_json) between 2 and 5 and
  (select count(*)=count(distinct nullif(trim(p->>'place_ref'),'')) and bool_and(
    nullif(trim(p->>'label'),'') is not null and case when jsonb_typeof(p->'lat')='number' and jsonb_typeof(p->'lng')='number'
     then (p->>'lat')::numeric between -90 and 90 and (p->>'lng')::numeric between -180 and 180 else false end)
   from jsonb_array_elements(c.current_route_points_json) p)
 else false end as usable
 from ${expected}
 join public.vehicles v on v.id=expected.vehicle
 left join ${knownOwners} on v.organization_id is not distinct from scope.organization and v.provider_profile_id is not distinct from scope.profile
 join lateral (
  select u.id,u.raw_user_meta_data->>'fixture_key' as fixture_key from auth.users u join public.profiles p on p.id=u.id and p.active
  where ${trusted} and (
   u.raw_user_meta_data->>'fixture_key'=scope.owner
   or scope.owner is null and v.organization_id is null and v.provider_profile_id is not null
      and p.role='DRIVER' and p.drives_truck and u.raw_user_meta_data->>'fixture_key'=expected.driver
  ) and (
    exists(select 1 from public.provider_profiles own where own.id=v.provider_profile_id and own.user_id=u.id)
    or exists(select 1 from public.organization_members own where own.organization_id=v.organization_id and own.user_id=u.id and own.membership_role='OWNER')
     and not exists(select 1 from public.organization_members other where other.organization_id=v.organization_id
        and other.membership_role='OWNER' and other.user_id<>u.id))
 ) owner_actor on true
 left join lateral(select * from public.capacities c where c.vehicle_id=v.id order by c.updated_at desc,c.id desc limit 1)c on
  c.provider_organization_id is not distinct from v.organization_id and c.provider_profile_id is not distinct from v.provider_profile_id
 left join auth.users driver on driver.id=public.capacity_active_driver_id(v.id) and driver.deleted_at is null
  and driver.raw_app_meta_data->>'fixture_source'=${literal(PRODUCTION_PILOT_SOURCE)}
 left join public.driver_vehicle_assignments assignment on assignment.vehicle_id=v.id and assignment.active and assignment.driver_user_id=driver.id
 left join auth.users reporter on reporter.id=c.updated_by and reporter.deleted_at is null
  and reporter.raw_app_meta_data->>'fixture_source'=${literal(PRODUCTION_PILOT_SOURCE)}`;

export const inspectHostedExamples=()=>`begin read only;\nset local statement_timeout='20s';\n${snapshot} order by expected.key;\nrollback;\n`;
// Shared read-only authority boundary for recurring and one-time fixture releases.
export {snapshot as hostedExampleSnapshot,inventory as hostedExampleInventory};

export function planHostedExamples(rows){
  if(!Array.isArray(rows)||rows.length!==inventory.length)throw Error('HOSTED_EXAMPLE_INVENTORY_CHANGED');
  const byKey=new Map(rows.map(row=>[row.key,row]));
  const named=new Map(exampleNetworkManifest().repairs.map(row=>[row.vehicle,row]));
  const repairs=[];
  const knownDrivers=new Set(inventory.map(row=>row.driver));
  for(const source of inventory){
    const saved=byKey.get(source.key);
    const actualOwner=saved&&owners.find(owner=>owner.owner===saved.owner_key&&owner.organization===saved.organization_id&&owner.profile===saved.profile_id);
    // Some pilot fleet drivers became self-managed owners of that same truck.
    const transitioned=saved&&saved.organization_id===null&&uuid.test(saved.profile_id)&&saved.owner_key===source.driver&&(
      saved.owner_id===saved.driver_id||saved.status==='OFF_DUTY'&&saved.driver_id===null&&saved.driver_key===null);
    if((!actualOwner&&!transitioned)||saved.vehicle_id!==source.vehicle||!uuid.test(saved.owner_id)||saved.owner_key===saved.driver_key&&saved.owner_id!==saved.driver_id)throw Error('HOSTED_EXAMPLE_OWNER_CHANGED '+source.key);
    if(!saved.active||!['EMPTY','PARTIAL','FULL'].includes(saved.status)||saved.usable===true)continue;
    const original=reportByVehicle.get(source.key);
    if(!uuid.test(saved.report_id)||!uuid.test(saved.reporter_id)||!saved.reporter_key||
      ![saved.owner_key,saved.driver_key,original.updated_by].includes(saved.reporter_key)||
      !knownDrivers.has(saved.driver_key)||!uuid.test(saved.driver_id)||!Number.isFinite(Date.parse(saved.updated_at))){
      throw Error('HOSTED_EXAMPLE_REPORT_SCOPE_CHANGED '+source.key);
    }
    const seed=importableFixtureCapacity(original);
    const stops=JSON.parse(seed.current_route_points_json).map(stop=>stop.place_ref);
    if(seed.availability_geometry!=='ROUTE'||stops.length<2||stops.length>5||new Set(stops).size!==stops.length)throw Error('AUTHORED_PLAN_REQUIRED '+source.key);
    const row=named.get(source.key)||{vehicle:source.key,report:original.id,organization:original.provider_organization_id,
      profile:original.provider_profile_id,status:saved.status,stops,movement:seed.movement_scope};
    const [bound]=bindExampleNetwork([{...row,status:saved.status}],key=>key===original.id?saved.report_id:hostedId(key));
    repairs.push({...bound,ids:{...bound.ids,organization:saved.organization_id,profile:saved.profile_id},
      same_actor:saved.owner_key===saved.driver_key,owner_id:saved.owner_id,driver_id:saved.driver_id,reporter_id:saved.reporter_id,updated_at:saved.updated_at});
  }
  return repairs;
}

export function planHostedRelease(rows,asOf){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||new Date(asOf+'T00:00:00Z').toISOString().slice(0,10)!==asOf)throw Error('EXAMPLE_ANCHOR_DATE_REQUIRED');
  const repairs=planHostedExamples(rows);
  const byKey=new Map(rows.map(row=>[row.key,row]));
  const operations=exampleNetworkManifest().operations.map(scenario=>{
    const saved=byKey.get(scenario.vehicle);
    const soleDriverOwner=saved.organization_id===null&&uuid.test(saved.profile_id)&&saved.owner_key===scenario.driver&&saved.owner_id===saved.driver_id;
    if(!saved.active||saved.has_profile_page!==true||!['EMPTY','PARTIAL','FULL'].includes(saved.status)||!saved.usable&& !repairs.some(r=>r.vehicle===scenario.vehicle)||
       saved.owner_key!==scenario.owner&&!soleDriverOwner||saved.driver_key!==scenario.driver||
       ![saved.driver_key,saved.owner_key].includes(saved.reporter_key)||
       ![saved.assignment_id,saved.report_id,saved.reporter_id,saved.driver_id].every(id=>uuid.test(id))||
       !Number.isFinite(Date.parse(saved.updated_at)))throw Error('HOSTED_OPERATION_SCOPE_CHANGED '+scenario.vehicle);
    // Only the planned-trip fields travel to hosted SQL. Photos, grants, actor roles
    // and shipment histories belong to the separate, isolated local role fixture.
    const scopeVehicles=rows.filter(row=>row.active&&row.organization_id===saved.organization_id&&row.profile_id===saved.profile_id)
      .map(row=>row.vehicle_id).sort();
    return {vehicle:scenario.vehicle,preview:scenario.preview===true,scopeVehicles,preferred:scenario.preferred,plans:scenario.plans.map(({day,inquiries,reserved,stops})=>({day,inquiries,reserved,stops})),
      ids:{vehicle:saved.vehicle_id,report:saved.report_id,organization:saved.organization_id,profile:saved.profile_id,owner:saved.owner_id,driver:saved.driver_id},
      same_actor:saved.owner_key===saved.driver_key,owner_id:saved.owner_id,driver_id:saved.driver_id,reporter_id:saved.reporter_id,assignment_id:saved.assignment_id,updated_at:saved.updated_at,status:saved.status};
  });
  return {asOf,repairs,operations};
}

export function hostedRepairSql({asOf,repairs,operations},commit=false){
  const repairBody=readFileSync(new URL('./example-network-repair.sql',import.meta.url),'utf8');
  const corridorBody=readFileSync(new URL('./example-network-corridors.sql',import.meta.url),'utf8');
  const tripBody=readFileSync(new URL('./example-network-trip.sql',import.meta.url),'utf8');
  return `begin;
set local lock_timeout='5s';
set local statement_timeout='45s';
-- The release command must also verify the linked project ref and migration manifest.
do $ledger$ begin
 if (select max(version)::integer from supabase_migrations.schema_migrations) is distinct from 283 then raise exception 'HOSTED_EXAMPLE_SCHEMA_CHANGED';end if;
end $ledger$;
create temporary table reviewed_examples on commit drop as
select entry from jsonb_array_elements(${literal(JSON.stringify(repairs))}::jsonb) entry;
create temporary table reviewed_trips on commit drop as
select entry from jsonb_array_elements(${literal(JSON.stringify(operations))}::jsonb) entry;
create temporary table guarded_examples on commit drop as select entry from reviewed_examples union all select entry from reviewed_trips;
-- Serialize publishing and assignment changes for these individual example vehicles.
select count(*) as locked_examples from (
 select v.id from public.vehicles v join guarded_examples p on v.id=(p.entry#>>'{ids,vehicle}')::uuid order by v.id for update of v
) locked;
do $review$ begin
 if exists(select 1 from guarded_examples p left join (${snapshot}) live on live.key=p.entry->>'vehicle'
  where live.vehicle_id is null or live.active is not true or live.organization_id is distinct from (p.entry#>>'{ids,organization}')::uuid
   or live.profile_id is distinct from (p.entry#>>'{ids,profile}')::uuid or (p.entry ? 'assignment_id' and live.assignment_id is distinct from (p.entry->>'assignment_id')::uuid) or (p.entry->>'same_actor'='true' and live.owner_id is distinct from live.driver_id) or (live.report_id,live.owner_id,live.driver_id,live.reporter_id,live.updated_at,live.status)
  is distinct from ((p.entry#>>'{ids,report}')::uuid,(p.entry->>'owner_id')::uuid,(p.entry->>'driver_id')::uuid,
   (p.entry->>'reporter_id')::uuid,(p.entry->>'updated_at')::timestamptz,p.entry->>'status')) then raise exception 'HOSTED_EXAMPLE_PREFLIGHT_DRIFT';end if;
end $review$;
select set_config('loadgistic.example_repairs',(select coalesce(jsonb_agg(entry),'[]')::text from reviewed_examples),true) is not null as plan_loaded;
${repairBody}
do $verify$ begin
 if exists(select 1 from reviewed_examples p left join public.capacities c on c.id=(p.entry#>>'{ids,report}')::uuid
   where c.id is null or not public.usable_planned_route(c.availability_geometry,c.current_route_points_json)
    or (select jsonb_agg(point->>'place_ref' order by n) from jsonb_array_elements(c.current_route_points_json) with ordinality s(point,n))
       is distinct from p.entry->'stops') then raise exception 'HOSTED_EXAMPLE_POSTCONDITION';end if;
end $verify$;
${corridorBody}
create temporary table applied_example_corridors on commit drop as
select entry,pg_temp.apply_example_network_corridors(entry,array(select jsonb_array_elements_text(entry->'scopeVehicles')::uuid)) as result
from reviewed_trips;
do $directory$ declare applied record; scope_handle text; listed boolean; directory jsonb; preferred jsonb; projection jsonb;
begin
 for applied in select * from applied_example_corridors loop
  if jsonb_array_length(applied.result) is distinct from jsonb_array_length(applied.entry->'preferred')
    then raise exception 'HOSTED_EXAMPLE_CORRIDOR_COUNT';end if;
  select coalesce(o.handle,p.handle),c.published and c.directory_listed and coalesce(o.public_visibility,p.public_visibility)='PUBLIC'
    and not coalesce(o.content_hidden,p.content_hidden,true) and not coalesce(o.review_workspace,p.review_workspace,true)
    and public.provider_scope_can_publish(c.organization_id,c.provider_profile_id)
    into strict scope_handle,listed from public.company_pages c
    left join public.organizations o on o.id=c.organization_id left join public.provider_profiles p on p.id=c.provider_profile_id
    where c.organization_id is not distinct from (applied.entry#>>'{ids,organization}')::uuid
    and c.provider_profile_id is not distinct from (applied.entry#>>'{ids,profile}')::uuid;
  select x into directory from public.transporter_directory_page('',scope_handle) x;
  if not listed then
   if directory is not null then raise exception 'HOSTED_EXAMPLE_UNLISTED_PROFILE';end if;
   continue;
  end if;
  for preferred in select value from jsonb_array_elements(applied.result) loop
   select jsonb_agg(jsonb_build_object('label',p->>'label','point',jsonb_build_array(p->'lng',p->'lat')) order by n) into projection
    from public.profile_routes r cross join lateral jsonb_array_elements(r.route_points_json) with ordinality s(p,n)
    where r.id=(preferred->>'route')::uuid;
   if not exists(select 1 from jsonb_array_elements(directory->'trucks') truck cross join lateral jsonb_array_elements(truck->'routes') route
    where truck->>'id'=applied.entry#>>'{ids,vehicle}' and route=projection)
    then raise exception 'HOSTED_EXAMPLE_DIRECTORY_READBACK %',applied.entry->>'vehicle';end if;
  end loop;
 end loop;
end $directory$;
${tripBody}
create temporary table applied_example_trips on commit drop as
select entry->>'vehicle' as vehicle,pg_temp.apply_example_network_trip(entry,${literal(asOf)}::date,
 (entry->>'assignment_id')::uuid,(entry#>>'{ids,report}')::uuid) as result from reviewed_trips;
do $readback$ begin
 if exists(select 1 from reviewed_trips r left join applied_example_trips t on t.vehicle=r.entry->>'vehicle'
 where t.result is null or jsonb_array_length(t.result->'legs') is distinct from jsonb_array_length(r.entry->'plans')
 or exists(select 1 from jsonb_array_elements(r.entry->'plans') with ordinality plan(p,i)
 where (t.result->'legs'->(i::integer-1)->'reserved') is distinct from p->'reserved'
 or (t.result->'legs'->(i::integer-1)->'inquiries') is distinct from p->'inquiries'
 or (select jsonb_agg(value->>'place_ref' order by n) from jsonb_array_elements(t.result->'legs'->(i::integer-1)->'route_points') with ordinality q(value,n)) is distinct from p->'stops'))
 then raise exception 'HOSTED_EXAMPLE_TRIP_POSTCONDITION';end if;
end $readback$;
select (select count(*) from reviewed_examples) as verified_example_routes,(select count(*) from applied_example_trips) as verified_itineraries,
 (select sum(jsonb_array_length(result)) from applied_example_corridors) as verified_preferred_corridors;
${commit?'commit':'rollback'};\n`;
}

// Only the route columns changed by the fixture repair enter the protected
// before-image. The snapshot guard is identical to the inspection's trust scope.
export function captureHostedExampleRoutes({repairs}){
  const columns='availability_geometry movement_scope current_route_points_json origin destination current_route_origin current_route_destination corridor origin_place_ref current_origin_place_ref origin_lat current_origin_lat origin_lng current_origin_lng destination_place_ref current_destination_place_ref destination_lat current_destination_lat destination_lng current_destination_lng local_place_ref local_place_label local_center_lat local_center_lng local_radius_km work_radius_km capacity_area_center_place_ref capacity_area_center_label capacity_area_center_lat capacity_area_center_lng capacity_area_boundary_json route_instance_id'.split(' ');
  return `begin read only;
set local statement_timeout='20s';
with approved as (select value as entry from jsonb_array_elements(${literal(JSON.stringify(repairs))}::jsonb)),
live as (${snapshot})
select p.entry->>'vehicle' as source_vehicle,c.id as report_id,c.updated_at,
 (select jsonb_object_agg(k,to_jsonb(c)->k) from jsonb_array_elements_text(${literal(JSON.stringify(columns))}::jsonb) k) as previous_route
 from approved p join live on live.key=p.entry->>'vehicle'
 join public.capacities c on c.id=live.report_id
 where live.vehicle_id=(p.entry#>>'{ids,vehicle}')::uuid and live.report_id=(p.entry#>>'{ids,report}')::uuid
 and live.owner_id=(p.entry->>'owner_id')::uuid and live.driver_id=(p.entry->>'driver_id')::uuid
 and live.reporter_id=(p.entry->>'reporter_id')::uuid and c.updated_at=(p.entry->>'updated_at')::timestamptz
 order by source_vehicle;
rollback;\n`;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [command,file,asOf,...extra]=process.argv.slice(2);
  if(command==='inspect'&&!file)process.stdout.write(inspectHostedExamples());
  else if(['plan','before','rehearse','apply'].includes(command)&&file&&asOf&&!extra.length){
    const plan=planHostedRelease(JSON.parse(readFileSync(file,'utf8')).rows,asOf);
    process.stdout.write(command==='plan'?JSON.stringify(plan,null,2)+'\n':command==='before'?captureHostedExampleRoutes(plan):hostedRepairSql(plan,command==='apply'));
  }else throw Error('Use inspect or plan|before|rehearse|apply with a protected inspection receipt and YYYY-MM-DD anchor.');
}
