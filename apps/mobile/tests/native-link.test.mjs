import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import queryString from 'query-string';
import { normalizeNativeLink as normalize } from '../src/navigation/native-link.ts';
import { customerAppLinkDestination,customerAppLinkHref,customerFleetSelection,customerAppLinkTask } from '../src/navigation/customer-app-link.ts';
import {memberSupportHref} from '../../../src/lib/support-history.js';
import {networkLoginHref,networkPartnerSignupHref,networkPartnersIntent,networkProviderIntent} from '../../../src/lib/network-return-intent.js';

const linkId='e5df8dc7-76cc-4c33-a5b4-bb09b221ddbd';
const otherId='cf9cb5e1-1ddd-4df1-a5d3-98a8abbc6e44';
const taskOf=path=>new URL(path,'https://loadgistic.com').searchParams.get('continue');

test('group hints travel only with one scoped vehicle or route and never a partner-only task',()=>{
 const base='/business-tracking?workspace='+linkId+'&vehicle=LG-VEH-01&vehicleId='+otherId;
 for(const path of [base,base+'&route='+linkId]){
  const grouped=path+'&dispatchGroup='+otherId;
  assert.equal(normalize('https://loadgistic.com/app/business/tracking?'+grouped.split('?')[1]),customerAppLinkHref('/account',grouped));
  assert.equal(normalize(grouped),grouped);
  assert.equal(customerAppLinkTask(grouped),grouped);
 }
 for(const invalid of [base+'&dispatchGroup=foo',base+'&dispatchGroup='+otherId+'&dispatchGroup='+linkId,
  '/business-tracking?workspace='+linkId+'&connection='+otherId+'&dispatchGroup='+linkId]){
   assert.equal(normalize(invalid),'/link-unavailable');
   assert.equal(customerAppLinkTask(invalid),'');
 }
});

test('the shift assignment handoff survives a web link and rejects conflicting assignment contexts',()=>{
 const path='/business-tracking?workspace='+linkId+'&vehicle=LG-VEH-01&vehicleId='+otherId+'&shiftId='+linkId;
 assert.equal(normalize('https://loadgistic.com/app/business/tracking?'+path.split('?')[1]),customerAppLinkHref('/account',path));
 assert.equal(normalize(path),path);
 assert.equal(customerAppLinkTask(path),path);
 for(const invalid of [path+'&dispatchGroup='+otherId,path+'&route='+otherId,path+'&shiftId='+linkId,
  path.replace('vehicle=LG-VEH-01','report='+otherId),path.replace('shiftId='+linkId,'shiftId=bad')]){
  assert.equal(normalize(invalid),'/link-unavailable');
  assert.equal(customerAppLinkTask(invalid),'');
 }
});

test('guest Dispatch links preserve public workflow choices independently of team groups',()=>{
 for(const group of ['express','depot','freight'])for(const view of ['private','example']){
  const path='/?view='+view+'&exampleGroup='+group+'&status=EMPTY';
  assert.equal(normalize('https://loadgistic.com'+path),path);
  assert.equal(normalize('https://loadgistic.com/browse/om'+path),path);
 }
 const path='/?view=private&exampleGroup=express';
 for(const invalid of ['/?exampleGroup=express','/?view=directory&exampleGroup=depot',
  '/?view=private&exampleGroup=',path+'-old',path+'&exampleGroup=freight',
  path+'&partners=find',path+'&workspace='+linkId,path+'&dispatchGroup='+otherId,
  path+'&workspace='+linkId+'&dispatchGroup='+otherId]){
  assert.equal(normalize(invalid),'/link-unavailable');
 }
});

test('translated web pages have the same mobile destinations as canonical pages',()=>{
 for(const locale of ['am','om','so']){
  for(const path of ['','/about','/for-transporters','/for-transporters/logistics-providers']){
   const canonical=normalize('https://loadgistic.com'+path);
   assert.notEqual(canonical,'/link-unavailable');
   assert.equal(normalize('https://loadgistic.com/browse/'+locale+path),canonical);
  }
  assert.equal(normalize('https://loadgistic.com/browse/'+locale+'?view=private'),normalize('/?view=private'));
  assert.equal(normalize('https://loadgistic.com/browse/'+locale+'/install'),'/link-unavailable');
 }
});

test('a driver sharing a shipment URL never sets the recipient’s return stack',()=>{
 const url='https://loadgistic.com/app/provider-shipments/'+linkId;
 assert.equal(taskOf(normalize(url+'?from=driver-home')),'/shipment-detail?id='+linkId);
 for(const suffix of ['?from=other','?from=driver-home&from=driver-home','?from=driver-home&id='+otherId]){
  assert.equal(normalize(url+suffix),'/link-unavailable');
 }
});

test('known team links keep the selected logistics profile without importing the browser search',()=>{
 const url='https://loadgistic.com/for-transporters/logistics-providers/abay-grain?knownPage=2';
 assert.equal(normalize(url+'&knownQuery=%40abay'),'/logistics-provider?handle=abay-grain');
 for(const suffix of ['&knownPage=3','&next=/admin','&knownQuery=a&knownQuery=b','&knownQuery='+'a'.repeat(121)]){
  assert.equal(normalize(url+suffix),'/link-unavailable');
 }
});

test('public logistics App Links open only the known workspace, list or profile',()=>{
 const origin='https://loadgistic.com',landing='/for-transporters',list=landing+'/logistics-providers';
 assert.equal(normalize(origin+landing),landing);
 assert.equal(normalize(origin+landing+'?view=partners&q=legacy'),landing+'?view=directory&q=legacy');
 for(const role of ['fleet','owner','driver']){
  assert.equal(normalize(origin+landing+'?role='+role),landing+'?role='+role);
  assert.equal(normalize(origin+landing+'?view=partners&role='+role),landing+'?view=partners&role='+role);
  assert.equal(normalize(origin+list+'?role='+role),landing+'?view=directory&role='+role);
  assert.equal(normalize(origin+list+'/example-network-broker?role='+role),'/logistics-provider?handle=example-network-broker&role='+role);
 }
 for(const path of [landing,list,list+'/example-network-broker']){
  for(const query of ['role=owner&role=driver','role=unknown']){
   assert.equal(normalize(origin+path+'?'+query),'/link-unavailable');
  }
 }
 for(const route of ['/featured','/browse/om/featured','/browse/am/featured','/browse/so/featured']){
  assert.equal(normalize(origin+route),'/');
  assert.equal(normalize(route+'?next=/account'),'/link-unavailable');
  assert.equal(normalize(route+'#vehicle'),'/link-unavailable');
 }
 assert.equal(normalize('loadgistic://featured'),'/');
 assert.equal(normalize(origin+list+'?q=Adama'),`${landing}?view=directory&q=Adama`);
 assert.equal(normalize(origin+list+'/example-network-broker'),'/logistics-provider?handle=example-network-broker');
 assert.equal(normalize(origin+'/browse/om'+list+'?q=Adama&examples=0'),`${landing}?view=directory&q=Adama&examples=0`);
 assert.equal(normalize(origin+list+'/example-network-broker?q=Adama&after=other-logistics&examples=0'),'/logistics-provider?handle=example-network-broker&q=Adama&after=other-logistics&examples=0');
 for(const input of [origin+list+'/ab',origin+list+'/test%2Fother',origin+list+'/example-network-broker?workspaceId='+linkId,origin+list+'/example-network-broker/extra',origin+list+'?q=x&q=y'])assert.equal(normalize(input),'/link-unavailable');
 const intent=networkProviderIntent('example-network-broker');
 const login=normalize(origin+networkLoginHref(intent,'partner-discovery'));
 assert.match(login,/^\/account\?from=partner-discovery&/);
 assert.equal(taskOf(login),intent);
});

test('a login for a member transporter profile keeps only the exact profile destination',()=>{
 const login=normalize('https://loadgistic.com'+networkLoginHref('/@rift-valley'));
 assert.equal(login,'/account?from=capacity&continue=%2F%40rift-valley');
 assert.equal(normalize('https://loadgistic.com/login?from=shared-capacity&continue='+encodeURIComponent('/@rift-valley?evil=true')),'/link-unavailable');
});

test('a public transporter signup link preserves the business task when Android opens it',()=>{
 const url='https://loadgistic.com'+networkPartnerSignupHref('fleet-name');
 const signup=new URL(normalize(url),'https://loadgistic.com');
 assert.equal(signup.pathname,'/signup');
 assert.equal(signup.searchParams.get('setup'),'business');
 assert.equal(signup.searchParams.get('from'),'capacity');
 assert.equal(signup.searchParams.get('continue'),networkPartnersIntent('private','find','@fleet-name'));
 assert.equal(normalize(url.replace('audience=BUSINESS','audience=PROVIDER')),'/link-unavailable');
});

test('known public and protected destinations preserve identifiers without granting sessions', () => {
  const id='e5df8dc7-76cc-4c33-a5b4-bb09b221ddbd';
  for (const prefix of ['', 'loadgistic://', 'https://loadgistic.com', 'https://www.loadgistic.com']) {
    const route=prefix==='loadgistic://'?'transporter':'/transporter';
    assert.equal(normalize(prefix+route+'?handle=rift-valley'), '/transporter?handle=rift-valley');
  }
  for (const route of ['shipment-detail','shipment-manage','visitor-shipment','support-chat']) assert.equal(normalize(`loadgistic://${route}?id=${id}`),`/${route}?id=${id}`);
  assert.equal(normalize('loadgistic:///account'),'/account');
  assert.equal(normalize('loadgistic:///?view=directory&q=Awash'),'/?view=directory&q=Awash');
  assert.equal(normalize('https://loadgistic.com/?view=example'),'/?view=example');
  assert.equal(normalize('/?view=example&workspace='+id),'/link-unavailable');
  assert.equal(normalize('loadgistic:///?view=unpublished'),'/link-unavailable');
});
test('legacy bare tracking links only open recovery, never a query-based lookup',()=>{
 for(const path of ['/track','/track/','https://loadgistic.com/track','https://www.loadgistic.com/track','loadgistic://track']){
  assert.equal(normalize(path),'/visitor-tracking');
 }
 for(const path of ['/track?linkToken='+'a'.repeat(43),'/track?email=person@example.test','/track?code=123456','/track#token=secret','https://evil.example/track']){
  assert.equal(normalize(path),'/link-unavailable');
 }
});
test('the website Practice link resumes only in an eligible signed-in workspace',()=>{
 const entry=customerAppLinkHref('/account','/practice');
 for(const query of ['','?from=dispatch','?from=driver','?from=fleet','?from=tracking']){
  assert.equal(normalize('https://loadgistic.com/app/practice'+query),entry);
 }
 for(const query of ['?redirect=/admin','?from=driver&from=fleet','?from=elsewhere','?from=']){
  assert.equal(normalize('https://loadgistic.com/app/practice'+query),'/link-unavailable');
 }
 const transporter={state:'ACTIVE',user:{role:'DRIVER',usernameChosen:true}};
 assert.equal(customerAppLinkDestination(transporter,'/practice'),'/practice');
 assert.equal(customerAppLinkDestination({state:'ONBOARDING',user:{role:'DRIVER'}},'/practice'),'');
 assert.equal(customerAppLinkDestination({state:'ACTIVE',user:{role:'ADMIN'}},'/practice'),'/link-unavailable');
});
test('business invitation entry opens only the bounded workspaces route',()=>{
 for(const path of ['/workspaces','/workspaces/','https://loadgistic.com/workspaces','https://www.loadgistic.com/workspaces','loadgistic://workspaces','loadgistic:///workspaces'])
  assert.equal(normalize(path),'/workspaces',path);
 for(const path of ['https://evil.example/workspaces','http://loadgistic.com/workspaces','https://user:password@loadgistic.com/workspaces',
  '/workspaces?email=someone@example.test','/workspaces?invitationId=private','/workspaces?token=secret','/workspaces?redirect=/account',
  '/workspaces#secret','loadgistic://workspaces?code=123456'])assert.equal(normalize(path),'/link-unavailable');
 const vehicle='/@public-fleet?vehicle=LG-VEH-123',partners='/?view=private&partners=find&partnerQuery=sheger';
 for(const target of [vehicle,partners]){
  const query=new URLSearchParams({continue:target}).toString();
  for(const setup of ['', 'start=business&']){
   const path='/workspaces?'+setup+query;
   assert.equal(normalize('https://loadgistic.com'+path),path);
  }
  for(const invalid of ['start=provider&'+query,query+'&'+query,'start=business&start=business&'+query]){
   assert.equal(normalize('/workspaces?'+invalid),'/link-unavailable');
  }
 }
 for(const unsafe of ['https://external.example/','/account','/?view=private&partners=find&token=secret','']){
  assert.equal(normalize('/workspaces?'+new URLSearchParams({continue:unsafe})),'/link-unavailable');
 }
});
test('canonical private-capacity and public-profile aliases retain the normal privacy boundary',()=>{
 for(const prefix of ['', 'https://loadgistic.com', 'https://www.loadgistic.com']){
  assert.equal(normalize(prefix+'/shared-capacity'),'/?view=private');
  assert.equal(normalize(prefix+'/@rift-valley'),'/transporter?handle=rift-valley');
 }
 assert.equal(normalize('loadgistic://shared-capacity'),'/?view=private');
 assert.equal(normalize('/?view=private&q=Adama'),'/?view=private&q=Adama');
 for(const path of ['/shared-capacity?email=person@example.test','/@rift-valley?token=secret','/@x',
  '/?view=private&view=private','/?view=private&code=123456','/?view=unknown','https://evil.example/shared-capacity'])
  assert.equal(normalize(path),'/link-unavailable');
});
test('malformed, ambiguous, foreign and credential-bearing links recover without echoing input', () => {
  for (const path of ['//evil.example/account','https://evil.example/account','http://loadgistic.com/account',
    'https://user:password@loadgistic.com/account','loadgistic://account?token=secret',
    '/transporter?handle=one&handle=two','/account#token=secret','/account?redirect=/fleet',
    '/transporter?handle=%','/?q=%C0%AF','/?q=%E0%A4','/?q=%00','/admin','/shipment-detail?id=bad',
    '/?q='+ 'a'.repeat(121), '/?q='+ '%FF'.repeat(700), '/\\evil.example','/account\n',
    '/?q=x&id=y','/transporter?handle=x%2526token%253Devil']) assert.equal(normalize(path),'/link-unavailable');
});
test('a shared private capacity search opens the same route, space and proof filters through Android links',()=>{
 const query=new URLSearchParams({view:'private',workspace:'5dc21cbb-f11b-4b35-b867-492a9a93110d',originPlaceRef:'osm:node/123',originRadiusKm:'50',
  destination:'Destination city',vehicleCategory:'Mini Box Truck',status:'PARTIAL,FULL',routeScope:'CURRENT',minAvailablePercent:'25',
  directionMode:'EITHER',departAfter:'2026-12-03T09:30',arriveBy:'2026-12-04T18:30',locationSource:'MOBILE',stopOption:'MULTI_DROP',
  ownerDocs:'BUSINESS_LICENSE',driverDocs:'DRIVER_IDENTITY',truckDocs:'VEHICLE_OWNERSHIP',photoPresent:'true',photoMaxAgeHours:'24',freshness:'FRESH'});
 for(const root of ['/','https://loadgistic.com/','loadgistic:///']){
  assert.equal(normalize(root+'?'+query),'/?'+query);
  assert.equal(normalize(root+'?'+query+'&vehicle=&truck=&provider='),'/?'+query);
 }
 const geo='view=private&nearLat=0&nearLng=38&nearRadiusKm=20';assert.equal(normalize('/?'+geo),'/?'+geo);
 for(const extra of ['status=OFF_DUTY','routeScope=CURRENTLY','locationSource=UNKNOWN','vehicleCategory=Unknown','minAvailablePercent=101',
  'arriveBy=tomorrow','ownerDocs=OTHER','originRadiusKm=300','nearLat=13','nearRadiusKm=50','photoMaxAgeHours=0','cursor=next','blocked=%5B%5D',
  'actorId=someone','token=sensitive','departAfter=2026-12-06T12%3A00&arriveBy=2026-12-05T12%3A00','nearLat=0&nearLng=0&truckCity=Office',
  'truckDocs=VEHICLE_OWNERSHIP%2CVEHICLE_OWNERSHIP','status=FULL&status=PARTIAL']){
  assert.equal(normalize('/?view=private&'+extra),'/link-unavailable',extra);
 }
 assert.equal(normalize('/?view=directory&status=FULL'),'/link-unavailable');
});
test('canonical relative query reaches installed parser without a double decode or injected parameter', () => {
  for (const value of ['Adama','አዳማ','100%','%FF'.repeat(30),'name&token=not-a-token','a+b']) {
    const safe=normalize('loadgistic:///?q='+encodeURIComponent(value));
    assert.ok(safe.startsWith('/?q='));
    assert.deepEqual({...queryString.parse(safe.slice(2))},{q:value});
  }
});
test('development launcher permits loopback Metro only and cannot bypass production boundary', () => {
  const path='exp+loadgistic://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8083';
  assert.equal(normalize(path,true),'/');assert.equal(normalize(path,false),'/link-unavailable');
  assert.equal(normalize(path.replace('127.0.0.1','evil.example'),true),'/link-unavailable');
  assert.equal(normalize(path+'&token=secret',true),'/link-unavailable');
});

test('area grouping preserves existing public and provider deep-link destinations',async()=>{
 const {readdirSync}=await import('node:fs');
 const routes=new Map();
 for(const group of ['(marketplace)','(workspace)']){
  for(const file of readdirSync(new URL(`../src/app/${group}/`,import.meta.url)).filter(file=>!file.startsWith('_'))){
   const route=file==='index.tsx'?'/':'/'+file.replace(/\.tsx$/,'');
   assert.ok(!routes.has(route),`Ambiguous deep link ${route}`);routes.set(route,group);
  }
 }
 assert.equal(routes.has('/featured'),false);
 for(const route of ['/','/about','/visitor-tracking']){
  assert.equal(normalize(route),route);assert.equal(routes.get(route),'(marketplace)');
 }
 for(const route of ['/account','/account-settings','/fleet','/manage-capacity','/shipments','/network','/support','/documents','/profile','/billing']){
  assert.equal(normalize(route),route);assert.equal(routes.get(route),'(workspace)');
 }
 assert.equal(normalize('/workspaces'),'/workspaces');assert.equal(routes.get('/workspaces'),'(workspace)');
 const id='e5df8dc7-76cc-4c33-a5b4-bb09b221ddbd';
 for(const route of ['/shipment-detail','/shipment-manage','/support-chat','/visitor-shipment']){
  assert.equal(normalize(`${route}?id=${id}`),`${route}?id=${id}`);assert.ok(routes.has(route));
 }
 assert.equal(normalize('/arrange-transport'),'/link-unavailable');
 assert.equal(routes.has('/admin'),false);assert.equal(routes.has('/staff'),false);
});

test('explicit profile map links preserve bounded identities without sharing private credentials',()=>{
 const id='e5df8dc7-76cc-4c33-a5b4-bb09b221ddbd';
 assert.equal(normalize('https://loadgistic.com/?provider=rift-valley'),'/?provider=rift-valley');
 assert.equal(normalize('/?provider=rift-valley&truck='+id),'/?provider=rift-valley&truck='+id);
 assert.equal(normalize('/?view=private&provider=rift-valley'),'/?view=private&provider=rift-valley');
 for(const query of ['provider=bad%20handle','provider=','provider=one&provider=two','truck=invalid','provider=rift-valley&email=private@example.test'])assert.equal(normalize('/?'+query),'/link-unavailable');
});

test('one bounded Tracking token reaches code entry while code-in-URL and foreign destinations refuse',()=>{
 const token='a'.repeat(43);
 for(const prefix of ['', 'https://loadgistic.com','https://www.loadgistic.com'])assert.equal(normalize(`${prefix}/track/${token}`),`/visitor-tracking?linkToken=${token}`);
 assert.equal(normalize(`loadgistic://track/${token}`),`/visitor-tracking?linkToken=${token}`);
 assert.equal(normalize(`/visitor-tracking?linkToken=${token}`),`/visitor-tracking?linkToken=${token}`);
 for(const path of [`/track/${token}?code=ABCD-EF23`,`/track/${token}#code=ABCD-EF23`,`/track/${token}/extra`,`/visitor-tracking?linkToken=${token}&code=ABCD-EF23`,`https://foreign.test/track/${token}`,`/track/${'a'.repeat(42)}`])assert.equal(normalize(path),'/link-unavailable');
});
test('Android claims received HTTPS tracking URLs and routes cold and warm opens to the same code prompt',()=>{
 const config=JSON.parse(readFileSync(new URL('../app.json',import.meta.url),'utf8'));
 assert.ok(config.expo.android.intentFilters.some(rule=>rule.autoVerify&&rule.action==='VIEW'&&rule.category.includes('BROWSABLE')&&
  rule.data.some(data=>data.scheme==='https'&&data.host==='loadgistic.com'&&data.pathPrefix==='/track/')));
 const source=readFileSync(new URL('../src/app/+native-intent.tsx',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const intent={};
 new Function('exports','require','__DEV__',code)(intent,path=>{
  assert.equal(path,'../navigation/native-link');return{normalizeNativeLink:normalize};
 },false);
 const token='a'.repeat(43),path='https://loadgistic.com/track/'+token;
 for(const initial of [true,false]){
  assert.equal(intent.redirectSystemPath({path,initial}),'/visitor-tracking?linkToken='+token);
  assert.equal(intent.redirectSystemPath({path:path+'?code=ABCD-EF23',initial}),'/link-unavailable');
  assert.equal(intent.redirectSystemPath({path:path+'#code=ABCD-EF23',initial}),'/link-unavailable');
 }
});

test('external demo links drop vehicle identifiers and preserve the transporter and origin',()=>{
 const report='bc737f08-fdaa-cd2e-7bed-788f50828159';
 for(const query of ['vehicle=LG-TRK-F0103','vehicle=LG-VEH-F0103','truck='+report]){
  for(const base of ['https://loadgistic.com/@sheger','loadgistic://transporter?handle=sheger']){
   const join=base.includes('?')?'&':'?';assert.equal(normalize(base+join+query+'&example=1&origin=capacity'),'/transporter?handle=sheger&origin=capacity');
  }
 }
 for(const query of ['token=private','origin=https://evil.test','example=yes','vehicle=LG-VEH-','vehicle=LG-VEH-F0103&truck='+report,'handle=other','vehicle=LG-VEH-F0103&vehicle=LG-VEH-F0104'])assert.equal(normalize('/@sheger?'+query),'/link-unavailable');
});

test('web vehicle-section anchors select a vehicle; other fragments keep their usual rejection',()=>{
 assert.equal(normalize('https://loadgistic.com/@sheger?vehicle=LG-VEH-F0103&example=1#vehicle'),'/transporter?handle=sheger');
 for(const url of ['/@sheger#vehicle','/account#vehicle','/@sheger?vehicle=LG-VEH-F0103#other','/track#vehicle'])assert.equal(normalize(url),'/link-unavailable');
});

test('installation links route canonical and historical provider handles and selected workspaces through the ordinary screens',()=>{
 for(const path of ['/@LandRoad','/%40LandRoad','/providers/LandRoad','/app/providers/LandRoad','/companies/LandRoad']){
  assert.equal(normalize('https://loadgistic.com'+path+'?vehicle=LG-TRK-998&example=1#vehicle'),'/transporter?handle=landroad');
 }
 const cases=[
  ['/app/business/capacity','/?view=private'],['/join-fleet','/account'],['/login','/account'],
  ['/login?from=shared-capacity','/account?from=capacity'],['/login?from=workspaces','/account?from=workspaces'],['/login?from=tracking','/account?from=tracking'],['/login?from=support','/account?from=support'],['/workspaces?start=business','/workspaces?start=business'],
  ['/signup','/signup'],['/signup?audience=BUSINESS','/signup?setup=business'],['/signup?audience=PROVIDER','/signup?setup=provider'],
  ['/?view=private&vehicle=LG-TRK-998','/?view=private&vehicle=LG-VEH-998']
 ];
 for(const [input,result] of cases)assert.equal(normalize('https://loadgistic.com'+input),result,input);
 for(const path of ['/providers/team%2Fdriver','/companies/../@provider','/%2540provider','/join-fleet?invitation=abc',
  '/login?next=https://other.invalid','/signup?audience=BUSINESS&email=x','/app/business/capacity?token=secret','/admin/operations','/support/private-action']){
  assert.equal(normalize('https://loadgistic.com'+path),'/link-unavailable',path);
 }
});

test('partner links retain the dedicated workspace and its authorized task selectors',()=>{
 const workspace='7c2cc023-fec4-418b-a594-9537ccffc34f';
 const routes=[['/?view=private&partners=connections','/?view=private&partners=connections'],
  ['/?view=private&partners=find&partnerQuery=%40road-fleet','/?view=private&partners=find&partnerQuery=%40road-fleet'],
  [`/app/network?partners=find&partnerQuery=%40road-fleet&workspace=${workspace}`,`/network?partners=find&workspace=${workspace}&partnerQuery=%40road-fleet`],
  [`/app/network?view=vehicles&vehicle=${workspace}`,`/network?view=vehicles&vehicle=${workspace}`],
  ['/app/network?start=broker','/network?partners=find'],
  ['/app/network?q=road','/network?q=road'],['/directory?q=road','/directory?q=road'],['/network','/network']];
 for(const [input,expected] of routes)assert.equal(normalize(input),expected);
 for(const input of ['/?partners=connections','/?view=directory&partners=find','/?view=private&partners=staff',
  '/?view=private&partnerQuery=other','/?view=private&partners=connections&partnerQuery=other','/app/network?role=business',
  '/?view=private&partners=find&partnerQuery='+('a'.repeat(121))])assert.equal(normalize(input),'/link-unavailable');
});

test('business Tracking links pass bounded selectors only to the authorized Tracking workspace',()=>{
 const id='cf9cb5e1-1ddd-4df1-a5d3-98a8abbc6e44';
 for(const q of ['workspace='+id+'&connection='+id,'workspace='+id+'&vehicleId='+id+'&route='+id+'&report='+id,
   'workspace='+id+'&vehicleId='+id+'&route='+id+'&vehicle=LG-TRK-A','workspace='+id+'&vehicleId='+id+'&vehicle=LG-TRK-A']){
  const destination='/business-tracking?'+q.replace('LG-TRK-A','LG-VEH-A');
  assert.equal(normalize('/app/business/tracking?'+q),customerAppLinkHref('/account',destination));
  assert.equal(normalize('/business-tracking?'+q),destination);
 }
 for(const q of ['role=broker','report='+id,'workspace='+id+'&connection=invalid','workspace='+id+'&connection='+id+'&code=absent'])
  assert.equal(normalize('/business-tracking?'+q),'/link-unavailable');
 assert.equal(normalize('/?view=private&workspace='+id+'&partners=connections'),'/?view=private&workspace='+id+'&partners=connections');
});

test('customer HTTPS routes reach their exact native task and preserve validated record identity',()=>{
 const cases=[
  [`/app/tracking/${linkId}?fromDispatch=${otherId}&vehicleId=${linkId}`,`/business-tracking-task?id=${linkId}&workspace=${otherId}&vehicleId=${linkId}`],
  [`/app/tracking/${linkId}?vehicleId=${linkId}&dispatchGroup=${otherId}&fromDispatch=${otherId}`,`/business-tracking-task?id=${linkId}&workspace=${otherId}&vehicleId=${linkId}&dispatchGroup=${otherId}`],
  ['/app/business/tracking','/business-tracking'],['/app/business/tracking?page=3','/business-tracking?page=3'],
  [`/app/business/tracking/${linkId.toUpperCase()}?page=3&workspace=${otherId}`,`/business-shipment?page=3&workspace=${otherId}&id=${linkId}`],
  [`/app/tracking/${linkId.toUpperCase()}`,`/tracking-update?sessionId=${linkId}`],
  ['/app/provider-shipments','/shipments'],[`/app/provider-shipments/${linkId}`,`/shipment-detail?id=${linkId}`],
  ['/app/business/account','/business-account'],['/app/support','/support'],
  [`/app/business/account?workspace=${linkId}&view=documents`,`/business-account?workspace=${linkId}&view=documents`],
  [`/app/support?conversation=${linkId}`,`/support-chat?id=${linkId}`],
  ['/app/support?new=1&category=GPS_SETUP','/support?category=GPS_SETUP'],['/app/verification','/documents'],
  [`/app/support?new=1&category=LOAD_TRACKING&trackingSession=${linkId.toUpperCase()}`,`/support?category=LOAD_TRACKING&trackingSession=${linkId}`],
  [`/app/support?new=1&category=LOAD_TRACKING&trackingShipment=${otherId}`,`/support?category=LOAD_TRACKING&trackingShipment=${otherId}`],
  ['/app/fleet','/fleet'],['/app/home/vehicles','/fleet'],
  ['/app/fleet?view=drivers','/fleet?view=drivers'],
  ['/app/home/vehicles?view=devices','/fleet?view=devices'],
  ['/app/home/vehicles?view=trucks','/fleet?view=trucks'],
  [`/app/home/vehicles?view=drivers&driver=${linkId.toUpperCase()}`,`/fleet?view=drivers&driver=${linkId}`],
  [memberSupportHref({start:true}),'/support?new=1'],
  [memberSupportHref({start:true,page:3}),'/support?new=1&page=3'],
  [memberSupportHref({page:2}),'/support?page=2'],
  [memberSupportHref({conversation:linkId,page:2}),`/support-chat?id=${linkId}&page=2`],
  [`/app/fleet/${linkId}?view=documents`,`/fleet?view=documents&id=${linkId}`],
 ];
 for(const [url,task] of cases){
  assert.equal(normalize('https://loadgistic.com'+url),customerAppLinkHref('/account',task),url);
  assert.equal(taskOf(normalize(url)),task,url);
  assert.equal(normalize(normalize(url)),normalize(url),url);
 }
 assert.equal(normalize('https://loadgistic.com/app/home'),'/account');
 assert.deepEqual(customerFleetSelection(linkId.toUpperCase(),'location'),{id:linkId,view:'location'});
 assert.equal(customerFleetSelection(linkId,'unpublished'),null);
 assert.equal(customerFleetSelection([linkId],'documents'),null);
});

test('customer links reject unrelated descendants and arbitrary continuations before sign-in',()=>{
 for(const path of [
  `/app/tracking/${linkId}?fromDispatch=${linkId}`,`/app/tracking/${linkId}?vehicleId=${otherId}`,
  `/app/tracking/${linkId}?fromDispatch=${linkId}&vehicleId=${otherId}&dispatchGroup=unknown`,
  `/app/tracking/${linkId}?fromDispatch=${linkId}&vehicleId=${otherId}&vehicleId=${linkId}`,
  '/app/home?tab=unpublished','/app/provider-shipments/new','/app/fleet/drivers/new','/admin','/admin/operations','/staff',
  `/app/business/tracking/${linkId}/proof`,`/app/business/tracking/${linkId}?workspace=unknown`,
  `/app/tracking/${linkId}?sessionId=${otherId}`,`/app/tracking/${linkId}/proof`,`/app/tracking/${linkId}?code=private`,
  `/app/tracking/${linkId}#vehicle`,'/app/tracking/new',
  `/app/business/tracking/${linkId}?token=private`,`/app/business/tracking/${linkId}?id=${linkId}`,
  `/app/business/tracking/${linkId}?page=10001`,`/app/business/tracking/${linkId}?page=1&page=2`,
  `/app/provider-shipments/${'z'.repeat(8)}${linkId.slice(8)}`,`/app/provider-shipments/${linkId}?code=private`,
  `/app/provider-shipments/${linkId}%2Fextra`,`/app/fleet/${linkId}?view=edit`,`/app/support?conversation=${linkId}&before=${otherId}`,
  '/app/support?new=1&category=ACCOUNT','/app/verification?redirect=/admin',
  '/app/support?new=0','/app/support?page=0','/app/support?new=1&new=1','/app/support?new=1&page=10001',
  `/app/support?conversation=${linkId}&page=1&page=2`,`/app/support?conversation=${linkId}&new=1`,
  `/app/support?conversation=${linkId}&page=2&before=${otherId}`,`/app/support?conversation=${linkId}&page=bad`,
  '/app/fleet?view=drivers&driver=invalid',`/app/fleet?view=devices&driver=${linkId}`,
  `/app/fleet?view=drivers&driver=${linkId}&driver=${otherId}`,`/app/fleet/${linkId}?view=drivers`,
  `/app/fleet?view=drivers&vehicle=${linkId}`,`/app/fleet?view=drivers&driver=${linkId}&setup=assign-self`,
  '/app/business/account?view=admin','/app/business/account?view=documents&view=documents','/app/business/account?view=documents&workspace=invalid',
  `/app/support?new=1&category=LOAD_TRACKING&trackingSession=${linkId}&trackingShipment=${otherId}`,
  `/app/support?new=1&category=LOAD_TRACKING&trackingSession=${linkId}&code=private`,
  `/app/support?new=1&category=LOAD_TRACKING&trackingShipment=${otherId}&trackingCase=${linkId}`,
 ])assert.equal(normalize('https://loadgistic.com'+path),'/link-unavailable',path);
 for(const target of ['/admin','/staff','https://external.example','//external.example',`/shipment-detail?id=${linkId}&role=ADMIN`,
  `/business-tracking?connection=${linkId}`,`/fleet?id=${linkId}&view=admin`, '/shipment-detail?id=bad']){
  for(const entry of ['/account','/workspaces'])assert.equal(normalize(entry+'?'+new URLSearchParams({from:'app-link',continue:target})),'/link-unavailable',target);
 }
});

test('business document links preserve the exact owner workspace and reject non-owner tasks',()=>{
 const workspace={id:linkId,permissions:{capacity:false,tracking:true,owner:true}},other={id:otherId,permissions:{capacity:false,tracking:true,owner:true}};
 const task=`/business-account?workspace=${linkId}&view=documents`;
 const session={state:'ACTIVE',user:{role:'CUSTOMER',usernameChosen:false,selectedBusinessWorkspace:workspace,businessWorkspaces:[workspace,other]}};
 assert.equal(normalize(task),customerAppLinkHref('/account',task));
 assert.equal(customerAppLinkDestination(session,task),task);
 assert.equal(customerAppLinkDestination({...session,user:{...session.user,selectedBusinessWorkspace:other}},task),customerAppLinkHref('/workspaces',task));
 const member={...workspace,permissions:{...workspace.permissions,owner:false}};
 assert.equal(customerAppLinkDestination({...session,user:{...session.user,selectedBusinessWorkspace:member,businessWorkspaces:[member]}},task),'/link-unavailable');
 for(const path of ['/business-account?view=admin',`/business-account?view=documents&workspace=${linkId}&redirect=/admin`])assert.equal(normalize(path),'/link-unavailable');
});

test('post-login route is authorized by the selected audience and business workspace',()=>{
 const original={id:linkId,permissions:{capacity:true,tracking:true}},other={id:otherId,permissions:{capacity:false,tracking:true}};
 const create=(user,state='ACTIVE')=>({state,user:{usernameChosen:true,businessWorkspaces:[],...user}});
 const driver=create({role:'DRIVER',operatingModel:'COMPANY_DRIVER',canManageFleet:false});
 const fleet=create({role:'TRANSPORTER',ownsProviderAccount:true,canManageFleet:true});
 const business=create({role:'CUSTOMER',selectedBusinessWorkspace:original,businessWorkspaces:[original,other]});
 const shipment=`/business-shipment?id=${linkId}&workspace=${otherId}`;
 const sessionLink=`/tracking-update?sessionId=${linkId}`;
 const provider=`/shipment-detail?id=${linkId}`;
 const fleetDetail=`/fleet?id=${linkId}&view=location`;
 assert.equal(customerAppLinkDestination(fleet,provider),provider);
 assert.equal(customerAppLinkDestination(driver,provider),provider);
 assert.equal(customerAppLinkDestination(driver,sessionLink),sessionLink);
 assert.equal(customerAppLinkDestination(business,sessionLink),sessionLink);
 const dispatchLink=`/business-tracking-task?id=${otherId}&workspace=${linkId}&vehicleId=${otherId}`;
 assert.equal(customerAppLinkDestination(business,dispatchLink),dispatchLink);
 assert.equal(customerAppLinkDestination(driver,dispatchLink),'/link-unavailable');
 assert.equal(customerAppLinkDestination(business,dispatchLink.replace('workspace='+linkId,'workspace='+otherId)),'/link-unavailable');
 assert.equal(customerAppLinkDestination(business,dispatchLink+'&vehicle='+linkId),'/link-unavailable');
 assert.equal(customerAppLinkDestination(create({role:'CUSTOMER'}),sessionLink),'/link-unavailable');
 assert.equal(customerAppLinkDestination(create({...business.user,selectedBusinessWorkspace:{...original,permissions:{tracking:false}}}),sessionLink),customerAppLinkHref('/workspaces',sessionLink));
 assert.equal(customerAppLinkDestination(create({role:'RECEIVER',platformRole:'RECEIVER',selectedBusinessWorkspace:null,providerWorkspaceAvailable:false}),sessionLink),sessionLink);
 assert.equal(customerAppLinkDestination(create({role:'SUPPORT'}),sessionLink),'/link-unavailable');
 assert.equal(customerAppLinkDestination(fleet,fleetDetail),fleetDetail);
 assert.equal(customerAppLinkDestination(driver,fleetDetail),'/link-unavailable');
 assert.equal(customerAppLinkDestination(business,provider),'/link-unavailable');
 assert.equal(customerAppLinkDestination(business,shipment),customerAppLinkHref('/workspaces',shipment));
 assert.equal(normalize(customerAppLinkHref('/workspaces',shipment)),customerAppLinkHref('/workspaces',shipment));
 assert.equal(customerAppLinkDestination(business,shipment,false),'/link-unavailable');
 assert.equal(customerAppLinkDestination(create({...business.user,selectedBusinessWorkspace:other}),shipment,false),shipment);
 assert.equal(customerAppLinkDestination(create({...business.user,businessWorkspaces:[original]}),shipment),'/link-unavailable');
 const linkedRoute=`/business-tracking?workspace=${other.id}&route=${linkId}&vehicleId=${linkId}&vehicle=LG-VEH-01`;
 assert.equal(customerAppLinkDestination(business,linkedRoute),'/link-unavailable');
 const groupOnly=linkedRoute.replace('route=','dispatchGroup=');
 assert.equal(customerAppLinkDestination(business,groupOnly),'/link-unavailable');
 const linkedDetail=shipment+`&route=${linkId}&vehicleId=${linkId}&vehicle=LG-VEH-01`;
 assert.equal(customerAppLinkDestination(create({...business.user,selectedBusinessWorkspace:other}),linkedDetail),shipment);
 assert.equal(customerAppLinkDestination(business,`/business-shipment?id=${linkId}`),`/business-shipment?id=${linkId}&workspace=${original.id}`);
 for(const role of ['ADMIN','SUPPORT'])assert.equal(customerAppLinkDestination(create({role}),'/support'),'/link-unavailable');
 assert.equal(customerAppLinkDestination(create({role:'DRIVER'},'JOIN_FLEET'),provider),'');
 assert.equal(customerAppLinkDestination(create({...fleet.user,usernameChosen:false}),fleetDetail),'');
});

test('a transporter sign-in handoff resumes only the canonical handle, never a private vehicle query',()=>{
 const path='/transporter?handle=example-fleet';
 for(const role of ['CUSTOMER','DRIVER','TRANSPORTER']){
  const session={state:'ACTIVE',user:{role}};
  assert.equal(customerAppLinkDestination(session,path),path);
  for(const invalid of ['/transporter','/transporter?handle=two&handle=other',path+'&vehicle=LG-VEH-0123',path+'&url=https://elsewhere.test','/transporter?handle=..']){
   assert.equal(customerAppLinkDestination(session,invalid),'/link-unavailable');
  }
 }
});

test('shipment and recovery screens do not mount a request for a missing or ambiguous ID',async()=>{
 const {customerLinkUuid}=await import('../src/navigation/customer-app-link.ts');
 const compiled=ts.transpileModule(readFileSync(new URL('../src/components/shipment-route.tsx',import.meta.url),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}
 }).outputText;
 let id;
 const ports={'react/jsx-runtime':{jsx:(type,props)=>({type,props})},
  'expo-router':{Redirect:'Redirect',useLocalSearchParams:()=>({id})},
  '../navigation/customer-app-link':{customerLinkUuid}};
 const exports={};
 new Function('require','exports',compiled)(key=>ports[key],exports);
 const children={type:'Details'};
 for(const input of [undefined,'','bad',linkId+'/recovery',[linkId,otherId]]){
  id=input;
  assert.deepEqual(exports.ShipmentRoute({children}),{type:'Redirect',props:{href:'/link-unavailable'}});
 }
 id=linkId;
 assert.equal(exports.ShipmentRoute({children}),children);
});

test('logistics filters retain configured vehicles, directions and labels in app links',()=>{
 const list='https://loadgistic.com/for-transporters/logistics-providers';
 const params=new URLSearchParams({services:'Freight forwarding,Freight brokerage',vehicles:'Tractor + Dry Van Trailer,Cargo van',from:'builtin:addis ababa',to:'builtin:adama',fromName:'Addis Ababa',toName:'Adama'});
 assert.equal(normalize(list+'?'+params),'/for-transporters?view=directory&'+params);
 assert.equal(normalize(list+'/discovery-team?'+params),'/logistics-provider?handle=discovery-team&'+params);
 for(const invalid of ['?services=Other','?vehicles=Pickup','?from=x','?from=x&to=x','?area=x&from=y&to=x','?services=Freight+brokerage&services=Freight+forwarding','?areaName=City']){
  assert.equal(normalize(list+invalid),'/link-unavailable',invalid);
 }
});

test('guest partner links carry only a validated preview context into the native app',()=>{
 assert.equal(normalize('https://loadgistic.com/?view=partners'),'/?view=partners');
 assert.equal(normalize('https://loadgistic.com/?view=private&provider=test-fleet'),'/?view=private&provider=test-fleet');
 for(const [from,origin] of [['partners','partners'],['dispatch','capacity']]){
  assert.equal(normalize('https://loadgistic.com/@test-fleet?from='+from),'/transporter?handle=test-fleet&origin='+origin);
 }
 for(const bad of ['/?view=partners&provider=private','/@test-fleet?from=partners&origin=directory','/@test-fleet?from=unknown']){
  assert.equal(normalize('https://loadgistic.com'+bad),'/link-unavailable');
 }
});

test('web campaign fields never become native actions or relax private links',()=>{
 const open=path=>normalize('https://loadgistic.com'+path);
 for(const path of ['/','/about','/browse/am/about','/for-transporters','/for-transporters/logistics-providers','/privacy']){
  assert.equal(open(path+'?utm_source=ads&fbclid=test'),open(path));
 }
 assert.equal(open('/?view=directory&utm_campaign=launch'),open('/?view=directory'));
 for(const path of ['/track/'+'a'.repeat(43),'/partner-invite','/app/provider-shipments/'+linkId]){
  assert.equal(open(path+'?utm_source=ads'),'/link-unavailable');
 }
 assert.equal(open('/about?utm_source=ads&token=test'),'/link-unavailable');
});

test('saved dispatch group links require the original team and cannot be replayed into other views',()=>{
 const group='a1111100-0000-4000-8000-000000000011',team='a1111100-0000-4000-8000-000000000012';
 const path='/?view=private&dispatchGroup='+group+'&workspace='+team;
 assert.equal(normalize(path),path);
 for(const malformed of [path.replace('private','directory'),path.replace('private','example'),path.replace(group,'other'),
  path+'&dispatchGroup='+group,path+'&dispatchGroupName=Secret',path+'&provider=some-fleet',path.replace('&workspace='+team,'')]){
  assert.equal(normalize(malformed),'/link-unavailable',malformed);
 }
});
