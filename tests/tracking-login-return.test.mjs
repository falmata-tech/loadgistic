import * as networkReturn from '../src/lib/network-return-intent.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as usernames from '../src/lib/account-username.js';
import * as authFlow from '../src/lib/auth-flow.js';
import {signupAudience,signupEntry} from '../src/lib/signup-audience.js';
import {managedBusinessContext} from '../src/lib/identity/business-context.js';

function compile(path,ports){
 ports['@/lib/network-return-intent.js']=networkReturn;
 ports['@/lib/account-username.js']=usernames;
 const code=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,exports={};
 new Function('require','exports',code)(name=>{assert.ok(name in ports,'unreviewed port: '+name);return ports[name];},exports);return exports;
}
const jsx=(type,props)=>({type,props:props||{}}),redirect=path=>{throw Error('REDIRECT:'+path);};
function login(user=null,{fixturePassword=false}={}){
 const page=compile('src/app/login/page.tsx',{
  'react/jsx-runtime':{jsx,jsxs:jsx},'next/link':{default:'Link'},'next/headers':{cookies:async()=>({get:()=>({value:'synthetic-handoff'})})},'next/navigation':{redirect},
  '@/components/localization':{Text:'Text',Localized:'Localized'},'@/components/disclosure-summary':{DisclosureSummary:'DisclosureSummary'},'lucide-react':Object.fromEntries(['KeyRound','LockKeyhole','LogIn','Mail','RotateCcw','Send'].map(name=>[name,name])),
  '@/components/public-auth-shell':{PublicAuthShell:'AuthShell'},'@/components/public-header':{PublicHeader:'Header'},'@/components/flash':{Flash:'Flash'},
  '@/lib/auth':{getCurrentUser:async()=>user},'@/lib/signup-audience.js':{signupEntry},'@/lib/auth-flow.js':{...authFlow,localAuthInboxUrl:()=>null,localFixturePasswordLoginEnabled:()=>fixturePassword},
  '@/lib/provider-signup.js':{MANAGED_SIGNUP_COOKIE:'fixture-handoff',readProviderSignupHandoff:()=>({email:'synthetic@example.test'}),maskedProviderSignupEmail:()=> 'synthetic masked address'}
 });return query=>page.default({searchParams:Promise.resolve(query)});
}
function nodes(value){
 if(Array.isArray(value))return value.flatMap(nodes);if(!value||typeof value!=='object')return[];
 return[value,...nodes(typeof value.type==='function'?value.type(value.props):value.props?.children)];
}
function verifier(projection,{verified=true,signupEligible=false,fleetInvite=false}={}){
 const calls=[],ports={
  'next/server.js':{NextResponse:{redirect:(location,status)=>{const response=new Response(null,{status,headers:{location:String(location)}});response.cookies={set:()=>{}};return response;}}},
  '@/lib/auth-flow.js':authFlow,'@/lib/identity/supabase':{getManagedCurrentUser:async()=>projection},'@/lib/fleet-driver-management':{hasJoinableFleetInvitation:async()=>fleetInvite},
  '@/lib/provider-signup.js':{MANAGED_SIGNUP_COOKIE:'fixture-handoff',readProviderSignupHandoff:()=>({email:'synthetic@example.test'}),managedProviderSignupEligible:async()=>signupEligible},
  '@/lib/managed-oauth-flow.js':{MANAGED_OAUTH_COOKIE:'fixture-oauth'},'@/lib/rate-limit':{checkRateLimit:async()=>({allowed:true}),requestKey:()=> 'synthetic-rate-key'},
  '@/lib/redirects':{redirectUrl:(request,path)=>new URL(path,request.url),text:(form,key)=>String(form.get(key)||'')},
  '@/lib/supabase/route':{createSupabaseRouteClient:()=>({auth:{verifyOtp:async()=>{calls.push('verify');return{data:{user:verified?{id:'synthetic',email:'synthetic@example.test'}:null},error:verified?null:{status:403,code:'otp_expired',message:'Token has expired or is invalid'}};},signOut:async()=>calls.push('signOut')}})},
  '@/lib/signup-audience.js':{signupAudience,signupEntry}
 };
 const api=compile('src/app/api/applications/email-otp/verify/route.ts',ports);
 return{calls,post:async (from,audience='EXISTING',continuation='')=>{const body=new FormData();body.set('code','123456');body.set('audience',audience);body.set('from',from);body.set('continue',continuation);const request=new Request('https://loadgistic.com/api/applications/email-otp/verify',{method:'POST',body});request.cookies={get:()=>({value:'synthetic-handoff'})};return api.POST(request);}};
}

test('an incomplete verified business entrant resumes the private task after choosing or creating a workspace',async()=>{
 const target='/@dawit?vehicle=LG-VEH-O03',user={id:'synthetic',active:false};
 for(const invited of [false,true]){
  const h=verifier({...user,business_invitations:invited?[{}]:[]},{signupEligible:true,fleetInvite:true});
  const response=await h.post('shared-capacity','EXISTING',target),url=new URL(response.headers.get('location'));
  assert.equal(url.pathname,'/workspaces');assert.equal(url.searchParams.get('start'),invited?null:'business');assert.equal(url.searchParams.get('continue'),target);
 }
 for(const [fleetInvite,path] of [[true,'/join-fleet'],[false,'/apply']]){
  const response=await verifier(user,{signupEligible:true,fleetInvite}).post('shared-capacity','PROVIDER',target);
  assert.equal(new URL(response.headers.get('location')).pathname,path);
 }
});

test('fixed Tracking intent never chooses an arbitrary return URL or changes provider/platform role destinations',()=>{
 for(const role of['SHIPPER','RECEIVER'])assert.equal(authFlow.managedAccountLoginDestination(role,null,'tracking'),'/app/tracking');
 assert.equal(authFlow.managedAccountLoginDestination('CUSTOMER',{permissions:{tracking:true,capacity:true}},'tracking'),'/app/business/tracking');
 assert.equal(authFlow.managedAccountLoginDestination('CUSTOMER',{permissions:{tracking:false,capacity:true}},'tracking'),'/app/business/capacity');
 assert.equal(authFlow.managedAccountLoginDestination('CUSTOMER',{permissions:{tracking:false,capacity:false}},'tracking'),'/app/business/account');
 for(const role of['TRANSPORTER','DRIVER','ADMIN','SUPPORT','UNKNOWN'])assert.equal(authFlow.managedAccountLoginDestination(role,null,'tracking'),authFlow.managedWorkspaceDestination(role));
 for(const entry of['https://outside.example','//outside.example','/admin','tracking?next=/admin',''])assert.equal(authFlow.managedAccountLoginDestination('CUSTOMER',null,entry),'/app/business/capacity');
});

test('already signed-in LoginPage honors only fixed Tracking intent and preserves prior shared-capacity/default routing',async()=>{
 for(const role of['CUSTOMER','SHIPPER','RECEIVER','TRANSPORTER','ADMIN','SUPPORT']){
  const render=login({id:'synthetic',role,active:true});
  await assert.rejects(render({from:'tracking'}),error=>error.message==='REDIRECT:'+authFlow.managedAccountLoginDestination(role,null,'tracking'));
  for(const from of['shared-capacity','https://outside.example','/admin'])await assert.rejects(render({from}),error=>error.message==='REDIRECT:'+authFlow.managedWorkspaceDestination(role));
 }
});

test('Tracking login request/code/retry renders bounded intent with existing account copy and no new permission',async()=>{
 const render=login();
 for(const step of['','code']){
  const tree=await render({from:'tracking',step}),all=nodes(tree),shell=all.find(item=>item.type==='AuthShell');
  assert.equal(shell.props.taskKicker.props.message,'Tracking');
  if(!step)assert.equal(shell.props.description.props.message,'Enter your email to sign in securely.');
  assert.equal(all.filter(item=>item.type==='input'&&item.props.name==='from'&&item.props.value==='tracking').length,1);
  if(step)assert.ok(all.some(item=>item.type==='Link'&&item.props.href==='/login?from=tracking'));
 }
 const shared=nodes(await render({from:'shared-capacity'})).find(item=>item.type==='AuthShell');assert.equal(shared.props.taskKicker.props.message,'Dispatch workflow');assert.equal(shared.props.description.props.message,'Sign in to see vehicles your transport partners share with you.');
 const invalid=nodes(await render({from:'https://outside.example'}));assert.equal(invalid.some(item=>item.type==='input'&&item.props.name==='from'),false);
});

test('enabling local fixture login adds only blank credentials and carries the same validated task',async()=>{
 const target='/@dawit?vehicle=LG-VEH-O03';
 for(const fixturePassword of [false,true]){
  const rendered=nodes(await login(null,{fixturePassword})({from:'shared-capacity',continue:target}));
  const form=rendered.find(item=>item.props['data-testid']==='login-form');
  assert.equal(Boolean(form),fixturePassword);
  if(!form)continue;
  const inputs=nodes(form).filter(item=>item.type==='input');
  for(const name of ['email','password']){
   const field=inputs.find(row=>row.props.name===name);
   assert.equal(field.props.required,true);assert.equal(field.props.value,undefined);assert.equal(field.props.defaultValue,undefined);
  }
  assert.equal(inputs.find(row=>row.props.name==='continue').props.value,target);
 }
});

test('local fixture sign-in follows the same Tracking and Support handoffs as email verification',async()=>{
 let projection;
 const route=compile('src/app/api/auth/login/route.ts',{
  'next/server.js':{NextResponse:Response},'@/lib/auth-flow.js':{...authFlow,localFixturePasswordLoginEnabled:()=>true},
  '@/lib/identity/supabase':{getManagedCurrentUser:async()=>projection},
  '@/lib/rate-limit':{checkRateLimit:async()=>({allowed:true}),requestKey:()=> 'synthetic-rate-key'},
  '@/lib/redirects':{text:(form,key)=>String(form.get(key)||'')},
  '@/lib/supabase/route':{createSupabaseRouteClient:()=>({auth:{signInWithPassword:async()=>({data:{user:{id:'synthetic'}},error:null})}})},
 });
 for(const [role,entry,path] of [['SHIPPER','tracking','/app/tracking'],['CUSTOMER','support','/app/support'],['SUPPORT','support','/support'],['ADMIN','support','/admin/support'],['CUSTOMER','https://outside.example','/app/business/capacity']]){
  projection={id:'synthetic',active:true,role,selected_business_workspace:null};
  const form=new FormData();form.set('email','synthetic@example.test');form.set('password','fixture-test-value');form.set('from',entry);
  const response=await route.POST(new Request('http://localhost/api/auth/login',{method:'POST',body:form}));
  assert.equal(response.status,303);assert.equal(response.headers.get('location'),path);
 }
});

test('successful OTP honors Tracking for actual customer roles and keeps shared-capacity/provider/platform destinations',async()=>{
 for(const role of['CUSTOMER','SHIPPER','RECEIVER','TRANSPORTER','DRIVER','ADMIN','SUPPORT']){
  const projection={id:'synthetic',role,active:true,selected_business_workspace:role==='CUSTOMER'?{permissions:{capacity:true,tracking:true}}:null};
  for(const from of['tracking','shared-capacity','https://outside.example']){
   const h=verifier(projection),response=await h.post(from);
   const expected=authFlow.managedAccountLoginDestination(role,projection.selected_business_workspace,signupEntry(from));
   assert.equal(response.status,303);assert.equal(response.headers.get('location'),expected);assert.deepEqual(h.calls,['verify']);
  }
 }
});

test('invalid OTP retains only fixed Tracking retry intent without authenticating or choosing an external location',async()=>{
 for(const from of['tracking','https://outside.example','/admin']){
  const h=verifier({id:'synthetic',role:'CUSTOMER',active:true},{verified:false}),response=await h.post(from),target=new URL(response.headers.get('location'));
  assert.equal(target.origin,'https://loadgistic.com');assert.equal(target.pathname,'/login');assert.equal(target.searchParams.get('step'),'code');assert.equal(target.searchParams.get('from'),from==='tracking'?'tracking':null);assert.deepEqual(h.calls,['verify','verify','signOut']);
 }
});

test('fixed entry reaches the existing selected-business Tracking redirect without conferring another workspace',async()=>{
 const selected={id:'synthetic-workspace',actorId:'synthetic',actorRole:'CUSTOMER',membershipRevision:2,permissions:{tracking:true,team:true}},user={id:'synthetic',role:'CUSTOMER',active:true,selected_business_workspace:selected,business_workspaces:[selected]};
 let requested=0;const page=compile('src/app/app/tracking/page.tsx',{'react/jsx-runtime':{jsx,jsxs:jsx},'next/navigation':{redirect},'@/lib/auth':{requireUser:async()=>{requested++;return user;}},'@/lib/identity/business-context.js':{managedBusinessContext},'@/components/page-header':{PageHeader:'PageHeader'},'@/components/tracking-session-manager':{BusinessTrackingSessions:'Sessions'},'@/components/practice-entry':{PracticeEntry:'PracticeEntry'},'@/components/localization':{Text:'Text'},'lucide-react':{ClipboardCheck:'ClipboardCheck'}});
 await assert.rejects(page.default({searchParams:Promise.resolve({})}),/^Error: REDIRECT:\/app\/business\/tracking$/);assert.equal(requested,1);
});

test('existing and just-verified team members return only to a view their selected workspace permits',async()=>{
 for(const [scope,from,destination] of [
  [{capacity:true,tracking:false},'tracking','/app/business/capacity'],
  [{capacity:false,tracking:true},'shared-capacity','/app/business/tracking'],
  [{capacity:false,tracking:false},'shared-capacity','/app/business/account'],
  [{capacity:true,tracking:true},'shared-capacity','/?view=private']]){
  const projection={id:'synthetic',role:'CUSTOMER',active:true,username_chosen:false,selected_business_workspace:{permissions:scope}};
  await assert.rejects(login(projection)({from}),{message:'REDIRECT:'+destination});
  const response=await verifier(projection).post(from);assert.equal(response.headers.get('location'),destination);
 }
});

function signup(){
 const page=compile('src/app/signup/page.tsx',{
  'react/jsx-runtime':{jsx,jsxs:jsx},'next/link':{default:'Link'},'next/headers':{cookies:async()=>({get:()=>({value:'synthetic-handoff'})})},'next/navigation':{redirect},
  'lucide-react':Object.fromEntries(['Mail','KeyRound','Send','LogIn','RotateCcw','Network','Truck'].map(name=>[name,name])),
  '@/components/localization':{Text:'Text'},'@/components/public-header':{PublicHeader:'Header'},'@/components/public-auth-shell':{PublicAuthShell:'AuthShell'},'@/components/flash':{Flash:'Flash'},
  '@/lib/fleet-driver-management':{hasJoinableFleetInvitation:async()=>false},'@/lib/auth-flow.js':{...authFlow,localAuthInboxUrl:()=>null},
  '@/lib/provider-signup.js':{MANAGED_SIGNUP_COOKIE:'fixture-handoff',readProviderSignupHandoff:()=>({email:'synthetic@example.test'}),maskedProviderSignupEmail:()=> 'synthetic masked address',managedProviderSignupEligible:async()=>false},
  '@/lib/identity/supabase':{getManagedCurrentUser:async()=>null},'@/lib/supabase/server':{createSupabaseServerClient:async()=>({auth:{getUser:async()=>({data:{user:null},error:null})}})},
  '@/lib/signup-audience.js':{signupAudience},'@/lib/platform-copy.js':{publicWorkspaceIntro:{title:''},platformAbout:{title:'',body:''},signupBenefits:{business:[],provider:[]}}
 });return query=>page.default({searchParams:Promise.resolve(query)});
}

test('signup different-email recovery retains the selected business audience and exact validated task',async()=>{
 const render=signup();
 for(const [query,expected] of [
  [{audience:'BUSINESS',step:'code'},'/signup?audience=BUSINESS'],
  [{audience:'PROVIDER',step:'code'},'/signup'],
  [{audience:'ADMIN',step:'code'},'/signup'],
  [{audience:'BUSINESS',step:'code',from:'shared-capacity',continue:networkReturn.networkProviderIntent('local-carrier')},networkReturn.networkBusinessSignupHref(networkReturn.networkProviderIntent('local-carrier'))],
  [{audience:'BUSINESS',step:'code',from:'shared-capacity',continue:'https://outside.example/'},'/signup?audience=BUSINESS']
 ]){
  const tree=await render(query),link=nodes(tree).find(n=>n.type==='Link'&&nodes(n).some(x=>x.type==='Text'&&x.props.message==='Use a different email'));
  assert.ok(link);assert.equal(link.props.href,expected);
  const returned=await render(Object.fromEntries(new URL(expected,'https://loadgistic.com').searchParams));
  const business=nodes(returned).find(n=>n.type==='input'&&n.props.name==='audience'&&n.props.value==='BUSINESS');
  assert.equal(business.props.defaultChecked,query.audience==='BUSINESS');
 }
});

test('only verified eligible transporter setup requests the public header without Sign in',async()=>{
 const email='setup@example.test';
 const actor={id:'synthetic-setup',email,email_confirmed_at:'2026-12-13T00:00:00Z'};
 const projection={role:'TRANSPORTER',active:false,username:'setup-owner',username_chosen:true};
 const render=({user=actor,proof={email},identity=projection,eligible=true}={})=>compile('src/app/apply/page.tsx',{
  'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'Fragment'},'next/navigation':{redirect},'next/headers':{cookies:async()=>({get:()=>({value:'fixture'})})},
  '@/components/content-policy-consent':{ContentPolicyConsent:'Consent'},'@/components/localization':{Text:'Text'},'@/components/provider-signup-details-form':{ProviderSignupDetailsForm:'Details'},
  '@/components/public-auth-shell':{PublicAuthShell:'AuthShell'},'@/components/public-header':{PublicHeader:'Header'},'@/components/flash':{Flash:'Flash'},
  '@/lib/auth-flow.js':authFlow,'@/lib/identity/supabase':{getManagedCurrentUser:async()=>identity},'@/lib/fleet-driver-management':{hasJoinableFleetInvitation:async()=>false},
  '@/lib/provider-signup.js':{MANAGED_SIGNUP_COOKIE:'fixture',readProviderSignupHandoff:()=>proof,managedProviderSignupEligible:async()=>eligible},
  '@/lib/supabase/server':{createSupabaseServerClient:async()=>({auth:{getUser:async()=>({data:{user},error:null})}})}
 }).default({searchParams:Promise.resolve({})});
 const setup=nodes(await render());
 assert.deepEqual(setup.find(node=>node.type==='Header').props,{user:null,hideSignInAction:true});
 assert.equal(setup.find(node=>node.type==='Details').props.username,projection.username);
 assert.equal(setup.find(node=>node.type==='Consent').props.actorId,actor.id);

 await assert.rejects(render({user:null,proof:null}),{message:'REDIRECT:/login'});
 await assert.rejects(render({proof:{email:'another@example.test'}}),{message:'REDIRECT:/login?step=code'});
 await assert.rejects(render({eligible:false}),{message:'REDIRECT:/login?step=code'});
 await assert.rejects(render({identity:{...projection,username_chosen:false}}),{message:'REDIRECT:'+usernames.usernameOnboardingUrl('/apply')});
});
