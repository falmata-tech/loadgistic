import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import { z } from 'zod';
import {businessApiPathAllowed} from '../src/lib/mobile/business-api-path.js';
import * as contract from '../src/lib/business-workspaces/dispatch-groups.ts';
import { capacityFilterParams } from '../src/lib/capacity-filter-values.js';
import { capacityDatabaseFilters } from '../src/lib/capacity-viewport.js';
import { savedLaneFilters } from '../src/lib/broker-saved-lanes.js';

const workspaceId=randomUUID(),groupId=randomUUID(),vehicleId=randomUUID();
const add={action:'ADD',groupId,vehicleId,revision:2};
const create={action:'CREATE',name:'Addis',vehicleIds:[vehicleId]};
const projection={workspaceId,canManage:true,hasMore:false,
 groups:[{id:groupId,name:'Addis',revision:1,vehicleIds:[vehicleId]}],
 vehicles:[{id:vehicleId,label:'Pickup',vehicleNumber:'LG-VEH-D01',transporterName:'Local transporter'}]};

test('dispatch group contract rejects ambiguous membership, excess vehicles and private extra fields',()=>{
 assert.deepEqual(contract.dispatchGroupCommand.parse(create),create);
 const {vehicleIds,...withoutMembers}=create;
 for(const bad of [withoutMembers,{...create,name:'  '},{...create,vehicleIds:[vehicleId,vehicleId.toUpperCase()]},
   {...create,vehicleIds:Array.from({length:51},()=>randomUUID())},{...create,workspaceId},{...add,revision:0},{...add,actor:'owner'}])
  assert.equal(contract.dispatchGroupCommand.safeParse(bad).success,false);
 assert.deepEqual(contract.dispatchGroupData.parse(projection),projection);
 for(const bad of [{...projection,vehicles:[]},{...projection,vehicles:[{...projection.vehicles[0],phone:'private'}]},
   {...projection,vehicles:[...projection.vehicles,...projection.vehicles]}])
  assert.equal(contract.dispatchGroupData.safeParse(bad).success,false);
});

test('dispatch filters preserve group membership on the server and reject guest, repeated and malformed scopes',()=>{
 const params=new URLSearchParams({dispatchGroup:groupId.toUpperCase(),providers:'north-team',status:'EMPTY'});
 assert.throws(()=>capacityFilterParams(params),/INVALID_CAPACITY_FILTER/);
 const selections=capacityFilterParams(params,{business:true});
 assert.equal(selections.dispatchGroup,groupId);
 assert.equal(capacityDatabaseFilters(selections).dispatch_group,groupId);
 assert.deepEqual(capacityDatabaseFilters(selections).provider_handles,['north-team']);
 assert.deepEqual(savedLaneFilters({dispatchGroup:groupId},{strict:true}),{dispatchGroup:groupId});
 for(const bad of ['dispatchGroup=all','dispatchGroup='+groupId+'&dispatchGroup='+groupId])
  assert.throws(()=>capacityFilterParams(new URLSearchParams(bad),{business:true}),/INVALID_CAPACITY_FILTER/);
});

function testApi(vehicle=false){
 const source=readFileSync(new URL('../src/app/api/business-workspaces/[workspaceId]/dispatch-groups/'+(vehicle?'vehicles/[vehicleId]/':'')+'route.ts',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 class BusinessHttpError extends Error {constructor(status,code){super(code);this.status=status;}}
 const calls=[],api={};let output={data:projection};
 const imports={
  zod:{z},'@/lib/business-workspaces/dispatch-groups':contract,
  '@/lib/business-workspaces/http':{BusinessHttpError,
   businessActor:async request=>{if(!request.headers.has('authorization'))throw new BusinessHttpError(401,'LOGIN');return 'verified-actor';},
   businessLimit:async()=>{},businessBody:request=>request.json(),businessJson:data=>Response.json(data),
   businessFailure:error=>Response.json({},{status:error.status||503})},
  '@/lib/supabase-adapter.js':{createSupabaseAdminClient:()=>({rpc:async(name,parameters)=>{calls.push([name,parameters]);return output;}})}
 };
 new Function('require','exports',code)(name=>imports[name],api);
 return {calls,reply:value=>{output=value;},run(body,search='',signedIn=true){
  const method=body?'POST':'GET';
  return api[method](new Request('http://localhost/api/business-workspaces/'+workspaceId+'/dispatch-groups'+search,
    {method,body:JSON.stringify(body),headers:signedIn?{authorization:'Bearer fixture'}:{}}),{params:Promise.resolve(vehicle?{workspaceId,vehicleId}:{workspaceId})});
 }};
}

test('group API pins the signed-in identity and workspace and fails closed on malformed or changed responses',async()=>{
 const {calls,run,reply}=testApi();
 assert.equal((await run(undefined,'',false)).status,401);
 for(const bad of ['?page=0','?page=1&page=2','?q=a&q=b','?actor=someone','?workspaceId='+workspaceId])
  assert.equal((await run(undefined,bad)).status,400);
 assert.equal((await run({...add,workspaceId})).status,400);
 assert.equal((await run(add,'?page=2')).status,400);
 assert.equal(calls.length,0);
 assert.equal((await run(undefined,'?q=Bole&page=2')).status,200);
 assert.deepEqual(calls[0],['business_dispatch_groups',{actor_user_id:'verified-actor',target_workspace_id:workspaceId,command:{action:'LIST',q:'Bole',page:2,withOperation:true}}]);
 assert.deepEqual(await (await run(add)).json(),{ok:true,data:projection});
 assert.deepEqual(calls[1][1].command,{...add,withOperation:true});
 for(const [message,status] of [['DISPATCH_GROUP_LIMIT',409],['DISPATCH_GROUP_CONFLICT',409],['BUSINESS_FORBIDDEN',403],['INVALID_BUSINESS_INPUT',400],['unknown',503]]){
  reply({error:{message}});
  assert.equal((await run(add)).status,status);
 }
 reply({data:{...projection,workspaceId:randomUUID()}});
 assert.equal((await run()).status,503);
});

test('workload endpoint uses only the signed-in dispatcher, current workspace and vehicle',async()=>{
 const {calls,run,reply}=testApi(true);
 const path='/api/business-workspaces/'+workspaceId+'/dispatch-groups/vehicles/'+vehicleId;
 assert.ok(businessApiPathAllowed(path,'GET'));
 assert.equal(businessApiPathAllowed(path,'POST'),false);
 for(const bad of ['?actor=other','?q=all','?group='+groupId,'?page=0','?page=-2','?page=','?page=1.3',
  '?page=2&page=3','?page=01','?page=2&actor=other','?page=10000','?page=2&','?page=%32']){
  assert.equal(businessApiPathAllowed(path+bad,'GET'),false);
  assert.equal((await run(undefined,bad)).status,400);
 }
 assert.equal((await run(undefined,'',false)).status,401);
 assert.equal((await run(undefined,'?page=2',false)).status,401);
 assert.equal(calls.length,0);
 const row={id:randomUUID(),reference:'LGT-12345678',status:'LOADING',origin:'Bole',destination:'Kirkos'};
 const result={activeCount:1,pendingCount:2,shipments:[row],groups:[{id:groupId,operation:'LOCAL'}]};
 reply({data:result});
 assert.deepEqual(await (await run()).json(),{ok:true,data:{...result,workspaceId,vehicleId}});
 assert.deepEqual(calls[0],['dispatch_vehicle_work',{actor_user_id:'verified-actor',target_workspace_id:workspaceId,target_vehicle_id:vehicleId}]);
 const signals={pickup_slots:0,depot_stage:'WAITING',operations_until:'2027-01-02T11:59:00.123000+00:00'};
 reply({data:{...result,signals}});
 assert.deepEqual((await (await run()).json()).data.signals,signals);
 for(const malformed of [{...signals,pickup_slots:51},{...signals,pickup_slots:2.3},{...signals,depot_stage:'NOT_READY'},
    {...signals,driver_period:randomUUID()},{...signals,operations_until:'not a time'},{operations_until:signals.operations_until}]){
   reply({data:{...result,signals:malformed}});
   assert.equal((await run()).status,503);
 }
 for(const invalid of [{activeCount:0},{pendingCount:-1},{shipments:[{...row,phone:'private'}]},
   {activeCount:2,shipments:[row,row]},{groups:[{id:groupId,operation:'UNKNOWN'}]},{workspaceId:randomUUID()}]){
  reply({data:{...result,...invalid}});
  assert.equal((await run()).status,503);
 }
 for(const [message,status] of [['BUSINESS_FORBIDDEN',403],['NOT_FOUND',404],['TIMEOUT',503]]){
  reply({error:{message}});assert.equal((await run()).status,status);
 }
});

test('vehicle jobs page through the same authorized scope and follow a shrinking last page',async()=>{
 const {calls,run,reply}=testApi(true);
 const path='/api/business-workspaces/'+workspaceId+'/dispatch-groups/vehicles/'+vehicleId;
 const query='?page=2';
 const shipments=Array.from({length:3},(_,n)=>({
  id:randomUUID(),reference:'LGT-1234567'+n,status:'TO_PICKUP',origin:'Bole',destination:'Kirkos'
 }));
 const second={page:2,activeCount:6,pendingCount:1,shipments};
 assert.ok(businessApiPathAllowed(path+query,'GET'));
 assert.equal(businessApiPathAllowed(path+query,'POST'),false);
 reply({data:second});
 assert.deepEqual(await (await run(undefined,query)).json(),{ok:true,data:{...second,workspaceId,vehicleId}});
 assert.deepEqual(calls[0],['dispatch_vehicle_work_page',{actor_user_id:'verified-actor',target_workspace_id:workspaceId,
  target_vehicle_id:vehicleId,requested_page:2}]);
 for(const [activeCount,page,count] of [[4,2,1],[3,1,3],[1,1,1],[0,1,0]]){
  const result={...second,activeCount,page,shipments:shipments.slice(0,count)};
  reply({data:result});
  assert.deepEqual(await (await run(undefined,query)).json(),{ok:true,data:{...result,workspaceId,vehicleId}});
 }
 for(const invalid of [{page:undefined},{page:1},{page:3,activeCount:9},{activeCount:5},{activeCount:3,shipments:[]},
   {workspaceId:randomUUID()},{shipments:[...shipments,shipments[0]]},
   {shipments:[shipments[0],shipments[1],{...shipments[0],id:shipments[0].id.toUpperCase()}]}]){
  reply({data:{...second,...invalid}});
  assert.equal((await run(undefined,query)).status,503);
 }
 for(const [message,status] of [['BUSINESS_FORBIDDEN',403],['NOT_FOUND',404]]){
  reply({error:{message}});
  assert.equal((await run(undefined,query)).status,status);
 }
});

test('operation applies only to a selected group and never creates or changes a vehicle commitment',()=>{
 const second=randomUUID();
 const localArea={until:new Date(Date.now()+3600000).toISOString()};
 const work={groups:[{id:groupId,operation:'LOCAL'},{id:second,operation:'SHARED'}]};
 assert.equal(contract.operationForSelection(work,groupId),'LOCAL');
 assert.equal(contract.operationForSelection(work,second),'SHARED');
 assert.equal(contract.operationForSelection(work),'GENERAL');
 assert.equal(contract.operationForSelection(work,randomUUID()),'GENERAL');
 assert.equal(contract.dispatchGroupCommand.safeParse({...create,operation:'ASSIGN'}).success,false);
 assert.equal(contract.dispatchGroupCommand.safeParse({...add,operation:'FULL'}).success,false);
 for(const operation of Object.keys(contract.dispatchOperationLabels)){
   assert.equal(contract.dispatchGroupCommand.parse({...create,operation}).operation,operation);
   assert.match(contract.dispatchCheck(operation,{status:'FULL'}),/No space/);
   assert.match(contract.dispatchCheck(operation,{stale:true}),/Confirm space/);
 }
 for (const configuration of ['Courier motorcycle','Courier car']) {
   for(const operation of ['FULL','SHARED','TERMINAL','LOCAL','GENERAL']){
     assert.match(contract.dispatchCheck(operation,{configuration,status:'FULL'}),/No space/);
     assert.match(contract.dispatchCheck(operation,{configuration,stale:true}),/Confirm space/);
   }
   const check=(operation,signal={})=>contract.dispatchCheck(operation,{status:'EMPTY',configuration,...signal});
   assert.match(check('GENERAL'),/parcel size and weight/);
   assert.match(check('FULL',{status:'PARTIAL'}),/full-load availability/);
   assert.match(check('FULL',{activeCount:1}),/existing work/);
   assert.match(check('SHARED',{multiDrop:false}),/extra stops/);
   assert.match(check('SHARED',{acceptsPartial:false,status:'EMPTY'}),/shared loads/);
   assert.match(check('SHARED',{multiDrop:true}),/delivery order/);
   assert.match(check('TERMINAL',{multiPick:false}),/extra pickups/);
   assert.match(check('TERMINAL',{multiPick:true}),/depot/);
   assert.match(check('LOCAL'),/service area/);
   assert.match(check('LOCAL',{localArea,multiDrop:false}),/extra stops/);
   assert.match(check('LOCAL',{localArea,multiDrop:true}),/parcel size and weight/);
 }
 assert.match(contract.dispatchCheck('LOCAL',{status:'EMPTY'}),/service area/);
 assert.match(contract.dispatchCheck('LOCAL',{status:'EMPTY',multiDrop:true,localArea}),/pickup pin/);
 assert.match(contract.dispatchCheck('FULL',{status:'EMPTY',activeCount:1}),/existing work/);
 assert.match(contract.dispatchCheck('FULL',{status:'PARTIAL'}),/full-load availability/);
 assert.match(contract.dispatchCheck('SHARED',{status:'EMPTY',acceptsPartial:false}),/shared loads/);
 assert.match(contract.dispatchCheck('TERMINAL',{status:'EMPTY',multiPick:true}),/depot/);
});

test('current service hours guide unfiltered dispatch without turning preferred coverage into a shift',()=>{
 const now=Date.parse('2027-01-01T09:00:00+03:00');
 const live={status:'EMPTY',hasRoute:false,localArea:{until:'2027-01-01T10:00:00+03:00'}};
 assert.match(contract.dispatchCheck('GENERAL',live,now),/pickup pin/);
 assert.match(contract.dispatchCheck('GENERAL',{...live,multiDrop:false},now),/extra stops/);
 assert.match(contract.dispatchCheck('TERMINAL',live,now),/depot/);
 assert.match(contract.dispatchCheck('LOCAL',{status:'EMPTY',hasArea:true},now),/service area/);
 for(const operation of Object.keys(contract.dispatchOperationLabels)){
  for(const facts of [{},{...live,status:'OFF_DUTY'},{...live,stale:true},{...live,currentVisible:false},
    {...live,localArea:{until:'invalid'}},{...live,localArea:{until:new Date(now).toISOString()}}])
    assert.match(contract.dispatchCheck(operation,facts,now),/Confirm space and location/);
  assert.match(contract.dispatchCheck(operation,live,now+3600001),/Confirm space and location/);
 }
});

test('dispatch group prompts are optional and never substitute group terms for the chosen vehicle use',()=>{
 assert.equal(contract.assignmentGroupCheck('GENERAL','SHARED'),'');
 assert.match(contract.assignmentGroupCheck('FULL','SHARED'),/remaining space/);
 assert.match(contract.assignmentGroupCheck('SHARED','EXCLUSIVE'),/pickup time/);
 assert.match(contract.assignmentGroupCheck('LOCAL'),/pickup pin/);
 assert.match(contract.assignmentGroupCheck('TERMINAL','SHARED'),/depot/);
});

test('new group guidance follows the work while existing vehicle use hints stay readable',()=>{
 const workflows=['GENERAL','LOCAL','TERMINAL'];
 assert.deepEqual(workflows.map(id=>contract.dispatchGuidanceLabels[id]),['Direct freight','Express parcels','Depot transfers']);
 for(const id of workflows)assert.deepEqual(contract.guidanceOptions(id),workflows);
 for(const saved of ['FULL','SHARED']){
  assert.deepEqual(contract.guidanceOptions(saved),[...workflows,saved]);
  assert.equal(contract.dispatchGuidanceLabels[saved],contract.dispatchOperationLabels[saved]);
 }
});
