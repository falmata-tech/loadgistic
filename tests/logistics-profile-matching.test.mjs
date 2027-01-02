import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {z} from 'zod';
import * as contract from '../src/lib/logistics-public-profile/contract.ts';
import {localLogisticsDirectory} from '../scripts/example-logistics-directory.mjs';

const actor='16000000-0000-4000-8000-000000000001',workspace='16000000-0000-4000-8000-000000000002';
function load(path,ports){
 const exports={};
 const compiled=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 new Function('require','exports',compiled.outputText)(id=>{
  assert.ok(id in ports,'Missing test port '+id);
  return ports[id];
 },exports);
 return exports;
}
const sample={name:'Regional Freight',handle:'regional-freight',city:'Adama, Ethiopia',example:true,bio:'Freight service',coverage:'Central region',phone:null};
const from={placeRef:'builtin:adama',label:'Adama, Ethiopia'},to={placeRef:'builtin:addis ababa',label:'Addis Ababa, Ethiopia'};
const fields={services:['Freight forwarding'],vehicles:['Tractor + Dry Van Trailer','Cargo van'],areas:[from],lanes:[{from,to}]};
const edit={published:true,bio:sample.bio,coverage:sample.coverage,phone:null,expectedRevision:5};
const settings={...fields,published:true,bio:edit.bio,coverage:edit.coverage,phone:null,version:6,eligible:true};
function harness(response){
 const calls=[];
 const server=load('src/lib/logistics-public-profile/server.ts',{zod:{z},'./contract':contract,'../supabase-adapter.js':{
  createSupabaseAdminClient:()=>({rpc:async(name,args)=>{calls.push({name,args});return {data:response,error:null};}})
 }});
 class BusinessHttpError extends Error {}
 const businessPort={BusinessHttpError,businessJson:(body,status=200)=>Response.json(body,{status}),
  businessActor:async()=>actor,businessBody:request=>request.json(),businessLimit:async()=>{}};
 const http=load('src/lib/logistics-public-profile/http.ts',{'../business-workspaces/http':businessPort,'./server':server});
 const ports={'@/lib/directory-viewer':{directoryViewer:async request=>request.headers.has('authorization')?actor:null},
  '@/lib/business-workspaces/http':businessPort,'@/lib/logistics-public-profile/server':server,'@/lib/logistics-public-profile/http':http};
 const directory=load('src/app/api/public/logistics-directory/route.ts',ports);
 const owner=load('src/app/api/business-workspaces/[workspaceId]/public-profile/route.ts',ports);
 return {
  calls,read:(q,member=false)=>directory.GET(new Request('https://local.invalid/?'+q,{headers:member?{authorization:'test'}:{}})),
  save:(data,query='structured=1')=>owner.POST(new Request('https://local.invalid/?'+query,{method:'POST',body:JSON.stringify(data)}),
   {params:Promise.resolve({workspaceId:workspace})})
 };
}

test('directory combines service, configuration and ordered place IDs before handle paging',async()=>{
 const {read,calls}=harness([{...sample,...fields}]);
 const params=new URLSearchParams({structured:'1',includeBasic:'1',services:fields.services.join(','),vehicles:fields.vehicles.join(','),
  from:from.placeRef,to:to.placeRef,after:'earlier'});
 const guest=await read(params);
 assert.equal(guest.status,200);
 assert.deepEqual((await guest.json()).items,[{...sample,...fields}]);
 assert.deepEqual(calls[0],{name:'logistics_directory_page',args:{
  search_text:'',after_handle:'earlier',only_handle:'',hide_examples:false,viewer_id:null,include_basic:false,service_types:fields.services,
  vehicle_types:fields.vehicles,area_ref:null,pickup_ref:from.placeRef,delivery_ref:to.placeRef
 }});
 await read('structured=1&includeBasic=1&area=builtin%3Aadama&hideExamples=1',true);
 assert.equal(calls[1].args.area_ref,from.placeRef);
 assert.equal(calls[1].args.viewer_id,actor);
 assert.equal(calls[1].args.hide_examples,true);
});

test('courier vehicle requirements survive team profile saves, searches and result parsing',async()=>{
 const vehicles=['Courier motorcycle','Courier car'];
 const owner=harness({...settings,vehicles});
 assert.equal((await owner.save({...edit,...fields,vehicles})).status,200);
 assert.deepEqual(owner.calls[0].args.vehicle_types,vehicles);
 const directory=harness([{...sample,...fields,vehicles}]);
 const response=await directory.read('structured=1&vehicles=Courier+motorcycle,Courier+car');
 assert.equal(response.status,200);
 assert.deepEqual(directory.calls[0].args.vehicle_types,vehicles);
 assert.deepEqual((await response.json()).items[0].vehicles,vehicles);
});

test('malformed locations, retired configurations, partial and ambiguous filters cannot become unfiltered searches',async()=>{
 const {read,calls}=harness([]);
 for(const q of ['services=Freight+forwarding','structured=0','structured=1&vehicles=Tractor+%2B+Container+Trailer','structured=1&services=brokers',
  'structured=1&area=A&from=A&to=B','structured=1&from=A&to=A','structured=1&from=A','structured=1&to=A','structured=1&area=',
  'structured=1&area=A&handle=valid','structured=1&vehicles=Cargo+van,Cargo+van','structured=1&area=A&area=B']){
  assert.equal((await read(q)).status,400,q);
 }
 assert.equal(calls.length,0);
});

test('automatic identities never expose details or match service filters and require an eligible member',async()=>{
 const basic={...sample,city:'',bio:'',coverage:''};
 const {read}=harness([basic]);
 assert.equal((await read('structured=1&includeBasic=1')).status,503);
 assert.equal((await read('structured=1&includeBasic=1',true)).status,200);
 assert.equal((await read('structured=1&includeBasic=1&area=A',true)).status,503);
 assert.equal((await harness([{...basic,...fields}]).read('structured=1&includeBasic=1',true)).status,503);
 assert.equal((await harness([{...sample,services:[]}]).read('structured=1')).status,503);
 assert.equal((await harness([sample]).read('structured=1')).status,503);
 assert.equal((await harness([sample]).read('')).status,200);
});

test('owner writes replace all four lists together and only place IDs reach the database',async()=>{
 const {save,calls}=harness(settings);
 const reply=await save({...edit,...fields,areas:[{...from,label:'Wrong town',coordinate:[0,1]}]});
 assert.equal(reply.status,200);
 assert.deepEqual(await reply.json(),settings);
 assert.deepEqual(calls[0],{name:'save_logistics_public_profile',args:{
  actor_user_id:actor,target_workspace_id:workspace,expected_revision:5,published:true,bio:edit.bio,coverage:edit.coverage,phone:null,
  service_types:fields.services,vehicle_types:fields.vehicles,area_refs:[from.placeRef],pickup_refs:[from.placeRef],delivery_refs:[to.placeRef]
 }});
 for(const change of [{lanes:undefined},{areas:[from,from]},{lanes:[{from,to:from}]},{vehicles:['Tractor + Heavy Equipment Trailer']},{services:['Shipping']},
  {lanes:Array.from({length:9},(_,i)=>({from:{placeRef:String(i)},to}))},{areas:['adama']}]){
  assert.equal((await save({...edit,...fields,...change})).status,400);
 }
 assert.equal((await save({...edit,...fields},'')).status,400);
 assert.equal(calls.length,1);
});

test('example filters exercise every available vehicle and the SQL catalogue matches the shared validated choices',()=>{
 const sql=readFileSync('supabase/migrations/434_delivery_services.sql','utf8');
 for(const item of [...contract.LOGISTICS_SERVICES,...contract.LOGISTICS_VEHICLES])assert.ok(sql.includes("'"+item+"'"));
 const profiles=Object.values(localLogisticsDirectory());
 assert.deepEqual(new Set(profiles.flatMap(p=>p.vehicles)),new Set(contract.LOGISTICS_VEHICLES));
 for(const p of profiles)assert.ok(contract.saveStructuredLogisticsProfile.safeParse({...edit,vehicles:p.vehicles,services:[],
  areas:p.areas.map(placeRef=>({placeRef})),lanes:p.lanes.map(({from,to})=>({from:{placeRef:from},to:{placeRef:to}}))}).success,p.handle);
});

test('a brokerage can offer local distribution and courier service on the same profile',()=>{
 const services=['Freight brokerage','Courier delivery','Local distribution'];
 const offer={...edit,...fields,services,vehicles:['Courier motorcycle','Cargo van']};
 assert.ok(contract.saveStructuredLogisticsProfile.safeParse(offer).success);
 assert.ok(contract.logisticsCriteria.safeParse({services}).success);
 for(const invalid of [['Courier delivery','Courier delivery'],['Direct freight'],['EXCLUSIVE']]){
  assert.equal(contract.logisticsCriteria.safeParse({services:invalid}).success,false);
 }
});
