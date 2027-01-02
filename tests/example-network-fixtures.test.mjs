import assert from 'node:assert/strict';
import test from 'node:test';
import {bindExampleNetwork,exampleFleetPreferences,exampleNetworkManifest,localExampleUuid} from '../scripts/example-network-fixtures.mjs';
import {FREIGHT_EXAMPLE_REPLACEMENTS,freightExampleReplacement} from '../scripts/freight-vehicle-catalog.mjs';
import {localExampleGenerationSql} from '../scripts/example-network-generation-local.mjs';

test('the archived 17 partial and 13 empty reports receive only authored ordered planned stops',()=>{
  const {repairs}=exampleNetworkManifest();
  assert.equal(repairs.filter(row=>row.status==='PARTIAL').length,17);
  assert.equal(repairs.filter(row=>row.status==='EMPTY').length,13);
  assert.equal(new Set(repairs.map(row=>row.report)).size,repairs.length);
  for(const row of repairs){
    assert.ok(row.profile?!row.organization:row.organization);
    assert.ok(row.stops.length>=2&&row.stops.length<=5);
    assert.equal(new Set(row.stops).size,row.stops.length);
  }
});
test('binding selected fixture scenarios never supplies implicit target IDs',()=>{
  const {operations}=exampleNetworkManifest();const row=operations[0];
  assert.throws(()=>bindExampleNetwork([row],()=>null),/Missing example binding/);
  const [bound]=bindExampleNetwork([row],localExampleUuid);
  assert.equal(bound.ids.vehicle,'c20f7238-5bb7-41d2-aa59-dbfcd530c77b');
  assert.equal(bound.ids.profile,null);
  assert.equal(bound.space,45);
  assert.deepEqual(bound.plans.map(p=>p.reserved),[100]);
});

test('each demo fleet has vehicle-specific public corridors with stable service coverage',()=>{
  const entries=exampleFleetPreferences();
  assert.equal(entries.size,117);
  assert.deepEqual(entries.get('veh-public-fleet-01-1')[0].stops,['builtin:addis ababa','builtin:ambo','builtin:nekemte','builtin:gimbi','builtin:assosa']);
  assert.equal(entries.has('veh-public-fleet-01-2'),false);
  for(let fleet=1;fleet<=8;fleet++){
    const routes=[...entries].filter(([key])=>key.startsWith(`veh-public-fleet-0${fleet}-`)).map(([,routes])=>routes[0]);
    assert.ok(routes.every(route=>route.scope==='TRUCK'));
    assert.ok(new Set(routes.map(route=>route.stops.join('|'))).size>=5);
  }
});

test('local refresh adds one legacy fleet corridor without adding a hosted target or replacing the area',()=>{
  let rows;
  const sql=localExampleGenerationSql({anchor:'2026-12-04T12:00:00Z',releaseId:'local-corridor-test',quote:value=>{
    if(value.startsWith('[{'))rows=JSON.parse(value);
    return "'"+value.replaceAll("'","''")+"'";
  }});
  const placed=rows.filter(row=>row.preferredOrganization);
  assert.equal(placed.length,1);
  assert.equal(placed[0].vehicle,'veh-trans-2');
  assert.equal(placed[0].vehicle_id,localExampleUuid('veh-trans-2'));
  assert.equal(placed[0].preferredOrganization,localExampleUuid('org-transporter'));
  assert.deepEqual(placed[0].preferred,[{key:'addis-local-distribution',scope:'TRUCK',stops:['osm:node/837433823','builtin:addis ababa']}]);
  assert.equal(rows.find(row=>row.vehicle==='veh-trans-1').preferred,undefined);
  assert.equal(exampleFleetPreferences().has('veh-trans-2'),false);
  assert.equal(exampleNetworkManifest().operations.some(row=>row.vehicle==='veh-trans-2'),false);
  assert.match(sql,/v\.organization_id is distinct from \(e->>'preferredOrganization'\)::uuid/);
});

test('only four designated local couriers get short return legs and valid identities',()=>{
  let rows;
  localExampleGenerationSql({anchor:'2026-12-31T12:00:00Z',releaseId:'parcel-preview',quote:value=>{
    if(value.startsWith('[{'))rows=JSON.parse(value);
    return "'"+value.replaceAll("'","''")+"'";
  }});
  const couriers=FREIGHT_EXAMPLE_REPLACEMENTS.filter(plan=>plan.next.cargo_configuration.startsWith('Courier '));
  assert.equal(couriers.length,4);
  for(const plan of couriers){
    assert.equal(plan.scope,'local');
    const source={key:plan.key,platform_number:plan.platform_number,vehicle_id:plan.vehicle_ids[0]};
    assert.deepEqual(freightExampleReplacement({...source,...plan.expected}).next,plan.next);
    assert.deepEqual(freightExampleReplacement({...source,...plan.next}).next,plan.next);
    assert.throws(()=>freightExampleReplacement({...source,...plan.next,model:'Changed'}),/IDENTITY_CHANGED/);
    const row=rows.find(entry=>entry.vehicle===plan.key);
    assert.equal(row.plans.length,1);
    const [leg]=row.plans;
    assert.deepEqual(leg.stops,[...row.current.stops].reverse());
    assert.equal(leg.arrivalHour-leg.departureHour,2);
  }
  assert.equal(freightExampleReplacement({key:'other',cargo_configuration:'Courier motorcycle'}),null);
});
