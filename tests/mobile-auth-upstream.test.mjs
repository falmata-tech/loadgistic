import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import ts from 'typescript';
import {z} from 'zod';
import {nativePushCommand} from '../src/lib/native-push-policy.js';
import {requestEmailOtp} from '../src/lib/otp-delivery.ts';

const authUser={id:'local-user',email:'tester@example.invalid'};
const issued={user:authUser,access_token:'issued-access',refresh_token:'rotated-refresh',expires_at:2000000000};
const account={id:authUser.id,email:authUser.email,role:'DRIVER',active:true};

function load(file,ports){
 const field=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(field,field.statements.filter(item=>!ts.isImportDeclaration(item))));
 const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}),exports={};
 new Function(...Object.keys(ports),'exports',outputText)(...Object.values(ports),exports);
 return exports;
}
function harness(){
 const state={getUserError:null,refreshError:null,verifyError:null,projectionError:null,identity:account};
 const calls=[];
 const client={auth:{
  getUser:async()=>{calls.push('getUser');return {data:{user:state.getUserError?null:authUser},error:state.getUserError};},
  refreshSession:async({refresh_token})=>{calls.push('refresh');assert.equal(refresh_token,'client-saved-refresh');
   return {data:{session:state.refreshError?null:issued},error:state.refreshError};},
  verifyOtp:async({type})=>{calls.push(type);return {data:{session:null},error:state.verifyError};},
  signOut:async()=>{calls.push('signOut');return {error:null};}
 }};
 const service=load('src/lib/mobile/server.ts',{
  createClient:()=>client,getSupabasePublicConfig:()=>({url:'http://127.0.0.1:55321',publishableKey:'local'}),
  mobileBearer:value=>value==='Bearer already-verified-local'?issued.access_token:null,reviewAccountAllowed:async()=>true,
  getManagedCurrentUser:async()=>{calls.push('projection');if(state.projectionError)throw state.projectionError;return state.identity;},
  mobileAccountState:user=>user?.active?'ACTIVE':'DENIED',mobileIdentity:user=>user,
  getManagedWorkspaceAccess:()=>({granted:true}),contentPolicyAccepted:async()=>true,
  hasJoinableFleetInvitation:async()=>false,managedProviderSignupEligible:async()=>false,
 });
 const {POST}=load('src/app/api/mobile/auth/[action]/route.ts',{
  requestEmailOtp,createSessionToken:()=> 'accepted-handoff',
  ...service,normalizeManagedAuthEmail:value=>value,isNumericEmailOtp:value=>/^\d{6}$/.test(value),verifySessionToken:()=>({sub:'mobile-login:'+authUser.email}),
  checkRateLimit:async()=>({allowed:true}),requestKey:()=> 'synthetic-local',
 });
 async function call(action,body=action==='refresh'?{refreshToken:'client-saved-refresh'}:{handoff:'local-sign-in',code:'123456'}){
  const request=new Request('http://127.0.0.1:3100/api/mobile/auth/'+action,{method:'POST',
   headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const response=await POST(request,{params:Promise.resolve({action})});
  return {status:response.status,cache:response.headers.get('Cache-Control'),body:await response.json()};
 }
 return {state,calls,service,client,call};
}

test('mobile requests give a code handoff only on explicit Auth acceptance',async()=>{
 const h=harness();
 for(const [send,status,errorCode] of [
  [async()=>({error:{status:429,message:'private details'}}),429,'PLEASE_WAIT'],
  [async()=>({error:{status:403,message:'private details'}}),503,'CODE_NOT_SENT'],
  [async()=>{throw Error('private details');},503,'CODE_NOT_SENT'],
  [async()=>({error:null}),200,null],
 ]){
  h.client.auth.signInWithOtp=send;
  const response=await h.call('request',{email:authUser.email});
  assert.equal(response.status,status);
  assert.equal(response.cache,'private, no-store');
  assert.doesNotMatch(JSON.stringify(response.body),/private details|tester@example/);
  if(errorCode){
   assert.equal(response.body.error.code,errorCode);
   assert.equal(response.body.handoff,undefined);
  }else assert.equal(response.body.handoff,'accepted-handoff');
 }
});

test('temporary Auth failures leave bearer validation and refresh explicitly retryable',async()=>{
 for(const [problem,status] of [[{status:429},429],[{status:408},503],[{status:502},503],[{name:'AuthRetryableFetchError'},503],[{name:'AuthUnknownError'},503]]){
  const h=harness();h.state.getUserError={...problem,message:'upstream response details'};
  await assert.rejects(h.service.mobileVerifiedIdentity(new Request('http://127.0.0.1/api/mobile/session',{
   headers:{Authorization:'Bearer already-verified-local'}
  })),error=>error.status===status&&error.code!=='SIGN_IN_REQUIRED');
  h.calls.length=0;
  const afterRotation=await h.call('refresh');assert.equal(afterRotation.status,status);
  assert.deepEqual(h.calls,['refresh','getUser']);assert.doesNotMatch(JSON.stringify(afterRotation.body),/issued-access|rotated-refresh|upstream response details/);
  h.calls.length=0;h.state.refreshError=problem;
  const beforeRotation=await h.call('refresh');assert.equal(beforeRotation.status,status);assert.deepEqual(h.calls,['refresh']);
  assert.equal(beforeRotation.cache,'private, no-store');
 }
});

test('retry after a committed rotation rechecks identity and preserves the session only when allowed',async()=>{
 const h=harness();h.state.projectionError=new Error('temporary profile query failure');
 let outcome=await h.call('refresh');
 assert.equal(outcome.status,503);assert.deepEqual(h.calls,['refresh','getUser','projection']);
 assert.doesNotMatch(JSON.stringify(outcome.body),/issued-access|rotated-refresh|profile query failure/);
 h.state.projectionError=null;outcome=await h.call('refresh');
 assert.equal(outcome.status,200);assert.equal(outcome.body.refreshToken,'rotated-refresh');
 h.calls.length=0;h.state.identity={...account,active:false};
 assert.equal((await h.call('refresh')).status,403);assert.deepEqual(h.calls,['refresh','getUser','projection','signOut']);
 h.calls.length=0;h.state.refreshError={status:400,code:'refresh_token_not_found'};
 outcome=await h.call('refresh');assert.equal(outcome.status,401);assert.equal(outcome.body.error.code,'SIGN_IN_REQUIRED');
 assert.deepEqual(h.calls,['refresh']);
});

test('OTP verification never retries a throttled or unavailable upstream verification as another code type',async()=>{
 for(const problem of [{status:429},{status:502}]){
  const h=harness();h.state.verifyError=problem;
  assert.equal((await h.call('verify')).status,problem.status===429?429:503);
  assert.deepEqual(h.calls,['signup']);
 }
 const ordinary=harness();ordinary.state.verifyError={status:403,code:'otp_expired'};
 const result=await ordinary.call('verify');assert.equal(result.status,401);assert.equal(result.body.error.code,'INVALID_CODE');
 assert.deepEqual(ordinary.calls,['signup','email']);
});

test('personal phone alert registration submits the verified actor and exact Auth session, while staff stay web-only',async()=>{
 const h=harness(),id=randomUUID(),session=randomUUID(),installationId=randomUUID(),calls=[];
 const token='local.'+Buffer.from(JSON.stringify({session_id:session})).toString('base64url')+'.local';
 let role='SHIPPER';
 const {POST}=load('src/app/api/mobile/notifications/devices/route.ts',{
  ...h.service,z,createHash,nativePushCommand,readNativeBrokerage:()=>null,mobileBearer:()=>token,
  mobileActor:async()=>({id,role}),checkRateLimit:async()=>({allowed:true}),
  createSupabaseAdminClient:()=>({rpc:async(name,args)=>{calls.push({name,args});return {data:true,error:null};}}),
 });
 const send=()=>POST(new Request('http://127.0.0.1:3100/api/mobile/notifications/devices',{method:'POST',
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action:'REGISTER',
   installationId,secret:'1'.repeat(64),locale:'en',token:'ExpoPushToken[synthetic-token-only]'})}));
 for(const personal of ['SHIPPER','RECEIVER']){
  role=personal;assert.equal((await send()).status,200);
  const command=calls.at(-1);assert.equal(command.name,'register_native_push_workflow');
  assert.equal(command.args.actor_user_id,id);assert.equal(command.args.session_id,session);
  assert.equal(command.args.installation_id,installationId);
 }
 for(const staff of ['ADMIN','SUPPORT']){role=staff;assert.equal((await send()).status,403);}
 assert.equal(calls.length,2);
});
