import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {canDissolve,createRun,moveStop,readRuns,runMarkers,runPath,toggleStop} from '../src/api/delivery-runs.ts';

const workspaceId=randomUUID(),vehicleId=randomUUID();
function delivery(name) {
 return {sessionId:randomUUID(),shipmentId:randomUUID(),vehicleId,vehicleLabel:'Box van',reference:'A1',
  pickup:'Kera',delivery:name,deliveryDate:'2027-01-14',hasProof:false,status:'IN_TRANSIT',cargoSummary:'Coffee',
  brokerReference:'INV-13',point:{latitude:9.03,longitude:38.75,kind:'CITY'}};
}
const a=delivery('Bole'),b=delivery('Mercato');
const assigned={shipmentId:a.shipmentId};
const stops=[{...a,recipient:'Receiving desk',plan:'DELIVER'},{...b,recipient:'West gate',plan:'RETURN'}];
const run={id:randomUUID(),revision:1,title:'City center',stops};
const view={canManage:false,page:1,hasMore:false,candidatePage:1,hasMoreCandidates:false,manifests:[run],candidates:[]};
test('one vehicle per run with 2–12 separate sessions and non-empty recipients',()=>{
 const start=toggleStop([],a);
 assert.equal(createRun(workspaceId,'Morning',start),null);
 assert.deepEqual(toggleStop(start,{...b,vehicleId:randomUUID()}),start);
 assert.deepEqual(toggleStop(start,a),[]);
 assert.equal(createRun(workspaceId,'Morning',toggleStop(start,b)),null);
 assert.equal(createRun(workspaceId,'Morning',[stops[0],stops[0]]),null);
 const twelve=Array.from({length:12},()=>({...delivery('A'),recipient:'Guest'}));
 assert.equal(toggleStop(twelve,b).length,12);
 assert.equal(createRun(workspaceId,'Morning',twelve).stops.length,12);
 assert.equal(createRun(workspaceId,'Morning',[...twelve,stops[0]]),null);
});
test('changing a stop position carries the recipient and sends no coordinates, proof, or request authority',()=>{
 const moved=moveStop(stops,1,-1);
 assert.equal(moveStop(stops,0,-1),stops);
 assert.deepEqual(createRun(workspaceId,' Morning ',moved),{action:'CREATE',workspaceId,title:'Morning',
  stops:[{sessionId:b.sessionId,recipient:'West gate'},{sessionId:a.sessionId,recipient:'Receiving desk'}]});
 assert.deepEqual(moveStop(moved,0,1),stops);
 assert.equal(canDissolve(run),true);
 assert.equal(canDissolve({...run,stops:[{...stops[0],status:'COMPLETED'},stops[1]]}),false);
});
test('assigned driver reads are limited to the selected live shipment and fail closed on malformed authority',()=>{
 assert.equal(runPath(assigned),'/api/tracking/manifests?shipmentId='+a.shipmentId);
 assert.deepEqual(readRuns({ok:true,data:view},assigned),view);
 assert.deepEqual(readRuns({ok:true,data:{...view,manifests:[]}},assigned).manifests,[]);
 for(const data of [{...view,candidates:[a]},{...view,canManage:true},
  {...view,manifests:[{...run,stops:[stops[1]]}]},
  {...view,manifests:[{...run,stops:[stops[0],{...stops[1],vehicleId:randomUUID()}]}]}])
  assert.equal(readRuns({ok:true,data},assigned),null);
 assert.equal(runPath({workspaceId},3,2),'/api/tracking/manifests?workspaceId='+workspaceId+'&page=3&candidatePage=2');
});
test('coincident map pins retain stop order without moving coordinates or failing for a missing point',()=>{
 assert.deepEqual(runMarkers([a,{...a,point:null},b]),[{coordinate:[38.75,9.03],indexes:[0,2]}]);
});
