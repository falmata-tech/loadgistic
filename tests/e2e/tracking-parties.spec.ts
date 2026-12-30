import {auditOpenShipmentTask} from './audit-helpers';
import {createRegisteredTrackingShipment as createProviderShipment,cleanupTrackingOwnerFixtures,openTrackingFixtureLink,trackingFixtureLoopback} from './tracking-session-fixtures';
import {auditDeleteVehicles,auditLogin,auditProvider,auditTrackingOwnerLogin,checked,localAuditService} from './audit-helpers';
import {test,expect} from './browser-test';
import {createProviderVehicle,updateFleetDriverAccess} from '../../src/lib/fleet.js';
import type {BrowserContext,Page} from 'playwright-core';
import type {TrackingActivityView} from '../../src/lib/tracking-sessions/contracts';

async function activity(page:Page,scope:string):Promise<TrackingActivityView['events']>{
 const result=await page.request.get('/api/tracking/activity?'+scope);
 expect(result.status()).toBe(200);
 const reply=await result.json();expect(reply.ok).toBe(true);
 expect(reply.data.nextCursor).toBeNull();
 for(const event of reply.data.events)expect(Object.keys(event).sort()).toEqual(['id','kind','linkId','occurredAt']);
 return reply.data.events;
}

test.use({actionTimeout:15_000,trace:'off',screenshot:'off'});

test('the shipment owner shares a customer link and both shipment parties see actual opens',async({page,browser},info)=>{
 test.setTimeout(180000);
 const baseURL=info.project.use.baseURL;if(!baseURL)throw Error('LOCAL_BROWSER_BASE_URL_REQUIRED');
 const service=localAuditService();let actor:any;let vehicleId='';let shipmentId='';let ownerContext:BrowserContext|undefined;let viewerContext:BrowserContext|undefined;
 try{
  actor=await auditProvider(service,'party-audit');
  vehicleId=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'Toyota',model:'Party test',plate:`TEST-${actor.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
  expect(checked(await service.rpc('set_provider_driving_mode',{actor_user_id:actor.id,requested_drives_truck:true}))).toBe(true);
  await updateFleetDriverAccess(actor,actor.id,{vehicleId,canManageCapacity:true,canManageTracking:true});
  const city=async(name:string)=>checked(await service.from('place_catalog').select('id').eq('normalized_name',name).limit(1).single()).id;
  const ownerEmail=`owner-${actor.suffix}@example.test`,viewerEmail=`viewer-${actor.suffix}@example.test`;
  shipmentId=(await createProviderShipment(actor,{expectedDeliveryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),vehicleId,
   originPlaceRef:await city('addis ababa'),passingPlaceRef:await city('adama'),destinationPlaceRef:await city('dire dawa'),
   cargoSummary:'Synthetic owner sharing verification',customerEmail:ownerEmail,trackingMode:'LOCATION_AND_STATUS'})).id;
  checked(await service.from('provider_shipment_events').insert({shipment_id:shipmentId,status:'CREATED',event_type:'LOCATION',
   location_area:'Synthetic owner-only area',location_lat:9.02,location_lng:38.76,location_precision_km:3,
   location_source:'DEVICE_OBSCURED',created_by:actor.id}));

  // Email invitations stay retired; per-load sharing does not add recipients.
  await auditLogin(page,actor.email);
  const retired=await page.request.post(`/api/provider-shipments/${shipmentId}/recipients`,{headers:{origin:baseURL,accept:'application/json'},form:{action:'ADD',email:viewerEmail}});
  expect(retired.status()).toBe(400);
  expect(checked(await service.from('provider_tracking_recipients').select('id').eq('shipment_id',shipmentId))).toHaveLength(1);
  const browserOptions={baseURL,viewport:page.viewportSize()!,isMobile:Boolean(info.project.use.isMobile),hasTouch:Boolean(info.project.use.hasTouch)};
  ownerContext=await browser.newContext({...browserOptions,extraHTTPHeaders:{'x-forwarded-for':'127.0.0.246'}});
  await ownerContext.grantPermissions(['clipboard-read','clipboard-write']);
  const owner=await ownerContext.newPage(),session=await auditTrackingOwnerLogin(owner,ownerEmail,shipmentId);
  const sessionScope='sessionId='+session.id,shipmentScope='shipmentId='+shipmentId;
  const path='/api/tracking/sessions/'+session.id;
  const ownerActivity=()=>activity(owner,sessionScope),providerActivity=()=>activity(page,shipmentScope);
  expect(new URL(owner.url()).pathname).toBe(`/app/tracking/${session.id}`);
  await expect(owner.getByLabel('Viewer email')).toHaveCount(0);
  await owner.getByRole('button',{name:'Customer links',exact:true}).click();
  const links=owner.getByRole('dialog',{name:'Customer links',exact:true});
  await links.getByLabel('Link expiry',{exact:true}).selectOption('1');
  const issued=owner.waitForResponse((response:any)=>new URL(response.url()).pathname===`/api/tracking/sessions/${session.id}/links`&&response.request().method()==='POST');
  await links.getByRole('button',{name:'Create customer link',exact:true}).click();
  const issuedResponse=await issued;expect(issuedResponse.status()).toBe(201);const link=(await issuedResponse.json()).data.link;
  await expect(links.getByLabel('Tracking link',{exact:true})).toHaveValue(link.url);
  await expect(links.getByLabel('Tracking code',{exact:true})).toHaveValue(link.code);
  expect(link.allowLocation).toBe(false);
  await links.getByRole('button',{name:'Copy link',exact:true}).click();
  await expect(links.getByText('Copied',{exact:true})).toBeVisible();
  await expect.poll(async()=>(await providerActivity()).map(event=>event.kind)).toEqual(expect.arrayContaining(['OWNER_OPENED','LINK_CREATED','LINK_SHARED']));
  await links.getByRole('button',{name:'Close',exact:true}).click();

  await page.goto('/app/provider-shipments/'+shipmentId,{waitUntil:'domcontentloaded'});await auditOpenShipmentTask(page,'Shipment details');
  await expect(page.getByRole('button',{name:'Add partner',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Tracking agreement',exact:true}).click();
  const agreement=page.getByRole('dialog',{name:'Tracking agreement',exact:true});
  await expect(agreement.getByRole('button',{name:'Create customer link',exact:true})).toHaveCount(0);
  await agreement.getByRole('button',{name:'Close',exact:true}).click();
  const providerManager=await page.request.get(path+'?view=manager');
  expect(providerManager.status()).toBe(200);
  const providerView=(await providerManager.json()).data;
  expect(providerView.capabilities).toMatchObject({canIssueLink:false,canRevokeLink:false});
  expect(providerView.links).toEqual([]);
  expect((await page.request.post(path+'/links',{data:{expiresInDays:1,allowLocation:false}})).status()).toBe(403);
  expect((await page.request.delete(path+'/links?linkId='+link.id)).status()).toBe(403);
  await expect.poll(async()=>(await ownerActivity()).map(event=>event.kind)).toContain('DRIVER_OPENED');

  viewerContext=await browser.newContext({...browserOptions,extraHTTPHeaders:{'x-forwarded-for':trackingFixtureLoopback(actor.suffix)}});
  const viewer=await viewerContext.newPage();await viewer.goto(new URL(link.url).pathname);
  await expect(viewer.getByLabel('Email',{exact:true})).toHaveCount(0);
  const wrongCode=link.code==='0000-0000'?'1111-1111':'0000-0000';
  const wrong=await viewerContext.request.post('/api/tracking/access',{data:{linkToken:new URL(link.url).pathname.split('/').at(-1),code:wrongCode}});
  expect(wrong.status()).toBe(401);expect(JSON.stringify(await wrong.json())).not.toContain(shipmentId);
  const guestOpens=async(read:typeof ownerActivity)=>(await read()).filter(event=>event.kind==='GUEST_OPENED'&&event.linkId===link.id).length;
  expect(await guestOpens(ownerActivity)).toBe(0);
  const shared=await openTrackingFixtureLink(viewer,link);
  expect(shared.id).toBe(session.id);expect(shared.tracking.shipmentId).toBe(shipmentId);expect(shared.tracking.location).toBeNull();
  expect(shared.tracking.events.every((event:any)=>!event.hasProof)).toBe(true);
  await expect(viewer.locator('[data-route-stop]')).toHaveCount(3);
  await expect(viewer.locator('.tracking-reported-area,.tracking-reported-center,.tracking-approximate-circle,.tracking-truck-marker')).toHaveCount(0);
  for(const name of['Create customer link','Revoke link','Approve unloading','Open proof','Publish review','Tracking activity'])await expect(viewer.getByRole('button',{name,exact:true})).toHaveCount(0);
  for(const [suffix,body]of[['/approve',{}],['/review',{rating:5,note:'Forbidden guest review',termsAccepted:true}],['/links',{expiresInDays:1,allowLocation:false}],['/sharing',{action:'DETACH_BUSINESS',expectedRevision:0}]]as const){
   const denied=await viewerContext.request.post(`/api/tracking/sessions/${session.id}${suffix}`,{data:body});expect(denied.status()).toBe(401);
  }
  expect((await viewerContext.request.get(`/api/tracking/sessions/${session.id}?view=manager`)).status()).toBe(401);
  expect((await viewerContext.request.get('/api/tracking/activity?'+sessionScope)).status()).toBe(401);
  expect(await guestOpens(ownerActivity)).toBe(1);
  expect(await guestOpens(providerActivity)).toBe(1);
  const guestRefresh=viewer.waitForResponse(response=>new URL(response.url()).pathname===path);
  await viewer.getByRole('button',{name:'Refresh updates',exact:true}).click();
  expect((await guestRefresh).status()).toBe(200);
  expect(await guestOpens(ownerActivity)).toBe(1);
  const closed=viewer.waitForResponse(response=>new URL(response.url()).pathname==='/api/tracking/access'&&response.request().method()==='DELETE');
  await viewer.getByRole('button',{name:'Close Tracking',exact:true}).click();
  expect((await closed).status()).toBe(200);
  await openTrackingFixtureLink(viewer,link);
  expect(await guestOpens(ownerActivity)).toBe(2);
  expect(await guestOpens(providerActivity)).toBe(2);

  const phone={width:320,height:740};
  const sizes=info.project.name==='mobile-chromium'?[phone]:[{width:1440,height:960},phone];
  for(const size of sizes){
   for(const [party,counterpart,role] of [[page,'Opened by load owner','driver'],[owner,'Opened by assigned driver','owner']] as const){
    await party.setViewportSize(size);
    await party.evaluate(()=>window.scrollTo(0,0));
    await auditOpenShipmentTask(party,'Shipment details');
    const launch=party.getByRole('button',{name:'Tracking activity',exact:true});
    await expect(launch).toBeInViewport({ratio:1});
    await launch.click();
    const timeline=party.getByRole('dialog',{name:'Tracking activity',exact:true});
    for(const label of [counterpart,'Customer tracking link created','Customer link sharing started','Opened by an external party'])await expect(timeline.getByText(label,{exact:true}).first()).toBeVisible();
    await expect(timeline.getByRole('button',{name:'Refresh activity',exact:true})).toBeEnabled();
    expect(await party.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await party.screenshot({path:info.outputPath(`${role}-activity-${size.width}.png`),scale:'css',animations:'disabled'});
    await timeline.getByRole('button',{name:'Close',exact:true}).click();
    await party.getByRole('dialog',{name:'Shipment details',exact:true}).getByRole('button',{name:'Close',exact:true}).click();
   }
  }
  expect(checked(await service.from('profiles').select('id').eq('email',viewerEmail))).toHaveLength(0);
  expect(checked(await service.from('access_email_deliveries').select('id').eq('recipient_email',viewerEmail))).toHaveLength(0);
  const removed=owner.waitForResponse((response:any)=>new URL(response.url()).pathname===`/api/tracking/sessions/${session.id}/links`&&response.request().method()==='DELETE');
  await owner.getByRole('button',{name:'Customer links',exact:true}).click();
  await links.getByRole('button',{name:'Revoke link',exact:true}).click();expect((await removed).status()).toBe(200);
  const managerRead=await owner.request.get(`/api/tracking/sessions/${session.id}?view=manager`);expect(managerRead.status()).toBe(200);
  expect((await managerRead.json()).data.links.find((saved:any)=>saved.id===link.id).revokedAt).not.toBeNull();
  const refreshed=viewer.waitForResponse((response:any)=>new URL(response.url()).pathname===`/api/tracking/sessions/${session.id}`);
  await viewer.getByRole('button',{name:'Refresh updates',exact:true}).click();expect((await refreshed).status()).toBe(401);
  const ended=viewer.getByRole('status').filter({hasText:'This tracking view has closed. If the link no longer works, contact the sender.'});
  await expect(ended).toBeVisible();
  await expect(ended.getByRole('button',{name:'Enter code again',exact:true})).toBeVisible();
  await expect(viewer.locator('.tracking-truck-marker')).toHaveCount(0);
  expect((await viewerContext.request.post('/api/tracking/access',{data:{linkToken:new URL(link.url).pathname.split('/').at(-1),code:link.code}})).status()).toBe(401);
  // Expiry boundaries are exercised by the exact-clock grant unit cases and
  // isolated native SQL fixtures; private link tables have no service REST ACL.
  expect(checked(await service.from('provider_tracking_recipients').select('id').eq('shipment_id',shipmentId))).toHaveLength(1);
  await owner.goto('/app/tracking/7eb5781b-bb06-4b29-ba23-92e1a104df13',{waitUntil:'domcontentloaded'});
  await expect(owner.getByRole('heading',{name:'Page not found',exact:true})).toBeVisible();
 }finally{
  await viewerContext?.close();await ownerContext?.close();
  if(shipmentId){checked(await service.from('access_email_deliveries').delete().eq('entity_id',shipmentId));checked(await service.from('audit_logs').delete().eq('entity_id',shipmentId));checked(await service.from('provider_shipments').delete().eq('id',shipmentId));}
  if(vehicleId){checked(await service.from('audit_logs').delete().eq('entity_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
  if(actor){checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await service.auth.admin.deleteUser(actor.id));}
 }
});

// Only newly created local SHIPPER fixtures are removed after shipment/proof cleanup.
test.afterEach(async()=>{await cleanupTrackingOwnerFixtures();});
