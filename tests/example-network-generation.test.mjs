import test from 'node:test';
import assert from 'node:assert/strict';
import market from '../resources/fixtures/managed-market.json' with {type:'json'};
import {buildExampleNetworkGeneration} from '../scripts/example-network-generation.mjs';
import {capacitySourceResponse} from '../src/lib/capacity-source-response.ts';

const inventory=market.tables.capacities.map(report=>({key:report.vehicle_id,status:report.market_status||report.status,available_percent:report.available_percent}));
const scope={inventory,asOf:'2026-12-03T01:00:00Z',releaseId:'test-run-1'};
test('every authored active vehicle gets one scheduled estimate and a current route',()=>{
  const result=buildExampleNetworkGeneration(scope);
  assert.equal(result.vehicles.length,143);
  for(const vehicle of result.vehicles){
    assert.ok(vehicle.current.stops.length>=2);
    assert.equal(vehicle.plans.length,1);
    assert.ok(vehicle.plans[0].day>0);
    assert.notDeepEqual(vehicle.plans[0].stops,vehicle.current.stops);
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
 assert.ok(result.vehicles.every(row=>row.exampleLocationSource==null));
  assert.ok(result.vehicles.slice(1).every(row=>row.plans.length===1));
  assert.throws(()=>buildExampleNetworkGeneration({...scope,inventory:[{key:'ordinary',status:'EMPTY'}]}),/UNKNOWN/);
  assert.throws(()=>buildExampleNetworkGeneration({...scope,inventory:[inventory[0],inventory[0]]}),/UNIQUE/);
});
test('explicitly authored device examples preserve coordinate provenance and older clients hide the illustrative point',()=>{
 const {vehicles}=buildExampleNetworkGeneration(scope);
 assert.equal(vehicles.filter(v=>v.exampleLocationSource==='GPS').length,43);
 assert.equal(vehicles.filter(v=>v.exampleLocationSource==='MOBILE').length,100);
 assert.equal(vehicles.find(v=>v.vehicle==='veh-public-fleet-01-2').exampleLocationSource,'GPS');
 assert.equal(vehicles.find(v=>v.vehicle==='veh-public-owner-05').exampleLocationSource,'MOBILE');
 const point={location_source:'EXAMPLE',example_location_source:'GPS',location_lat:9,location_lng:38,location_is_demo:true,
   location_update_stage:'MONTH',location_is_last_reported:true,location_updated_label:'Location updated within the past month',
   capacity_update_stage:'TODAY'};
 const actual={location_source:'DEVICE_OBSCURED',location_lat:8,location_lng:39,location_is_demo:false,location_update_stage:'MONTH',location_is_last_reported:true};
 assert.deepEqual(capacitySourceResponse({items:[point,actual]},new URLSearchParams('exampleLocations=1')).items,[point,actual]);
 const [hidden,unchanged]=JSON.parse(JSON.stringify(capacitySourceResponse({items:[point,actual]},new URLSearchParams()))).items;
 assert.equal(hidden.location_updated_label,null);assert.equal(hidden.location_update_stage,null);
 assert.equal(hidden.location_is_last_reported,null);assert.equal(hidden.capacity_update_stage,'TODAY');
 assert.equal(hidden.location_source,null);assert.equal(hidden.location_lat,null);assert.equal(hidden.location_lng,null);
 assert.equal(Object.hasOwn(hidden,'example_location_source'),false);assert.deepEqual(unchanged,actual);
});
