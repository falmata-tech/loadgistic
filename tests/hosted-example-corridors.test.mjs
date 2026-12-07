import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exampleFleetPreferences} from '../scripts/example-network-fixtures.mjs';
import {hostedExampleInventory} from '../scripts/prepare-hosted-example-network.mjs';
import {inspectHostedCorridors,planHostedCorridors,hostedCorridorSql,verifyHostedCorridors} from '../scripts/prepare-hosted-example-corridors.mjs';
import {pilotUuid} from '../scripts/production-pilot-policy.mjs';
import {LOADGISTIC_PROJECT} from '../scripts/lib/security-advisor.mjs';

const source='a'.repeat(40),release='corridor-test';
const meta=[LOADGISTIC_PROJECT,source,release];
const id=key=>pilotUuid('corridors-test/'+key);
const preferences=exampleFleetPreferences();
function receipt(){
 return {rows:hostedExampleInventory.filter(v=>preferences.has(v.key)).map(v=>({
  key:v.key,project_ref:LOADGISTIC_PROJECT,source_sha:source,release_id:release,schema:344,
  facts:{owner:id(v.owner),handle:'hosted-example-'+v.owner,page:id(v.organization),excluded:null,
   stops:preferences.get(v.key)[0].stops.map((place_ref,index)=>({place_ref,label:place_ref,lng:index,lat:index})),routes:[]}
 }))};
}

const sampleRoute={id:id('reused'),digest:'b'.repeat(64),matches:true,revision:1};
test('the offline receipt and plan are bound to the exact 117 source vehicles across eight original fleets',()=>{
 const sql=inspectHostedCorridors(...meta);
 assert.match(sql,/^begin read only;/);
 assert.match(sql,/fixture_source'='loadgistic-production-pilot-v1'/);
 assert.match(sql,/provider_capacity_place_points/);
 assert.match(sql,/business_vehicle_review_scope/);
 assert.match(sql,/s\.owner_key is distinct from w\.owner/);
 assert.doesNotMatch(sql,/p\.directory_listed is not true/);
 const data=receipt();
 data.rows[0].facts.routes.push(sampleRoute);
 data.rows[1].facts.excluded='DIRECTORY_UNPUBLISHED';
 const plan=planHostedCorridors(data,...meta);
 assert.equal(plan.entries.length,117);
 assert.equal(new Set(plan.entries.map(e=>e.organization)).size,8);
 assert.equal(plan.entries.filter(e=>e.facts.excluded!==null).length,1);
 assert.ok(plan.entries.every(e=>e.preferred.length===1&&e.preferred[0].scope==='TRUCK'));
 assert.deepEqual(plan.entries[0].facts.routes,[sampleRoute]);
 assert.ok(plan.entries.every(e=>/^[0-9a-f]{64}$/.test(e.intent)));
});

test('a missing vehicle, other project, wrong commit or changed ordered route cannot compile',()=>{
 assert.throws(()=>inspectHostedCorridors('other',source,release),/PROJECT/);
 assert.throws(()=>inspectHostedCorridors(LOADGISTIC_PROJECT,'short',release),/SOURCE/);
 for(const change of [
  r=>r.rows.pop(),r=>r.rows[0].key=r.rows[1].key,r=>r.rows[0].source_sha='b'.repeat(40),r=>r.rows[0].schema=311,
  ...[310,311,312,313,328,333,343,345].map(schema=>r=>r.rows.forEach(row=>{row.schema=schema;})),
  r=>r.rows[0].facts.stops.reverse(),r=>r.rows[0].facts.owner='ordinary-account',r=>r.rows[0].facts.routes.push(sampleRoute,sampleRoute)
 ]){
  const data=receipt();change(data);
  assert.throws(()=>planHostedCorridors(data,...meta),/HOSTED_CORRIDOR_/);
 }
 const plan=planHostedCorridors(receipt(),...meta);
 plan.entries[0].vehicle=id('ordinary-vehicle');
 assert.throws(()=>hostedCorridorSql(plan),/PLAN_CHANGED/);
});

test('baseline inspection is reviewable but forward and recovery require exact schema 344',()=>{
 for(const observed of [327,344]){
  const data=receipt();
  for(const row of data.rows)row.schema=observed;
  const plan=planHostedCorridors(data,...meta);
  assert.equal(plan.observedSchema,observed);
  assert.equal(plan.schema,344);
  assert.match(hostedCorridorSql(plan),/is distinct from 344/);
  assert.match(hostedCorridorSql(plan,{restore:true}),/is distinct from 344/);
  assert.match(verifyHostedCorridors(plan),/schema_migrations\)=344/);
  assert.match(verifyHostedCorridors(plan,{restored:true}),/schema_migrations\)=344/);
  assert.match(hostedCorridorSql(plan),/\|\|'-hosted-'\|\|'corridor-test'/);
 }
});

test('rehearsal and forward use the same guarded corridor command and independent public readback',()=>{
 const plan=planHostedCorridors(receipt(),...meta);
 const dry=hostedCorridorSql(plan),forward=hostedCorridorSql(plan,{commit:true});
 assert.equal(forward,dry.replace(/rollback;\n$/,'commit;\n'));
 for(const required of ['SERIALIZABLE','HOSTED_CORRIDOR_SCHEMA_CHANGED','HOSTED_CORRIDOR_BASELINE_CHANGED','HOSTED_CORRIDOR_POSTCONDITION',
  'HOSTED_CORRIDOR_PUBLIC_READBACK','HOSTED_CORRIDOR_EXTERNAL_SIDE_EFFECT','apply_example_network_corridors','EXAMPLE_CORRIDOR_EDITED',
  'array[(w.e->>\'vehicle\')::uuid]','HOSTED_EXAMPLE_CORRIDOR_VERIFIED','not exists(select 1 from jsonb_array_elements(w.facts->\'routes\')',
  'vehicle_driver_locations','telematics_positions','phone_location_bindings','telematics_device_assignments','telematics_location_sources']) assert.ok(dry.includes(required),required);
 assert.doesNotMatch(dry,/\b(?:insert into|update|delete from) (?:auth\.|public\.(?:capacities|vehicle_trip_plans|company_pages|vehicles|provider_shipments|cargo_space_photos))/i);
 const verify=verifyHostedCorridors(plan);
 assert.match(verify,/begin read only;/);
 assert.match(verify,/transporter_directory_page/);
 assert.match(verify,/public_preference_position/);
 assert.match(verify,/at_proposal and visible.route_position is not null/);
});

test('the inverse requires one matching post-image and removes only a route created by this release',()=>{
 const plan=planHostedCorridors(receipt(),...meta);
 const dry=hostedCorridorSql(plan,{restore:true}),restore=hostedCorridorSql(plan,{commit:true,restore:true});
 assert.equal(restore,dry.replace(/rollback;\n$/,'commit;\n'));
 for(const required of ['receipts=1 and not restored','receipt->>\'intent\'=e->>\'intent\'','not at_proposal',
  'if (w.receipt->>\'created\')::boolean then','manage_transporter_corridor','\'action\',\'REMOVE\'',
  '\'revision\',(w.receipt->>\'revision\')::integer','HOSTED_EXAMPLE_CORRIDOR_RESTORED','not at_baseline or not restored'])
  assert.ok(dry.includes(required),required);
 assert.doesNotMatch(dry,/delete from public\.(?:audit_logs|profile_routes|capacities)|create function pg_temp\.apply_example_network_corridors/);
 assert.match(verifyHostedCorridors(plan,{restored:true}),/at_baseline and restored/);
});
