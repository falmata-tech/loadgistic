import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {normalizeUsername,usernameDestination,usernameOnboardingUrl} from '../src/lib/account-username.js';
import {mobileBearer} from '../src/lib/mobile/identity-policy.js';

function moduleWithPorts(path,ports){
 const file=new URL('../'+path,import.meta.url);
 const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exported={};
 new Function('require','exports',code)(name=>{
  if(!Object.hasOwn(ports,name))throw Error('Unexpected dependency: '+name);
  return ports[name];
 },exported);
 return exported;
}
const webId='00000000-0000-4000-8000-000000000011',mobileId='00000000-0000-4000-8000-000000000022';
function routes({webUser={id:webId,email_confirmed_at:'2026-01-01'},mobileUser={id:mobileId,role:'DRIVER'},allowed=true,rpc}={}){
 const claims=[],limits=[],bearers=[];
 const server=moduleWithPorts('src/lib/mobile/server.ts',{
  '@supabase/supabase-js':{createClient:()=>({auth:{getUser:async token=>{
   bearers.push(token);return {data:{user:token==='local.test.token'?{id:mobileId}:null},error:null};
  }}})},
  '@/lib/supabase/config':{getSupabasePublicConfig:()=>({url:'http://localhost',publishableKey:'local'})},
  '@/lib/identity/supabase':{getManagedCurrentUser:async()=>mobileUser},'./identity-policy.js':{mobileBearer},
  '@/lib/identity/workspace-access.js':{},'@/lib/fleet-driver-management':{},'@/lib/provider-signup.js':{},
  '@/lib/privacy/content-policy.js':{},'@/lib/privacy/review-access.js':{}
 });
 const claim=moduleWithPorts('src/lib/identity/account-username.ts',{
  '../mobile/server':server,'../account-username.js':{normalizeUsername},
  '../rate-limit':{checkRateLimit:async(...args)=>{limits.push(args);return {allowed};}},
  '../supabase-adapter.js':{createSupabaseAdminClient:()=>({rpc:async(name,args)=>{
   claims.push([name,args]);return rpc??{data:args.requested_username,error:null};
  }})}
 });
 const shared={'@/lib/identity/account-username':claim,'@/lib/mobile/server':server};
 const web=moduleWithPorts('src/app/api/account/username/route.ts',{...shared,
  '@/lib/supabase/server':{createSupabaseServerClient:async()=>({auth:{getUser:async()=>({data:{user:webUser},error:null})}})}
 });
 const mobile=moduleWithPorts('src/app/api/mobile/account/username/route.ts',shared);
 return {web:web.POST,mobile:mobile.POST,claims,limits,bearers};
}
function request(body={username:'@North_Road'},auth='Bearer local.test.token'){
 return new Request('http://localhost/api/account/username',{method:'POST',headers:{'Content-Type':'application/json',Authorization:auth},body:JSON.stringify(body)});
}
test('personal username normalization and allowed onboarding returns',()=>{
 assert.equal(normalizeUsername('  @A-b_C7  '),'a-b_c7');assert.equal(normalizeUsername('X'.repeat(64)),'x'.repeat(64));
 for(const value of ['a','a'.repeat(65),'@@road','space here',null,{},'-road','a/b','ＡＣＭＥ','@ADMIN','member-'+'a'.repeat(32)])assert.throws(()=>normalizeUsername(value),/INVALID_USERNAME/);
 for(const destination of ['/?view=private','/workspaces?start=business','/app/business/tracking','/admin/support'])assert.equal(new URL(usernameOnboardingUrl(destination),'http://localhost').searchParams.get('next'),destination);
 for(const unsafe of ['https://example.test','//example.test','/app/home?token=x',null])assert.equal(usernameDestination(unsafe),'/app/home');
});
test('cookie and bearer routes claim only for their own verified identity and return a private confirmation',async()=>{
 const app=routes();
 for(const [send,id] of [[app.web,webId],[app.mobile,mobileId]]){
  const response=await send(request());
  assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');
  assert.deepEqual(await response.json(),{username:'north_road'});
  assert.deepEqual(app.claims.at(-1),['claim_user_username',{actor_user_id:id,requested_username:'north_road'}]);
  assert.deepEqual(app.limits.at(-1),['username-claim:'+id,12,600000]);
 }
 assert.deepEqual(app.bearers,['local.test.token']);
});
test('unverified cookies, invalid bearers, mismatched managed users and staff on mobile never claim a name',async()=>{
 for(const [options,platform,auth,status] of [
  [{webUser:null},'web','',401],[{webUser:{id:webId}},'web','',401],[{},'mobile','',401],[{},'mobile','Bearer invalid',401],
  [{mobileUser:{id:webId,role:'DRIVER'}},'mobile','Bearer local.test.token',401],
  [{mobileUser:{id:mobileId,role:'SUPPORT'}},'mobile','Bearer local.test.token',403]
 ]){
  const app=routes(options);assert.equal((await app[platform](request(undefined,auth))).status,status);
  assert.deepEqual(app.claims,[]);assert.deepEqual(app.limits,[]);
 }
});
test('invalid bodies and rate limits cannot reach the claim RPC',async()=>{
 for(const [options,body,status] of [[{}, {username:'north',actor_user_id:webId},400],[{}, {username:'@support'},400],[{},[],400],[{allowed:false},{username:'north'},429]]){
  const app=routes(options);assert.equal((await app.web(request(body))).status,status);assert.deepEqual(app.claims,[]);
 }
});
test('claim conflicts, unavailable accounts and unexpected database replies have bounded responses',async()=>{
 for(const [rpc,status,code] of [
  [{error:{message:'USERNAME_UNAVAILABLE'}},409,'USERNAME_UNAVAILABLE'],[{error:{message:'USERNAME_ALREADY_CHOSEN'}},409,'USERNAME_ALREADY_CHOSEN'],
  [{error:{message:'USERNAME_IDENTITY_REQUIRED'}},403,'USERNAME_IDENTITY_REQUIRED'],[{error:{message:'INVALID_USERNAME'}},400,'INVALID_USERNAME'],
  [{data:'private-unexpected-username'},503,'UNAVAILABLE'],[{error:{message:'private database detail'}},503,'UNAVAILABLE']
 ]){
  const app=routes({rpc});const response=await app.web(request()),body=await response.json();
  assert.equal(response.status,status);assert.equal(body.error.code,code);assert.doesNotMatch(JSON.stringify(body),/private database detail|private-unexpected-username/);
 }
});
test('staff exact account alias lookup attaches the name only to the authorized matching user record',async()=>{
 const calls=[];
 let resolved=[{user_id:mobileId,username:'north_road'}],record={id:mobileId,name:'North Road'},denied=false;
 const rpc=async(name,args)=>{
  calls.push({name,args});
  if(name==='managed_admin_operation_counts')return {data:{},error:null};
  if(name==='admin_user_username_lookup')return denied?{error:{message:'FORBIDDEN'}}:{data:resolved};
  if(name==='managed_admin_operation_record')return {data:record};
  if(name==='managed_admin_operations_page')return {data:[]};
  throw Error('Unexpected operation '+name);
 };
 const {getAdminOperations}=moduleWithPorts('src/lib/platform-admin/supabase.js',{
  '../domain.js':{},'../expo-broadcast.js':{},'../provider-regions.js':{},'../featured-trucks.js':{},
  '../featured-truck-candidates.js':{},'../featured-save-diagnostic.js':{},'../supabase-adapter.js':{createSupabaseAdminClient:()=>({rpc})}
 });
 const actor={id:webId,role:'SUPPORT',can_manage_customers:true};
 const lookup=(value,view='USERS')=>getAdminOperations(actor,value,{view,page:2});
 const found=await lookup('@NORTH_ROAD');
 assert.deepEqual(found.items,[{...record,username:'north_road'}]);assert.equal(found.pagination.page,1);
 assert.equal(calls.every(c=>c.args.actor_user_id===webId),true);
 assert.deepEqual(calls.find(c=>c.name==='managed_admin_operation_record').args,{actor_user_id:webId,requested_view:'USERS',record_id:mobileId,requested_kind:''});
 record={id:webId};assert.deepEqual((await lookup('@north_road')).items,[]);
 resolved=[];calls.length=0;assert.deepEqual((await lookup('@unknown')).items,[]);
 assert.equal(calls.some(c=>c.name==='managed_admin_operation_record'||c.name==='managed_admin_operations_page'),false);
 calls.length=0;await lookup('@north_road','WORKSPACES');assert.equal(calls.some(c=>c.name==='admin_user_username_lookup'),false);
 denied=true;await assert.rejects(lookup('@north_road'),/FORBIDDEN/);
});
