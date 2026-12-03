import test from 'node:test';
import assert from 'node:assert/strict';
import queryString from 'query-string';
import { normalizeNativeLink as normalize } from '../src/navigation/native-link.ts';

test('known public and protected destinations preserve identifiers without granting sessions', () => {
  const id='e5df8dc7-76cc-4c33-a5b4-bb09b221ddbd';
  for (const prefix of ['', 'loadgistic://', 'https://loadgistic.com', 'https://www.loadgistic.com']) {
    const route=prefix==='loadgistic://'?'transporter':'/transporter';
    assert.equal(normalize(prefix+route+'?handle=rift-valley'), '/transporter?handle=rift-valley');
  }
  for (const route of ['shipment-detail','shipment-manage','visitor-shipment','support-chat']) assert.equal(normalize(`loadgistic://${route}?id=${id}`),`/${route}?id=${id}`);
  assert.equal(normalize('loadgistic:///account'),'/account');
  assert.equal(normalize('loadgistic:///?view=directory&q=Awash'),'/?view=directory&q=Awash');
  assert.equal(normalize('loadgistic:///?view=unpublished'),'/link-unavailable');
});
test('the website Tracking entry opens link-and-code entry without granting access',()=>{
 for(const path of ['/track','/track/','https://loadgistic.com/track','https://www.loadgistic.com/track','loadgistic://track']){
  assert.equal(normalize(path),'/visitor-tracking');
 }
 for(const path of ['/track?email=person@example.test','/track?code=123456','/track#token=secret','https://evil.example/track']){
  assert.equal(normalize(path),'/link-unavailable');
 }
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
  destination:'Destination city',vehicleCategory:'Mini Box Truck',status:'PARTIAL,FULL',routeScope:'PLANNED',minAvailablePercent:'25',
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
 for(const route of ['/','/featured','/about','/visitor-tracking']){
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

test('external vehicle profiles preserve canonical, historical, and report links within the same transporter',()=>{
 const report='bc737f08-fdaa-cd2e-7bed-788f50828159';
 for(const [query,normalized] of [['vehicle=LG-TRK-F0103','vehicle=LG-VEH-F0103'],['vehicle=LG-VEH-F0103','vehicle=LG-VEH-F0103'],['truck='+report,'truck='+report]]){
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

test('private network links retain their partner panel and keep legacy networks scoped to the active role',()=>{
 const routes=[['/?view=private&partners=connections','/?view=private&partners=connections'],
  ['/?view=private&partners=find&partnerQuery=%40road-fleet','/?view=private&partners=find&partnerQuery=%40road-fleet'],
  ['/app/network?q=road','/network?q=road'],['/directory?q=road','/directory?q=road'],['/network','/network']];
 for(const [input,expected] of routes)assert.equal(normalize(input),expected);
 for(const input of ['/?partners=connections','/?view=directory&partners=find','/?view=private&partners=staff',
  '/?view=private&partnerQuery=other','/?view=private&partners=connections&partnerQuery=other','/app/network?role=business',
  '/?view=private&partners=find&partnerQuery='+('a'.repeat(121))])assert.equal(normalize(input),'/link-unavailable');
});

test('business Tracking links pass bounded selectors only to the authorized Tracking workspace',()=>{
 const id='cf9cb5e1-1ddd-4df1-a5d3-98a8abbc6e44';
 for(const q of ['workspace='+id+'&connection='+id,'workspace='+id+'&vehicleId='+id+'&route='+id+'&report='+id,
   'workspace='+id+'&vehicleId='+id+'&route='+id+'&vehicle=LG-TRK-A']){
  assert.equal(normalize('/app/business/tracking?'+q),'/business-tracking?'+q.replace('LG-TRK-A','LG-VEH-A'));
 }
 for(const q of ['role=broker','report='+id,'workspace='+id+'&connection=invalid','workspace='+id+'&connection='+id+'&code=absent'])
  assert.equal(normalize('/business-tracking?'+q),'/link-unavailable');
 assert.equal(normalize('/?view=private&workspace='+id+'&partners=connections'),'/?view=private&workspace='+id+'&partners=connections');
});
