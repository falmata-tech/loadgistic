import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as domain from '../src/lib/business-workspaces/domain.js';
const actor='16000000-0000-4000-8000-000000000001',workspace='16000000-0000-4000-8000-000000000002';
function load(path,ports){const exports={};new Function('require','exports',ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>{if(name in ports)return ports[name];throw Error(`UNEXPECTED_IMPORT:${name}`);},exports);return exports;}
function harness(){
 let identity={id:actor,email:'synthetic@example.test',email_confirmed_at:'2026-10-18',app_metadata:{}},error=null,policy=true,rate=true,projection={id:actor,username_chosen:true};const events=[];
 const client={rpc:async name=>{assert.equal(name,'current_user_projection');events.push('own-projection');return {data:projection,error:null};},auth:{getUser:async()=>{events.push('verified-getUser');return {data:{user:identity},error};}}};
 const http=load('src/lib/business-workspaces/http.ts',{
  '../identity/chosen-username':load('src/lib/identity/chosen-username.ts',{}),
  '@supabase/supabase-js':{createClient:(url,key,options)=>{events.push(['bearer-client',options.global.headers.Authorization]);return client;}},
  '../supabase/server':{createSupabaseServerClient:async()=>{events.push('cookie-client');return client;}},'../supabase/config':{getSupabasePublicConfig:()=>({url:'http://localhost',publishableKey:'public-test-key'})},
  '../rate-limit.js':{checkRateLimit:async()=>({allowed:rate})},'../origin.js':{mutationOriginAllowed:headers=>headers.get('origin')!=='https://foreign.test'},
  '../privacy/content-policy.js':{contentPolicyAccepted:async()=>policy},'../privacy/review-access.js':{reviewAccountAllowed:async()=>false},
  './domain.js':domain,'./application':{businessWorkspaceService:()=>({})},'./supabase':{supabaseBusinessWorkspacePort:()=>({})},'./invitation-email':{deliverBusinessInvitation:async()=>{throw Error('NO_IMPLICIT_EMAIL');}}
 });
 return {http,events,setProjection:value=>projection=value,setIdentity:value=>identity=value,setError:value=>error=value,setPolicy:value=>policy=value,setRate:value=>rate=value};
}
const request=(path='',body,headers={})=>new Request(`http://localhost/api/business-workspaces${path}`,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'content-type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
test('verified identity adapter validates cookie/bearer with Auth and never trusts user-selected actor or unverified email',async()=>{
 const h=harness();assert.equal(await h.http.businessActor(request()),actor);assert.deepEqual(h.events,['cookie-client','verified-getUser']);
 assert.deepEqual(await h.http.businessActorIdentity(request()),{id:actor,email:'synthetic@example.test'});
 h.events.length=0;assert.equal(await h.http.businessActor(request('',undefined,{authorization:'Bearer synthetic-token'})),actor);assert.deepEqual(h.events,[['bearer-client','Bearer synthetic-token'],'verified-getUser']);
 await assert.rejects(h.http.businessActor(request('',undefined,{authorization:'invalid'})),/SIGN_IN_REQUIRED/);
 h.setIdentity({id:actor,email:'synthetic@example.test'});await assert.rejects(h.http.businessActor(request()),/VERIFIED_EMAIL_REQUIRED/);
 h.setIdentity(null);await assert.rejects(h.http.businessActor(request()),/SIGN_IN_REQUIRED/);
});
test('cookie and bearer requests distinguish unavailable Auth from an invalid session and never proceed',async()=>{
 const h=harness();
 for(const [authError,status] of [[{status:504,code:'request_timeout'},503],[{status:0,name:'AuthRetryableFetchError'},503],[{status:429},429],[{status:403,code:'bad_jwt'},401]]){
  h.setError(authError);
  for(const headers of [{},{authorization:'Bearer synthetic-token'}]){
   await assert.rejects(h.http.businessActorIdentity(request('',{},headers),true),error=>h.http.businessFailure(error).status===status);
  }
 }
 assert.equal(h.events.includes('own-projection'),false);
});
test('mutations require origin and content consent; body limits, private headers and sanitized errors hold',async()=>{
 const h=harness();await assert.rejects(h.http.businessActor(request('',{}, {origin:'https://foreign.test'})),/INVALID_ORIGIN/);
 h.setPolicy(false);await assert.rejects(h.http.businessActor(request('',{})),/POLICY_REQUIRED/);
 await assert.rejects(h.http.businessBody(request('',{name:'x'.repeat(9000)})),error=>error.status===413);
 await assert.rejects(h.http.businessBody(request('',[])),error=>error.status===400);
 const good=await h.http.businessBody(request('',{action:'SELECT',workspaceId:null}));assert.equal(good.workspaceId,null);
 const response=h.http.businessJson({ok:true});assert.equal(response.headers.get('Cache-Control'),'private, no-store');assert.equal(response.headers.get('Vary'),'Cookie, Authorization');assert.match(response.headers.get('X-Robots-Tag'),/noindex/);
 assert.equal((await h.http.businessFailure(new Error('secret connection details')).json()).error.code,'BUSINESS_UNAVAILABLE');
 h.setRate(false);await assert.rejects(h.http.businessLimit(actor,'create'),/RATE_LIMITED/);
});
test('API uses verified actor, explicit route workspace, exact actions and no email/authority spoofing',async()=>{
 const h=harness(),calls=[];const service={context:async id=>{calls.push(['context',id]);return {actorId:id};},create:async(id,input)=>{calls.push(['create',id,input]);domain.businessCreation(input);return {};},select:async(id,selected)=>{calls.push(['select',id,selected]);return {};},directory:async(id,selected)=>{calls.push(['directory',id,selected]);return {};},command:async(id,selected,input)=>{domain.businessCommand(input);calls.push(['command',id,selected,input]);return {};},accept:async(id,invitation)=>{calls.push(['accept',id,invitation]);return {};},search:async(id,q)=>{calls.push(['search',id,q]);return [];}};
 const ports={'@/lib/business-workspaces/http':{...h.http,businessService:()=>service,businessInviteDelivery:async()=>{calls.push(['delivery']);return 'SENT';}},'@/lib/business-workspaces/domain.js':domain};
 const route=load('src/app/api/business-workspaces/route.ts',ports);
 assert.equal((await route.GET(request())).status,200);assert.equal((await route.POST(request('',{action:'SELECT',workspaceId:workspace}))).status,200);
 assert.equal((await route.POST(request('',{action:'CREATE',name:'Synthetic business',handle:'synthetic',kind:'BROKER'}))).status,201);
 assert.equal((await route.POST(request('',{action:'CREATE',name:'Synthetic',handle:'synthetic',kind:'BROKER',actorId:workspace}))).status,400);
 assert.equal((await route.POST(request('',{action:'SELECT',workspaceId:workspace,role:'OWNER'}))).status,400);
 const detail=load('src/app/api/business-workspaces/[workspaceId]/route.ts',ports),context={params:Promise.resolve({workspaceId:workspace})};
 assert.equal((await detail.POST(request(`/${workspace}`,{action:'LEAVE',expectedVersion:1}),context)).status,200);
 assert.deepEqual(calls.find(item=>item[0]==='command'),['command',actor,workspace,{action:'LEAVE',expectedVersion:1}]);
 const accept=load('src/app/api/business-workspaces/invitations/[invitationId]/accept/route.ts',ports);
 assert.equal((await accept.POST(request('',{email:'foreign@example.test'}),{params:Promise.resolve({invitationId:workspace})})).status,400);
 assert.equal((await accept.POST(request('',{}),{params:Promise.resolve({invitationId:workspace})})).status,200);
 const search=load('src/app/api/business-workspaces/search/route.ts',ports);
 assert.equal((await search.GET(request('/search?q=a&q=b'))).status,400);assert.equal((await search.GET(request('/search?q=cargo'))).status,200);
 assert.deepEqual(calls.at(-1),['search',actor,'cargo']);
});

test('provisioning checks the verified caller’s private username before writes, while invitations are still discoverable',async()=>{
 const h=harness(),writes=[];
 const service={create:async()=>{writes.push('create');return {};},context:async()=>({}),select:async()=>{writes.push('select');return {};},accept:async()=>{writes.push('accept');return {};}};
 const deps={'@/lib/business-workspaces/http':{...h.http,businessService:()=>service}};
 const root=load('src/app/api/business-workspaces/route.ts',deps),accept=load('src/app/api/business-workspaces/invitations/[invitationId]/accept/route.ts',deps),context={params:Promise.resolve({invitationId:workspace})};
 for(const projection of [null,{id:actor,username_chosen:false},{id:workspace,username_chosen:true}]){
  h.setProjection(projection);
  assert.equal((await root.GET(request())).status,200);
  for(const response of [await root.POST(request('',{action:'CREATE',kind:'BROKER',name:'Example',handle:'example'})),await root.POST(request('',{action:'SELECT',workspaceId:workspace})),await accept.POST(request('',{}, {authorization:'Bearer synthetic-session'}),context)]){
   assert.equal(response.status,403);assert.equal((await response.json()).error.code,'USERNAME_REQUIRED');
  }
 }
 assert.deepEqual(writes,[]);
 h.setProjection({id:actor,username_chosen:true});assert.equal((await accept.POST(request('',{}),context)).status,200);assert.deepEqual(writes,['accept']);
});

test('web and mobile fleet invitations retain the pending invitation until the same verified person chooses',async()=>{
 let chosen=false;const writes=[];
 const identity=load('src/lib/identity/chosen-username.ts',{});
 const mobile=load('src/app/api/mobile/invitations/route.ts',{
  '@/lib/mobile/server':{mobileVerifiedIdentity:async()=>({id:actor,username_chosen:chosen}),mobileBody:async()=>({invitationId:workspace}),mobileJson:Response.json,mobileFailure:failure=>Response.json({code:failure.code},{status:failure.status}),MobileError:class extends Error{constructor(status,code){super(code);this.status=status;this.code=code;}}},
  '@/lib/fleet-driver-management':{identityFleetInvitations:async()=>[{id:workspace,can_accept:true}],acceptFleetInvitation:async(...args)=>writes.push(args)}
 });
 const web=load('src/app/api/fleet/invitations/accept/route.ts',{
  '@/lib/identity/chosen-username':identity,'@/lib/account-username.js':{usernameOnboardingUrl:next=>'/username?'+new URLSearchParams({next})},
  'next/server.js':{NextResponse:{redirect:(url,status)=>Object.assign(new Response(null,{status,headers:{Location:url}}),{cookies:{set(){}}})}},
  '@/lib/supabase/route':{createSupabaseRouteClient:()=>({auth:{getUser:async()=>({data:{user:{id:actor}}})},rpc:async()=>({data:{id:actor,username_chosen:chosen}})})},'@/lib/fleet-driver-management':{acceptFleetInvitation:async(...args)=>writes.push(args)},'@/lib/provider-signup.js':{MANAGED_SIGNUP_COOKIE:'signup'},'@/lib/errors':{errorMessage:()=>''},'@/lib/redirects':{redirectUrl:(_req,path)=>new URL(path,'http://localhost'),text:form=>form.get('invitationId')}
 });
 const post=()=>new Request('http://localhost/api/fleet/invitations/accept',{method:'POST',body:new URLSearchParams({invitationId:workspace})});
 assert.equal((await mobile.GET(request())).status,200);
 const pending=await mobile.POST(post());assert.equal(pending.status,403);assert.equal((await pending.json()).code,'USERNAME_REQUIRED');
 const redirected=await web.POST(post());assert.equal(new URL(redirected.headers.get('location')).pathname,'/username');assert.equal(new URL(redirected.headers.get('location')).searchParams.get('next'),'/join-fleet');assert.deepEqual(writes,[]);
 chosen=true;assert.equal((await mobile.POST(post())).status,200);assert.equal(new URL((await web.POST(post())).headers.get('location')).pathname,'/app/home');assert.deepEqual(writes,[[actor,workspace],[actor,workspace]]);
});
