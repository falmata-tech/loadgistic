import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {trackingLeases,freshBackgroundFix,backgroundLocationDue} from '../src/location/background-state.ts';
import {backgroundConsentKey,backgroundDisclosureVersion} from '../src/location/background-consent.ts';
import {phoneObservation} from '../src/location/phone-observation.ts';
import {createLocationServiceLifecycle} from '../src/location/service-lifecycle.ts';
import {obscureCoordinate} from '../../../src/lib/location-privacy.js';
const base=1800000000000;
const original={actorId:'11111111-1111-4111-8111-111111111111',shipmentId:'22222222-2222-4222-8222-222222222222',bindingId:'33333333-3333-4333-8333-333333333333',bindingRevision:'44444444-4444-4444-8444-444444444444',token:'a'.repeat(43),radius:5,expiresAt:new Date(base+3600000).toISOString(),absoluteExpiresAt:new Date(base+30*86400000).toISOString(),lastAttempt:base-600000};
function harness({leases=[original],platform='android'}={}){
 const parsed=ts.createSourceFile('background-task.native.ts',readFileSync(new URL('../src/location/background-task.native.ts',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true);
 const statements=parsed.statements.filter(n=>!ts.isImportDeclaration(n));
 const code=ts.transpileModule(ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,statements)),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 let clock=base,handler,running=true,stops=0,counter=0,sender=async()=>({status:200,data:{recorded:true}});
 const calls=[],starts=[],stored=new Map([['loadgistic.shipment.location.leases.v1',JSON.stringify(leases)],[backgroundConsentKey(original.actorId),backgroundDisclosureVersion]]);
 class Clock extends Date{constructor(...args){super(...(args.length?args:[clock]));}static now(){return clock;}}
 const props={Date:Clock,TaskManager:{isAvailableAsync:async()=>true,defineTask(_name,callback){handler=callback;}},Location:{Accuracy:{Balanced:3,High:4},hasStartedLocationUpdatesAsync:async()=>running,stopLocationUpdatesAsync:async()=>{running=false;stops++;},startLocationUpdatesAsync:async(name,options)=>{starts.push({name,options});running=true;}},Platform:{OS:platform},
  SecureStore:{AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY:1,getItemAsync:async k=>stored.get(k)??null,setItemAsync:async(k,v)=>{stored.set(k,v);}},
  apiOrigin:'https://synthetic.invalid',obscureCoordinate,backgroundLocationDue:v=>backgroundLocationDue(v,clock),freshBackgroundFix:v=>freshBackgroundFix(v,clock),trackingLeases:v=>trackingLeases(v,clock),backgroundConsentKey,backgroundDisclosureVersion,
  createLocationServiceLifecycle,locationInstallationIdentity:async()=>({installationId:'55555555-5555-4555-8555-555555555555'}),phoneObservation,
  randomUUID:()=>`00000000-0000-4000-8000-${String(++counter).padStart(12,'0')}`,
  fetch:async(_url,options)=>{const body=JSON.parse(options.body),shipmentId=leases.find(lease=>'Bearer '+lease.token===options.headers.Authorization)?.shipmentId;const invocation={at:clock,body,shipmentId};calls.push(invocation);if(body.action==='STOP')return{status:200,ok:true,json:async()=>({ok:true})};const r=await sender(body,invocation);return{status:r.status,ok:r.status>=200&&r.status<300,json:async()=>r.data};},
 };
 const exports={};new Function(...Object.keys(props),'exports',code)(...Object.values(props),exports);
 return{calls,starts,exports,get clock(){return clock;},advance(ms){clock+=ms;},sender(fn){sender=fn;},leases:()=>JSON.parse(stored.get('loadgistic.shipment.location.leases.v1')||'[]'),stops:()=>stops,running:()=>running,dropConsent(){stored.delete(backgroundConsentKey(original.actorId));},async run(at=clock,change={}){clock=at;return handler({data:{locations:[{timestamp:clock,coords:{latitude:9.03,longitude:38.74,accuracy:25,speed:0,heading:90},...change}]}});}};
}
test('Android requests GPS-capable priority without changing cadence, buffering or service lifecycle; iOS keeps Balanced',async()=>{
 const copy={title:'Tracking',body:'Approximate location'};
 for(const platform of ['android','ios']){
  const f=harness({platform});
  await f.exports.startBackgroundTracking(copy);await f.exports.startBackgroundTracking(copy);
  assert.deepEqual(f.starts,[{name:'loadgistic.shipment-location.v1',options:{
   timeInterval:platform==='android'?120000:600000,deferredUpdatesInterval:platform==='android'?0:600000,
   accuracy:platform==='android'?4:3,distanceInterval:0,pausesUpdatesAutomatically:false,showsBackgroundLocationIndicator:true,
   foregroundService:{notificationTitle:copy.title,notificationBody:copy.body,notificationColor:'#155eef',killServiceOnDestroy:false},
  }}]);
  await f.exports.stopBackgroundTracking();assert.equal(f.stops(),1);assert.equal(f.running(),false);assert.deepEqual(f.leases(),[]);
 }
});
const settle=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
test('a precise OS fix is obscured to the lease radius and retains its observation time before upload',async()=>{
 const f=harness();await f.run();
 const body=f.calls[0].body,point=obscureCoordinate(9.03,38.74,original.radius);
 assert.equal(body.latitude,point.lat);assert.equal(body.longitude,point.lng);
 assert.notDeepEqual([body.latitude,body.longitude],[9.03,38.74]);
 assert.equal(body.radius,original.radius);assert.equal(body.observedAt,base);
 await f.run(base+120000);assert.equal(f.calls.length,1);
});
test('a real task receiving a slightly early server throttle retries on the next normal stationary sample',async()=>{
 const f=harness();let lastServer=base-600000+1500;const accepted=[];
 f.sender(async()=>{f.advance(500);const recorded=f.clock-lastServer>=600000;if(recorded){lastServer=f.clock;accepted.push(lastServer);}f.advance(500);return{status:200,data:recorded?{recorded:true}:{recorded:false,reason:'THROTTLED'}};});
 await f.run();assert.equal(f.calls.length,1);assert.equal(f.leases()[0].lastAttempt,original.lastAttempt);
 await f.run(base+120000);assert.equal(f.calls.length,2);assert.equal(accepted.length,1);assert.ok(accepted[0]-(base-600000+1500)>=600000);assert.equal(f.leases()[0].lastAttempt,base+121000);assert.notEqual(f.calls[0].body.reportId,f.calls[1].body.reportId);
});
test('successful upload cooldown starts at response completion, covering variable network/server latency',async()=>{
 const f=harness();const accepted=[];
 f.sender(async()=>{f.advance(700);accepted.push(f.clock);f.advance(300);return{status:200,data:{recorded:true}};});
 await f.run();assert.equal(f.leases()[0].lastAttempt,base+1000);
 await f.run(base+600000);assert.equal(f.calls.length,1);
 await f.run(base+720000);assert.equal(f.calls.length,2);assert.ok(accepted[1]-accepted[0]>=600000);
});
test('only the authoritative successful HTTP THROTTLED result permits the next normal-sample retry',async()=>{
 for(const data of [null,{},[],{recorded:false},{recorded:false,reason:'OTHER'},{recorded:'false',reason:'THROTTLED'}]){
  const f=harness();f.sender(async()=>({status:200,data}));await f.run();assert.equal(f.leases()[0].lastAttempt,base);assert.equal(f.leases()[0].expiresAt,original.expiresAt);await f.run(base+120000);assert.equal(f.calls.length,1);await f.run(base+600000);assert.equal(f.calls.length,2);
 }
 for(const status of [400,429,503]){const f=harness();f.sender(async()=>({status,data:{recorded:false,reason:'THROTTLED'}}));await f.run();await f.run(base+120000);assert.equal(f.calls.length,1);}
});
test('a network failure remains bounded and does not claim a stored sample or renew the lease',async()=>{
 const f=harness();f.sender(async()=>{f.advance(800);throw Error('offline');});await f.run();assert.equal(f.leases()[0].lastAttempt,base);assert.equal(f.leases()[0].expiresAt,original.expiresAt);await f.run(base+120000);assert.equal(f.calls.length,1);await f.run(base+600000);assert.equal(f.calls.length,2);
});
test('authoritative loss of device authority drops the lease and stops the native service',async()=>{
 for(const status of [401,403,404]){const f=harness();f.sender(async()=>({status,data:null}));await f.run();assert.deepEqual(f.leases(),[]);assert.equal(f.stops(),1);assert.equal(f.running(),false);}
});
test('missing consent revokes without uploading a fix',async()=>{
 const f=harness();f.dropConsent();await f.run();assert.equal(f.calls.filter(x=>x.body.action!=='STOP').length,0);assert.equal(f.calls.filter(x=>x.body.action==='STOP').length,1);assert.deepEqual(f.leases(),[]);assert.equal(f.running(),false);
});
test('late success cannot resurrect a stopped background lease',async()=>{
 const f=harness();let release;f.sender(()=>new Promise(resolve=>{release=()=>resolve({status:200,data:{recorded:true}});}));const flight=f.run();await settle();await f.exports.stopBackgroundTracking();release();await flight;assert.deepEqual(f.leases(),[]);assert.equal(f.running(),false);
});
test('an actor/lease replacement fences an old pending task result',async()=>{
 const f=harness();let release;f.sender(()=>new Promise(resolve=>{release=()=>resolve({status:200,data:{recorded:true}});}));const flight=f.run();await settle();const replacement={...original,actorId:'66666666-6666-4666-8666-666666666666',token:'b'.repeat(43)};await f.exports.replaceTrackingLeases([replacement]);release();await flight;assert.deepEqual(f.leases(),[replacement]);
});
test('stale fixes never upload or consume the saved cooldown',async()=>{
 const f=harness();await f.run(base,{timestamp:base-120001});assert.equal(f.calls.length,0);assert.equal(f.leases()[0].lastAttempt,original.lastAttempt);
});

test('one callback preserves separate accepted and throttled shipment cooldowns on the same phone',async()=>{
 const second={...original,shipmentId:'77777777-7777-4777-8777-777777777777',token:'b'.repeat(43),expiresAt:new Date(base+2*3600000).toISOString(),absoluteExpiresAt:new Date(base+8*3600000).toISOString()};
 const f=harness({leases:[original,second]});let secondAttempts=0;
 f.sender(async(_body,invocation)=>{
  f.advance(300);const throttle=invocation.shipmentId===second.shipmentId&&++secondAttempts===1;f.advance(700);
  return{status:200,data:throttle?{recorded:false,reason:'THROTTLED'}:{recorded:true}};
 });
 await f.run();let saved=f.leases();assert.equal(saved.length,2);assert.equal(saved[0].shipmentId,original.shipmentId);assert.equal(saved[0].bindingId,saved[1].bindingId);assert.equal(saved[0].lastAttempt,base+1000);assert.equal(saved[1].lastAttempt,second.lastAttempt);
 assert.equal(saved[0].expiresAt,new Date(base+86400000).toISOString());assert.equal(saved[1].expiresAt,second.absoluteExpiresAt);
 await f.run(base+120000);saved=f.leases();assert.deepEqual(f.calls.map(x=>x.shipmentId),[original.shipmentId,second.shipmentId,second.shipmentId]);
 assert.equal(saved[0].lastAttempt,base+1000);assert.equal(saved[1].lastAttempt,base+121000);assert.equal(saved[1].expiresAt,second.absoluteExpiresAt);assert.equal(new Set(f.calls.map(x=>x.body.reportId)).size,3);
});
