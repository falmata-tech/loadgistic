import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import ts from 'typescript';
import * as contract from '../src/lib/driver-tracking-summary.ts';
import * as access from '../src/lib/identity/workspace-access.js';
import * as capabilities from '../src/lib/provider-workspace.js';

function load(file,ports){
 const js=ts.transpileModule(readFileSync(file,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
 }).outputText;
 const result={};
 new Function('require','exports',js)(name=>{
  assert.ok(Object.hasOwn(ports,name),'Unexpected dependency '+name);
  return ports[name];
 },result);
 return result;
}
const actorId=randomUUID(),vehicleId=randomUUID(),scope={actorId,vehicleId};
const actor={active:true,role:'DRIVER',id:actorId,current_driver_id:actorId,
 drives_truck:true,current_driven_vehicle_id:vehicleId,organization_id:randomUUID(),
 driver_kind:'COMPANY',can_manage_tracking:true,can_manage_capacity:false};
const item={id:randomUUID(),code:'LGX-ABC12345',status:'CREATED',origin:'Adama',destination:'Awash',
 pickupDate:null,deliveryDate:'2027-01-01',updatedAt:'2026-12-27T15:00:00.441236+00:00'};
const valid={...scope,activeCount:1,page:1,pageCount:1,items:[item]};
const brief={...valid,items:[{...item,dispatchOperation:'SHARED',pickupWindow:{start:'08:00',end:'09:00'},
 deliveryWindow:{start:'16:00',end:'18:30'}}]};
const cleared={...scope,vehicleId:null,activeCount:0,page:1,pageCount:1,items:[]};
function service(){
 const logs=[];
 let response={data:valid};
 const server=load('src/lib/driver-tracking-server.ts',{
  'server-only':{},'./driver-tracking-summary':contract,
  './identity/workspace-access.js':access,'./provider-workspace.js':capabilities,
  './supabase-adapter.js':{createSupabaseAdminClient:()=>({
   rpc(name,args){
    logs.push([name,args]);
    return {abortSignal:async signal=>{assert.ok(signal instanceof AbortSignal);return response;}};
   }
  })}
 });
 return {...server,logs,set:value=>{response=value;}};
}

test('the parser rejects wrong scopes, duplicate loads, terminal work, private fields and page drift',()=>{
 const parse=value=>contract.parseDriverTrackingSummary(value,scope);
 assert.deepEqual(parse(valid),valid);
 assert.deepEqual(parse(brief),brief);
 assert.deepEqual(parse(cleared),cleared);
 assert.deepEqual(parse({...cleared,vehicleId}),{...cleared,vehicleId});
 for(const patch of [{vehicleId:null},{actorId:randomUUID()},{vehicleId:randomUUID()},{page:2},
  {activeCount:2},{pageCount:2},{activeCount:2,items:[item,item]},{contact:'private'}]){
  assert.throws(()=>parse({...valid,...patch}),/INVALID_DRIVER_TRACKING_SUMMARY/);
 }
 for(const patch of [{status:'COMPLETED'},{status:'CANCELLED'},{status:'UNKNOWN'},{deliveryDate:'2026-02-29'},
  {dispatchOperation:'UNKNOWN'},{pickupWindow:{start:'08:00'}},{deliveryWindow:{start:'12:00',end:'11:59'}},
  {pickupWindow:{start:'08:30',end:'26:00'}},{deliveryWindow:{start:'12:00',end:'13:00',instructions:'private'}},
  {updatedAt:'yesterday'},{latitude:1},{contact:'private'},{id:'bad'}]){
  assert.throws(()=>parse({...valid,items:[{...item,...patch}]}),/INVALID_DRIVER_TRACKING_SUMMARY/);
 }
});

test('an assigned driver, a self-managed driver and a driving owner read one bounded snapshot each',async()=>{
 const {readDriverTrackingSummary,logs}=service();
 const actors=[actor,{...actor,organization_id:null,driver_kind:'SELF_MANAGED',provider_profile_id:randomUUID()},
  {...actor,role:'TRANSPORTER',owns_provider_account:true}];
 for(const user of actors)assert.deepEqual(await readDriverTrackingSummary(user,1),valid);
 assert.deepEqual(logs,actors.map(()=>['driver_tracking_summary',{
  actor_user_id:actorId,target_vehicle_id:vehicleId,requested_page:1
 }]));
});

test('revoked, unassigned, non-driving, stale and different workspace actors cannot see shipments',async()=>{
 const {readDriverTrackingSummary,logs}=service();
 for(const patch of [{active:false},{username_chosen:false},{current_driver_id:randomUUID()},
  {drives_truck:false},{current_driven_vehicle_id:null},{role:'CUSTOMER'},{role:'SUPPORT'},
  {platform_role:'ADMIN'},{can_manage_tracking:false,can_manage_capacity:true},{organization_id:null}]){
  assert.deepEqual(await readDriverTrackingSummary({...actor,...patch},1),cleared);
  assert.deepEqual(await readDriverTrackingSummary({...actor,...patch},1,true),cleared);
 }
 assert.equal(logs.length,0);
});

test('permission loss inside the RPC clears data, while an outage or a wrong page cannot report empty',async()=>{
 const {readDriverTrackingSummary,logs,set}=service();
 set({data:cleared});
 assert.deepEqual(await readDriverTrackingSummary(actor,9),cleared);
 set({data:{...valid,page:2,activeCount:6,pageCount:2}});
 assert.equal((await readDriverTrackingSummary(actor,9)).page,2);
 assert.equal(logs.at(-1)[1].requested_page,9);
 await assert.rejects(readDriverTrackingSummary(actor,1),/DRIVER_TRACKING_UNAVAILABLE/);
 set({error:Error('sensitive storage detail')});
 await assert.rejects(readDriverTrackingSummary(actor,1),/DRIVER_TRACKING_UNAVAILABLE/);
});

test('web and mobile enforce authentication, no-store, one numeric page, rate limits and generic errors',async()=>{
 for(const mobile of [false,true]){
  const server=service();
  let user=actor,allowed=true;
  const {GET}=load('src/app/api/'+(mobile?'mobile/shipments':'provider-shipments')+'/active/route.ts',{
   '@/lib/driver-tracking-server':server,
   '@/lib/auth':{getCurrentUser:async()=>user},
   '@/lib/mobile/server':{
    mobileActor:async()=>{if(!user)throw {status:401};return user;},
    MobileError:class extends Error{constructor(status){super();this.status=status;}},
    mobileJson:value=>Response.json(value,{headers:{'Cache-Control':'private, no-store'}}),
    mobileFailure:error=>Response.json({ok:false},{status:error.status||503})
   },
   '@/lib/rate-limit':{checkRateLimit:async key=>{
    assert.equal(key,'driver-active-tracking:'+actorId);return {allowed};
   }}
  });
  const request=query=>GET(new Request('http://localhost/active'+query));
  for(const query of ['?page=0','?page=1&page=2','?page=','?page=-1','?page=1.5','?page=1000001',
    '?brief=0','?brief','?brief=true','?brief=3','?brief=1&brief=1','?brief=1&page=2&page=3',
    '?actorId='+actorId,'?page=1&vehicleId='+vehicleId,'?brief=1&vehicleId='+vehicleId]){
   assert.equal((await request(query)).status,400);
  }
  assert.equal(server.logs.length,0);
  const ok=await request('');
  assert.match(ok.headers.get('cache-control'),/no-store/);
  assert.deepEqual(await ok.json(),valid);
  assert.equal((await request('?page=2')).status,200);
  server.set({data:brief});
  for(const query of ['?page=1&brief=1','?brief=1']){
   const expanded=await request(query);
   assert.match(expanded.headers.get('cache-control'),/no-store/);
   assert.deepEqual(await expanded.json(),brief);
   assert.deepEqual(server.logs.at(-1),['driver_tracking_summary_with_brief',{
    actor_user_id:actorId,target_vehicle_id:vehicleId,requested_page:1
   }]);
  }
  const dispatch={...brief,items:[{...brief.items[0],vehicleUse:'EXCLUSIVE'}]};
  server.set({data:dispatch});
  assert.deepEqual(await (await request('?brief=2')).json(),dispatch);
  assert.deepEqual(await (await request('?brief=1')).json(),brief);
  assert.deepEqual(await (await request('?page=1')).json(),valid);
  assert.equal(server.logs.at(-1)[0],'driver_tracking_summary');
  user=null;
  assert.equal((await request('')).status,401);
  assert.equal((await request('?brief=1')).status,401);
  assert.equal((await request('?brief=2')).status,401);
  user=actor;allowed=false;
  assert.equal((await request('')).status,429);
  assert.equal((await request('?brief=1')).status,429);
  assert.equal((await request('?brief=2')).status,429);
  assert.equal(server.logs.length,7);
  allowed=true;server.set({error:Error('sensitive')});
  const fail=await request('');
  assert.equal(fail.status,503);
  assert.equal((await request('?brief=1')).status,503);
  assert.equal((await request('?brief=2')).status,503);
  assert.doesNotMatch(await fail.text(),/sensitive/);
 }
});
