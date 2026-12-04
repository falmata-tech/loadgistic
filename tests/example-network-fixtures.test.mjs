import assert from 'node:assert/strict';
import test from 'node:test';
import {bindExampleNetwork,exampleFleetPreferences,exampleNetworkManifest,localExampleUuid} from '../scripts/example-network-fixtures.mjs';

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
  assert.deepEqual(bound.plans.map(p=>p.reserved),[65,100]);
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
