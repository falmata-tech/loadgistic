import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as intent from '../src/lib/network-return-intent.js';
import * as vehicleNumbers from '../src/lib/vehicle-number.js';
import {networkReturnIntent,networkVehicleIntent,networkPartnersIntent,networkLoginHref,networkPostLoginTarget} from '../src/lib/network-return-intent.js';

const id='7c2cc023-fec4-418b-a594-9537ccffc34f';
test('private handoffs retain one checked vehicle or a member action within the selected workspace',()=>{
 assert.equal(networkVehicleIntent('Mixed-Case','lg-trk-a101',null),'/@mixed-case?vehicle=LG-VEH-A101');
 assert.equal(networkReturnIntent('/@old?truck='+id),'/@old?truck='+id);
 const find=networkPartnersIntent('private','find','@dawit'),vehicle='/@mixed-case?vehicle=LG-VEH-A101';
 assert.equal(find,'/?view=private&partners=find&partnerQuery=%40dawit');
 assert.equal(intent.networkProviderIntent('DAWIT'),find);
 assert.equal(intent.networkProviderIntent('dawit',id),'/?view=private&partners=find&workspace='+id+'&partnerQuery=%40dawit');
 assert.equal(intent.networkProviderIntent(null),'/?view=private&partners=find');
 assert.equal(intent.networkProviderIntent('/admin'),'');
 for(const target of [find,vehicle])assert.equal(networkReturnIntent(new URL(networkLoginHref(target),'https://loadgistic.com').searchParams.get('continue')),target);
 assert.equal(networkPostLoginTarget({active:true,role:'CUSTOMER'},'shared-capacity',vehicle),vehicle);
 assert.equal(networkPostLoginTarget({active:true,role:'TRANSPORTER',business_workspace_eligible:true},'shared-capacity',find),'/app/network?q=%40dawit');
 assert.match(networkPostLoginTarget({active:true,role:'SHIPPER'},'shared-capacity',vehicle),/^\/workspaces\?/);
 for(const user of [null,{active:false,role:'CUSTOMER'},{active:true,role:'SUPPORT'},{active:true,role:'CUSTOMER',platform_role:'ADMIN'}])assert.equal(networkPostLoginTarget(user,'shared-capacity',vehicle),'');
});
test('the authenticated outer layout receives only signed-in Network requests; guests retain their validated task and refreshed cookies',async()=>{
 const source=readFileSync('src/lib/supabase/session-middleware.ts','utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 for(const [pathname,method,user,continued] of [
  ['/app/network?q=Dawit','GET',null,'/?view=private&partners=find&partnerQuery=Dawit'],
  ['/app/network?start=broker','HEAD',null,'/?view=private&partners=find'],
  ['/app/network?q=%2Fprivate','GET',null,'/?view=private&partners=connections'],
  ['/app/network?q=Dawit','GET',{id:'signed-in'},null],
  ['/app/network?q=Dawit','POST',null,null],['/app/network/history?q=Dawit','GET',null,null]]){
  function cookieJar(){const values=[];return {getAll:()=>values,set:(...args)=>values.push(typeof args[0]==='object'?args[0]:{name:args[0],value:args[1],...args[2]})};}
  class NextResponse extends Response{cookies=cookieJar();static next(){return new NextResponse();}static redirect(url){return new NextResponse(null,{status:307,headers:{location:String(url)}});}}
  const modules={'next/server.js':{NextResponse},'./config':{getSupabasePublicConfig:()=>({url:'https://fixture.invalid',publishableKey:'test'})},
    '../network-return-intent.js':intent,'@supabase/ssr':{createServerClient:(_url,_key,config)=>({auth:{getUser:async()=>{
      config.cookies.setAll([{name:'renewal',value:'checked',options:{httpOnly:true,path:'/'}}]);return {data:{user}};
    }}})}};
  const api={};new Function('require','exports',compiled)(name=>{assert.ok(name in modules);return modules[name];},api);
  const request={nextUrl:new URL(pathname,'https://loadgistic.com'),method,cookies:cookieJar()};
  request.cookies.set('loadgistic_language','om');
  if(user)request.cookies.set('sb-fixture-auth-token','session');
  else if(!continued){
   const anonymous=await api.refreshSupabaseSession(request);
   assert.deepEqual(anonymous.cookies.getAll(),[],'no browser session to refresh');
   request.cookies.set('sb-fixture-auth-token.0','chunk');
  }
  const response=await api.refreshSupabaseSession(request);
  assert.equal(response.status,continued?307:200);
  assert.equal(response.headers.get('location'),continued?'https://loadgistic.com'+networkLoginHref(continued):null);
  assert.deepEqual(response.cookies.getAll(),[{name:'renewal',value:'checked',httpOnly:true,path:'/'}]);
 }
});
test('free-form redirects, ambiguous vehicle selectors and embedded credentials cannot be continued',()=>{
 for(const target of ['https://someone.example/@ab?vehicle=LG-VEH-1','//example.test','/admin?continue=/','/track/secret?code=123',
  '/@ab?truck='+id+'&vehicle=LG-VEH-A','/@ab?token=secret','/@ab?vehicle=LG-VEH-A&vehicle=LG-VEH-B','/%40ab?vehicle=LG-VEH-A',
  '/?partners=find','/?view=directory&partners=find','/?view=private&partners=find&partnerQuery=personal%40test.com',
  '/?view=private&partners=find&url=https://evil.invalid','/?view=private&partners=connections&partnerQuery=ab','/?view=private&partners=find#unexpected']){
  assert.equal(networkReturnIntent(target),'',target);
 }
});

test('a public transporter can be carried through business signup without changing signup for example or provider accounts',()=>{
 const href=new URL(intent.networkPartnerSignupHref('Fleet-Name'),'https://loadgistic.com');
 const target=href.searchParams.get('continue');
 assert.equal(target,'/?view=private&partners=find&partnerQuery=%40fleet-name');
 assert.equal(intent.networkAuthContinuation('BUSINESS',href.searchParams.get('from'),target),target);
 assert.equal(intent.networkAuthContinuation('PROVIDER','shared-capacity',target),'');
 assert.equal(intent.networkAuthContinuation('BUSINESS','shared-capacity','/@fleet-name?vehicle=LG-VEH-A1'),'');
 assert.equal(intent.networkAuthContinuation('BUSINESS','shared-capacity','https://elsewhere.test'),'');
 assert.equal(intent.networkPartnerSignupHref(null),'/signup?audience=BUSINESS');
});

test('the public alias fallback retains the sample flag and a single canonical vehicle selector',async()=>{
 const source=readFileSync('src/app/[publicHandle]/page.tsx','utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const api={},ports={'@/lib/vehicle-number.js':vehicleNumbers,'next/navigation':{notFound:()=>{throw Error('404');},redirect:path=>{throw Error(path);}}};
 new Function('require','exports',compiled)(key=>{assert.ok(key in ports);return ports[key];},api);
 const render=(publicHandle,query)=>api.default({params:Promise.resolve({publicHandle}),searchParams:Promise.resolve(query)});
 await assert.rejects(render('%40Carrier',{vehicle:'LG-TRK-A01',example:'1',other:'ignored'}),{message:'/@carrier?vehicle=LG-VEH-A01&example=1#vehicle'});
 await assert.rejects(render('@Carrier',{truck:id}),{message:'/@carrier?truck='+id+'#vehicle'});
 for(const subject of ['%2540Carrier','%','@ab/other'])await assert.rejects(render(subject,{}),{message:'404'});
 await assert.rejects(render('@carrier',{truck:id,vehicle:'LG-VEH-A01'}),{message:'404'});
});

test('public logistics discovery resumes only an exact provider lookup for a signed-in transporter',()=>{
 const continuation=intent.networkProviderIntent('Sample-Logistics');
 assert.equal(networkPostLoginTarget({active:true,role:'TRANSPORTER'},'partner-discovery',''),'/for-transporters/logistics-providers');
 assert.equal(networkPostLoginTarget({active:true,role:'CUSTOMER'},'partner-discovery',''),'');
 const href=new URL(networkLoginHref(continuation,'partner-discovery'),'https://loadgistic.com');
 assert.equal(href.searchParams.get('from'),'partner-discovery');
 assert.equal(href.searchParams.get('continue'),continuation);
 assert.equal(networkPostLoginTarget({active:true,role:'DRIVER'},'partner-discovery',continuation),'/for-transporters/logistics-providers/sample-logistics');
 assert.equal(networkPostLoginTarget({active:true,role:'CUSTOMER'},'partner-discovery',continuation),'');
 for(const target of ['https://unrelated.test',networkPartnersIntent('private','find','Some company'),
  intent.networkProviderIntent('sample-logistics',id),networkVehicleIntent('sample-logistics','lg-veh-a101')]){
  assert.equal(intent.networkAuthContinuation('EXISTING','partner-discovery',target),'');
  assert.equal(networkPostLoginTarget({active:true,role:'TRANSPORTER'},'partner-discovery',target),'');
 }
});

test('only a bare transporter handle resumes a member profile, never a signup or partner-discovery request',()=>{
 const path='/@fleet_01',target=new URL(networkLoginHref('/@Fleet_01'),'https://loadgistic.com').searchParams.get('continue');
 assert.equal(target,path);
 for(const role of ['CUSTOMER','TRANSPORTER','DRIVER','SHIPPER']){
  assert.equal(networkPostLoginTarget({active:true,role},'shared-capacity',target),path);
 }
 assert.equal(networkPostLoginTarget({active:true,role:'ADMIN'},'shared-capacity',target),'');
 assert.equal(intent.networkAuthContinuation('EXISTING','partner-discovery',path),'');
 assert.equal(intent.networkAuthContinuation('BUSINESS','shared-capacity',path),'');
 for(const bad of ['/@a','/@ab?','/@ab#fleet','/@ab?path=/other','/@ab/../admin','/@ab%2Fadmin','/@abc/','//outside.invalid/@ab','/@a@b'])assert.equal(networkReturnIntent(bad),'');
});
