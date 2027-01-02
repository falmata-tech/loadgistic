import assert from 'node:assert/strict';
import test from 'node:test';
import {selectDelivery,moveStop,deliveryPins,canDissolve} from '../src/lib/tracking-sessions/run-draft.ts';

test('route planning preserves recipient identity and rejects mixed vehicles and excessive runs',()=>{
 const first={job:{vehicleId:'van',sessionId:'first'},recipient:'Kera'};
 const next={vehicleId:'van',sessionId:'second'};
 const jobs=selectDelivery([first],next);
 assert.equal(selectDelivery(jobs,{vehicleId:'one-ton',sessionId:'third'}),jobs);
 assert.deepEqual(selectDelivery(jobs,next),[first]);
 assert.equal(moveStop(jobs,0,-1),jobs);
 assert.equal(moveStop(jobs,0,1)[1],first);
 assert.equal(jobs[0].recipient,'Kera');
 const full=Array.from({length:12},(_,index)=>({job:{...next,sessionId:String(index)},recipient:'Desk'}));
 assert.equal(selectDelivery(full,next),full);
 for(const status of ['CANCELLED','COMPLETED'])assert.equal(canDissolve([{status:'ISSUE'},{status}]),false);
 assert.ok(canDissolve([{status:'IN_TRANSIT'},{status:'ISSUE'}]));
});
test('two orders at the same gate remain independently selectable, without inventing missing pins',()=>{
 const point={latitude:9,longitude:38};
 assert.deepEqual(deliveryPins([{point},{point:null},{point}]),[{indices:[0,2],position:[9,38]}]);
});
test('nearby stops clear each other, attribution and zoom buttons on narrow maps',async()=>{
 const {stopOffsets}=await import('../src/lib/tracking-sessions/run-draft.ts');
 const points=[{x:91,y:44},{x:110,y:89},{x:163,y:87},{x:163,y:77}];
 const positions=stopOffsets(points,284,172).map(([dx,dy],i)=>[points[i].x+dx,points[i].y+dy]);
 for(const [i,[x,y]] of positions.entries()){
  assert.ok(y>21&&y<=128&&x<202);
  for(const [a,b] of positions.slice(i+1))assert.ok(Math.max(Math.abs(x-a),Math.abs(y-b))>=44);
 }
});
