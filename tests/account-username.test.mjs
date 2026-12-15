import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {normalizeUsername,usernameDestination,usernameOnboardingUrl,usesPersonalUsername,workspaceUsername} from '../src/lib/account-username.js';
import {managedWorkspaceDestination} from '../src/lib/auth-flow.js';
import * as networkReturn from '../src/lib/network-return-intent.js';
import * as transporterKind from '../src/lib/transporter-kind.js';
import {mobileBearer} from '../src/lib/mobile/identity-policy.js';

function moduleWithPorts(path,ports){
 const file=new URL('../'+path,import.meta.url);
 const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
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
test('staff exact Accounts search keeps a business handle separate from a personal username and preserves paging',async()=>{
 const calls=[];
 const founder={id:mobileId,name:'North Road',username:'north_road',matched_business_handle:'north_road',matched_business_name:'North Road Logistics'};
 const coowner={id:webId,name:'Dispatch co-owner',matched_business_handle:'north_road',matched_business_name:'North Road Logistics'};
 let matches=[founder,coowner].map(payload=>({user_id:payload.id,payload,total_count:2})),denied=false;
 const rpc=async(name,args)=>{
  calls.push({name,args});
  if(name==='managed_admin_operation_counts')return {data:{}};
  if(name==='admin_account_handle_page')return denied?{error:{message:'FORBIDDEN'}}:{data:matches.slice(args.requested_offset,args.requested_offset+args.requested_limit)};
  if(name==='managed_admin_operations_page')return {data:[]};
  if(name==='managed_admin_operation_record')return {data:{id:args.record_id,name:args.record_id===mobileId?'North Road':'Dispatch co-owner'}};
  throw Error('Unexpected operation '+name);
 };
 const {getAdminOperations}=moduleWithPorts('src/lib/platform-admin/supabase.js',{
  '../transporter-kind.js':transporterKind,
  '../domain.js':{},'../expo-broadcast.js':{},'../provider-regions.js':{},'../featured-trucks.js':{},
  '../featured-truck-candidates.js':{},'../featured-save-diagnostic.js':{},'../supabase-adapter.js':{createSupabaseAdminClient:()=>({rpc})}
 });
 const actor={id:webId,role:'SUPPORT',can_manage_customers:true};
 const lookup=(value,page=1,view='USERS')=>getAdminOperations(actor,value,{view,page,pageSize:1});
 const first=await lookup('@NORTH_ROAD');
 assert.deepEqual(first.items,[founder]);assert.equal(first.pagination.total,2);
 assert.deepEqual((await lookup('@north_road',2)).items,[coowner]);
 const stale=await lookup('@north_road',9);
 assert.deepEqual(stale.items,[founder]);assert.equal(stale.pagination.page,1);
 assert.equal(calls.every(c=>c.args.actor_user_id===webId),true);
 assert.deepEqual(calls.find(c=>c.name==='admin_account_handle_page').args,{actor_user_id:webId,requested_username:'@NORTH_ROAD',requested_offset:0,requested_limit:1});
 matches=[{user_id:webId,payload:founder,total_count:1}];await assert.rejects(lookup('@north_road'),/SUPABASE_ADMIN_OPERATIONS_FAILED/);
 matches=[{user_id:webId,payload:{...coowner,username:'some_other_person'},total_count:1}];await assert.rejects(lookup('@north_road'),/SUPABASE_ADMIN_OPERATIONS_FAILED/);
 matches=[];calls.length=0;assert.deepEqual((await lookup('@unknown')).items,[]);
 assert.equal(calls.some(c=>c.name==='managed_admin_operations_page'),false);
 calls.length=0;await lookup('@north_road',1,'WORKSPACES');assert.equal(calls.some(c=>c.name==='admin_account_handle_page'),false);
 calls.length=0;await lookup('@bad handle');assert.equal(calls.some(c=>c.name==='admin_account_handle_page'),false);
 denied=true;await assert.rejects(lookup('@north_road'),/FORBIDDEN/);
});

test('verified signup and provider setup resume only the authenticated actor’s current work or valid onboarding step',async()=>{
 const actor={id:webId,email:'member@example.test',email_confirmed_at:'2026-01-01'};
 const state={actor,user:null,handoff:null,join:false,eligible:false};
 const node=(type,props)=>({type,props});
 const ports={
  'react/jsx-runtime':{jsx:node,jsxs:node},'next/link':{},'lucide-react':{},
  'next/navigation':{redirect:path=>{throw Error('REDIRECT '+path);}},
  'next/headers':{cookies:async()=>({get:()=>null})},
  '@/components/localization':{},'@/components/public-header':{},'@/components/public-auth-shell':{},'@/components/flash':{},
  '@/components/provider-signup-details-form':{},'@/components/content-policy-consent':{},
  '@/lib/account-username.js':{usernameOnboardingUrl,usesPersonalUsername},'@/lib/auth-flow.js':{managedWorkspaceDestination,localAuthInboxUrl:()=>null},
  '@/lib/supabase/server':{createSupabaseServerClient:async()=>({auth:{getUser:async()=>({data:{user:state.actor},error:null})}})},
  '@/lib/identity/supabase':{getManagedCurrentUser:async(_client,principal)=>{assert.equal(principal.id,webId);return state.user;}},
  '@/lib/provider-signup.js':{readProviderSignupHandoff:()=>state.handoff,managedProviderSignupEligible:async id=>{assert.equal(id,webId);return state.eligible;},maskedProviderSignupEmail:()=>''},
  '@/lib/fleet-driver-management':{hasJoinableFleetInvitation:async id=>{assert.equal(id,webId);return state.join;}},
  '@/lib/signup-audience.js':{signupAudience:value=>value},'@/lib/platform-copy.js':{platformAbout:{title:'',body:''},signupBenefits:{provider:[],business:[]}},
  '@/lib/network-return-intent.js':networkReturn,
 };
 const signup=moduleWithPorts('src/app/signup/page.tsx',ports).default,apply=moduleWithPorts('src/app/apply/page.tsx',ports).default;
 const render=(page,params={})=>page({searchParams:Promise.resolve(params)});
 for(const [role,permissions,destination]of [
  ['ADMIN',null,'/admin'],['SUPPORT',null,'/support'],['DRIVER',null,'/app/home'],['TRANSPORTER',null,'/app/home'],
  ['SHIPPER',null,'/app/tracking'],['CUSTOMER',{capacity:true},'/app/business/capacity'],
  ['CUSTOMER',{capacity:false,tracking:true},'/app/business/tracking'],['CUSTOMER',{capacity:false,tracking:false},'/app/business/account']]){
  state.user={id:webId,active:true,username_chosen:true,role,selected_business_workspace:permissions?{permissions}:null};
  for(const page of [signup,apply])await assert.rejects(render(page),{message:'REDIRECT '+destination});
 }
 state.user={id:webId,active:false,role:'DRIVER',username_chosen:false};state.eligible=true;
 await assert.rejects(render(signup,{audience:'BUSINESS'}),{message:'REDIRECT /workspaces?start=business'});
 await assert.rejects(render(apply),{message:'REDIRECT /workspaces'});
 state.join=true;
 for(const page of [signup,apply])await assert.rejects(render(page),{message:'REDIRECT /join-fleet'});
 state.join=false;state.handoff={email:'different-actor@example.test'};
 await assert.rejects(render(apply),{message:'REDIRECT /login?step=code'});
 state.handoff={email:actor.email};
 await assert.rejects(render(apply),{message:'REDIRECT '+usernameOnboardingUrl('/apply')});
 state.eligible=false;
 await assert.rejects(render(apply),{message:'REDIRECT /login?step=code'});
 state.actor={...actor,email_confirmed_at:null};state.handoff=null;
 await assert.rejects(render(apply),{message:'REDIRECT /login'});
});

test('direct private capacity entry sends verified incomplete accounts to their own setup before any data read',async()=>{
 const state={actor:{id:webId,email_confirmed_at:'2026-01-01'},user:{id:webId,active:false},eligible:true,join:false};
 const auth=moduleWithPorts('src/lib/auth.ts',{
  './network-return-intent.js':networkReturn,
  './account-username.js':{usernameOnboardingUrl,usesPersonalUsername},'./auth-flow.js':{managedWorkspaceDestination},'./tracking-session.js':{},'next/headers':{},'./security.js':{},
  'next/navigation':{redirect:path=>{throw Error('REDIRECT '+path);}},
  './identity/supabase':{getManagedCurrentUser:async()=>state.user},'./identity/workspace-access.js':{},
  './supabase/server':{createSupabaseServerClient:async()=>({auth:{getUser:async()=>({data:{user:state.actor}})}})},
  './fleet-driver-management':{hasJoinableFleetInvitation:async id=>{assert.equal(id,webId);return state.join;}},
  './provider-signup.js':{managedProviderSignupEligible:async id=>{assert.equal(id,webId);return state.eligible;}},
 });
 assert.equal(await auth.getCurrentUser({allowLimited:true}),null);
 await assert.rejects(auth.getPrivateCapacityEntryUser(),{message:'REDIRECT /workspaces?start=business'});
 state.join=true;await assert.rejects(auth.getPrivateCapacityEntryUser(),{message:'REDIRECT /join-fleet'});
 const intended='/@dawit?vehicle=LG-VEH-O03';
 await assert.rejects(auth.getPrivateCapacityEntryUser(intended),{message:'REDIRECT '+networkReturn.networkWorkspaceHref(intended,true)});
 state.user.business_invitations=[{}];
 await assert.rejects(auth.getPrivateCapacityEntryUser(intended),{message:'REDIRECT '+networkReturn.networkWorkspaceHref(intended)});
 state.user.business_invitations=[];
 state.join=false;state.eligible=false;await assert.rejects(auth.getPrivateCapacityEntryUser(),{message:'REDIRECT /login?error=This+account+is+not+available'});
 state.user.active=true;assert.equal(await auth.getPrivateCapacityEntryUser(),state.user);
 state.actor.email_confirmed_at=null;await assert.rejects(auth.getPrivateCapacityEntryUser(),{message:'REDIRECT /login'});
 state.actor=null;assert.equal(await auth.getPrivateCapacityEntryUser(),null);
});

test('a business displays its workspace username regardless of the owner or teammate’s old personal choice',()=>{
 for(const role of ['CUSTOMER','SHIPPER','RECEIVER']) {
  assert.equal(usesPersonalUsername(role),false);
  assert.equal(workspaceUsername({role,username:'private-history',username_chosen:true}),undefined);
 }
 for(const chosen of [true,false])assert.equal(workspaceUsername({role:'CUSTOMER',username:'private-history',username_chosen:chosen,selected_business_workspace:{handle:'freight-desk'}}),'freight-desk');
 for(const role of ['TRANSPORTER','DRIVER','ADMIN','SUPPORT']){
  assert.equal(usesPersonalUsername(role),true);assert.equal(workspaceUsername({role,username:'private-member',username_chosen:true}),'private-member');
 }
});

test('old personal-username bookmarks resume the business and fleet members choose only for fleet work',async()=>{
 const user={id:webId,role:'DRIVER',active:false,username_chosen:false};
 const page=moduleWithPorts('src/app/username/page.tsx',{
  'react/jsx-runtime':{jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})},
  'next/navigation':{redirect:path=>{throw Error('REDIRECT '+path);}},'@/components/public-header':{},'@/components/choose-username':{},'@/components/public-auth-shell':{},
  '@/lib/supabase/server':{createSupabaseServerClient:async()=>({auth:{getUser:async()=>({data:{user:{id:webId,email_confirmed_at:'2026-01-01'}}})}})},
  '@/lib/identity/supabase':{getManagedCurrentUser:async()=>user},'@/lib/account-username.js':{usernameDestination,usesPersonalUsername}
 }).default;
 const render=next=>page({searchParams:Promise.resolve({next})});
 await assert.rejects(render('/workspaces?start=business'),{message:'REDIRECT /workspaces?start=business'});
 await assert.rejects(render('/app/business/account'),{message:'REDIRECT /workspaces'});
 assert.ok((await render('/join-fleet')).props);
 user.role='CUSTOMER';user.active=true;
 for(const next of ['/?view=private','/app/business/account','/app/business/tracking'])await assert.rejects(render(next),{message:'REDIRECT '+next});
 assert.ok((await render('/apply')).props);
});
