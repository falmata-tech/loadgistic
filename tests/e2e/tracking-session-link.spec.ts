import {randomUUID} from 'node:crypto';
import {localDatabase,cleanupBroker} from './tracking-local-database';
import {test,expect} from './browser-test';
import type {Response as PlaywrightResponse} from 'playwright-core';
import {auditDeleteVehicles,auditLogin,auditOpenTrackingProgress,auditProvider,checked,localAuditService} from './audit-helpers';
import {connectTrackingVehicle,registeredTrackingOwner,cleanupTrackingOwnerFixtures,issueTrackingFixtureLink,openTrackingFixtureLink,trackingFixtureLoopback} from './tracking-session-fixtures';
import {approveLocalBusinessDocuments} from './business-verification-helper';
import {chooseDate} from './date-picker-helper';
import {createProviderVehicle,updateFleetDriverAccess} from '../../src/lib/fleet.js';
import {getProviderTrackingWorkspace} from '../../src/lib/provider-tracking.js';
import {TRACKING_SESSION_REFRESH_INTERVAL_MS} from '../../src/lib/tracking-refresh-policy.js';
import {customerLinkGuide} from '../../src/lib/tracking-sessions/customer-links';

test.use({actionTimeout:15_000,trace:'off',screenshot:'off'});

const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
let cleanupOwned:(()=>Promise<void>)|undefined;

test('broker creates a pending load and shares link/code before a provider connects the agreed vehicle',async({page,browser},info)=>{
 test.setTimeout(220_000);
 const service=localAuditService(),nonce=randomUUID().slice(0,8),handle=`tracking-link-${nonce}`;
 let ownerId='',workspaceId='',sessionId='',shipmentId='',vehicleId='',provider:any,guestContext:any,providerContext:any;
 const began=Date.now();let lastStage='LOCAL_TARGET';
 const mark=(stage:
  'LOCAL_TARGET'|'OWNER_SETUP'|'PROVIDER_SETUP'|'BROKER_SIGN_IN'|'BROKER_FORM'|'BROKER_CREATE'|'BROKER_ISSUE_LINK'|'BROKER_SEARCH_TRUCK'
  |'GUEST_PENDING_OPEN'|'PROVIDER_SIGN_IN'|'PROVIDER_OPEN_LINK'|'PROVIDER_CONNECT'|'GUEST_CONNECTED_REFRESH'|'GUEST_RELOAD'
  |'PROVIDER_STATUS'|'VIEWER_STATUS'|'TRANSPORTER_END_CUSTOMER_ACCESS'|'WORKFLOW_COMPLETE'|'CLEANUP_CONTEXTS'|'CLEANUP_DATABASE'|'CLEANUP_AUTH'|'CLEANUP_COMPLETE'
 )=>{lastStage=stage;console.log('CI_TRACKING_LINK_STAGE '+JSON.stringify({stage,elapsedMs:Date.now()-began}));};
 // One afterEach owns the whole cleanup chain. A timed-out body cannot race a
 // second owner-delete hook ahead of its still-running workspace cleanup.
 cleanupOwned=async()=>{
  mark('CLEANUP_CONTEXTS');await Promise.allSettled([guestContext?.close(),providerContext?.close()]);
  mark('CLEANUP_DATABASE');if(workspaceId)cleanupBroker(workspaceId,ownerId,handle,sessionId,provider?.id||'',vehicleId);
  if(vehicleId){checked(await service.from('audit_logs').delete().eq('entity_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
  mark('CLEANUP_AUTH');if(provider){checked(await service.from('audit_logs').delete().eq('actor_user_id',provider.id));checked(await service.auth.admin.deleteUser(provider.id));}
  await cleanupTrackingOwnerFixtures();mark('CLEANUP_COMPLETE');
 };
 try{
  mark('LOCAL_TARGET');localDatabase();
  // Development compiles these route modules on their first request. Warm
  // them with credential-free reads before testing the bounded write UI.
  const emptyId='00000000-0000-4000-8000-000000000000';
  await page.request.get(`/api/tracking/sessions/${emptyId}`,{timeout:45000});
  await page.request.get(`/api/tracking/sessions/${emptyId}/links`,{timeout:45000});
  await page.request.get('/api/tracking/requests',{timeout:45000});
  mark('OWNER_SETUP');
  const owner=await registeredTrackingOwner(service,`tracking-link-${nonce}@example.test`);ownerId=owner.id;
  workspaceId=checked(await service.rpc('business_workspace_create',{actor_user_id:ownerId,command:{name:`Tracking link ${nonce}`,handle,kind:'BROKER'}})).id;
  // The business must be verified for Dispatch and customer links.
  checked(await service.from('profiles').update({first_name:'Tracking test owner'}).eq('id',ownerId));
  await approveLocalBusinessDocuments(service,ownerId,workspaceId);
  mark('PROVIDER_SETUP');provider=await auditProvider(service,'tracking-link',{managedExample:true});
  const vehicle=await createProviderVehicle(provider,{useBasis:'OWNED',make:'Toyota',model:'Link journey',plate:`LINK-${nonce}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false});vehicleId=vehicle.id;
  expect(vehicle).toMatchObject({active:true,publication_status:'DRAFT'});
  checked(await service.from('company_pages').update({published:true}).eq('provider_profile_id',provider.provider_profile_id));
  checked(await service.rpc('set_provider_driving_mode',{actor_user_id:provider.id,requested_drives_truck:true}));
  await updateFleetDriverAccess(provider,provider.id,{vehicleId,canManageCapacity:true,canManageTracking:true});
  expect(checked(await service.rpc('capacity_active_driver_id',{target_vehicle_id:vehicleId}))).toBe(provider.id);
  // The installed workspace/create guards require active authorized vehicles
  // and the current driver, independently of public Capacity Go Live.
  expect((await getProviderTrackingWorkspace(provider)).vehicles.map((item:{id:string})=>item.id)).toEqual([vehicleId]);
  checked(await service.rpc('set_provider_vehicle_publication',{actor_user_id:provider.id,target_vehicle_id:vehicleId,requested_state:'LIVE'}));
  await connectTrackingVehicle(service,ownerId,provider,vehicleId);
  const truckNumber=checked(await service.from('vehicles').select('platform_number').eq('id',vehicleId).single()).platform_number;
  mark('BROKER_SIGN_IN');await auditLogin(page,owner.email,'/app/business/tracking');
  if(info.project.use.isMobile){
   await page.getByRole('button',{name:'More',exact:true}).click();
   const menu=page.getByRole('dialog',{name:'More navigation'});
   await expect(menu.getByRole('link',{name:'Get it on Google Play',exact:true})).toHaveAttribute('href','/install?view=android-testing');
   await expect(menu.getByRole('link',{name:'Install to desktop',exact:true})).toHaveCount(0);
   await menu.getByRole('button',{name:'Close menu',exact:true}).click();
  }
  mark('BROKER_FORM');await page.getByRole('button',{name:'Create Tracking session',exact:true}).click();
  for(const [label,query,option]of[['Pickup city','Addis',/Addis Ababa, Ethiopia/i],['Delivery city','Dire',/Dire Dawa, Ethiopia/i]]as const){
   await page.getByRole('combobox',{name:label,exact:true}).fill(query);
   await page.getByRole('option',{name:option}).first().click();
  }
  const instructions='Meet at the north loading dock '+nonce;
  await page.getByRole('button',{name:'Stop details · Pickup city',exact:true}).click();
  const pickupStop=page.getByRole('dialog',{name:'Pickup city',exact:true});
  await pickupStop.getByLabel('Driver instructions (optional)').fill(instructions);
  await pickupStop.getByRole('button',{name:'Use this stop',exact:true}).click();
  const jobReference=`BROKER-${nonce}`;
  await page.getByLabel('Your shipment reference (optional)',{exact:true}).fill(jobReference);
  await page.getByLabel('Cargo',{exact:true}).fill(`Synthetic broker load ${nonce}`);
  await chooseDate(page,'Expected delivery',new Date(Date.now()+2*86400000).toISOString().slice(0,10));
  mark('BROKER_CREATE');const created=page.waitForResponse((response:PlaywrightResponse)=>new URL(response.url()).pathname==='/api/tracking/sessions'&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Create Tracking session',exact:true}).click();
  const createdResponse=await created;expect(createdResponse.status()).toBe(201);const pending=(await createdResponse.json()).data;sessionId=pending.id;
  expect(pending.state).toBe('PENDING_PROVIDER');expect(pending.shipmentId).toBeNull();expect(pending.tracking).toBeNull();expect(pending.route).toHaveLength(2);expect(pending.brokerReference).toBe(jobReference);
  await expect(page.getByText('Not assigned to a vehicle',{exact:true})).toBeVisible({timeout:25000});
  const searchReference=page.getByRole('searchbox',{name:'Search by your shipment reference'});
  const backToSessions=page.getByRole('button',{name:'Back',exact:true});
  await expect(searchReference).toHaveCount(0);
  await backToSessions.click();
  await searchReference.fill(jobReference);
  const found=page.waitForResponse((r:PlaywrightResponse)=>new URL(r.url()).pathname==='/api/tracking/sessions/search');
  await searchReference.press('Enter');
  const results=await found;
  expect(results.status()).toBe(200);
  const trackingResult=page.getByRole('button',{name:new RegExp(jobReference)});
  await expect(page.getByTestId('tracking-list-view').locator('[data-tracking-session]')).toHaveCount(1);
  await expect(trackingResult).toHaveAttribute('data-tracking-session',sessionId);
  await trackingResult.click();
  await expect(backToSessions).toBeFocused();
  await expect(backToSessions).toBeInViewport();
  await expect(trackingResult).toHaveCount(0);
  await backToSessions.click();
  await expect(trackingResult).toBeFocused();
  await expect(searchReference).toHaveValue(jobReference);
  const sessionPath=`/api/tracking/sessions/${sessionId}`;
  const reopened=page.waitForResponse((response:PlaywrightResponse)=>{
   const url=new URL(response.url());
   return response.request().method()==='GET'&&url.pathname===sessionPath&&
    url.searchParams.get('view')==='manager'&&url.searchParams.get('workspaceId')===workspaceId;
  });
  await trackingResult.click();
  expect((await reopened).status()).toBe(200);
  const requestHeading=page.getByRole('heading',{name:'Request a vehicle',exact:true});
  const refreshTracking=page.getByRole('button',{name:'Refresh Tracking',exact:true});
  await expect(requestHeading).toHaveCount(1);
  await expect(requestHeading).toBeVisible();
  const wrongTeam=randomUUID();
  const staleView=await page.request.get(`${sessionPath}?view=manager&workspaceId=${wrongTeam}`);
  expect(staleView.status()).toBe(404);
  expect((await staleView.json()).data).toBeUndefined();
  const staleIssue=await page.request.post(`${sessionPath}/links`,{
   data:{workspaceId:wrongTeam,expiresInDays:1,allowLocation:false}
  });
  expect(staleIssue.status()).toBe(409);
  const unchanged=await page.request.get(`${sessionPath}?view=manager&workspaceId=${workspaceId}`);
  expect((await unchanged.json()).data).toMatchObject({workspaceId,id:sessionId,revision:pending.revision,links:[]});
  await page.screenshot({path:info.outputPath('team-tracking-before-issue.png'),scale:'css'});
  for(let attempt=0;attempt<2;attempt++){
   const [response]=await Promise.all([
    page.waitForResponse(reply=>{
     const url=new URL(reply.url());
     return url.pathname===`/api/tracking/sessions/${sessionId}`&&url.searchParams.get('view')==='manager';
    }),
    refreshTracking.click()
   ]);
   expect(response.status()).toBe(200);
   await expect(refreshTracking).toBeEnabled();
   await expect(requestHeading).toHaveCount(1);
  }
  mark('BROKER_ISSUE_LINK');await page.getByRole('button',{name:'Customer links',exact:true}).click();
  const links=page.getByRole('dialog',{name:'Customer links',exact:true});
  const issued=page.waitForResponse((response:PlaywrightResponse)=>new URL(response.url()).pathname===`/api/tracking/sessions/${sessionId}/links`&&response.request().method()==='POST',{timeout:25000});
  await links.getByRole('checkbox',{name:'Include approximate location if the transporter shares it.',exact:true}).check();
  await links.getByRole('button',{name:'Create customer link',exact:true}).click();const issuedResponse=await issued;expect(issuedResponse.status()).toBe(201);const link=(await issuedResponse.json()).data.link;
  await expect(links.getByLabel('Tracking link',{exact:true})).toHaveValue(link.url);await expect(links.getByLabel('Tracking code',{exact:true})).toHaveValue(link.code);
  await expect(links.getByRole('button',{name:'Copy tracking ID',exact:true})).toHaveCount(0);
  // Issuing the link is followed by its authoritative saved-state read.
  // Escape is intentionally guarded until that read has settled.
  await expect(links.getByRole('button',{name:'Close',exact:true})).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(links).toHaveCount(0);
  await expect(requestHeading).toHaveCount(1);
  const picker=requestHeading.locator('..');
  const query=picker.getByLabel('Vehicle number, driver or transporter',{exact:true});
  await expect(query).toBeEnabled();
  await query.fill(truckNumber);
  mark('BROKER_SEARCH_TRUCK');
  const requestVehicle=async()=>{
   // Every retry starts a new lookup. Wait for this vehicle before timing the
   // separate selection write so a slow search cannot consume its response window.
   const lookup=page.waitForResponse((response:PlaywrightResponse)=>{
    const request=response.request();
    return new URL(response.url()).pathname==='/api/tracking/requests'&&request.method()==='POST'
     &&request.postDataJSON()?.action==='SEARCH'&&request.postDataJSON()?.query===truckNumber;
   });
   await picker.getByRole('button',{name:'Search',exact:true}).click();
   expect((await lookup).status()).toBe(200);
   const selectVehicle=picker.getByRole('button',{name:/^Request tracking/});
   await expect(selectVehicle).toBeEnabled();
   const submitted=page.waitForResponse((response:PlaywrightResponse)=>new URL(response.url()).pathname==='/api/tracking/requests'
    &&response.request().method()==='POST'&&response.request().postDataJSON()?.action==='SELECT');
   await selectVehicle.click();
   const response=await submitted;expect(response.status()).toBe(200);
   expect((await response.json()).data).toMatchObject({status:'REQUESTED'});
   await expect(page.getByText('Request sent',{exact:true})).toBeVisible();
   await expect(picker.getByText(/Requested vehicle/)).toContainText(truckNumber,{timeout:15000});
  };
  await requestVehicle();
  const options={baseURL:info.project.use.baseURL,viewport:page.viewportSize()!,isMobile:Boolean(info.project.use.isMobile),hasTouch:Boolean(info.project.use.hasTouch)};
  mark('GUEST_PENDING_OPEN');guestContext=await browser.newContext(options);const guest=await guestContext.newPage();
  await guest.clock.install();
  const shared=await openTrackingFixtureLink(guest,link);
  expect(JSON.stringify(shared)).not.toContain(instructions);
  expect(shared.id).toBe(sessionId);expect(shared.state).toBe('PENDING_PROVIDER');expect(shared.brokerReference).toBeUndefined();expect(shared.tracking).toBeNull();await expect(guest.locator('.tracking-truck-marker')).toHaveCount(0);
  mark('PROVIDER_SIGN_IN');providerContext=await browser.newContext({...options,geolocation:{latitude:9.031234,longitude:38.741234,accuracy:3}});
  await providerContext.grantPermissions(['geolocation'],{origin:new URL(info.project.use.baseURL!).origin});
  const driver=await providerContext.newPage();
  const inbox=driver.waitForResponse((r:PlaywrightResponse)=>new URL(r.url()).pathname==='/api/tracking/requests'&&r.request().postDataJSON()?.action==='INBOX',{timeout:45000});
  await auditLogin(driver,provider.email,'/app/provider-shipments');
  mark('PROVIDER_OPEN_LINK');
  expect((await inbox).status()).toBe(200);
  const requestRow=driver.locator('article').filter({hasText:pending.reference});
  await expect(requestRow).toContainText(truckNumber);
  const declined=driver.waitForResponse((r:PlaywrightResponse)=>new URL(r.url()).pathname==='/api/tracking/requests'&&r.request().postDataJSON()?.action==='DECLINE');
  await requestRow.getByRole('button',{name:'Decline tracking request',exact:true}).click();
  expect((await declined).status()).toBe(200);
  await expect(requestRow).toHaveCount(0);
  await page.bringToFront();
  await picker.getByRole('button',{name:'Refresh requests',exact:true}).click();
  await expect(picker.getByText('The transporter declined the request.',{exact:true})).toBeVisible({timeout:15000});
  await requestVehicle();
  await picker.getByRole('button',{name:'Withdraw tracking request',exact:true}).click();
  await expect(picker.getByText('The tracking request was withdrawn.',{exact:true})).toBeVisible({timeout:15000});
  await requestVehicle();
  await driver.bringToFront();
  const requestRefresh=driver.waitForResponse((response:PlaywrightResponse)=>new URL(response.url()).pathname==='/api/tracking/requests'
   &&response.request().method()==='POST'&&response.request().postDataJSON()?.action==='INBOX');
  await driver.getByRole('button',{name:'Refresh requests',exact:true}).click();
  const refreshedRequests=await requestRefresh;expect(refreshedRequests.status()).toBe(200);
  expect((await refreshedRequests.json()).data).toEqual(expect.arrayContaining([expect.objectContaining({id:sessionId})]));
  await expect(requestRow).toContainText(truckNumber,{timeout:15000});
  await expect(driver.getByLabel('Tracking code',{exact:true})).toHaveCount(0);
  await requestRow.getByRole('checkbox',{name:'Status and approximate location'}).check();
  mark('PROVIDER_CONNECT');
  const accepted=driver.waitForResponse((r:PlaywrightResponse)=>new URL(r.url()).pathname==='/api/tracking/requests'&&r.request().postDataJSON()?.action==='ACCEPT');
  await requestRow.getByRole('button',{name:'Accept tracking request'}).click();
  const reply=await accepted;expect(reply.status()).toBe(200);shipmentId=(await reply.json()).data.shipmentId;
  expect(shipmentId).toMatch(uuid);
  const driverSession=await driver.request.get(`${sessionPath}?view=manager`);
  expect(driverSession.status()).toBe(200);
  expect((await driverSession.json()).data).toMatchObject({id:sessionId,shipmentId,capabilities:{canIssueLink:false}});
  expect(checked(await service.from('provider_shipments').select('assigned_vehicle_id,assigned_driver_user_id').eq('id',shipmentId).single())).toMatchObject({assigned_vehicle_id:vehicleId,assigned_driver_user_id:provider.id});
  mark('GUEST_CONNECTED_REFRESH');await guest.bringToFront();const refresh=guest.waitForResponse((response:PlaywrightResponse)=>new URL(response.url()).pathname===`/api/tracking/sessions/${sessionId}`);
  await guest.getByRole('button',{name:'Refresh updates',exact:true}).click();expect((await refresh).status()).toBe(200);
  expect(await (await refresh).text()).not.toContain(instructions);
  const locked=await guest.request.get('/api/tracking/stops?shipmentId='+shipmentId);
  expect([401,403]).toContain(locked.status());
  await expect(guest.getByText('Waiting for the transporter to connect.',{exact:true})).toHaveCount(0);
  await expect(guest.getByRole('button',{name:'Shipment progress',exact:true})).toBeVisible();
  await expect(guest.getByRole('dialog',{name:'Status timeline',exact:true})).toHaveCount(0);
  await guest.screenshot({path:info.outputPath('customer-tracking-open.png'),scale:'css'});
  await expect(guest.getByRole('button',{name:'Approve unloading',exact:true})).toHaveCount(0);await expect(guest.getByRole('button',{name:'Open proof',exact:true})).toHaveCount(0);
  mark('GUEST_RELOAD');await guest.reload();await expect(guest.getByRole('button',{name:'Close Tracking',exact:true})).toBeVisible();
  await driver.bringToFront();
  const openTracking=driver.getByRole('link',{name:'Open Tracking',exact:true});
  await expect(openTracking).toHaveAttribute('href',`/app/provider-shipments/${shipmentId}`);
  await openTracking.click({timeout:25000});
  const openedShipment=checked(await service.from('provider_shipments').select('code,cargo_summary').eq('id',shipmentId).single());
  await expect(driver.getByRole('heading',{name:openedShipment.code,exact:true})).toBeVisible({timeout:30000});
  await expect(driver.locator('.page-header')).toContainText(`Synthetic broker load ${nonce}`);
  await expect(driver.getByRole('button',{name:'Add partner',exact:true})).toHaveCount(0);
  await driver.getByRole('button',{name:'Shipment details',exact:true}).click();
  const privateStops=driver.getByRole('dialog',{name:'Shipment details',exact:true});
  await expect(privateStops.getByText(instructions,{exact:true})).toBeVisible();
  await driver.screenshot({path:info.outputPath('driver-private-stops.png'),scale:'css'});
  await driver.keyboard.press('Escape');
  await expect(privateStops).toBeHidden();
  mark('PROVIDER_STATUS');
  await auditOpenTrackingProgress(driver);
  await expect(driver.locator('.tracking-control-panel')).toBeVisible();
  await driver.locator('input[name=nextStatus][value=TO_PICKUP]').check();
  const statusPost=driver.waitForResponse((r:PlaywrightResponse)=>r.request().method()==='POST'&&new URL(r.url()).pathname===`/api/provider-shipments/${shipmentId}/status`,{timeout:45000});
  await driver.getByRole('button',{name:'Save Going to pickup',exact:true}).click();
  const saved=await statusPost;
  expect(saved.status()).toBe(303);
  const destination=new URL(saved.headers().location,driver.url());
  expect(destination.pathname).toBe(`/app/provider-shipments/${shipmentId}`);
  expect(destination.searchParams.has('success')).toBe(true);
  await driver.waitForURL(destination.href,{waitUntil:'domcontentloaded'});
  await expect(driver.locator('.alert.success')).toBeVisible({timeout:20000});
  expect(checked(await service.from('provider_shipments').select('operational_status').eq('id',shipmentId).single()).operational_status).toBe('TO_PICKUP');
  mark('VIEWER_STATUS');
  const isSessionRefresh=(response:PlaywrightResponse)=>response.request().method()==='GET'&&new URL(response.url()).pathname===`/api/tracking/sessions/${sessionId}`;
  const guestStatus=guest.waitForResponse(isSessionRefresh);
  await guest.bringToFront();await guest.clock.fastForward(TRACKING_SESSION_REFRESH_INTERVAL_MS);
  const viewerUpdate=await guestStatus;expect(viewerUpdate.status()).toBe(200);
  expect((await viewerUpdate.json()).data.tracking).toMatchObject({status:'TO_PICKUP',events:expect.arrayContaining([expect.objectContaining({status:'TO_PICKUP'})])});
  const guestTimelineButton=guest.getByRole('button',{name:'Status timeline',exact:true});
  await guestTimelineButton.click();
  const guestTimeline=guest.getByRole('dialog',{name:'Status timeline',exact:true});
  await expect(guestTimeline.locator('strong').filter({hasText:/^Going to pickup$/})).toBeVisible({timeout:15000});
  await guest.keyboard.press('Escape');
  await expect(guestTimeline).toHaveCount(0);
  await expect(guestTimelineButton).toBeFocused();
  await page.bringToFront();
  const details=page.locator('section[aria-busy]').filter({has:page.getByRole('heading',{name:pending.reference,exact:true})});
  const map=details.getByTestId('tracking-map-workspace');
  await expect(map.locator('.tracking-map-stage')).toHaveCSS('position','relative');
  const brokerStatus=page.waitForResponse(isSessionRefresh);
  await details.getByRole('button',{name:'Refresh Tracking',exact:true}).click();
  const brokerUpdate=await brokerStatus;expect(brokerUpdate.status()).toBe(200);
  expect((await brokerUpdate.json()).data.tracking).toMatchObject({status:'TO_PICKUP',events:expect.arrayContaining([expect.objectContaining({status:'TO_PICKUP'})])});
  await details.getByRole('button',{name:'Shipment progress',exact:true}).click();
  const brokerTimeline=page.getByRole('dialog',{name:'Shipment progress',exact:true});
  await expect(brokerTimeline.locator('strong').filter({hasText:/^Going to pickup$/})).toBeVisible({timeout:15000});
  await expect(brokerTimeline.getByRole('button',{name:'Close',exact:true})).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(brokerTimeline).toHaveCount(0);
  await map.screenshot({path:info.outputPath('broker-connected-map.png')});
  await backToSessions.click();
  await expect(trackingResult.locator('.status')).toHaveText('Going to pickup');
  mark('TRANSPORTER_END_CUSTOMER_ACCESS');
  await driver.bringToFront();
  await driver.getByRole('button',{name:'Shipment details',exact:true}).click();
  const shipmentDetails=driver.getByRole('dialog',{name:'Shipment details',exact:true});
  const endAction=shipmentDetails.getByRole('button',{name:'End customer access',exact:true});
  await endAction.click();
  const confirmation=driver.getByRole('dialog',{name:'End customer access?',exact:true});
  await confirmation.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(endAction).toBeFocused();
  await endAction.click();
  const endResult=driver.waitForResponse((r:PlaywrightResponse)=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/tracking/customer-access');
  await confirmation.getByRole('button',{name:'End customer access',exact:true}).click();
  expect((await endResult).status()).toBe(200);
  await expect(shipmentDetails.getByText('Customer access ended',{exact:true})).toBeVisible();
  expect(checked(await service.from('provider_shipments').select('operational_status').eq('id',shipmentId).single()).operational_status).toBe('TO_PICKUP');
  await guest.bringToFront();await guest.clock.fastForward(TRACKING_SESSION_REFRESH_INTERVAL_MS);
  await expect(guest.locator('main').getByRole('status')).toContainText('This tracking view has closed. If the link no longer works, contact the sender.');
  await expect(guest.getByTestId('tracking-map-workspace')).toHaveCount(0);
  await expect(guest.getByText(openedShipment.cargo_summary,{exact:true})).toHaveCount(0);
  await page.bringToFront();
  await expect(trackingResult.locator('.status')).toHaveText('Going to pickup');
  mark('WORKFLOW_COMPLETE');
 }catch(error){console.log('CI_TRACKING_LINK_FAILURE '+JSON.stringify({stage:lastStage,elapsedMs:Date.now()-began}));throw error;}
});

test('revoking a Tracking link from another tab clears the original share controls',async({page},info)=>{
 test.setTimeout(120000);
 const service=localAuditService(),suffix=randomUUID().slice(0,8),handle=`tracking-link-${suffix}`;
 localDatabase();
 const owner=await registeredTrackingOwner(service,`tracking-revoke-${suffix}@example.test`);
 if(!owner.created)throw Error('NEW_TRACKING_OWNER_REQUIRED');
 let workspaceId='',sessionId='';
 try{
  workspaceId=checked(await service.rpc('business_workspace_create',{actor_user_id:owner.id,command:{name:`Tracking link ${suffix}`,handle,kind:'BROKER'}})).id;
  const places=checked(await service.from('place_catalog').select('id').in('normalized_name',['addis ababa','adama']).order('id').limit(2));
  const session=checked(await service.rpc('create_tracking_session',{actor_user_id:owner.id,command:{
   workspaceId,route:places.map((place:{id:string})=>({placeRef:place.id})),cargoDescription:`Synthetic broker load ${suffix}`,
   deliveryDate:new Date(Date.now()+86400000*2).toISOString().slice(0,10),
  }}));
  sessionId=session.id;
  await auditLogin(page,owner.email,'/app/business/tracking');
  await page.getByRole('button',{name:new RegExp(session.reference)}).click();
  await page.getByRole('button',{name:'Customer links',exact:true}).click();
  const links=page.getByRole('dialog',{name:'Customer links',exact:true});
  await expect(links.getByText(customerLinkGuide.team,{exact:true})).toBeVisible();
  await expect(links.getByRole('link',{name:'Business documents'})).toHaveAttribute('href','/app/business/account#business-documents');
  await expect(links.getByRole('button',{name:'Create customer link'})).toHaveCount(0);
  await expect(links.getByText('No links created yet.')).toHaveCount(0);
  await links.screenshot({path:info.outputPath('customer-link-verification.png')});
  const denied=await page.request.post(`/api/tracking/sessions/${sessionId}/links`,{data:{workspaceId,allowLocation:false}});
  expect(denied.status()).toBe(403);
  expect((await denied.json()).error.code).toBe('TRACKING_TEAM_VERIFICATION_REQUIRED');
  await page.keyboard.press('Escape');
  await expect(links).toHaveCount(0);
  checked(await service.from('profiles').update({first_name:'Tracking test owner'}).eq('id',owner.id));
  await approveLocalBusinessDocuments(service,owner.id,workspaceId);
  const record=page.getByTestId('tracking-session-record');
  await record.getByRole('button',{name:'Refresh Tracking',exact:true}).click();
  await record.getByRole('button',{name:'Customer links',exact:true}).click();
  await expect(links.getByText('No links created yet.')).toBeVisible();
  const issued=page.waitForResponse(response=>new URL(response.url()).pathname===`/api/tracking/sessions/${sessionId}/links`&&response.request().method()==='POST');
  await links.getByRole('button',{name:'Create customer link',exact:true}).click();
  const issuedResponse=await issued;expect(issuedResponse.status()).toBe(201);
  const link=(await issuedResponse.json()).data.link;
  const secret=links.getByRole('heading',{name:'Save this link and code',exact:true});
  await expect(secret).toBeVisible();
  const secondTab=await page.context().newPage();
  try{
   const revoked=await secondTab.request.delete(`/api/tracking/sessions/${sessionId}/links?linkId=${link.id}`,{
    headers:{origin:new URL(page.url()).origin},
   });
   expect(revoked.status()).toBe(200);
  }finally{await secondTab.close();}
  await page.bringToFront();
  await expect(secret).toHaveCount(0,{timeout:TRACKING_SESSION_REFRESH_INTERVAL_MS+5000});
  await expect(links.getByText(/^Revoked:/)).toBeVisible();
  // A single revoked link can be replaced. Ending access closes the shipment to all customer links.
  await links.getByRole('button',{name:'Create customer link'}).click();
  await expect(secret).toBeVisible();
  await links.getByRole('button',{name:'End customer access',exact:true}).click();
  // Drop just the response to a successful POST. A GET must resolve the
  // outcome without a second change, leaving no old link or code visible.
  let endWrites=0;
  await page.route('**/api/tracking/customer-access*',async route=>{
   if(route.request().method()!=='POST')return route.continue();
   endWrites++;
   const response=await route.fetch();
   expect(response.status()).toBe(200);
   await route.abort('failed');
  });
  const confirmation=page.getByRole('dialog',{name:'End customer access?',exact:true});
  await confirmation.getByRole('button',{name:'End customer access',exact:true}).click();
  await expect(page.getByText('Customer access ended',{exact:true})).toBeVisible();
  await expect(secret).toHaveCount(0);
  expect(endWrites).toBe(1);
  const readback=await page.request.get('/api/tracking/customer-access?sessionId='+sessionId);
  expect((await readback.json()).data).toEqual({ended:true,canEnd:false});
 }finally{
  if(workspaceId)cleanupBroker(workspaceId,owner.id,handle,sessionId,'','');
  await cleanupTrackingOwnerFixtures();
 }
});

test('a previous recipient tab cannot read or close a newer Tracking link for the same shipment',async({page,browser},info)=>{
 test.setTimeout(90000);
 const service=localAuditService(),suffix=randomUUID().slice(0,8),handle=`tracking-link-${suffix}`;
 localDatabase();
 const owner=await registeredTrackingOwner(service,`tracking-recipient-tabs-${suffix}@example.test`);
 if(!owner.created)throw Error('NEW_TRACKING_OWNER_REQUIRED');
 const guests=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize(),isMobile:info.project.use.isMobile,hasTouch:info.project.use.hasTouch,extraHTTPHeaders:{'x-forwarded-for':trackingFixtureLoopback(suffix)}});
 let workspaceId='',sessionId='';
 try{
  workspaceId=checked(await service.rpc('business_workspace_create',{actor_user_id:owner.id,command:{name:`Tracking link ${suffix}`,handle,kind:'BROKER'}})).id;
  const places=checked(await service.from('place_catalog').select('id').in('normalized_name',['addis ababa','adama']).order('id').limit(2));
  const session=checked(await service.rpc('create_tracking_session',{actor_user_id:owner.id,command:{
   workspaceId,route:places.map((place:{id:string})=>({placeRef:place.id})),cargoDescription:`Synthetic broker load ${suffix}`,
   deliveryDate:new Date(Date.now()+86400000*2).toISOString().slice(0,10),
  }}));
  sessionId=session.id;
  checked(await service.from('profiles').update({first_name:'Tracking test owner'}).eq('id',owner.id));
  await approveLocalBusinessDocuments(service,owner.id,workspaceId);
  await auditLogin(page,owner.email,'/app/business/tracking');
  const original=await issueTrackingFixtureLink(page,sessionId),replacement=await issueTrackingFixtureLink(page,sessionId,true);
  const viewer=await guests.newPage(),originalCopy=await guests.newPage(),replacementTab=await guests.newPage();
  await openTrackingFixtureLink(viewer,original);
  await originalCopy.bringToFront();
  await originalCopy.goto(new URL(original.url).pathname);
  await expect(originalCopy.getByRole('heading',{name:session.reference})).toBeVisible({timeout:25000});
  await openTrackingFixtureLink(replacementTab,replacement);
  // Dispatch against the old tab without bringing it to the foreground first.
  const oldClose=originalCopy.waitForResponse(response=>new URL(response.url()).pathname==='/api/tracking/access'&&response.request().method()==='DELETE',{timeout:25000});
  await originalCopy.getByRole('button',{name:'Close Tracking',exact:true}).evaluate(button=>(button as HTMLButtonElement).click());
  const closed=await oldClose;
  expect(closed.status()).toBe(200);
  expect(await closed.headerValue('set-cookie')).toBeNull();
  await viewer.bringToFront();
  const refresh=viewer.getByRole('button',{name:'Refresh updates',exact:true});
  if(await refresh.isVisible())await refresh.evaluate(button=>(button as HTMLButtonElement).click());
  await expect(viewer.locator('main').getByRole('status')).toContainText('This tracking view has closed. If the link no longer works, contact the sender.',{timeout:25000});
  await expect(viewer.getByRole('heading',{name:session.reference})).toHaveCount(0);
  await replacementTab.bringToFront();
  await replacementTab.reload();
  await expect(replacementTab.getByRole('heading',{name:session.reference})).toBeVisible({timeout:20000});
 }finally{
  await guests.close();
  if(workspaceId)cleanupBroker(workspaceId,owner.id,handle,sessionId,'','');
  await cleanupTrackingOwnerFixtures();
 }
});

test.afterEach(async()=>{const cleanup=cleanupOwned;cleanupOwned=undefined;await cleanup?.();});
