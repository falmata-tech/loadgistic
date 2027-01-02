import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCapacityPage, capacityUrl, hasPreviewDispatchVehicle, loadCapacity, loadSharedCapacity } from '../src/api/public-capacity.ts';
const row = (id, extra = {}) => ({ id, status: 'EMPTY', assigned_driver_first_name: 'Driver', location_source:'GPS', location_lat: 9, location_lng: 38, ...extra });
test('only available assigned trucks enter the projection; private contacts stay out', () => {
 const page = parseCapacityPage({ items: [row('a', { contact_email: 'private@example.test' }), row('b', { status: 'FULL' }), row('c', { assigned_driver_first_name: '' })], hasMore: false });
 assert.equal(page.items.length, 1); assert.equal('contact_email' in page.items[0], false);
});
test('assignment availability is independent from exclusive visibility and only on private responses',()=>{
 const raw=flag=>({items:[row('vehicle',{dispatch_unavailable:flag})],hasMore:false});
 assert.equal(parseCapacityPage(raw(true)).items[0].dispatchUnavailable,undefined);
 const [item]=parseCapacityPage(raw(true),true).items;
 assert.equal(item.dispatchUnavailable,true);
 assert.equal(item.exclusiveToWorkspace,undefined);
 for(const flag of [false,undefined,1,'true'])assert.equal(parseCapacityPage(raw(flag),true).items[0].dispatchUnavailable,undefined);
});
test('only a private vehicle shows its current reservation independently of sharing',()=>{
 const end=new Date(Date.now()+7*86400000).toISOString();
 const read=(dedicated_until,privateNetwork=true,extra={})=>parseCapacityPage({
  items:[row('vehicle',{dedicated_until,...extra})],hasMore:false,
 },privateNetwork).items[0].dedicatedUntil;
 assert.equal(read(end),end);
 assert.equal(read(end,false),undefined);
 assert.equal(read(end,true,{dispatch_unavailable:true}),undefined);
 for(const bad of ['2035','invalid','2020-03-01T00:00:00Z',true,null,undefined])assert.equal(read(bad),undefined);
});
test('exclusive sharing uses only the literal private workspace flag',()=>{
 const raw=exclusive_to_workspace=>({items:[row('vehicle',{exclusive_to_workspace,account_is_demo:true})],hasMore:false});
 assert.equal(parseCapacityPage(raw(true)).items[0].exclusiveToWorkspace,undefined);
 assert.equal(parseCapacityPage(raw(true),true).items[0].exclusiveToWorkspace,true);
 for(const value of [undefined,false,'true',1])assert.equal(parseCapacityPage(raw(value),true).items[0].exclusiveToWorkspace,undefined);
});
test('vehicle details keep only explicit public callback phones and safe document metadata',()=>{
 const privateFields={assigned_driver_last_name:'Private surname',assigned_driver_user_id:'private-driver-id',provider_organization_id:'private-owner-id',owner_surname:'Private owner',contact_email:'private@example.test',email:'private-account@example.test',device_id:'private-device',installation_id:'private-installation',proof_storage_path:'supabase://verification/private-proof',document_number:'private-document',storage_path:'private-storage'};
 const badge={type:'DRIVER_IDENTITY',verified:true,expired:false,reviewedAt:'2026-10-22T12:30:00.000Z',expiresOn:'2027-10-22',...privateFields};
 const item=parseCapacityPage({items:[row('safe',{...privateFields,assigned_driver_first_name:'Public first name',assigned_driver_phone:'+251 922 809 000',contact_phone:'+251911111111',driver_verification_badges:[badge],owner_verification_badges:[{...badge,type:'IDENTITY'}],truck_verification_badges:[{...badge,type:'VEHICLE_OWNERSHIP'}]})],hasMore:false}).items[0];
 assert.equal(item.driver,'Public first name');assert.equal(item.driverPhone,'+251922809000');assert.equal(item.providerPhone,'+251911111111');assert.equal(item.ownerDocumentsLabel,'Transporter documents');
 assert.deepEqual(item.driverBadges,[{type:'DRIVER_IDENTITY',reviewed:true,expired:false,reviewedAt:'2026-10-22T12:30:00.000Z',expiresOn:'2027-10-22'}]);
 for(const value of Object.values(privateFields))assert.equal(JSON.stringify(item).includes(value),false,value);
});
test('private account phones never replace unpublished callbacks and malformed phones cannot launch contacts',()=>{
 const parse=extra=>parseCapacityPage({items:[row('safe',extra)],hasMore:false}).items[0];
 for(const assigned_driver_phone of [undefined,null,'','javascript:alert(1)','+251\n922809000','abc1234567','123'])assert.equal(parse({assigned_driver_phone,phone:'+251911111111',account_phone:'+251922222222',driver_phone:'+251933333333'}).driverPhone,'');
 assert.equal(parse({contact_phone:'https://example.test'}).providerPhone,'');assert.equal(parse({}).ownerDocumentsLabel,'Owner documents');
});
test('unreviewed, expired and unknown document claims cannot become current reviewed evidence',()=>{
 const item=parseCapacityPage({items:[row('safe',{owner_verification_badges:[null,{type:'PRIVATE_FILE',verified:true,storage_path:'secret'},{type:'IDENTITY',verified:'true',reviewedAt:'private review note'},{type:'BUSINESS_LICENSE',verified:true,expired:true,expiresOn:'2020-01-01'}]})],hasMore:false}).items[0];
 assert.deepEqual(item.ownerBadges,[{type:'IDENTITY',reviewed:false,expired:false,reviewedAt:'',expiresOn:''},{type:'BUSINESS_LICENSE',reviewed:false,expired:true,reviewedAt:'',expiresOn:'2020-01-01'}]);
 for(const status of ['FULL','OFF_DUTY'])assert.equal(parseCapacityPage({items:[row('denied',{status,assigned_driver_phone:'+251911111111'})],hasMore:false}).items.length,0);
 assert.equal(parseCapacityPage({items:[row('unassigned',{assigned_driver_first_name:'',assigned_driver_phone:'+251911111111'})],hasMore:false}).items.length,0);
});
test('invalid coordinates stay off map and malformed pagination fails', () => {
 assert.equal(parseCapacityPage({ items: [row('a', { location_lat: 100 })], hasMore: false }).items[0].latitude, null);
 assert.throws(() => parseCapacityPage({ items: [], hasMore: true }));
});
test('the shared place is present only for a visible permitted location fix',()=>{
 const parse=extra=>parseCapacityPage({items:[row('place',{location_area:'Around Bahir Dar, Ethiopia',...extra})],hasMore:false}).items[0];
 assert.equal(parse({}).locationPlace,'Bahir Dar, Ethiopia');
 assert.equal(parse({location_source:'DEVICE_OBSCURED',location_area:'Bahir Dar, Ethiopia'}).locationPlace,'Bahir Dar, Ethiopia');
 for(const extra of [{current_signal_geometry_visible:false},{location_lat:null},{location_lng:181},{location_source:null},{location_source:'MANUAL_ADMIN'},{location_area:'Around current device area'},{location_area:''}]){
  assert.equal(Object.hasOwn(parse(extra),'locationPlace'),false);
 }
});
test('actual saved demo location provenance survives the native projection without private identifiers',()=>{
 const parse=extra=>parseCapacityPage({items:[row('demo',{location_source:'TELEMATICS',...extra})],hasMore:false}).items[0];
 for(const location_source of ['TELEMATICS','DEVICE_OBSCURED','GPS','MOBILE']){
  const item=parse({location_source,location_is_demo:true,demo_epoch:'private-epoch',installation_id:'private-installation',imei:'private-device'});
  assert.equal(item.locationIsDemo,true);
  for(const field of ['demo_epoch','installation_id','imei','location_is_demo'])assert.equal(Object.hasOwn(item,field),false,field);
 }
 for(const location_is_demo of [undefined,null,false,'true',1,{},[]])assert.equal(parse({location_is_demo}).locationIsDemo,false);
 for(const extra of [{location_lat:null},{location_lng:NaN},{location_lat:91},{current_signal_geometry_visible:false}]){
  assert.equal(parse({...extra,location_is_demo:true}).locationIsDemo,false);
 }
 assert.equal(parse({fixture_source:'loadgistic',demo_mode:'RUNNING'}).locationIsDemo,false,'synthetic identity/source settings are not fix provenance');
});
test('Demo account accepts only trusted exact boolean independently of location provenance',()=>{
 const parse=extra=>parseCapacityPage({items:[row('demo',extra)],hasMore:false}).items[0];
 for(const account_is_demo of [true,false,undefined,null,'true',1,{},[]]){
  const item=parse({account_is_demo,location_is_demo:true,app_metadata:{fixture_source:'loadgistic'},fixture_key:'private-fixture',demo_epoch:'private-epoch'});
  assert.equal(item.accountIsDemo,account_is_demo===true);assert.equal(item.locationIsDemo,true);
  for(const key of ['app_metadata','fixture_key','demo_epoch','account_is_demo'])assert.equal(Object.hasOwn(item,key),false,key);
 }
 const realFix=parse({account_is_demo:true,location_is_demo:false,location_source:'DEVICE_OBSCURED'});
 assert.equal(realFix.accountIsDemo,true);assert.equal(realFix.locationIsDemo,false);assert.equal(realFix.locationSource,'MOBILE');
 assert.equal(parse({user_metadata:{is_demo:true,fixture_source:'loadgistic'}}).accountIsDemo,false);
});
test('search is encoded; insecure external endpoints and embedded credentials fail', () => {
 assert.equal(new URL(capacityUrl('https://loadgistic.com', 'A&B')).searchParams.get('q'), 'A&B');
 assert.throws(() => capacityUrl('http://example.com', ''));
 assert.throws(() => capacityUrl('https://user:password@loadgistic.com', ''));
});
test('guest dispatch groups apply on every page and exclude private or out-of-group fallback rows',async()=>{
 const configs=['Courier car','Pickup truck','Medium Box Truck','Cargo van','Courier motorcycle','Heavy Box Truck'];
 for(const [group,indices] of [['express',[0,3,4]],['depot',[2,3,5]],['freight',[1,2,3,5]],['',[0,1,2,3,4,5]]]){
  const calls=[];
  let visible=[];
  await loadCapacity('https://loadgistic.com','',new AbortController().signal,items=>{visible=items;},async raw=>{
   const params=new URL(raw).searchParams;
   assert.equal(params.get('exampleGroup'),group||null);
   assert.equal(params.has('dispatchGroup'),false);
   assert.equal(params.get('provider'),'approved');
   calls.push(params.get('cursor'));
   const items=configs.map((configuration,index)=>row('v'+index,{account_is_demo:true,cargo_configuration:configuration}));
   return Response.json({items:[row('private',{cargo_configuration:'Cargo van'}),...items.slice(calls.length===1?0:3,calls.length===1?3:6)],
    hasMore:calls.length===1,nextCursor:calls.length===1?'second':null});
  },{provider:'approved'},group);
  assert.deepEqual(calls,[null,'second']);
  assert.deepEqual(visible.map(vehicle=>vehicle.id),indices.map(index=>'v'+index),group);
 }
});
test('all cursor pages load automatically and duplicate rows collapse', async () => {
 let calls = 0, result;
 await loadCapacity('https://loadgistic.com', '', new AbortController().signal, items => result = items, async (_url, options) => {
 assert.equal(options.credentials, 'omit'); calls++;
 return Response.json({ items: [row('a',{account_is_demo:true}),row('unconfirmed',{account_is_demo:'true',location_is_demo:true}), ...(calls === 2 ? [row('b',{account_is_demo:true})] : [])], hasMore: calls === 1, nextCursor: calls === 1 ? 'page2' : null });
 });
 assert.equal(calls, 2); assert.deepEqual(result.map(item=>item.id),['a','b']);
});
test('repeated cursors fail instead of silently looping or truncating', async () => {
 await assert.rejects(loadCapacity('https://loadgistic.com', '', new AbortController().signal, () => {}, async () => Response.json({ items: [], hasMore: true, nextCursor: 'same' })), /finish loading/);
});
test('aborted response cannot publish stale search data', async () => {
 const c = new AbortController(); let published = false;
 await assert.rejects(loadCapacity('https://loadgistic.com', '', c.signal, () => { published = true; }, async () => { c.abort(); return Response.json({ items: [row('a')], hasMore: false }); }));
 assert.equal(published, false);
});

test('lookalike local hostnames cannot bypass HTTPS', () => {
 for (const host of ['10.evil.example', '192.168.attacker.example', '172.32.1.2']) assert.throws(() => capacityUrl(`http://${host}`, ''));
 for (const host of ['10.0.2.2', '192.168.1.10', '172.16.1.3']) assert.equal(new URL(capacityUrl(`http://${host}:3100`, '')).hostname, host);
});

test('private capacity loads every scoped page and cannot publish after access cancellation', async () => {
 let calls = 0, result;
 await loadSharedCapacity('A&B', new AbortController().signal, items => { result = items; }, async path => {
  assert.equal(new URL(path, 'https://loadgistic.com').searchParams.get('q'), 'A&B'); assert.ok(path.startsWith('/api/mobile/visitor/capacity/signals?')); calls++;
  return { items: [row('a'), ...(calls === 2 ? [row('b')] : [])], hasMore: calls === 1, nextCursor: calls === 1 ? 'next' : null };
 });
 assert.equal(calls, 2); assert.equal(result.length, 2);
 const abort = new AbortController(); let published = false;
 await assert.rejects(loadSharedCapacity('', abort.signal, () => { published = true; }, async () => { abort.abort(); return { items: [row('a')], hasMore: false }; })); assert.equal(published, false);
 await assert.rejects(loadSharedCapacity('', new AbortController().signal, () => {}, async () => ({ items: [], hasMore: true, nextCursor: 'repeat' })), /finish loading/);
});

test('retired current points are hidden without removing saved Planned coverage',()=>{
 for(const location_source of ['MANUAL','MANUAL_ADMIN',null]){
  const item=parseCapacityPage({items:[row('retired',{location_source,location_is_demo:true,location_updated_label:'old fix',current_route_points:[{lat:9,lng:38},{lat:10,lng:39}],availability_geometry:'ROUTE'})],hasMore:false}).items[0];
  assert.equal(item.locationSource,null);assert.equal(item.latitude,null);assert.equal(item.longitude,null);assert.equal(item.currentVisible,true);assert.deepEqual(item.currentPoints,[{latitude:9,longitude:38,label:''},{latitude:10,longitude:39,label:''}]);assert.equal(item.locationAge,'');assert.equal(item.locationIsDemo,false);
 }
 for(const location_source of ['INFERRED','PHONE_OBSCURED',{},false])assert.throws(()=>parseCapacityPage({items:[row('bad',{location_source})],hasMore:false}),/Invalid capacity response/);
});

test('only a visible operator-authored example position can carry a simulated GPS or phone source',()=>{
 const get=extra=>parseCapacityPage({items:[row('example',{account_is_demo:true,location_source:'EXAMPLE',example_location_source:'GPS',...extra})],hasMore:false}).items[0];
 assert.equal(get({}).exampleLocationSource,'GPS');assert.equal(get({example_location_source:'MOBILE'}).exampleLocationSource,'MOBILE');
 for(const fixture of [{example_location_source:'OTHER'},{example_location_source:null},{location_source:'GPS'},{account_is_demo:false},{location_lng:null},{current_signal_geometry_visible:false}])assert.equal(get(fixture).exampleLocationSource,null);
 const hidden=get({current_signal_geometry_visible:false});assert.deepEqual([hidden.latitude,hidden.longitude,hidden.locationSource],[null,null,null]);
});

test('guest partner profile checks one exact public vehicle page with credentials omitted',async()=>{
 const base='https://loadgistic.com',signal=new AbortController().signal;
 const fields={provider_handle:'sample-fleet',account_is_demo:true,vehicle_id:'f30f09e2-0677-460d-b16a-99a618e2bb6e'};
 for(const [change,expected] of [[{},true],[{account_is_demo:false},false],[{account_is_demo:'true'},false],[{provider_handle:'other'},false],[{current_signal_geometry_visible:false},false],[{vehicle_id:''},false]]){
  let calls=0;
  const result=await hasPreviewDispatchVehicle(base,'sample-fleet',signal,async(url,options)=>{
   calls++;
   assert.equal(options.credentials,'omit');
   assert.equal(options.redirect,'error');
   assert.equal(new URL(url).searchParams.get('provider'),'sample-fleet');
   assert.equal(new URL(url).searchParams.get('exampleLocations'),'1');
   return {ok:true,json:async()=>({items:[row('a',{...fields,...change})],hasMore:true,nextCursor:'later'})};
  });
  assert.equal(result,expected);assert.equal(calls,1);
 }
});

test('only the signed-in network projects a current local work area and it has no route or trip photo identity',async()=>{
 const offer={availability_geometry:'RADIUS',capacity_area_center_label:'Adama',capacity_area_center_lat:8.54,
  capacity_area_center_lng:39.26,work_radius_km:10,capacity_area_until:'2099-01-01T04:00:00Z',current_route_id:'route-not-for-local'};
 const page=(privateAccess,extra)=>parseCapacityPage({items:[row('a',{...offer,...extra})],hasMore:false},privateAccess).items[0];
 assert.equal(page(false).localArea,undefined);
 assert.equal(page(true,{matched_preferred:true}).localArea,undefined);
 assert.equal(page(true,{current_signal_geometry_visible:false}).localArea,undefined);
 const signal=page(true);
 assert.deepEqual(signal.localArea,{label:'Adama',lat:8.54,lng:39.26,km:10,until:offer.capacity_area_until});
 assert.equal(signal.currentRouteId,'');assert.deepEqual(signal.currentPoints,[]);
 const {signalPaths}=await import('../src/map/capacity-geometry.ts');
 const [privacy,work]=signalPaths(signal,11);
 assert.equal(privacy.kind,'location');assert.equal(work.kind,'current');
 assert.deepEqual(work.points[0],work.points.at(-1));assert.notDeepEqual(work.points[0],privacy.points[0]);
});

test('operational signals only accompany current dispatch reads for authorized private groups',async()=>{
 const {dispatchUpdateRow,dispatchUpdateInput}=await import('../src/api/dispatch-updates.ts');
 const {dispatchSignal}=await import('../../../src/lib/dispatch-signals.js');
 const now=Date.now(),operations_until=new Date(now+180000).toISOString();
 const read=(extra={},privateNetwork=true)=>parseCapacityPage({hasMore:false,items:[row('v',{
  dispatch_operation:'LOCAL',depot_stage:'READY',pickup_slots:0,operations_until,...extra})]},privateNetwork).items[0];
 const active=read();
 assert.equal(dispatchSignal(dispatchUpdateRow(active),'',now).code,'closed');
 assert.equal(dispatchSignal(dispatchUpdateRow(active),'',now+180000).reported,false);
 assert.equal(dispatchSignal(dispatchUpdateRow(read({dispatch_operation:'TERMINAL'})),'',now).code,'READY');
 for(const denied of [read({},false),read({dispatch_operation:'GENERAL'}),read({matched_preferred:true}),
   read({map_position_only:true}),read({dispatch_unavailable:true}),read({current_signal_geometry_visible:false})]){
  assert.equal(denied.pickupSlots,undefined);
  assert.equal(denied.depotStage,undefined);
  assert.equal(dispatchSignal(dispatchUpdateRow(denied)),null);
 }
 assert.deepEqual(dispatchUpdateInput('EMPTY',{pickup:''}),{});
 assert.deepEqual(dispatchUpdateInput('PARTIAL',{pickup:'0'}),{pickupSlots:0});
 assert.deepEqual(dispatchUpdateInput('EMPTY',{pickup:'50',depot:'READY'}),{pickupSlots:50,depotStage:'READY'});
 for(const status of ['OFF_DUTY','FULL'])assert.deepEqual(dispatchUpdateInput(status,{pickup:'5',depot:'READY'}),{});
});
