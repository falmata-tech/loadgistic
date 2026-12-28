import {auditOpenShipmentTask} from './audit-helpers';
import {createRegisteredTrackingShipment as createProviderShipment,cleanupTrackingOwnerFixtures,issueTrackingFixtureLink,openTrackingFixtureLink,trackingFixtureLoopback} from './tracking-session-fixtures';
import {auditDeleteVehicles} from './audit-helpers';
import {test,expect as baseExpect} from './browser-test';
// Native form redirects stream a loading shell before their final outcome.
// These are workflow assertions; the unchanged scale suite owns latency limits.
const expect=baseExpect.configure({timeout:20000});
import {mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {localAuditService,checked,auditLogin,auditTrackingOwnerLogin,auditProvider,auditFleetProvider,auditFleetDriver} from './audit-helpers';
import {createProviderVehicle} from '../../src/lib/fleet.js';
import {updateProviderShipmentStatus} from '../../src/lib/provider-tracking.js';
import type {Locator} from 'playwright-core';

test.use({trace:'off',screenshot:'off'});

async function expectTrackingOverlaysContained(map:Locator){
 const stage=map.locator('.tracking-map-stage');
 await expect(stage.locator('.leaflet-container')).toBeVisible();
 await expect.poll(()=>stage.evaluate(node=>{
  const bounds=node.getBoundingClientRect();
  const route=node.querySelector<HTMLElement>('.tracking-route-card');
  const overlays=node.querySelectorAll<HTMLElement>('.tracking-route-card,.tracking-progress-float,.tracking-truck-button');
  return Boolean(route)&&Array.from(overlays).every(overlay=>{
   const rect=overlay.getBoundingClientRect();
   return overlay.offsetParent===node&&rect.top>=bounds.top&&rect.left>=bounds.left&&rect.right<=bounds.right&&rect.bottom<=bounds.bottom;
  });
 })).toBe(true);
}

test('owners and Operations recover Tracking, preserve history and retire trucks safely',async({page,browser}:{page:any;browser:any},info:any)=>{
 test.setTimeout(180000);page.setDefaultTimeout(20000);const service=localAuditService();let actor:any;const vehicles:string[]=[];const drivers:any[]=[];let shipmentId='';let guest:any;
 const snapshots=path.dirname(info.outputPath('lifecycle-state.png'));mkdirSync(snapshots,{recursive:true});
 const diagnostics={stage:'SETUP',errorClass:'',linkAccessVerified:false,activeOwnerRecipients:0,activeShipperGrants:0};
 function phase(stage:string){diagnostics.stage=stage;writeFileSync(info.outputPath('lifecycle-diagnostics.json'),JSON.stringify(diagnostics,null,2)+'\n');}
 try{
  actor=await auditFleetProvider(service,'lifecycle');
  for(const name of ['First','Replacement']){const vehicle=await createProviderVehicle(actor,{useBasis:'OWNED',make:'Toyota',model:name,plate:`${name}-${actor.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false});vehicles.push(vehicle.id);drivers.push(await auditFleetDriver(service,actor,vehicle.id));}
  const origin=checked(await service.from('place_catalog').select('id,latitude,longitude').eq('id','builtin:addis ababa').single());
  const destination=checked(await service.from('place_catalog').select('id').eq('normalized_name','adama').limit(1).single());
  const email=`lifecycle-guest-${randomUUID()}@example.test`;
  const shipment=await createProviderShipment(actor,{expectedDeliveryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),vehicleId:vehicles[0],originPlaceRef:origin.id,destinationPlaceRef:destination.id,passingPlaceRef:checked(await service.from('place_catalog').select('id').eq('normalized_name','dire dawa').limit(1).single()).id,cargoSummary:'Original audit cargo',customerEmail:email,trackingMode:'LOCATION_AND_STATUS'});shipmentId=shipment.id;
  await updateProviderShipmentStatus(drivers[0],shipment.id,'TO_PICKUP','Travelling to pickup',null,{locationArea:'Around Addis Ababa',approximateLat:String(origin.latitude),approximateLng:String(origin.longitude),locationPrecisionKm:'10',locationSource:'DEVICE_OBSCURED'});
  phase('PROVIDER_CORRECTION');await auditLogin(page,actor.email,`/app/provider-shipments/${shipment.id}`);
  await auditOpenShipmentTask(page,'Shipment details');await page.getByRole('button',{name:'Edit details',exact:true}).click();const correction=page.getByRole('dialog',{name:'Correct Tracking details',exact:true});
  await correction.getByRole('textbox',{name:'Cargo summary',exact:true}).fill('Corrected audit cargo');await correction.getByLabel('Reason',{exact:true}).fill('Correct the agreed cargo description');
  await correction.getByRole('button',{name:'Save correction'}).click();await expect(page.getByText('Tracking updated. Earlier events are retained.',{exact:true})).toBeVisible();
  await expect(page.locator('.page-header')).toContainText('Corrected audit cargo');
  phase('ACTIVE_RETIREMENT_DENIED');await page.goto(`/app/fleet/${vehicles[0]}?vehicleQuery=Toyota&truckPage=2`,{waitUntil:'domcontentloaded'});await page.getByRole('link',{name:'Vehicle details',exact:true}).click();await page.getByRole('button',{name:'Retire vehicle',exact:true}).click();const retirement=page.getByRole('dialog',{name:'Retire vehicle',exact:true});
  await retirement.getByLabel('Reason',{exact:true}).fill('Truck should leave service');await retirement.getByRole('checkbox').check();await retirement.getByRole('button',{name:'Retire vehicle',exact:true}).click();
  // Wait for the streamed workspace after the denied POST redirects; the
  // loading shell is not the completed retirement response.
  await expect(page.getByText('Resolve active Tracking before changing or retiring this vehicle.',{exact:true})).toBeVisible({timeout:20000});
  expect(new URL(page.url()).pathname).toBe('/app/fleet/'+vehicles[0]);
  expect(new URL(page.url()).searchParams.get('vehicleQuery')).toBe('Toyota');
  expect(new URL(page.url()).searchParams.get('truckPage')).toBe('2');
  expect(checked(await service.from('vehicles').select('active').eq('id',vehicles[0]).single()).active).toBe(true);
  phase('GUEST_SCOPE');diagnostics.activeOwnerRecipients=checked(await service.from('provider_tracking_recipients').select('id').eq('shipment_id',shipment.id).eq('recipient_email',email).eq('recipient_role','OWNER').is('revoked_at',null)).length;
  diagnostics.activeShipperGrants=checked(await service.from('shipment_party_grants').select('id').eq('shipment_id',shipment.id).eq('party_role','SHIPPER').is('revoked_at',null)).length;
  expect(diagnostics.activeOwnerRecipients).toBe(1);expect(diagnostics.activeShipperGrants).toBe(1);
  guest=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize(),extraHTTPHeaders:{'x-forwarded-for':trackingFixtureLoopback(actor.suffix)}});const guestPage=await guest.newPage();
  phase('OWNER_LINK_ISSUE');const ownerSession=await auditTrackingOwnerLogin(page,email,shipment.id);
  const link=await issueTrackingFixtureLink(page,ownerSession.id,true);
  phase('GUEST_LINK_AND_CODE');const shared=await openTrackingFixtureLink(guestPage,link);expect(shared.id).toBe(ownerSession.id);
  diagnostics.linkAccessVerified=true;
  await auditOpenShipmentTask(guestPage,'Status timeline');
  const guestTimeline=guestPage.getByRole('dialog',{name:'Status timeline',exact:true});
  const originalGuestEvent=guestTimeline.locator('li').filter({has:guestPage.getByText('Travelling to pickup',{exact:true})});
  await expect(originalGuestEvent).toHaveCount(1);
  await expect(originalGuestEvent.getByText('Going to pickup',{exact:true})).toBeVisible();
  await guestTimeline.getByRole('button',{name:'Close',exact:true}).click();
  await expect(guestPage.locator('.tracking-reported-area strong')).toHaveText('Around Addis Ababa, Ethiopia');
  const guestMap=guestPage.getByTestId('tracking-map-workspace');
  await expect(guestMap.locator('.tracking-progress-float')).toBeVisible();
  await expectTrackingOverlaysContained(guestMap);
  const guestUrl=guestPage.url();
  phase('OPERATIONS_MAP');await auditLogin(page,'admin@loadgistic.local',`/admin/operations/tracking/${shipment.id}`);
  // Operations retains the reported event label while the guest sees the catalog-derived area.
  await expect(page.locator('.tracking-reported-area strong')).toHaveText('Around Addis Ababa');await expect(page.locator('.tracking-reported-area')).toHaveAttribute('data-location-radius-km','10');await expect(page.locator('.leaflet-container')).toBeVisible();await expect(page.locator('.tracking-approximate-circle')).toHaveCount(1);await expect(page.locator('[data-route-stop]')).toHaveCount(3);
  const operationsMap=page.getByTestId('tracking-map-workspace');
  await expectTrackingOverlaysContained(operationsMap);
  await expect(operationsMap.locator('.tracking-progress-float')).toHaveCount(0);
  await expect(page.locator('.admin-operation-timeline')).not.toBeVisible();
  await expect(page.getByRole('button',{name:'Record details',exact:true})).toBeVisible();
  await page.screenshot({path:path.join(snapshots,`${info.project.name}-admin-map.png`),fullPage:true,scale:'css'});
  await auditOpenShipmentTask(page,'Record details');
  const replacement=checked(await service.from('vehicles').select('platform_number').eq('id',vehicles[1]).single());
  const reassignVehicle=page.getByRole('button',{name:'Change vehicle',exact:true});
  await expect(reassignVehicle).toBeVisible();
  phase('OPERATIONS_REASSIGN');await reassignVehicle.click();const reassign=page.getByRole('dialog',{name:'Reassign Tracking',exact:true});
  await reassign.getByLabel('Replacement vehicle number').fill(replacement.platform_number);await reassign.getByLabel('Reason',{exact:true}).fill('The replacement truck takes over');
  await reassign.getByRole('button',{name:'Save reassignment'}).click();await expect(page.getByText('Tracking updated. Earlier events are retained.',{exact:true})).toBeVisible();
  await expect(page.locator('.tracking-reported-area')).toHaveCount(0);await expect(page.locator('.tracking-truck-marker')).toHaveCount(0);
  expect(checked(await service.from('provider_shipments').select('assigned_vehicle_id').eq('id',shipment.id).single()).assigned_vehicle_id).toBe(vehicles[1]);
  await guestPage.reload();
  await auditOpenShipmentTask(guestPage,'Status timeline');
  await expect(originalGuestEvent).toHaveCount(1);
  await expect(originalGuestEvent.getByText('Going to pickup',{exact:true})).toBeVisible();
  await guestTimeline.getByRole('button',{name:'Close',exact:true}).click();
  await expect(guestPage.locator('.tracking-reported-area')).toHaveCount(0);await expect(guestPage.locator('.tracking-truck-marker')).toHaveCount(0);
  // Correct a synthetic workspace through the Customers permission boundary.
  phase('CUSTOMER_CORRECTION');await page.goto(`/admin/operations/workspaces/${actor.organization_id}?kind=ORGANIZATION`,{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Edit account name',exact:true}).click();await page.getByLabel('Account name',{exact:true}).fill(`Corrected audit business ${actor.suffix}`);await page.getByLabel('Reason',{exact:true}).fill('Correct the business display name');
  await page.getByRole('button',{name:'Save account name'}).click();await expect(page.getByText('Business name corrected.',{exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:`Corrected audit business ${actor.suffix}`,exact:true})).toBeVisible();
  await page.screenshot({path:path.join(snapshots,`${info.project.name}-workspace-correction.png`),fullPage:true,scale:'css'});
  phase('RETIRED_TRUCK_RESTORE');await auditLogin(page,actor.email,`/app/fleet/${vehicles[0]}`);await page.getByRole('link',{name:'Vehicle details',exact:true}).click();await page.getByRole('button',{name:'Retire vehicle',exact:true}).click();await retirement.getByLabel('Reason',{exact:true}).fill('Retire the replaced truck');await retirement.getByRole('checkbox').check();await retirement.getByRole('button',{name:'Retire vehicle',exact:true}).click();
  await expect(page.getByText('Vehicle retired. Its history is retained.',{exact:true})).toBeVisible();
  await page.getByRole('link',{name:/^Retired vehicles/}).click();const retired=page.getByRole('region',{name:'Retired vehicles'});await retired.getByText('Restore vehicle',{exact:true}).first().click();
  const restore=page.getByRole('dialog',{name:'Restore vehicle',exact:true});await restore.getByLabel('Reason',{exact:true}).fill('Return this truck to service');await restore.getByRole('checkbox').check();await restore.getByRole('button',{name:'Restore vehicle',exact:true}).click();
  await expect(page.getByText('Vehicle restored. Assign a Driver and publish fresh capacity when ready.',{exact:true})).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/app/fleet/'+vehicles[0]);
  const last=checked(await service.from('capacities').select('market_status').eq('vehicle_id',vehicles[0]).order('updated_at',{ascending:false}).limit(1).single());expect(last.market_status).toBe('OFF_DUTY');
  phase('PROVIDER_CANCEL_DENIED');await page.goto(`/app/provider-shipments/${shipment.id}`,{waitUntil:'domcontentloaded'});const cancel=page.getByRole('dialog',{name:'Cancel Tracking',exact:true});await expect(page.getByRole('button',{name:'Cancel Tracking',exact:true})).toHaveCount(0);
  const current=checked(await service.from('provider_shipments').select('updated_at').eq('id',shipment.id).single());
  const deniedCancel=await page.request.post(`/api/provider-shipments/${shipment.id}/recovery`,{form:{action:'CANCEL',confirm:'CANCEL',reason:'The customer cancelled this work',revision:current.updated_at},maxRedirects:0});
  expect(deniedCancel.status()).toBe(303);expect(new URL(deniedCancel.headers().location).searchParams.get('error')).toBe('Ask the team to review and release this agreed tracking session.');
  expect(checked(await service.from('provider_shipments').select('operational_status').eq('id',shipment.id).single()).operational_status).not.toBe('CANCELLED');
  phase('INVESTIGATED_CANCEL');await auditLogin(page,'admin@loadgistic.local',`/admin/operations/tracking/${shipment.id}`);await auditOpenShipmentTask(page,'Record details');await page.getByRole('button',{name:'Cancel Tracking',exact:true}).click();
  await cancel.getByLabel('Reason',{exact:true}).fill('Investigated and confirmed the customer cancellation');await cancel.getByRole('checkbox').check();await cancel.getByRole('button',{name:'Cancel Tracking',exact:true}).click();
  await expect(page.getByText('Tracking cancelled. Guest access has ended.',{exact:true})).toBeVisible({timeout:20000});
  await auditLogin(page,actor.email,`/app/provider-shipments/${shipment.id}`);await expect(page.getByRole('region',{name:'Shipment progress'}).getByText('Cancelled',{exact:true})).toBeVisible();
  await expect(page.getByRole('region',{name:'Tracking recovery'})).toHaveCount(0);
  // Terminal Tracking keeps its history visible and removes update controls.
  await expect(page.getByRole('region',{name:'Tracking update'}).locator('.tracking-control-panel')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Tracking update',exact:true})).toHaveCount(0);
  await expect(page.getByText('Tracking complete',{exact:true})).toHaveCount(0);
  await expect(page.getByLabel('Location privacy radius',{exact:true})).toHaveCount(0);
  await auditOpenShipmentTask(page,'Shipment progress');
  await expect(page.getByText('Tracking truck or Driver reassigned',{exact:true})).toBeVisible();
  await page.screenshot({path:path.join(snapshots,`${info.project.name}-cancelled-history.png`),fullPage:true,scale:'css'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  phase('GUEST_REVOCATION');
  const guestVisibilityBefore=await guestPage.evaluate(()=>({visibility:document.visibilityState,focused:document.hasFocus()}));
  // The external viewer returns to their own tab for this final user task.
  await guestPage.bringToFront();
  const guestVisibilityAfterAttention=await guestPage.evaluate(()=>({visibility:document.visibilityState,focused:document.hasFocus()}));
  const deniedGuest=guestPage.waitForResponse((response:import('playwright-core').Response)=>new URL(response.url()).pathname===`/api/tracking/sessions/${ownerSession.id}`&&response.request().method()==='GET');
  await guestPage.goto(guestUrl);expect((await deniedGuest).status()).toBe(401);
  const endedCopy='This tracking view has closed. If the link no longer works, contact the sender.';
  const ended=guestPage.getByRole('status').filter({hasText:endedCopy});
  const reenter=guestPage.getByRole('button',{name:'Enter code again',exact:true});
  const codeEntry=guestPage.getByLabel('Tracking code',{exact:true});
  const openGuest=guestPage.getByRole('button',{name:'Open tracking',exact:true});
  let recoveryState='NOT_READY';
  try{
    // Normalize only the two supported recoverable states, then exercise the
    // same code-only reentry and actual denial; a blank/loading state still fails.
    await expect.poll(async()=>{
      recoveryState=await ended.isVisible()&&await reenter.isEnabled()?'ENDED':await codeEntry.isVisible()&&await codeEntry.isEnabled()&&await openGuest.isEnabled()?'CODE_ENTRY':'NOT_READY';
      return recoveryState;
    }).toMatch(/^(ENDED|CODE_ENTRY)$/);
    if(recoveryState==='ENDED'){await expect(ended).toContainText(endedCopy);await reenter.click();}
    await expect(codeEntry).toBeVisible();await expect(codeEntry).toBeEnabled();await expect(openGuest).toBeEnabled();
    await expect(guestPage.getByLabel('Tracking ID',{exact:true})).toHaveCount(0);
    await expect(guestPage.getByTestId('tracking-map-workspace')).toHaveCount(0);
    await expect(guestPage.getByRole('button',{name:'Status timeline',exact:true})).toHaveCount(0);
    await codeEntry.fill(link.code);
    const retryDenied=guestPage.waitForResponse((response:import('playwright-core').Response)=>new URL(response.url()).pathname==='/api/tracking/access'&&response.request().method()==='POST');
    await openGuest.click();expect((await retryDenied).status()).toBe(401);
    await expect(guestPage.locator('form .form-error[role="alert"]')).toHaveText('This Tracking link or code is unavailable. Check both and try again.');
    await expect(codeEntry).toHaveValue(link.code);
    await expect(guestPage.getByTestId('tracking-map-workspace')).toHaveCount(0);
  }finally{
    const safeState:Record<string,unknown>={before:guestVisibilityBefore,afterAttention:guestVisibilityAfterAttention,recoveryState,collection:'UNAVAILABLE',screenshot:'UNAVAILABLE'};
    const diagnosticClass=(error:unknown)=>error instanceof Error&&/^[A-Za-z]{1,40}$/.test(error.name)?error.name:'Error';
    let diagnosticTimer:ReturnType<typeof setTimeout>|undefined;
    try{
      const collect=async()=>({after:await guestPage.evaluate(()=>({visibility:document.visibilityState,focused:document.hasFocus()})),
        endedVisible:await ended.isVisible(),codeEntryVisible:await codeEntry.isVisible(),
        checkingAccessVisible:await guestPage.getByText('Checking Tracking access',{exact:true}).isVisible(),
        trackingIdInputs:await guestPage.getByLabel('Tracking ID',{exact:true}).count(),
        authorizedMaps:await guestPage.getByTestId('tracking-map-workspace').count(),
        timelineButtons:await guestPage.getByRole('button',{name:'Status timeline',exact:true}).count()});
      const state=await Promise.race([collect(),new Promise<never>((_resolve,reject)=>{diagnosticTimer=setTimeout(()=>reject(new Error('DIAGNOSTIC_TIMEOUT')),3000);})]);
      Object.assign(safeState,state,{collection:'CAPTURED'});
    }catch(error){safeState.collectionErrorClass=diagnosticClass(error);}
    finally{clearTimeout(diagnosticTimer);}
    try{await guestPage.screenshot({path:info.outputPath('guest-revocation-state.png'),mask:[codeEntry],maskColor:'#0b1d3a',timeout:5000});safeState.screenshot='CAPTURED';}
    catch(error){safeState.screenshotErrorClass=diagnosticClass(error);}
    // Diagnostics never replace a real workflow assertion or conceal NOT_READY.
    try{writeFileSync(info.outputPath('guest-revocation-state.json'),JSON.stringify(safeState,null,2)+'\n');}
    catch(error){console.log('LIFECYCLE_GUEST_DIAGNOSTIC_UNAVAILABLE '+diagnosticClass(error));}
  }
  expect(checked(await service.from('provider_tracking_recoveries').select('id').eq('shipment_id',shipment.id))).toHaveLength(3);
  phase('COMPLETE');
 }catch(error){const name=error instanceof Error?error.name:'';diagnostics.errorClass=['Error','TimeoutError','AssertionError','TypeError'].includes(name)?name:'OTHER';phase(diagnostics.stage);throw new Error('TRACKING_LIFECYCLE_FAILED '+diagnostics.stage,{cause:error});}
 finally{
  if(guest)await guest.close();
  if(shipmentId){checked(await service.from('provider_tracking_recoveries').delete().eq('shipment_id',shipmentId));checked(await service.from('access_email_deliveries').delete().eq('entity_id',shipmentId));checked(await service.from('audit_logs').delete().eq('entity_id',shipmentId));checked(await service.from('provider_shipments').delete().eq('id',shipmentId));}
  if(vehicles.length){checked(await service.from('audit_logs').delete().in('entity_id',vehicles));checked(await auditDeleteVehicles(service,'id',vehicles));}
  if(actor){checked(await service.from('audit_logs').delete().eq('entity_id',actor.organization_id));checked(await service.from('audit_logs').delete().in('actor_user_id',[actor.id,...drivers.map(driver=>driver.id)]));for(const driver of drivers)checked(await service.auth.admin.deleteUser(driver.id));checked(await service.auth.admin.deleteUser(actor.id));checked(await service.from('organizations').delete().eq('id',actor.organization_id));}
 }
});

// Only newly created local CUSTOMER fixtures are removed after shipment/proof cleanup.
test.afterEach(async()=>{await cleanupTrackingOwnerFixtures();});
