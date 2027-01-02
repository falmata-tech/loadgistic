import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {z} from 'zod';
import * as contract from '../src/lib/fleet-shifts.ts';
import {businessApiPathAllowed} from '../src/lib/mobile/business-api-path.js';

const actor=randomUUID(),workspaceId=randomUUID(),vehicleId=randomUUID(),agreementId=randomUUID(),shiftId=randomUUID();
const info={point:'Sebeta · Gate 2',priority:'URGENT',target:3,note:'Collect labels at the gate',operation:'LOCAL',
 startsAt:'2027-01-02T21:00:00Z',endsAt:'2027-01-03T04:00:00Z'};
const plan={...info,action:'PLAN',agreementIds:[agreementId,randomUUID()]};
const reply={action:'REPLY',shiftId,revision:1,status:'ISSUE',reply:'Delayed at gate'};
const cancel={action:'CANCEL',shiftId,revision:1};
const vehicle={vehicleId,agreementId,number:'LG-VEH-O05',transporter:'Transporter',until:'2027-01-04T12:00:00.000Z'};
const sent={...info,vehicleId,number:vehicle.number,team:'Dispatch',batchId:randomUUID(),id:shiftId,revision:1,canReply:false,status:'SENT',reply:''};
const team={workspaceId,vehicleId:null,vehicles:[vehicle],shifts:[sent],canPlan:true};
const driver={workspaceId:null,vehicleId,canPlan:false,vehicles:[],shifts:[{...sent,canReply:true}]};
test('EAT clocks preserve the local date at midnight, noon and across a year boundary',()=>{
 for(const [local,utc] of [['2027-01-01T00:00','2026-12-31T21:00:00.000Z'],['2027-01-03T12:00','2027-01-03T09:00:00.000Z']]){
  assert.equal(contract.fleetTimeIso(local),utc);
  assert.equal(contract.fleetTimeInput(Date.parse(utc)),local);
 }
 for(const invalid of ['','2027-02-29T02:15','2027-01-01T24:00','2027-01-01T00:45Z'])assert.equal(contract.fleetTimeIso(invalid),'');
});
test('a single plan names exact reservations, has one time window and never edits a report',()=>{
 for(const valid of [plan,reply,cancel,{...plan,target:null,operation:'TERMINAL'}, {...plan,target:null,operation:'GENERAL'}]){
  assert.deepEqual(contract.fleetCommand.parse(valid),valid);
 }
 for(const patch of [{startsAt:info.endsAt},{endsAt:'2027-01-03T21:01:00Z'},{point:'   '},{target:0},{target:1.5},
  {target:51},{operation:'TERMINAL'},{operation:'FULL'},{note:'a\nb'},{note:'x'.repeat(201)},{driverId:actor},
  {capacity:100},{arrived:true},{agreementIds:[]},{agreementIds:[agreementId,agreementId.toUpperCase()]},
  {agreementIds:Array.from({length:51},()=>randomUUID())}]){
  assert.equal(contract.fleetCommand.safeParse({...plan,...patch}).success,false);
 }
 for(const bad of [{...reply,reply:' '},{...reply,revision:0},{...reply,status:'ACCEPTED'},{...cancel,actor}]){
  assert.equal(contract.fleetCommand.safeParse(bad).success,false);
 }
});
test('on-device paths require exactly one context and the board separates staff from driver data',()=>{
 const url='/api/fleet-shifts?workspaceId='+workspaceId;
 for(const method of ['GET','POST'])for(const path of [url,'/api/fleet-shifts?vehicleId='+vehicleId])assert.ok(businessApiPathAllowed(path,method));
 assert.equal(businessApiPathAllowed(url,'DELETE'),false);
 for(const path of [url+'&vehicleId='+vehicleId,url+'#x',url+'&foo=bar','/api/fleet-shifts'])assert.equal(businessApiPathAllowed(path,'GET'),false);
 assert.deepEqual(contract.fleetBoard.parse(driver),driver);
 for(const invalid of [{...team,vehicles:[]},{...driver,vehicles:[vehicle]},{...driver,canPlan:true},
  {...driver,vehicleId:randomUUID()},{...team,shifts:[sent,sent]},{...team,shifts:driver.shifts},
  {...team,shifts:[{...sent,driverPhone:'private'}]}])assert.equal(contract.fleetBoard.safeParse(invalid).success,false);
});

function route(){
 const source=readFileSync(new URL('../src/app/api/fleet-shifts/route.ts',import.meta.url),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const api={},calls=[];
 class BusinessHttpError extends Error {constructor(status){super();this.status=status;}}
 let result={data:team};
 const imports={zod:{z},'@/lib/fleet-shifts':contract,
  '@/lib/business-workspaces/http':{BusinessHttpError,businessActor:async req=>{if(!req.headers.get('Authorization'))throw new BusinessHttpError(401);return actor;},
   businessLimit:async()=>{},businessBody:req=>req.json(),businessJson:body=>Response.json(body),
   businessFailure:err=>Response.json({},{status:err.status||503})},
  '@/lib/supabase-adapter.js':{createSupabaseAdminClient:()=>({rpc:async(name,args)=>{calls.push([name,args]);return result;}})}};
 new Function('require','exports',js)(name=>imports[name],api);
 return {calls,set:data=>{result=data;},send:(query,command,signed=true)=>{
  const method=command?'POST':'GET';
  return api[method](new Request('https://local.test/api/fleet-shifts?'+query,
   {method,headers:signed?{Authorization:'test'}:{},body:command?JSON.stringify(command):undefined}));
 }};
}
test('the server binds the actor, scope and command, checks the reply and surfaces stale edits',async()=>{
 const {calls,send,set}=route(),w='workspaceId='+workspaceId,v='vehicleId='+vehicleId;
 assert.equal((await send(w,null,false)).status,401);
 for(const [key,command] of [[w+'&'+w],[v+'&'+w],[w,reply],[v,plan],[v,cancel],[w,{...plan,actor}],[v,{action:'LIST'}]]){
  assert.equal((await send(key,command)).status,400);
 }
 assert.deepEqual(calls,[]);
 assert.deepEqual(await (await send(w,plan)).json(),{ok:true,data:team});
 assert.deepEqual(calls[0],['manage_fleet_shifts',{actor_user_id:actor,target_vehicle_id:null,target_workspace_id:workspaceId,command:plan}]);
 assert.equal((await send(v)).status,503);
 assert.equal((await send('workspaceId='+randomUUID())).status,503);
 set({data:driver});
 assert.equal((await send(v,reply)).status,200);
 assert.equal(calls.at(-1)[1].target_workspace_id,null);
 for(const [message,status] of [['FLEET_SHIFT_CONFLICT',409],['BUSINESS_FORBIDDEN',403],['INVALID_BUSINESS_INPUT',400],['internal',503]]){
  set({error:{message}});assert.equal((await send(w,cancel)).status,status);
 }
});
