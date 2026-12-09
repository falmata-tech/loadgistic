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

function harness(response){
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
  effects.splice(0).forEach(mount=>mount());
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
 h.render();await Promise.resolve();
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
 h.render();await Promise.resolve();
 let workflow=h.render();assert.deepEqual(workflow.target.items,[vehicle]);
 workflow.setQuery('Another truck');workflow=h.render();
 await workflow.search();workflow=h.render();
 assert.deepEqual(h.calls.at(-1),{action:'SEARCH',sessionId,query:'Another truck'});
 assert.deepEqual(workflow.target.items,[other,vehicle]);
 await workflow.refresh();workflow=h.render();
 assert.deepEqual(h.calls.at(-1),{action:'SEARCH',sessionId,query:''});
 assert.deepEqual(workflow.target.items,[]);assert.equal(workflow.searched,false);
});
