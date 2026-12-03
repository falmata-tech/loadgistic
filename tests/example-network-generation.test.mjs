import test from 'node:test';
import assert from 'node:assert/strict';
import market from '../resources/fixtures/managed-market.json' with {type:'json'};
import {buildExampleNetworkGeneration} from '../scripts/example-network-generation.mjs';

const inventory=market.tables.capacities.map(report=>({key:report.vehicle_id,status:report.market_status||report.status,available_percent:report.available_percent}));
const scope={inventory,asOf:'2026-12-03T01:00:00Z',releaseId:'test-run-1'};
test('every authored active vehicle gets two scheduled independent estimates and a current route',()=>{
  const result=buildExampleNetworkGeneration(scope);
  assert.equal(result.vehicles.length,143);
  for(const vehicle of result.vehicles){
    assert.ok(vehicle.current.stops.length>=2);
    assert.equal(vehicle.plans.length,2);
    assert.ok(vehicle.plans[0].day>0 && vehicle.plans[1].day>vehicle.plans[0].day);
    assert.notDeepEqual(vehicle.plans[0].stops,vehicle.plans[1].stops);
    for(const route of vehicle.plans){
      assert.ok(route.stops.length>=2 && route.stops.length<=5);
      assert.equal(new Set(route.stops).size,route.stops.length);
      assert.ok(route.reserved===null || Number.isInteger(route.reserved)&&route.reserved>=0&&route.reserved<=100);
    }
  }
  assert.deepEqual(buildExampleNetworkGeneration(scope),result);
});
test('retired examples preserve off-duty state and both private reviewer truck scenarios exclude public previews',()=>{
  const result=buildExampleNetworkGeneration({...scope,inventory:[{...inventory[0],active:false},
    {key:'review-independent',status:'EMPTY'},{key:'review-fleet',status:'PARTIAL',available_percent:45}]});
  assert.equal(result.vehicles[0].current,null);
  assert.ok(result.vehicles.every(row=>row.preview===false));
  assert.ok(result.vehicles.slice(1).every(row=>row.plans.length===2));
  assert.throws(()=>buildExampleNetworkGeneration({...scope,inventory:[{key:'ordinary',status:'EMPTY'}]}),/UNKNOWN/);
  assert.throws(()=>buildExampleNetworkGeneration({...scope,inventory:[inventory[0],inventory[0]]}),/UNIQUE/);
});
