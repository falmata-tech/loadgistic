import {capacitySourceResponse} from '../src/lib/capacity-source-response.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {capacityFilterParams} from '../src/lib/capacity-filter-values.js';
import {capacityDatabaseFilters} from '../src/lib/capacity-viewport.js';

function route(path,authorized=true,failure=null){
 const calls=[];
 const list=async(...args)=>{calls.push(args);if(failure)throw failure;return{items:[],hasMore:false,nextCursor:null};};
 const source=readFileSync(new URL(path,import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const imports={
  '@/lib/capacity-source-response':{capacitySourceResponse},
  'next/server.js':{NextResponse:{json:(body,options={})=>({body,status:options.status||200,headers:options.headers||{}})}},
  '@/lib/capacity-filter-values.js':{capacityFilterParams},
  '@/lib/capacity-market.js':{listPublicCapacityCursor:list},
  '@/lib/capacity-search':{searchCapacity:list},'@/lib/security.js':{privateContactDigest:()=>''},'@/lib/rate-limit':{checkRateLimit:async()=>({allowed:true})},
  '@/lib/retired-brokerage':{retiredPlatformCapacityResponse:()=>({status:410})},
  '@/lib/auth':{getSharedCapacitySession:async()=>authorized?{emailDigest:'synthetic'}:null,getCurrentUser:async()=>authorized?{id:'synthetic'}:null},
  '@/lib/private-capacity.js':{listSharedCapacity:list,listLoadgisticSharedCapacity:list}
 };
 const exports={};new Function('require','exports',compiled)(name=>{assert.ok(name in imports);return imports[name];},exports);
 return{calls,get:query=>exports.GET({url:`http://127.0.0.1/test?${query}`,headers:{get:()=>null}})};
}
for(const path of ['../src/app/api/public/capacity/route.ts','../src/app/api/capacity-search/route.ts']){
 test(`${path}: canonical group parsing occurs once and repeated/unknown selections never call persistence`,async()=>{
  const api=route(path);
  const accepted=await api.get('status=PARTIAL,EMPTY&loadType=PTL,FTL&vehicleCategory=Pickup+truck,Courier+motorcycle,Cargo+van,Courier+car&locationSource=MOBILE,GPS,MOBILE');
  assert.equal(accepted.status,200);assert.equal(api.calls.length,1);
  const filters=api.calls[0].find(value=>value?.status);
  assert.equal(filters.status,'EMPTY,PARTIAL');assert.equal(filters.loadType,'FTL,PTL');
  assert.equal(filters.vehicleCategory,'Cargo van,Courier car,Courier motorcycle,Pickup truck');
  assert.equal(filters.locationSource,'GPS,MOBILE');
  for(const query of ['status=EMPTY&status=PARTIAL','status=EMPTY,UNREPORTED','loadType=FTL&status=PARTIAL','locationSource=GPS,UNKNOWN','locationSource=MANUAL','locationSource=GPS,MANUAL','locationSource=GPS&locationSource=MOBILE','q=a&q=b'])assert.equal((await api.get(query)).status,400);
  assert.equal(api.calls.length,1);
 });
}
test('retired guest Capacity cannot be reopened by valid or invalid filters',async()=>{
 const oldMap=route('../src/app/api/shared-capacity/route.ts');
 for(const query of ['status=EMPTY','status=EMPTY&status=PARTIAL'])assert.equal((await oldMap.get(query)).status,410);
 assert.equal(oldMap.calls.length,0);
 const search=route('../src/app/api/capacity-search/route.ts',false);
 assert.equal((await search.get('view=private&status=EMPTY&status=PARTIAL')).status,410);assert.equal(search.calls.length,0);
 assert.equal((await search.get('view=loadgistic&status=EMPTY&status=PARTIAL')).status,410);assert.equal(search.calls.length,0);
});
test('guest Dispatch scopes map and search to one exact transporter and rejects ambiguous handles',async()=>{
 for(const path of ['../src/app/api/public/capacity/route.ts','../src/app/api/capacity-search/route.ts']){
  const api=route(path);
  for(const query of ['provider=one,two','provider=one&provider=two','provider=%20','provider=@one','provider=%25','providers=one,two','provider='+'a'.repeat(65)]){
   assert.equal((await api.get(query)).status,400,query);
  }
  assert.equal(api.calls.length,0);
  assert.equal((await api.get('provider=one-fleet&status=PARTIAL')).status,200);
  const db=capacityDatabaseFilters(api.calls[0][0]);
  assert.equal(db.provider,'one-fleet');
  assert.equal(db.status,'PARTIAL');
  assert.equal((await api.get('provider=')).status,200,'clearing the current filter should display every demo partner');
 }
});
test('public map repository failure is a non-cacheable503 without internal cause or fake empty results',async()=>{
 const api=route('../src/app/api/public/capacity/route.ts',true,new Error('PRIVATE_REPOSITORY_SENTINEL',{cause:{code:'57014',details:'PRIVATE_CAUSE_SENTINEL'}}));
 const failed=await api.get('status=PARTIAL&vehicleCategory=Cargo+van');
 assert.equal(failed.status,503);
 assert.deepEqual(failed.body,{error:'Could not finish loading vehicles. Please try again.'});
 assert.deepEqual(failed.headers,{'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Netlify-CDN-Cache-Control':'no-store'});
 assert.equal(api.calls.length,1);
 assert.equal((await api.get('status=UNKNOWN')).status,400);
 assert.equal(api.calls.length,1,'invalid filters must still fail before persistence');
 const healthy=await route('../src/app/api/public/capacity/route.ts').get('status=PARTIAL');
 assert.equal(healthy.status,200);assert.deepEqual(healthy.body,{items:[],hasMore:false,nextCursor:null});
});

test('location source capability limits legacy clients before filtering, leaving new and unfiltered queries intact',async()=>{
 for(const [query,observedOnly] of [['locationSource=GPS',true],['locationSource=MOBILE&exampleLocations=1',false],['status=EMPTY',false]]){
  const api=route('../src/app/api/public/capacity/route.ts');
  assert.equal((await api.get(query)).status,200);
  const db=capacityDatabaseFilters(api.calls[0][0]);
  assert.equal(db.observed_source_only===true,observedOnly);
 }
});

test('only an explicit public example route accepts a single example group',async()=>{
 const api=route('../src/app/api/public/capacity/route.ts');
 const params=new URLSearchParams('exampleGroup=express&vehicleCategory=Cargo+van');
 const valid=await api.get(params.toString());
 assert.equal(valid.status,200);
 assert.equal(api.calls[0][0].exampleGroup,'express');
 assert.equal(api.calls[0][0].vehicleCategory,'Cargo van');
 for(const invalid of ['exampleGroup=unknown','exampleGroup=express&exampleGroup=depot',
  'exampleGroup=depot&dispatchGroup=10000000-0000-4000-8000-000000000001']){
  assert.equal((await api.get(invalid)).status,400);
 }
 assert.equal(api.calls.length,1);
 for(const scope of [{},{business:true},{business:true,example:true}]){
  assert.throws(()=>capacityFilterParams(params,scope),/INVALID_CAPACITY_FILTER/);
 }
});
