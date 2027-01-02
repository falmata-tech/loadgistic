import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as zod from 'zod';
import * as contracts from '../src/lib/tracking-sessions/contracts.ts';

const id=number=>`16000000-0000-4000-8000-${String(number).padStart(12,'0')}`;
const sessionId=id(1),vehicleNumber='SYNTHETIC-TRUCK-001';
const vehicle={vehicleId:id(2),driverId:id(3),label:vehicleNumber,connected:true};
const other={vehicleId:id(4),driverId:id(5),label:'Another truck',connected:true};
const available={revision:1,selected:null,status:'NOT_REQUESTED',items:[other,vehicle]};
const requested={revision:2,selected:vehicleNumber,status:'REQUESTED',items:[]};

function load(file,imports){
 const source=readFileSync(new URL(`../src/lib/tracking-sessions/${file}`,import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const exports={};
 new Function('require','exports',code)(name=>{assert.ok(name in imports,name);return imports[name];},exports);
 return exports;
}
const requests=load('requests.ts',{zod,'./contracts':contracts});

function harness(response,replay=false){
 const slots=[],effects=[],calls=[];let cursor=0;
 const React={
  useState(initial){
   const index=cursor++;
   if(!(index in slots))slots[index]=initial;
   return [slots[index],value=>{slots[index]=typeof value==='function'?value(slots[index]):value;}];
  },
  useRef(initial){const index=cursor++;return slots[index]??={current:initial};},
  useCallback(fn){return fn;},
  useEffect(fn){const index=cursor++;if(!(index in slots)){slots[index]=true;effects.push(fn);}},
 };
 const {useTrackingRequests}=load('request-workflow.ts',{react:React,'./requests':requests});
 const send=async command=>{calls.push(command);return response(command);};
 function render(){
  cursor=0;
  const workflow=useTrackingRequests(send,sessionId,vehicleNumber,vehicle.vehicleId);
  effects.splice(0).forEach(mount=>{if(replay)mount()();mount();});
  return workflow;
 }
 return {calls,render};
}

test('refresh retries the exact Dispatch vehicle and keeps an already-sent request as status only',async()=>{
 let unavailable=true,sent=false;
 const h=harness(command=>{
  if(unavailable){unavailable=false;throw Error('Temporary failure');}
  if(command.action==='SELECT'){sent=true;return requested;}
  return sent?{...requested,items:available.items}:available;
 });
 h.render();await new Promise(setImmediate);
 let workflow=h.render();assert.ok(workflow.error);assert.equal(workflow.target,null);
 await workflow.refresh();workflow=h.render();
 assert.deepEqual(h.calls,[{action:'SEARCH',sessionId,query:vehicleNumber},{action:'SEARCH',sessionId,query:vehicleNumber}]);
 assert.equal(workflow.error,'');assert.deepEqual(workflow.target.items,[vehicle]);
 await workflow.select(vehicle);workflow=h.render();
 assert.deepEqual(h.calls.at(-1),{action:'SELECT',sessionId,revision:1,vehicleId:vehicle.vehicleId,driverId:vehicle.driverId});
 await workflow.refresh();workflow=h.render();
 assert.deepEqual(h.calls.at(-1),{action:'SEARCH',sessionId,query:vehicleNumber});
 assert.equal(workflow.target.selected,vehicleNumber);assert.deepEqual(workflow.target.items,[]);assert.equal(workflow.searched,false);
});

test('a deliberate vehicle search replaces the Dispatch suggestion and restores status-only refresh',async()=>{
 const h=harness(command=>({...available,items:command.query?available.items:[]}));
 h.render();await new Promise(setImmediate);
 let workflow=h.render();assert.deepEqual(workflow.target.items,[vehicle]);
 workflow.setQuery('Another truck');workflow=h.render();
 await workflow.search();workflow=h.render();
 assert.deepEqual(h.calls.at(-1),{action:'SEARCH',sessionId,query:'Another truck'});
 assert.deepEqual(workflow.target.items,[other,vehicle]);
 await workflow.refresh();workflow=h.render();
 assert.deepEqual(h.calls.at(-1),{action:'SEARCH',sessionId,query:''});
 assert.deepEqual(workflow.target.items,[]);assert.equal(workflow.searched,false);
});

test('an older search response never exposes disconnected vehicles or permits a different driver',async()=>{
 const disconnected={...other,connected:false};
 const h=harness(()=>({...available,items:[vehicle,disconnected]}));
 h.render();await new Promise(setImmediate);
 const linked=h.render();
 assert.equal(linked.suggestedVehicle,true);
 linked.setQuery('Fleet');
 await linked.select(vehicle);
 assert.equal(h.calls.length,1,'editing invalidates even an earlier click handler');
 await h.render().search();
 const manual=h.render();
 assert.equal(manual.suggestedVehicle,false);
 assert.deepEqual(manual.target.items,[vehicle]);
 await manual.select(disconnected);await manual.select(other);
 await manual.select({...vehicle,driverId:other.driverId});
 assert.equal(h.calls.length,2,'an unmatched vehicle or stale driver cannot submit');
});

test('the exact dispatch target cannot silently fall back to another match',async()=>{
 const h=harness(()=>({...available,items:[other,{...vehicle,connected:false}]}));
 h.render();await new Promise(setImmediate);
 for(const command of ['search','refresh']){
  await h.render()[command]();
  const w=h.render();
  assert.equal(w.searched,true);assert.deepEqual(w.target.items,[]);
  assert.equal(w.suggestedVehicle,true);
 }
 h.render().setQuery('New search');
 await h.render().refresh();
 assert.equal(h.calls.at(-1).query,'','a status refresh must not reintroduce the old selection');
 assert.equal(h.render().query,'New search');
 assert.deepEqual(h.render().target.items,[]);
});

test('a revoked share between search and selection clears stale results and can be searched again',async()=>{
 let revoked=false;
 const h=harness(command=>{
  if(command.action==='SELECT'){
   revoked=true;
   throw Object.assign(Error(),{code:'TRACKING_SESSION_CHANGED'});
  }
  return revoked?{...available,items:[]}:available;
 });
 h.render();await new Promise(setImmediate);
 const selected=h.render();await selected.select(vehicle);
 let w=h.render();assert.equal(w.error,'This selection is no longer available in this workspace.');
 assert.equal(w.target,null);
 await selected.select(vehicle);
 assert.equal(h.calls.filter(c=>c.action==='SELECT').length,1);
 w.setQuery('Other transporter');
 await h.render().search();w=h.render();
 assert.equal(w.error,'');assert.equal(w.searched,true);assert.deepEqual(w.target.items,[]);
});

test('expired requests never offer a vehicle even when older responses include matches',async()=>{
 const h=harness(()=>({...available,status:'EXPIRED'}));
 h.render();await new Promise(setImmediate);
 const w=h.render();
 assert.equal(w.target.status,'EXPIRED');assert.equal(w.searched,false);
 assert.deepEqual(w.target.items,[]);await w.select(vehicle);assert.equal(h.calls.length,1);
});

test('owner-driver labels collapse only the same repeated name and keep the correct target',async()=>{
 const label=vehicleNumber+' · Hana · Hana';
 const h=harness(command=>command.action==='SELECT'?{...requested,selected:label}:
  {...available,items:[{...vehicle,label},{...other,label:'LG-VEH-002 · Hana · Hana Transport'}]});
 h.render();await new Promise(setImmediate);
 h.render().setQuery('Hana');
 await h.render().search();
 const w=h.render();
 assert.deepEqual(w.target.items.map(row=>row.label),[vehicleNumber+' · Hana','LG-VEH-002 · Hana · Hana Transport']);
 await w.select(w.target.items[0]);
 assert.equal(h.calls.at(-1).vehicleId,vehicle.vehicleId);
 assert.equal(h.render().target.selected,vehicleNumber+' · Hana');
});

test('a discarded effect never doubles the initial vehicle search or masks a manual refresh',async()=>{
 for(const manual of [false,true]){
  const h=harness(()=>available,true);
  const initial=h.render();
  if(manual)await initial.refresh();
  await new Promise(setImmediate);
  assert.deepEqual(h.calls,[{action:'SEARCH',sessionId,query:vehicleNumber}]);
  assert.deepEqual(h.render().target.items,[vehicle]);
 }
});

test('a driver accepts the displayed vehicle use only when the assignment remains available',async()=>{
 const h=harness(()=>({shipmentId:id(9)}));
 h.render();await new Promise(setImmediate);
 for(const use of [{vehicleUse:'SHARED'},{vehicleUse:'EXCLUSIVE'},{}]){
  const incoming={id:sessionId,revision:8,...use};
  const before=h.calls.length;
  await h.render().accept({...incoming,acceptancePaused:true},'STATUS_ONLY');
  assert.equal(h.calls.length,before);
  await h.render().accept(incoming,'STATUS_ONLY');
  assert.deepEqual(h.calls.at(-1),{action:'ACCEPT',sessionId,revision:8,trackingMode:'STATUS_ONLY',...use});
  assert.equal(h.render().shipment,id(9));
 }
});
