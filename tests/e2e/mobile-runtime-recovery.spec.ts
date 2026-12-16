import {createRegisteredTrackingShipment as createProviderShipment} from './tracking-session-fixtures';
import {test,expect} from './browser-test';
import type {Page} from 'playwright-core';
import {localAuditService,checked,auditProvider,auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles} from './audit-helpers';
import {createProviderVehicle} from '../../src/lib/fleet.js';
import {capacityIntroduction} from '../../src/lib/platform-copy.js';

import {issueNativeTrackingLink,openNativeTrackingLink,registerNativeTrackingCleanup,cleanupNativeTrackingFixtures} from './native-tracking-fixtures';
const preview='http://localhost:8084';
// One-load credentials are never retained in automatic traces or failure images.
test.use({trace:'off',screenshot:'off'});
const openPublicUtility=async(page:Page,name:string)=>{
 const more=page.getByRole('tab',{name:'More',exact:true});
 await more.click();await page.getByRole('button',{name,exact:true}).click();
 await expect(more).toHaveAttribute('aria-selected','true');
};

test('mobile Featured recovers from unavailable and malformed responses without losing navigation',async({page}:{page:Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(90000);let failure:'unavailable'|'empty'|'whitespace'|'malformed'|'healthy'='empty';const errors:string[]=[];
 const healthy={date:'2026-10-13',headline:'Daily Featured Transport Providers',introduction:'Featured recovery check.',theme:'Transport Providers',published:true,tiktokUrl:'',tiktokStatus:'NOT_SCHEDULED',start:'08:30',end:'12:00',week:[],programme:[{kind:'TRUCK',slot:1,label:'Featured account',startsAt:'2026-10-13T05:30:00Z',endsAt:'2026-10-13T09:00:00Z',timeLabel:'08:30–12:00'}],trucks:[{slot:1,name:'Recovery transporter',handle:'recovery-transporter',driver:'',driverKind:'Transport Provider',portrait:'',truck:'',configuration:'',image:'',place:'Addis Ababa',available:false,fleetSize:1,isCompany:false}],sponsors:[]};
 page.on('pageerror',error=>errors.push(error.name));
 page.on('console',message=>{if(message.type()==='error'&&/Unexpected text node|Text strings must be rendered/.test(message.text()))errors.push('INVALID_NATIVE_TEXT');});
 await page.route('**/api/mobile/public/featured',route=>route.fulfill({status:failure==='healthy'||failure==='malformed'?200:503,contentType:'application/json',body:failure==='healthy'?JSON.stringify(healthy):failure==='malformed'?'{}':failure==='unavailable'?JSON.stringify({message:'Please try again.'}):JSON.stringify({error:{code:'UNAVAILABLE',message:failure==='empty'?'':' \t\n '}})}));
 await page.goto(preview+'/about');await openPublicUtility(page,'Featured');
 await expect(page.getByRole('heading',{name:'Daily Featured on TikTok LIVE',exact:true})).toBeVisible();
 await expect(page.getByRole('alert')).toHaveText('Please try again.');
 await expect(page.getByRole('button',{name:'Try again',exact:true})).toBeVisible();
 const retry=async()=>{const response=page.waitForResponse(result=>result.url().endsWith('/api/mobile/public/featured'),{timeout:15000});await page.getByRole('button',{name:'Try again',exact:true}).click();await response;};
 failure='whitespace';await retry();
 await expect(page.getByRole('alert')).toHaveText('Please try again.');
 failure='unavailable';await retry();
 await expect(page.getByRole('alert')).toHaveText('Please try again.');
 failure='malformed';await retry();
 await expect(page.getByText('Featured is unavailable right now. Please try again.',{exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('featured-recoverable-error.png')});
 failure='healthy';await retry();
 await expect(page.getByRole('button',{name:'View schedule',exact:true})).toBeVisible({timeout:30000});
 await page.getByRole('button',{name:'View schedule',exact:true}).click();
 await expect(page.getByRole('button',{name:'Hide schedule',exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('featured-restored.png')});
 await openPublicUtility(page,'Track a shipment');await expect(page.getByRole('button',{name:'Sign in to view your shipments'})).toBeVisible();await expect(page.getByLabel('Tracking ID',{exact:true})).toBeVisible();await expect(page.getByLabel('Tracking code',{exact:true})).toBeVisible();await expect(page.getByLabel('Your email',{exact:true})).toHaveCount(0);
 await page.getByRole('tab',{name:'For Logistics Providers',exact:true}).click();await expect(page.getByRole('tab',{name:'Discover Transporters',exact:true})).toBeVisible();
 expect(errors).toEqual([]);
});

for(const [name,message] of [['empty',''],['whitespace',' \t\n ']]){
 test(`mobile Featured retains a populated programme after a refresh error with ${name} text and retries safely`,async({page}:{page:Page},info:{outputPath:(name:string)=>string})=>{
  let state:'loaded'|'failed'|'recovered'='loaded';const errors:string[]=[];
  const feature={date:'2026-10-13',headline:'Featured recovery check',introduction:'Synthetic public programme for request recovery.',theme:'Transport Providers',published:true,tiktokUrl:'',tiktokStatus:'NOT_SCHEDULED',start:'08:30',end:'12:00',week:[],programme:[{kind:'TRUCK',slot:1,label:'Featured account',startsAt:'2026-10-13T05:30:00Z',endsAt:'2026-10-13T09:00:00Z',timeLabel:'08:30–12:00'}],trucks:[{slot:1,name:'Recovery transporter',handle:'recovery-transporter',driver:'',driverKind:'Transport Provider',portrait:'',truck:'',configuration:'',image:'',place:'Addis Ababa',available:false,fleetSize:1,isCompany:false}],sponsors:[]};
  page.on('pageerror',error=>errors.push(error.name));
  page.on('console',entry=>{if(entry.type()==='error'&&/Unexpected text node|Text strings must be rendered/.test(entry.text()))errors.push('INVALID_NATIVE_TEXT');});
  await page.route('**/api/mobile/public/featured',route=>route.fulfill({status:state==='failed'?503:200,contentType:'application/json',body:JSON.stringify(state==='failed'?{error:{code:'UNAVAILABLE',message}}:{...feature,trucks:feature.trucks.map(truck=>({...truck,name:state==='recovered'?'Updated recovery transporter':truck.name}))})}));
  await page.goto(preview+'/featured');
  await expect(page.getByText('Recovery transporter',{exact:true})).toBeVisible();
  const refresh=()=>page.evaluate(()=>{for(const value of ['hidden','visible']){Object.defineProperty(document,'visibilityState',{configurable:true,value});document.dispatchEvent(new Event('visibilitychange'));}});
  state='failed';await refresh();
  await expect(page.getByRole('alert')).toHaveText('Please try again.');
  await expect(page.getByText('Recovery transporter',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'View schedule',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Try again',exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath(`featured-${name}-refresh-error.png`)});
  state='recovered';await page.getByRole('button',{name:'Try again',exact:true}).click();
  await expect(page.getByText('Updated recovery transporter',{exact:true})).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Try again',exact:true})).toHaveCount(0);
  await page.screenshot({path:info.outputPath(`featured-${name}-refresh-restored.png`)});
  state='failed';await refresh();
  await expect(page.getByRole('alert')).toHaveText('Please try again.');
  await openPublicUtility(page,'Track a shipment');await expect(page.getByRole('button',{name:'Sign in to view your shipments'})).toBeVisible();await expect(page.getByLabel('Tracking ID',{exact:true})).toBeVisible();await expect(page.getByLabel('Tracking code',{exact:true})).toBeVisible();await expect(page.getByLabel('Your email',{exact:true})).toHaveCount(0);
  await page.getByRole('tab',{name:'For Logistics Providers',exact:true}).click();await expect(page.getByRole('tab',{name:'Discover Transporters',exact:true})).toBeVisible();
  expect(errors).toEqual([]);
 });
}

test('mobile link and code open one load, survive recoverable reads and clear on reload or close',async({page}:{page:Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(120000);const service=localAuditService(),actor=await auditProvider(service,'native-track-crash');
 const email=`native-track-${actor.suffix}@example.test`,errors:string[]=[];let vehicle='',shipment='';
 registerNativeTrackingCleanup(async()=>{
  checked(await service.from('access_email_deliveries').delete().eq('recipient_email',email));
  if(shipment){checked(await service.from('access_email_deliveries').delete().eq('entity_id',shipment));checked(await service.from('audit_logs').delete().eq('entity_id',shipment));checked(await service.from('provider_shipments').delete().eq('id',shipment));}
  if(vehicle){checked(await service.from('audit_logs').delete().eq('entity_id',vehicle));checked(await auditDeleteVehicles(service,'id',vehicle));}
  checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await service.auth.admin.deleteUser(actor.id));
 });
 page.on('pageerror',error=>errors.push(error.name));
 page.on('console',message=>{if(message.type()==='error'&&/Unexpected text node|Text strings must be rendered/.test(message.text()))errors.push('INVALID_NATIVE_TEXT');});
 {
  const origin=checked(await service.from('place_catalog').select('id').eq('normalized_name','addis ababa').limit(1).single());
  const destination=checked(await service.from('place_catalog').select('id').eq('normalized_name','adama').limit(1).single());
  vehicle=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'Demo',model:'Tracking test',plate:`NTRK-${actor.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
  await auditAssignAndPublishSelfDrivenVehicle(service,actor,vehicle);
  shipment=(await createProviderShipment(actor,{expectedDeliveryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),vehicleId:vehicle,originPlaceRef:origin.id,destinationPlaceRef:destination.id,passingPlaceRef:checked(await service.from('place_catalog').select('id').eq('normalized_name','dire dawa').limit(1).single()).id,cargoSummary:'Synthetic shipment runtime check',customerEmail:email,trackingMode:'STATUS_ONLY'})).id;
  const access=await issueNativeTrackingLink(page,email,shipment);
  await openNativeTrackingLink(page,access.link);
  const progress=page.getByRole('button',{name:/^(Open|Close) shipment progress$/});await expect(progress).toBeVisible({timeout:30000});if(await progress.getAttribute('aria-label')==='Open shipment progress')await progress.click();
  await expect(page.getByText('Synthetic shipment runtime check',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Close shipment progress',exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Tracking code',{exact:true})).toBeVisible();
  await expect(page.getByText('Synthetic shipment runtime check',{exact:true})).toHaveCount(0);
  await expect(page.locator('[data-marker-id="tracking-reported-truck"]')).toHaveCount(0);
  // Native grants are memory-only: a reload requires the same separate code,
  // rather than silently restoring an old email or stored visitor token.
  await openNativeTrackingLink(page,access.link);
  {const progress=page.getByRole('button',{name:/^(Open|Close) shipment progress$/});await expect(progress).toBeVisible({timeout:30000});if(await progress.getAttribute('aria-label')==='Open shipment progress')await progress.click();}
  await page.screenshot({path:info.outputPath('tracking-link-code-updates.png')});
  const detail=`**/api/tracking/sessions/${access.sessionId}`;
  await page.route(detail,route=>route.fulfill({status:200,contentType:'application/json',body:'{}'}));
  await page.getByRole('button',{name:'Refresh updates',exact:true}).click();
  await expect(page.getByText('Could not refresh Tracking. Please try again.',{exact:true}).first()).toBeVisible();
  await expect(page.getByText('Synthetic shipment runtime check',{exact:true})).toHaveCount(0);
  await page.unroute(detail);await page.getByRole('button',{name:'Refresh updates',exact:true}).click();
  {const progress=page.getByRole('button',{name:/^(Open|Close) shipment progress$/});await expect(progress).toBeVisible({timeout:30000});if(await progress.getAttribute('aria-label')==='Open shipment progress')await progress.click();}
  await expect(page.getByText('Synthetic shipment runtime check',{exact:true})).toBeVisible();
  const canvas=await page.getByTestId('tracking-native-map-workspace').locator('canvas').elementHandle();expect(canvas).not.toBeNull();
  await page.route(detail,route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'UNAVAILABLE',message:'Please try again.'}})}));
  await page.getByRole('button',{name:'Refresh updates',exact:true}).click();
  await expect(page.getByText('Could not refresh Tracking. Please try again.',{exact:true}).first()).toBeVisible();
  await expect(page.getByText('Synthetic shipment runtime check',{exact:true})).toBeVisible();expect(await canvas!.evaluate(element=>element.isConnected)).toBe(true);
  await page.unroute(detail);await page.getByRole('button',{name:'Refresh updates',exact:true}).click();
  await expect(page.getByText('Synthetic shipment runtime check',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Close Tracking',exact:true}).click();
  await expect(page.getByLabel('Tracking ID',{exact:true})).toBeVisible();await expect(page.getByLabel('Tracking code',{exact:true})).toHaveValue('');
  await expect(page.getByText('Synthetic shipment runtime check',{exact:true})).toHaveCount(0);
  await openPublicUtility(page,'Featured');
  await expect(page.getByRole('button',{name:'View schedule',exact:true}).or(page.getByRole('heading',{name:'No Transport Providers are scheduled today.',exact:true}))).toBeVisible();
  await expect(page.getByText('Synthetic shipment runtime check',{exact:true})).toHaveCount(0);
  expect(errors).toEqual([]);
 }
});

test('mobile private preview shows examples, sign-in and account creation alongside the public directory',async({page}:{page:Page})=>{
 await page.goto(preview+'/?view=private');
 await expect(page).toHaveURL(/view=private/);await expect(page.getByRole('tab',{name:'Dispatch Vehicles',exact:true})).toHaveAttribute('aria-selected','true');
 await expect(page.getByRole('heading',{name:capacityIntroduction.privatePreviewTitle,exact:true})).toBeVisible();
 await expect(page.getByText(capacityIntroduction.privatePreviewDescription,{exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Build your own network',exact:true})).toHaveCount(0);
 await expect(page.getByTestId('capacity-map-workspace').locator('[data-marker-id]').first()).toBeVisible({timeout:30000});
 await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/account\?from=capacity/);await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Sign up',exact:true})).toHaveAttribute('href','/signup?from=capacity&setup=business');
 await page.getByRole('tab',{name:'For Logistics Providers',exact:true}).click();
 await expect(page).toHaveURL(/localhost:8084\/$/);
 await expect(page.getByRole('tab',{name:'Discover Transporters',exact:true})).toHaveAttribute('aria-selected','true');
 await expect(page.getByRole('link',{name:'Build your own network',exact:true})).toHaveCount(0);
 await expect(page.getByTestId('directory-map-workspace')).toBeVisible();
});

test.afterEach(async({page})=>{await cleanupNativeTrackingFixtures(page);});
