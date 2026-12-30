import {createRegisteredTrackingShipment as createProviderShipment} from './tracking-session-fixtures';
import {test,expect} from './browser-test';
import type {Page} from 'playwright-core';
import {localAuditService,checked,auditProvider,auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles} from './audit-helpers';
import {createProviderVehicle} from '../../src/lib/fleet.js';
import {publicWorkspaceIntro} from '../../src/lib/platform-copy.js';

import {issueNativeTrackingLink,openNativeTrackingLink,registerNativeTrackingCleanup,cleanupNativeTrackingFixtures} from './native-tracking-fixtures';
const preview='http://localhost:8084';
// One-load credentials are never retained in automatic traces or failure images.
test.use({trace:'off',screenshot:'off'});
const openPublicUtility=async(page:Page,name:string)=>{
 const more=page.getByRole('tab',{name:'More',exact:true});
 await more.click();await page.getByRole('button',{name,exact:true}).click();
 await expect(more).toHaveAttribute('aria-selected','true');
};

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
  await expect(page.getByLabel('Tracking ID',{exact:true})).toHaveCount(0);await expect(page.getByLabel('Tracking code',{exact:true})).toHaveValue('');
  await expect(page.getByText('Synthetic shipment runtime check',{exact:true})).toHaveCount(0);
  await openPublicUtility(page,'About');
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByText('Synthetic shipment runtime check',{exact:true})).toHaveCount(0);
  expect(errors).toEqual([]);
 }
});

test('mobile private preview shows examples, sign-in and account creation alongside the public directory',async({page}:{page:Page})=>{
 await page.goto(preview+'/?view=private');
 await expect(page).toHaveURL(/view=private/);await expect(page.getByRole('tab',{name:'Dispatch Vehicles',exact:true})).toHaveAttribute('aria-selected','true');
 const title=page.getByRole('heading',{name:publicWorkspaceIntro.title,exact:true});
 const description=page.getByText(publicWorkspaceIntro.description,{exact:true});
 if(await page.evaluate(()=>innerWidth>=690)){await expect(title).toBeVisible();await expect(description).toBeVisible();}
 else {await expect(page.getByRole('heading',{name:publicWorkspaceIntro.mobile,exact:true})).toBeInViewport();await expect(title).toHaveCount(0);await expect(description).toHaveCount(0);}
 await expect(page.getByRole('link',{name:'Build your own network',exact:true})).toHaveCount(0);
 await expect(page.getByTestId('capacity-map-workspace').locator('[data-marker-id]').first()).toBeVisible({timeout:30000});
 await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/account\?from=capacity/);await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Sign up',exact:true})).toHaveAttribute('href','/signup?from=capacity&setup=business');
 await page.getByRole('tab',{name:'Logistics Teams',exact:true}).click();
 await expect(page).toHaveURL(/localhost:8084\/$/);
 await expect(page.getByRole('tab',{name:'Discover Transporters',exact:true})).toHaveAttribute('aria-selected','true');
 await expect(page.getByRole('link',{name:'Build your own network',exact:true})).toHaveCount(0);
 await expect(page.getByTestId('directory-map-workspace')).toBeVisible();
});

test.afterEach(async({page})=>{await cleanupNativeTrackingFixtures(page);});
