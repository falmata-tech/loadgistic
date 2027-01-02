import test from 'node:test';
import assert from 'node:assert/strict';
import {foregroundCapacityDue, refreshForegroundCapacity} from '../src/location/foreground-capacity.ts';
import {capacityLocation} from '../src/location/privacy.ts';
import {backgroundLocationDue} from '../src/location/background-state.ts';
const now=2_000_000, truck={id:'assigned',canLocate:true,selectedLocationSource:'MOBILE',current:{status:'EMPTY'},location:{updatedAt:'',radius:20}};
test('capacity movement refresh requires assigned on-duty driver and ten-minute cadence',()=>{
 assert.equal(foregroundCapacityDue(truck,0,now),true);
 const local=until=>({...truck,current:{status:'EMPTY',capacityAreaUntil:new Date(until).toISOString()}});
 assert.equal(foregroundCapacityDue(local(now+1),0,now),true);
 assert.equal(foregroundCapacityDue(local(now),0,now),false);
 assert.equal(foregroundCapacityDue(local(now-1),0,now),false);
 for(const change of [{canLocate:false},{selectedLocationSource:null},{selectedLocationSource:'INFERRED'},{selectedLocationSource:'MANUAL'},{selectedLocationSource:'GPS'},{current:null},{current:{status:'OFF_DUTY'}},{current:{status:'UNKNOWN'}},{location:{radius:20,updatedAt:new Date(now-599999).toISOString()}}]) assert.equal(foregroundCapacityDue({...truck,...change},0,now),false);
 assert.equal(foregroundCapacityDue(truck,now-599999,now),false);
 assert.equal(foregroundCapacityDue({...truck,current:{status:'PARTIAL'}},now-600000,now),true);
});
test('fresh authority is checked before GPS; late foreground fixes never submit',async()=>{
 for(const denied of [[],[{...truck,canLocate:false}],[{...truck,current:{status:'OFF_DUTY'}}]]){
  let captures=0,saves=0;
  const result=await refreshForegroundCapacity({vehicleId:truck.id,lastAttempt:0,now,active:()=>true,read:async()=>({vehicles:denied}),capture:async()=>{captures++;},save:async()=>{saves++;}});
  assert.equal(result,'not-due');assert.equal(captures,0);assert.equal(saves,0);
 }
 for(const stopAt of ['read','capture']){
  let active=true,saves=0;
  const result=await refreshForegroundCapacity({vehicleId:truck.id,lastAttempt:0,now,active:()=>active,read:async()=>{if(stopAt==='read')active=false;return {vehicles:[truck]};},capture:async radius=>{active=false;return capacityLocation(9.03,38.74,10,radius);},save:async()=>{saves++;}});
  assert.equal(result,'paused');assert.equal(saves,0);
 }
});
test('movement pipeline transmits only obscured coordinates and preserves capacity fields',async()=>{
 const saves=[];
 for(const [lat,lng] of [[9.03,38.74],[8.54,39.27]]){
  assert.equal(await refreshForegroundCapacity({vehicleId:truck.id,lastAttempt:0,now,active:()=>true,read:async()=>({vehicles:[truck]}),capture:async radius=>capacityLocation(lat,lng,10,radius),save:async body=>saves.push(body)}),'saved');
  assert.deepEqual(saves.at(-1),{action:'LOCATION',vehicleId:truck.id,...capacityLocation(lat,lng,10,20)});
  assert.notEqual(saves.at(-1).approximateLat,lat);assert.notEqual(saves.at(-1).approximateLng,lng);
 }
 assert.notDeepEqual(saves[0],saves[1]);
});
test('movement refresh uses the saved Phone radius even with an older report at another radius',async()=>{
 const selected={...truck,selectedLocationPrecisionKm:3};
 const saved=[];
 for(const location of [null,truck.location]){
  const workspace={vehicles:[{...selected,location}]};
  await refreshForegroundCapacity({vehicleId:truck.id,lastAttempt:0,now,active:()=>true,read:async()=>workspace,capture:async radius=>capacityLocation(9.03,38.74,10,radius),save:async body=>saved.push(body)});
 }
 assert.equal(saved.length,2);
 assert.ok(saved.every(body=>body.locationPrecisionKm===3));
});
test('manual choice stops Capacity phone polling and a later phone choice resumes it',async()=>{
 const reads=[];
 for(const selectedLocationSource of ['MANUAL','MOBILE']){
  let captures=0;
  const result=await refreshForegroundCapacity({vehicleId:truck.id,lastAttempt:0,now,active:()=>true,read:async()=>{reads.push(selectedLocationSource);return{vehicles:[{...truck,selectedLocationSource}]};},capture:async radius=>{captures++;return capacityLocation(9.03,38.74,10,radius);},save:async()=>{}});
  assert.equal(result,selectedLocationSource==='MANUAL'?'not-due':'saved');
  assert.equal(captures,selectedLocationSource==='MANUAL'?0:1);
 }
 assert.deepEqual(reads,['MANUAL','MOBILE']);
 const activeShipmentLease={expiresAt:new Date(now+86400000).toISOString(),absoluteExpiresAt:new Date(now+86400000).toISOString(),lastAttempt:0};
 assert.equal(backgroundLocationDue(activeShipmentLease,now),true,'shipment Tracking cadence is independent of the Capacity source choice');
});
test('permission, capture and server denials do not retry a location mutation',async()=>{
 for(const boundary of ['capture','save']){
  let writes=0;
  await assert.rejects(refreshForegroundCapacity({vehicleId:truck.id,lastAttempt:0,now,active:()=>true,read:async()=>({vehicles:[truck]}),capture:async radius=>{if(boundary==='capture')throw new Error('permission denied');return capacityLocation(9.03,38.74,10,radius);},save:async()=>{writes++;throw new Error('assignment revoked');}}));
  assert.equal(writes,boundary==='capture'?0:1);
 }
});
