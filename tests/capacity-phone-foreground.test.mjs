import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {nextCapacityPrivacyRadius} from '../src/lib/location-privacy.js';

const source=readFileSync(new URL('../src/lib/use-capacity-phone-location.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const settle=async()=>{for(let index=0;index<12;index++)await Promise.resolve();};
const fix={lat:9.01,lng:38.72,radius:10,area:'Around reported area',updatedAt:'2026-12-07T15:00:00Z'};
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};};

function harness(change={}){
 let now=1_000_000,visibility='visible',cursor=0,nextTimer=0,options,output;
 const slots=[],effects=new Map(),timers=new Map(),listeners=new Set(),geos=[],saves=[],success=[],errors=[];
 let manualStarts=0;
 const same=(left,right)=>left&&right&&left.length===right.length&&left.every((value,index)=>Object.is(value,right[index]));
 const react={
  useState(initial){const index=cursor++;if(!(index in slots))slots[index]=typeof initial==='function'?initial():initial;return[slots[index],value=>{slots[index]=typeof value==='function'?value(slots[index]):value;}];},
  useRef(initial){const index=cursor++;return slots[index]||(slots[index]={current:initial});},
  useEffect(create,deps){const index=cursor++,previous=effects.get(index);if(!previous||!same(previous.deps,deps))effects.set(index,{create,deps,cleanup:previous?.cleanup,pending:true});}
 };
 const document={get visibilityState(){return visibility;},addEventListener:(event,handler)=>{assert.equal(event,'visibilitychange');listeners.add(handler);},removeEventListener:(_event,handler)=>listeners.delete(handler)};
 const window={setInterval(callback,delay){assert.equal(delay,60_000);const id=++nextTimer;timers.set(id,{callback,delay,next:now+delay});return id;},clearInterval:id=>timers.delete(id)};
 const ports={react:{__esModule:true,default:react},'@/lib/location-privacy.js':{nextCapacityPrivacyRadius},'@/lib/capacity-editor-client':{
  readDriverLocation:radius=>{const pending=deferred();geos.push({radius,...pending});return pending.promise;},
  saveDriverLocation:(vehicleId,location)=>{const pending=deferred();saves.push({vehicleId,location,...pending});return pending.promise;}
 }};
 const exports={};new Function('require','exports','document','window','Date',code)(name=>{assert.ok(name in ports,'Unexpected hook dependency '+name);return ports[name];},exports,document,window,{now:()=>now});
 options={vehicleId:'vehicle-a',driverId:'driver-a',source:'MOBILE',canLocate:true,available:true,paused:false,radius:10,
  onSaved:(location,automatic)=>success.push({location,automatic}),onManualStart:()=>manualStarts++,onError:message=>errors.push(message),...change};
 function render(){cursor=0;output=exports.useCapacityPhoneLocation(options);for(const effect of effects.values())if(effect.pending){effect.cleanup?.();effect.pending=false;effect.cleanup=effect.create();}return output;}
 const update=change=>{options={...options,...change};return render();};
 return{geos,saves,success,errors,render,update,get manualStarts(){return manualStarts;},get output(){return output;},
  advance(delta){const end=now+delta;for(;;){const due=[...timers.values()].filter(timer=>timer.next<=end).sort((a,b)=>a.next-b.next)[0];if(!due)break;now=due.next;due.next+=due.delay;due.callback();}now=end;},
  visible(value){visibility=value;for(const callback of [...listeners])callback();},
  strictReplay(){for(const effect of effects.values())effect.cleanup?.();for(const effect of effects.values())effect.cleanup=effect.create();},
  unmount(){for(const effect of effects.values())effect.cleanup?.();},
  resources:()=>({timers:timers.size,listeners:listeners.size})};
}

async function finish(view,index=0){view.geos[index].resolve(fix);await settle();view.saves.at(-1).resolve(fix);await settle();view.render();}

test('one visible Available Phone pair reports immediately then on the existing ten-minute cadence',async()=>{
 const view=harness();view.render();await settle();assert.equal(view.geos.length,1);assert.equal(view.geos[0].radius,10);
 await finish(view);assert.deepEqual(view.saves.map(({vehicleId,location})=>({vehicleId,location})),[{vehicleId:'vehicle-a',location:fix}]);assert.deepEqual(view.success,[{location:fix,automatic:true}]);
 view.advance(599_999);await settle();assert.equal(view.geos.length,1);
 view.advance(1);await settle();assert.equal(view.geos.length,2);
 view.unmount();assert.deepEqual(view.resources(),{timers:0,listeners:0});
});

for(const [name,change]of [
 ['Off Duty',{available:false}],['GPS',{source:'GPS'}],['unselected',{source:null}],['not authorized to locate',{canLocate:false}],
 ['open task',{paused:true}],['no vehicle',{vehicleId:''}],['no driver',{driverId:''}]
])test(name+' never starts geolocation or a location POST',async()=>{
 const view=harness(change);view.render();await settle();view.advance(1_200_000);await settle();assert.equal(view.geos.length,0);assert.equal(view.saves.length,0);view.unmount();
});

test('a hidden initial tab does not capture, and returning to its due visible view does',async()=>{
 const view=harness();view.visible('hidden');view.render();await settle();assert.equal(view.geos.length,0);
 view.visible('visible');await settle();assert.equal(view.geos.length,1);view.unmount();
});

for(const [name,change]of [
 ['vehicle',{vehicleId:'vehicle-b'}],['driver',{driverId:'driver-b'}],['source',{source:'GPS'}],
 ['duty',{available:false}],['task',{paused:true}],['radius',{radius:20}]
])test('held geolocation cannot POST after '+name+' changes away and back',async()=>{
 const original={vehicleId:'vehicle-a',driverId:'driver-a',source:'MOBILE',available:true,paused:false,radius:10};
 const view=harness();view.render();await settle();assert.equal(view.geos.length,1);
 view.update(change);view.update(original);await settle();view.geos[0].resolve(fix);await settle();assert.equal(view.saves.length,0);assert.equal(view.success.length,0);
 // A never-sent, invalidated capture does not consume another ten minutes.
 view.advance(60_000);await settle();assert.equal(view.geos.length,2);await finish(view,1);assert.equal(view.saves.length,1);view.unmount();
});

test('a hidden-to-visible bounce invalidates a held fix, then the normal tick captures afresh',async()=>{
 const view=harness();view.render();await settle();view.visible('hidden');view.visible('visible');view.geos[0].resolve(fix);await settle();assert.equal(view.saves.length,0);
 view.advance(60_000);await settle();assert.equal(view.geos.length,2);await finish(view,1);assert.equal(view.saves.length,1);view.unmount();
});

test('StrictMode first setup is cancelled before dispatch and the live setup starts exactly one first report',async()=>{
 const view=harness();view.render();view.strictReplay();await settle();assert.equal(view.geos.length,1);assert.deepEqual(view.resources(),{timers:1,listeners:1});
 await finish(view);assert.equal(view.saves.length,1);assert.equal(view.success.length,1);view.unmount();
});

test('a held fix from an earlier effect generation cannot revive after cleanup and setup',async()=>{
 const view=harness();view.render();await settle();assert.equal(view.geos.length,1);view.strictReplay();await settle();view.geos[0].resolve(fix);await settle();assert.equal(view.saves.length,0);
 view.advance(60_000);await settle();assert.equal(view.geos.length,2);await finish(view,1);assert.equal(view.saves.length,1);view.unmount();
});

test('real unmount after capture prevents POST; an already issued write may finish without a stale callback',async()=>{
 const before=harness();before.render();await settle();before.unmount();before.geos[0].resolve(fix);await settle();assert.equal(before.saves.length,0);
 const sent=harness();sent.render();await settle();sent.geos[0].resolve(fix);await settle();assert.equal(sent.saves.length,1);sent.unmount();sent.saves[0].resolve(fix);await settle();assert.equal(sent.success.length,0);
});

test('manual and automatic calls share one lock and preserve manual start/success/error feedback',async()=>{
 const view=harness();view.render();await settle();await view.output.refreshLocation();assert.equal(view.geos.length,1);assert.equal(view.manualStarts,0);
 await finish(view);const manual=view.output.refreshLocation();assert.equal(view.geos.length,2);assert.equal(view.manualStarts,1);
 view.geos[1].resolve(fix);await settle();view.saves[1].resolve(fix);await manual;view.render();assert.deepEqual(view.success.at(-1),{location:fix,automatic:false});
 const rejected=view.output.refreshLocation();view.geos[2].reject(new Error('Allow location for Loadgistic in your browser, then try again.'));await rejected;view.render();assert.deepEqual(view.errors,['Allow location for Loadgistic in your browser, then try again.']);assert.equal(view.output.refreshing,false);view.unmount();
});

test('a callback from an already sent operation cannot update a later context or automatically resend',async()=>{
 const view=harness();view.render();await settle();view.geos[0].resolve(fix);await settle();assert.equal(view.saves.length,1);
 view.update({paused:true});view.update({paused:false});view.saves[0].resolve(fix);await settle();view.render();assert.equal(view.success.length,0);
 view.advance(599_999);await settle();assert.equal(view.geos.length,1);assert.equal(view.saves.length,1);view.unmount();
});

test('automatic capture failure stays quiet and does not spin while a manual retry remains available',async()=>{
 const view=harness();view.render();await settle();view.geos[0].reject(new Error('Location permission denied.'));await settle();view.render();assert.equal(view.output.refreshing,false);assert.equal(view.errors.length,0);
 view.advance(599_999);await settle();assert.equal(view.geos.length,1);const manual=view.output.refreshLocation();assert.equal(view.geos.length,2);view.geos[1].reject(new Error('Location permission denied.'));await manual;assert.deepEqual(view.errors,['Location permission denied.']);view.unmount();
});
