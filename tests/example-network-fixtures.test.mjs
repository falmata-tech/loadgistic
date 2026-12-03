import assert from 'node:assert/strict';
import test from 'node:test';
import {bindExampleNetwork,exampleNetworkManifest,localExampleUuid} from '../scripts/example-network-fixtures.mjs';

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
