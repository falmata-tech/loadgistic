import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import ts from 'typescript';
import {z} from 'zod';
import * as business from '../src/lib/identity/business-context.js';
import * as access from '../src/lib/identity/workspace-access.js';
import * as provider from '../src/lib/provider-workspace.js';

const path='src/lib/task-alert-server.ts';
function load(file,ports){
 const source=ts.transpileModule(readFileSync(file,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
 }).outputText;
 const exports={};
 new Function('require','exports',source)(name=>{
  assert.ok(Object.hasOwn(ports,name),'Unexpected task dependency '+name);
  return ports[name];
 },exports);
 return exports;
}
const actorId=randomUUID();
const user={id:actorId,role:'TRANSPORTER',organization_id:randomUUID(),
 active:true,drives_truck:true,current_driver_id:actorId,current_driven_vehicle_id:randomUUID()};
const workspace={id:randomUUID(),kind:'BROKER',actorId:user.id,actorRole:'CUSTOMER',
 membershipRevision:17,permissions:{capacity:true,team:true}};
const team=business.withBusinessContext(user,{actorId:user.id,selectedWorkspaceId:workspace.id,workspaces:[workspace],invitations:[]});
const at='2026-12-27T12:00:00.345678+00:00';
const tracking='incoming_tracking_requests',partners='pending_partner_task',photo='cargo_photo_provider_state';
const assignment='cargo_photo_driver_assignment';
const shipment={id:randomUUID(),updatedAt:at,route:['sensitive'],broker:'private',cargo:'private'};
const invitation={id:randomUUID(),updatedAt:at};
const request={id:randomUUID(),workspaceId:randomUUID(),requestedAt:at};
const state=()=>({
 [assignment]:randomUUID(),
 [tracking]:[shipment,{...shipment,id:randomUUID()}],
 [partners]:[invitation],
 [photo]:{currentRoute:{id:randomUUID()},requests:[request],photo:{id:randomUUID(),file:'private'}}
});
function service(data=state()){
 const calls=[];
 const db={rpc(name,args){
  calls.push([name,args]);
  return {async abortSignal(signal){
   assert.ok(signal instanceof AbortSignal);
   if(data[name] instanceof Error)return {error:data[name]};
   return {data:data[name]};
  }};
 }};
 const {readTaskAlerts}=load(path,{
  'server-only':{},zod:{z},'./supabase-adapter.js':{createSupabaseAdminClient:()=>db},
  './identity/business-context.js':business,'./identity/workspace-access.js':access,'./provider-workspace.js':provider
 });
 return {readTaskAlerts,calls};
}
const item=(kind,id,workspaceId=null)=>({kind,id,workspaceId,updatedAt:at});

test('task feed exposes only the actionable inbox heads with no cargo, partner or photo metadata',async()=>{
 const {readTaskAlerts,calls}=service();
 assert.deepEqual(await readTaskAlerts(user),{actorId:user.id,workspaceId:null,items:[
  item('SHIPMENT_REQUEST',shipment.id),item('PARTNER_REQUEST',invitation.id),item('PHOTO_REQUEST',request.id)
 ]});
 assert.deepEqual(calls,[
  [tracking,{actor:user.id}],
  [partners,{actor_user_id:user.id,requested_workspace_id:null,required_membership_revision:null}],
  [photo,{actor_user_id:user.id,target_vehicle_id:user.current_driven_vehicle_id,target_route_id:null}],
  [assignment,{actor_user_id:user.id,target_vehicle_id:user.current_driven_vehicle_id}]
 ]);
});

test('a logistics team selection never falls through to the same person’s provider permissions',async()=>{
 const {readTaskAlerts,calls}=service();
 assert.deepEqual(await readTaskAlerts(team),{actorId:user.id,workspaceId:workspace.id,
  items:[item('PARTNER_REQUEST',invitation.id,workspace.id)]});
 assert.deepEqual(calls,[[partners,{actor_user_id:user.id,requested_workspace_id:workspace.id,
  required_membership_revision:17}]]);
 const restricted=[
  {...team,business_workspaces:[{...workspace,membershipRevision:18}]},
  {...team,selected_business_workspace:{...workspace,permissions:{capacity:true,team:false}}},
  {...team,selected_business_workspace:{...workspace,kind:'RECEIVER'}},
  {...team,active:false},{...user,username_chosen:false},{...user,role:'SUPPORT'},
  {...user,role:'ADMIN'},{...user,role:'SHIPPER'},{...user,role:'RECEIVER'}
 ];
 for(const actor of restricted)assert.deepEqual((await readTaskAlerts(actor)).items,[]);
 assert.equal(calls.length,1);
});

test('an assigned driver can act on photo requests without editing capacity or managing Tracking',async()=>{
 const driver={...user,role:'DRIVER',driver_kind:'COMPANY',owns_provider_account:false,
  can_manage_tracking:false,can_manage_capacity:false};
 const {readTaskAlerts,calls}=service();
 assert.deepEqual((await readTaskAlerts(driver)).items,[item('PHOTO_REQUEST',request.id)]);
 assert.deepEqual((await readTaskAlerts({...driver,can_manage_tracking:true})).items,[item('SHIPMENT_REQUEST',shipment.id),item('PHOTO_REQUEST',request.id)]);
 assert.deepEqual((await readTaskAlerts({...driver,can_manage_capacity:true})).items,[item('PHOTO_REQUEST',request.id)]);
 assert.deepEqual((await readTaskAlerts({...driver,current_driven_vehicle_id:null,can_manage_capacity:true})).items,[]);
 assert.deepEqual((await readTaskAlerts({...driver,current_driver_id:randomUUID()})).items,[]);
 assert.deepEqual((await readTaskAlerts({...driver,drives_truck:false})).items,[]);
 assert.deepEqual(calls.map(([name])=>name),[photo,assignment,tracking,photo,assignment,photo,assignment]);
});

test('owner visibility alone cannot restore a photo request after the vehicle is reassigned',async()=>{
 const data=state(),{readTaskAlerts,calls}=service(data);
 data[tracking]=[];data[partners]=[];
 data[assignment]=null;
 assert.deepEqual((await readTaskAlerts(user)).items,[]);
 data[assignment]=Error('CARGO_PHOTO_FORBIDDEN');
 assert.deepEqual((await readTaskAlerts(user)).items,[]);
 data[assignment]='invalid';
 await assert.rejects(readTaskAlerts(user));
 data[photo].requests=[];
 assert.deepEqual((await readTaskAlerts(user)).items,[]);
 data[photo]=Error('CARGO_PHOTO_ROUTE_CHANGED');
 assert.deepEqual((await readTaskAlerts(user)).items,[]);
 assert.equal(calls.filter(([name])=>name===assignment).length,3,'skip the extra assignment check when no active request exists');
});

test('pending tasks disappear when a source changes and blocked relationships cannot become alerts',async()=>{
 const data=state(),{readTaskAlerts}=service(data);
 data[photo].currentRoute={id:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'};
 assert.equal((await readTaskAlerts(user)).items.length,3);
 data[tracking]=[];
 data[photo].currentRoute=null;
 data[partners]=[invitation,invitation];
 await assert.rejects(readTaskAlerts(user));
 data[partners]=[{...invitation,name:'private'}];
 await assert.rejects(readTaskAlerts(user));
 data[partners]=[];
 assert.deepEqual((await readTaskAlerts(user)).items,[]);
 data[partners]=Error('DIRECTORY_REVISION_CONFLICT');
 data[photo]=Error('CARGO_PHOTO_FORBIDDEN');
 assert.deepEqual((await readTaskAlerts(user)).items,[]);
 assert.deepEqual((await readTaskAlerts(team)).items,[]);
 data[tracking]=Error('Storage failure');
 await assert.rejects(readTaskAlerts(user),/TASK_ALERTS_UNAVAILABLE/);
 data[tracking]=[{...shipment,id:'bad'}];
 await assert.rejects(readTaskAlerts(user));
});

test('task routes use only the authenticated identity, rate limit, and never cache private responses',async()=>{
 for(const mobile of [false,true]){
  let signedIn=true,allow=true,outage=false;
  const reads=[];
  const payload={actorId:user.id,workspaceId:null,items:[]};
  const {GET}=load('src/app/api/'+(mobile?'mobile/':'')+'notifications/tasks/route.ts',{
   '@/lib/auth':{getCurrentUser:async()=>signedIn?user:null},
   '@/lib/mobile/server':{
    mobileActor:async()=>{if(!signedIn)throw {status:401};return user;},
    mobileJson:value=>Response.json(value,{headers:{'Cache-Control':'private, no-store'}}),
    MobileError:class extends Error{constructor(status){super();this.status=status;}},
    mobileFailure:error=>Response.json({ok:false},{status:error.status||503})
   },
   '@/lib/rate-limit':{checkRateLimit:async(key,limit,window)=>{
    assert.deepEqual([key,limit,window],['task-alerts:'+user.id,30,60000]);return {allowed:allow};
   }},
   '@/lib/task-alert-server':{readTaskAlerts:async actor=>{reads.push(actor.id);if(outage)throw Error('sensitive');return payload;}}
  });
  const req=new Request('http://localhost/api/notifications/tasks?actor=other&vehicle=wrong&workspace=other');
  const response=await GET(req);
  assert.match(response.headers.get('cache-control'),/no-store/);
  assert.deepEqual(await response.json(),payload);
  signedIn=false;
  assert.equal((await GET(req)).status,401);
  signedIn=true;allow=false;
  assert.equal((await GET(req)).status,429);
  assert.deepEqual(reads,[user.id]);
  allow=true;outage=true;
  const failed=await GET(req);
  assert.equal(failed.status,503);
  assert.doesNotMatch(await failed.text(),/sensitive/);
 }
});

test('only supported clients receive work-hours and incoming agreement tasks, restricted to the current workspace',async()=>{
 const data=state(),{readTaskAlerts,calls}=service(data);
 const rpc='partner_tasks_with_agreements';
 const signal={...invitation,kind:'SHIFT_REVIEW',id:randomUUID()};
 const offer={...invitation,kind:'VEHICLE_OFFER',id:randomUUID()};
 data[rpc]=[invitation,signal,offer];
 assert.equal((await readTaskAlerts(team)).items.length,1);
 const result=await readTaskAlerts(team,true);
 assert.deepEqual(result.items,[item('PARTNER_REQUEST',invitation.id,workspace.id),item('SHIFT_REVIEW',signal.id,workspace.id),item('VEHICLE_OFFER',offer.id,workspace.id)]);
 assert.deepEqual(calls.at(-1),[rpc,{actor_user_id:user.id,requested_workspace_id:workspace.id,required_membership_revision:17}]);
 for(const broken of [[{...signal,latitude:9}],[signal,signal],[{...signal,kind:'SHIPMENT_REQUEST'}]]){
  data[rpc]=broken;
  await assert.rejects(readTaskAlerts(team,true));
 }
});

test('only updated clients see the applicable shift reply task without private instructions',async()=>{
 const rpc='fleet_shift_alert';
 const data={...state(),[rpc]:invitation};
 const {readTaskAlerts,calls}=service(data);
 await readTaskAlerts(user);
 assert.equal(calls.some(([name])=>name===rpc),false);
 const sent=await readTaskAlerts(user,false,true);
 assert.deepEqual(sent.items.at(-1),item('SHIFT_REQUEST',invitation.id));
 assert.deepEqual(calls.find(([name])=>name===rpc),[rpc,{
  actor_user_id:user.id,target_workspace_id:null,target_vehicle_id:user.current_driven_vehicle_id
 }]);
 const selected={...workspace,permissions:{tracking:true,capacity:true,team:false}};
 const dispatch=business.withBusinessContext(user,{actorId:user.id,selectedWorkspaceId:workspace.id,workspaces:[selected],invitations:[]});
 assert.deepEqual((await readTaskAlerts(dispatch,false,true)).items,[item('SHIFT_ISSUE',invitation.id,workspace.id)]);
 assert.deepEqual(calls.at(-1),[rpc,{actor_user_id:user.id,target_workspace_id:workspace.id,target_vehicle_id:null}]);
 data[rpc]=null;
 assert.deepEqual((await readTaskAlerts(dispatch,false,true)).items,[]);
 data[rpc]={...invitation,note:'private'};
 await assert.rejects(readTaskAlerts(dispatch,false,true));
});
