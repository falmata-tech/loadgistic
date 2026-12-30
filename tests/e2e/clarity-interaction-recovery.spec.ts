import {test,expect} from './browser-test';
import type {Page} from 'playwright-core';
import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {createSmokeDrivingFixture} from './smoke-driving-fixture';
import {checked} from './audit-helpers';
import {nativeTrackingAccountLogin} from './native-tracking-fixtures';
import {registeredLogisticsOwner,cleanupTrackingOwnerFixtures} from './tracking-session-fixtures';
import {calendarDates,calendarDay,todayDate} from '../../src/lib/date-calendar';
import {statusLabel as shipmentStatusLabel} from '../../src/lib/domain.js';
import {inviteFleetDriver} from '../../src/lib/fleet-driver-management';

// Actual Expo tasks and normal local commands; failure injection affects only
// this browser's read after an acknowledged write, never the database command.
test.use({actionTimeout:15000,trace:'off',screenshot:'off',launchOptions:{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}});
const preview='http://localhost:8084';
const saved='Your change is saved. Refresh to load the updated details.';

const ownedCleanups:Array<()=>Promise<void>>=[];
test.afterEach(async({page})=>{
 await page.goto('about:blank',{timeout:5000}).catch(()=>{});
 const errors:unknown[]=[];
 for(const cleanup of ownedCleanups.splice(0).reverse())try{await cleanup();}catch(error){errors.push(error);}
 try{await cleanupTrackingOwnerFixtures();}catch(error){errors.push(error);}
 if(errors.length)throw new AggregateError(errors,'CLARITY_OWNED_FIXTURE_CLEANUP_FAILED');
});
async function sameOriginFetch(route:any){
 const request=route.request(),url=new URL(request.url()),headers=await request.allHeaders();
 if(url.origin!==preview||headers.origin!==url.origin)throw Error('EXACT_EXPO_SAME_ORIGIN_REQUIRED');
 return route.fetch({headers:{...headers,'sec-fetch-site':'same-origin'}});
}
async function confirmedFleetRead(page:Page){
 const read=page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname==='/api/mobile/fleet');
 await page.getByRole('button',{name:'Refresh',exact:true}).click();const response=await read;expect(response.status()).toBe(200);return response.json();
}

async function login(page:Page,email:string){await nativeTrackingAccountLogin(page,email);await expect(page.getByRole('tab',{name:'Home',exact:true})).toBeVisible({timeout:30000});}
async function city(page:Page,label:string,name:string){
 await page.getByText(label,{exact:true}).locator('..').getByRole('button').click();
 const results=page.waitForResponse(r=>{const u=new URL(r.url());return r.request().method()==='GET'&&u.pathname==='/api/mobile/places'&&u.searchParams.get('q')===name;});
 await page.getByLabel('Search cities',{exact:true}).fill(name);const response=await results;expect(response.status()).toBe(200);const payload=await response.json();
 const option=page.getByRole('button',{name:new RegExp(`^${name},`)}).first();const optionLabel=await option.getAttribute('aria-label');const selected=payload.results.filter((p:any)=>(p.context?`${p.label}, ${p.context}`:p.label)===optionLabel);expect(selected).toHaveLength(1);
 await option.click();await expect(page.getByLabel('Search cities',{exact:true})).toHaveCount(0);return selected[0].placeRef as string;
}

test('Expo fleet invitation and lifecycle keep acknowledged changes until confirmed roster read',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','One actual Expo phone workflow.');test.setTimeout(180000);
 const f=await createSmokeDrivingFixture(info,'Synthetic clarity fleet recovery'),nonce=randomUUID();let invitationId='',complete=false,stage='SETUP';
 const posts:string[]=[];let failRead=false,failedReads=0;
 const receipt=()=>writeFileSync(info.outputPath('clarity-fleet-recovery.json'),JSON.stringify({stage,complete,posts,failedReads,hostedChanges:false},null,2)+'\n',{mode:0o600});
 await page.route('**/api/mobile/fleet*',async route=>{
  if(route.request().method()==='GET'&&failRead){failRead=false;failedReads++;await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({ok:false,error:{code:'INTERNAL',message:'Synthetic read unavailable'}})});return;}
  if(route.request().method()==='POST')posts.push(route.request().postDataJSON().action);
  await route.fallback();
 });
 ownedCleanups.push(async()=>{
  if(invitationId){checked(await f.service.from('fleet_driver_invitations').delete().eq('id',invitationId).eq('invited_by',f.owner.id));expect(checked(await f.service.from('fleet_driver_invitations').select('id').eq('id',invitationId))).toHaveLength(0);}
  await f.cleanup();receipt();
 });
 {
  invitationId=await inviteFleetDriver(f.owner.id,{name:'Synthetic clarity invitation',email:`clarity-invite-${nonce}@example.test`,phone:'+12025550125'});
  await login(page,f.owner.email);await page.goto(preview+'/fleet');
  await page.getByRole('tab',{name:'Drivers',exact:true}).click();await expect(page.getByText('Synthetic clarity invitation',{exact:true})).toBeVisible({timeout:30000});
  stage='SEND_ACK_READ_FAILED';receipt();failRead=true;
  await page.getByRole('button',{name:'Send invitation email',exact:true}).click();
  await expect(page.getByText(saved,{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Send invitation email',exact:true})).toBeDisabled();
  expect(checked(await f.service.from('fleet_driver_invitations').select('email_sent_at,cancelled_at').eq('id',invitationId).single()).email_sent_at).not.toBeNull();
  await page.screenshot({path:info.outputPath('fleet-send-saved-readback-pending.png'),scale:'css'});const sendCount=posts.length;const sentRoster=await confirmedFleetRead(page);expect(sentRoster.invitations.find((i:any)=>i.id===invitationId)?.sentAt).toBeTruthy();await expect(page.getByText('Invitation email sent.',{exact:true})).toBeVisible();await expect(page.getByText(saved,{exact:true})).toHaveCount(0);expect(posts).toHaveLength(sendCount);
  stage='CANCEL_ACK_READ_FAILED';receipt();failRead=true;
  await page.getByRole('button',{name:'Cancel invitation',exact:true}).click();await page.getByTestId('action-confirmation').getByRole('button',{name:'Cancel invitation',exact:true}).click();
  await expect(page.getByText(saved,{exact:true})).toBeVisible();expect(checked(await f.service.from('fleet_driver_invitations').select('cancelled_at').eq('id',invitationId).single()).cancelled_at).not.toBeNull();
  await page.screenshot({path:info.outputPath('fleet-cancel-saved-readback-pending.png'),scale:'css'});const cancelCount=posts.length;await confirmedFleetRead(page);await expect(page.getByText('Synthetic clarity invitation',{exact:true})).toHaveCount(0);expect(posts).toHaveLength(cancelCount);
  stage='RETIRE_ACK_READ_FAILED';receipt();await page.getByRole('tab',{name:'Vehicles',exact:true}).click();await page.getByRole('button',{name:/^Manage vehicle: Isuzu Smoke driver fixture/}).click();await page.getByRole('tab',{name:'Details',exact:true}).click();
  await page.getByRole('button',{name:'Retire vehicle',exact:true}).click();
  await page.getByLabel('Reason for vehicle change',{exact:true}).fill('Synthetic clarity retire recovery');await page.getByRole('switch',{name:'I confirm this vehicle change.',exact:true}).check();failRead=true;await page.getByRole('button',{name:'Confirm',exact:true}).click();
  await expect(page.getByText(saved,{exact:true})).toBeVisible();await expect(page.getByLabel('Reason for vehicle change',{exact:true})).toHaveValue('Synthetic clarity retire recovery');expect(checked(await f.service.from('vehicles').select('active').eq('id',f.vehicleId).single()).active).toBe(false);
  await page.screenshot({path:info.outputPath('fleet-retire-saved-readback-pending.png'),scale:'css'});const retireCount=posts.length;await confirmedFleetRead(page);await expect(page.getByRole('button',{name:'Retired vehicles',exact:true})).toBeVisible();expect(posts).toHaveLength(retireCount);
  await page.getByRole('button',{name:'Retired vehicles',exact:true}).click();await page.getByRole('button',{name:'Restore vehicle',exact:true}).click();await page.getByLabel('Reason for vehicle change',{exact:true}).fill('Synthetic clarity restore recovery');await page.getByRole('switch',{name:'I confirm this vehicle change.',exact:true}).check();
  stage='RESTORE_ACK_READ_FAILED';receipt();failRead=true;await page.getByRole('button',{name:'Confirm',exact:true}).click();await expect(page.getByText(saved,{exact:true})).toBeVisible();await expect(page.getByLabel('Reason for vehicle change',{exact:true})).toHaveValue('Synthetic clarity restore recovery');expect(checked(await f.service.from('vehicles').select('active,publication_status').eq('id',f.vehicleId).single())).toEqual({active:true,publication_status:'DRAFT'});
  await page.screenshot({path:info.outputPath('fleet-restore-saved-readback-pending.png'),scale:'css'});
  stage='RESTORE_ARCHIVE_CONFIRMED';receipt();
  const archive=await confirmedFleetRead(page);
  expect(archive.retired.map((vehicle:{id:string})=>vehicle.id)).not.toContain(f.vehicleId);
  await expect(page.getByLabel('Reason for vehicle change',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Restore vehicle',exact:true})).toHaveCount(0);
  stage='RESTORED_DRAFT_IN_ACTIVE_ROSTER';receipt();
  await page.getByRole('button',{name:'Active vehicles',exact:true}).click();
  const activeVehicle=page.getByRole('button',{name:/^Manage vehicle: Isuzu Smoke driver fixture/});
  await expect(activeVehicle.getByText('Draft',{exact:true})).toBeVisible();
  expect(posts).toEqual(['INVITATION','INVITATION','LIFECYCLE','LIFECYCLE']);
  expect(failedReads).toBe(4);
  complete=true;stage='COMPLETE';receipt();
 }
});

test('Expo profile preferred route reveals a lost committed ADD before explicit draft resume',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','One actual Expo phone workflow.');test.setTimeout(120000);
 const f=await createSmokeDrivingFixture(info,'Synthetic clarity corridor recovery');let blockWrite=true,posts=0,complete=false,committedStatus=0;
 await page.route('**/api/mobile/profile/corridors',async route=>{if(route.request().method()==='POST'){posts++;if(blockWrite){blockWrite=false;const committed=await sameOriginFetch(route);committedStatus=committed.status();if(committedStatus!==200){await route.fulfill({response:committed});return;}await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'UNAVAILABLE',message:'Synthetic acknowledgement lost after commit'}})});return;}}await route.fallback();});
 ownedCleanups.push(async()=>{
  const routes=checked(await f.service.from('profile_routes').select('id,created_by').eq('organization_id',f.owner.organization_id));expect(routes.length).toBeLessThanOrEqual(1);for(const route of routes){expect(route.created_by).toBe(f.owner.id);checked(await f.service.from('audit_logs').delete().eq('entity_id',route.id));checked(await f.service.from('profile_routes').delete().eq('id',route.id).eq('created_by',f.owner.id));}await f.cleanup();
 });
 {
  await login(page,f.owner.email);await page.goto(preview+'/profile?vehicle='+f.vehicleId);await page.getByRole('button',{name:'Add preferred route',exact:true}).click();
  const fromId=await city(page,'Route city 1','Addis Ababa'),toId=await city(page,'Route city 2','Adama');await page.getByRole('button',{name:'Save preferred route',exact:true}).click();
  await expect(page.getByText('Refresh to check your saved preferred route before trying again.',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Save preferred route',exact:true})).toBeDisabled();
  expect(checked(await f.service.from('profile_routes').select('id').eq('organization_id',f.owner.organization_id))).toHaveLength(1);
  await page.getByRole('button',{name:'Refresh',exact:true}).click();await expect(page.getByRole('button',{name:'Resume draft',exact:true})).toBeEnabled();await expect(page.getByText('The latest preferred routes are loaded.',{exact:true})).toBeVisible();await expect(page.getByText('Refresh to check your saved preferred route before trying again.',{exact:true})).toHaveCount(0);expect(posts).toBe(1);expect(committedStatus).toBe(200);
  await expect(page.getByText('Route city 1',{exact:true}).locator('..').getByRole('button')).toHaveText(/Addis Ababa/);await expect(page.getByText('Route city 2',{exact:true}).locator('..').getByRole('button')).toHaveText(/Adama/);
  await expect(page.getByTestId('preferred-route-readback')).toContainText(/Addis Ababa.*Adama/);await expect(page.getByTestId('preferred-route-readback')).toContainText(/Isuzu/);await expect(page.getByTestId('preferred-route-readback').getByRole('button')).toHaveCount(0);await page.screenshot({path:info.outputPath('profile-authoritative-route-and-retained-draft.png'),scale:'css'});await page.getByRole('button',{name:'Resume draft',exact:true}).click();await expect(page.getByRole('button',{name:'Save preferred route',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Cancel',exact:true}).click();await expect(page.getByRole('button',{name:'Add preferred route',exact:true})).toBeVisible();expect(posts).toBe(1);
  const routes=checked(await f.service.from('profile_routes').select('id,created_by,route_points_json').eq('organization_id',f.owner.organization_id));expect(routes).toHaveLength(1);expect(routes[0].created_by).toBe(f.owner.id);expect(routes[0].route_points_json.map((p:any)=>p.place_ref)).toEqual([fromId,toId]);
  complete=true;writeFileSync(info.outputPath('clarity-profile-recovery.json'),JSON.stringify({complete,posts,canonicalSaved:true,hostedChanges:false},null,2)+'\n',{mode:0o600});
 }
});

test('Expo canonical passing city and shipment status and appeal retain acknowledged drafts through failed reads',async({page,context},info)=>{
 test.skip(info.project.name!=='mobile-chromium','One actual Expo phone workflow.');test.setTimeout(240000);
 const nonce=randomUUID(),cargo=`Synthetic clarity shipment ${nonce}`,f=await createSmokeDrivingFixture(info,cargo);
 let shipmentId='',customerId='',failRead=false,failedReads=0,complete=false,canonicalPassing=false,stage='SETUP';const posts:string[]=[];
 const receipt=()=>writeFileSync(info.outputPath('clarity-shipment-recovery.json'),JSON.stringify({stage,complete,failedReads,posts,canonicalPassing,hostedChanges:false},null,2)+'\n',{mode:0o600});
 await page.route('**/api/mobile/shipments/**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(shipmentId&&path===`/api/mobile/shipments/${shipmentId}`&&request.method()==='GET'&&failRead){failRead=false;failedReads++;await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({ok:false,error:{code:'INTERNAL',message:'Synthetic read unavailable'}})});return;}
  if(request.method()==='POST'&&path===`/api/mobile/shipments/${shipmentId}`)posts.push('STATUS');
  if(request.method()==='POST'&&path===`/api/mobile/shipments/${shipmentId}/appeal`)posts.push('APPEAL');
  await route.fallback();
 });
 ownedCleanups.push(async()=>{

  if(shipmentId){const shipment=checked(await f.service.from('provider_shipments').select('created_by,assigned_vehicle_id,cargo_summary').eq('id',shipmentId).single());expect(shipment).toEqual({created_by:f.actor.id,assigned_vehicle_id:f.vehicleId,cargo_summary:cargo});
   const proofs=checked(await f.service.from('provider_shipment_events').select('id,proof_storage_path').eq('shipment_id',shipmentId));writeFileSync(info.outputPath('clarity-shipment-owned-evidence.json'),JSON.stringify({shipmentId,vehicleId:f.vehicleId,createdBy:f.actor.id,proofs},null,2)+'\n',{mode:0o600});for(const proof of proofs.filter((p:any)=>p.proof_storage_path)){const match=/^supabase:\/\/shipment-proof\/(.+)$/.exec(proof.proof_storage_path);expect(match).not.toBeNull();expect(match![1]).toMatch(/^tracking-proof\/[0-9]{4}-[0-9]{2}-[0-9]{2}\/[0-9a-f-]{36}\.jpg$/);expect(checked(await f.service.from('provider_shipment_events').select('id').eq('proof_storage_path',proof.proof_storage_path).neq('shipment_id',shipmentId))).toHaveLength(0);checked(await f.service.storage.from('shipment-proof').remove([match![1]]));const missing=await f.service.storage.from('shipment-proof').download(match![1]);expect(missing.data).toBeNull();expect(String((missing.error as {statusCode?:string})?.statusCode)).toBe('404');}
   const appeals=checked(await f.service.from('provider_tracking_appeals').select('id,shipment_id,driver_user_id,reason,status').eq('shipment_id',shipmentId));expect(appeals.length).toBeLessThanOrEqual(1);for(const appeal of appeals){expect(appeal).toMatchObject({shipment_id:shipmentId,driver_user_id:f.actor.id,reason:'Synthetic approval needs review; retain this reason.',status:'OPEN'});checked(await f.service.from('audit_logs').delete().eq('entity_id',appeal.id));checked(await f.service.from('provider_tracking_appeals').delete().eq('id',appeal.id).eq('shipment_id',shipmentId).eq('driver_user_id',f.actor.id));}expect(checked(await f.service.from('provider_tracking_appeals').select('id').eq('shipment_id',shipmentId))).toHaveLength(0);
   checked(await f.service.from('provider_shipment_events').delete().eq('shipment_id',shipmentId));}
  await f.cleanup();await cleanupTrackingOwnerFixtures();if(customerId){const found=await f.service.auth.admin.getUserById(customerId);expect(found.data.user).toBeNull();expect(found.error?.status).toBe(404);expect(checked(await f.service.from('profiles').select('id').eq('id',customerId))).toHaveLength(0);writeFileSync(info.outputPath('clarity-tracking-owner-cleanup.json'),JSON.stringify({profiles:0,authActors:0,shipments:checked(await f.service.from('provider_shipments').select('id').eq('id',shipmentId)).length,appeals:checked(await f.service.from('provider_tracking_appeals').select('id').eq('shipment_id',shipmentId)).length},null,2)+'\n',{mode:0o600});}receipt();
 });
 {
  const customer=await registeredLogisticsOwner(f.service,`clarity-customer-${nonce}@example.test`);customerId=customer.id;writeFileSync(info.outputPath('clarity-tracking-owner.private.json'),JSON.stringify({id:customerId,email:customer.email,created:customer.created,shipmentCargo:cargo},null,2)+'\n',{mode:0o600});
  await context.grantPermissions(['camera']);await login(page,f.actor.email);await page.goto(preview+'/shipments');await page.getByRole('button',{name:'Start tracking',exact:true}).click();
  const originId=await city(page,'Pickup city','Addis Ababa'),destinationId=await city(page,'Delivery city','Dire Dawa');
  // Search text alone is not a Place selection in the native picker.
  await page.getByText('Passing through city (optional)',{exact:true}).locator('..').getByRole('button').click();await page.getByLabel('Search cities',{exact:true}).fill('Bishoftu');await page.getByRole('button',{name:'Close',exact:true}).click();await expect(page.getByLabel('Search cities',{exact:true})).toHaveCount(0);
  await expect(page.getByText('Passing through city (optional)',{exact:true}).locator('..').getByRole('button',{name:'Choose a city',exact:true})).toBeVisible();
  const passingId=await city(page,'Passing through city (optional)','Adama');await page.getByLabel('Cargo',{exact:true}).fill(cargo);await page.getByLabel('Logistics team email',{exact:true}).fill(customer.email);
  const zone=await page.evaluate(()=>Intl.DateTimeFormat().resolvedOptions().timeZone);const delivery=calendarDates(todayDate(new Date(),zone),'week').at(-1)!;const date=calendarDay(delivery,'en',{timeZone:zone});const dateLabel=date.label+(date.ethiopian?`, Ethiopian calendar: ${date.ethiopian.label}`:'');
  await page.getByRole('button',{name:'Expected delivery: Choose date',exact:true}).click();await page.getByTestId('journey-calendar').getByRole('button',{name:dateLabel,exact:true}).click();
  const created=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/mobile/shipments'&&r.request().method()==='POST');await page.getByRole('button',{name:'Create shipment',exact:true}).click();const response=await created;expect(response.status()).toBe(201);const body=await response.json();shipmentId=body.id;f.recordShipment(shipmentId);
  expect(response.request().postDataJSON().passingPlaceRef).toBe(passingId);expect(checked(await f.service.from('provider_shipments').select('cargo_summary,origin_place_ref,passing_place_ref,destination_place_ref').eq('id',shipmentId).single())).toEqual({cargo_summary:cargo,origin_place_ref:originId,passing_place_ref:passingId,destination_place_ref:destinationId});canonicalPassing=true;
  await expect(page.getByTestId('tracking-provider-workspace')).toBeVisible();
  async function step(status:string,proof=false,failed=false){
   const label=shipmentStatusLabel(status);stage='STATUS_'+label.toUpperCase().replaceAll(' ','_');receipt();
   await page.getByRole('button',{name:'Tracking update',exact:true}).click();await page.getByRole('radio',{name:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))}).click();
   await page.getByLabel('Update note (optional)',{exact:true}).fill('Synthetic '+label+' note retained');
   if(proof){await page.getByRole('button',{name:'Take photo',exact:true}).click();await expect(page.getByLabel('Live camera preview',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Capture photo',exact:true}).click();await expect(page.getByText('Photo ready',{exact:true})).toBeVisible();}
   const statusRead=page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname===`/api/mobile/shipments/${shipmentId}`),write=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname===`/api/mobile/shipments/${shipmentId}`);if(failed)failRead=true;await page.getByRole('button',{name:'Save: '+label,exact:true}).click();expect((await write).status()).toBe(200);expect((await statusRead).status()).toBe(failed?503:200);expect(checked(await f.service.from('provider_shipments').select('operational_status').eq('id',shipmentId).single()).operational_status).toBe(status);
   if(failed){await expect(page.getByText(saved,{exact:true})).toBeVisible();await expect(page.getByLabel('Update note (optional)',{exact:true})).toHaveValue('Synthetic '+label+' note retained');await expect(page.getByRole('button',{name:'Save: '+label,exact:true})).toBeDisabled();if(proof)await expect(page.getByText('Photo ready',{exact:true})).toBeVisible();await page.screenshot({path:info.outputPath('shipment-'+label.toLowerCase().replaceAll(' ','-')+'-saved-readback-pending.png'),scale:'css'});const count=posts.length;const read=page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname===`/api/mobile/shipments/${shipmentId}`);await page.getByRole('button',{name:'Refresh shipment',exact:true}).filter({visible:true}).last().click();expect((await read).status()).toBe(200);await expect(page.getByLabel('Update note (optional)',{exact:true})).toHaveCount(0);expect(posts).toHaveLength(count);}
   else await expect(page.getByLabel('Update note (optional)',{exact:true})).toHaveCount(0);
  }
  stage='STATUS_ACK_READ_FAILED';receipt();await step('TO_PICKUP',false,true);await step('LOADING',true,true);await step('IN_TRANSIT');await step('UNLOADING',true);
  expect(checked(await f.service.from('provider_shipments').select('operational_status').eq('id',shipmentId).single()).operational_status).toBe('UNLOADING');
  await page.getByRole('button',{name:'Completion record',exact:true}).click();await page.getByLabel('Explain the approval problem',{exact:true}).fill('Synthetic approval needs review; retain this reason.');
  stage='APPEAL_ACK_READ_FAILED';receipt();failRead=true;await page.getByRole('button',{name:'Ask the team to review',exact:true}).click();await expect(page.getByText(saved,{exact:true})).toBeVisible();await expect(page.getByLabel('Explain the approval problem',{exact:true})).toHaveValue('Synthetic approval needs review; retain this reason.');await expect(page.getByRole('button',{name:'Ask the team to review',exact:true})).toBeDisabled();await page.screenshot({path:info.outputPath('shipment-appeal-saved-readback-pending.png'),scale:'css'});const count=posts.length;const read=page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname===`/api/mobile/shipments/${shipmentId}`);await page.getByRole('button',{name:'Refresh shipment',exact:true}).filter({visible:true}).last().click();expect((await read).status()).toBe(200);await expect(page.getByLabel('Explain the approval problem',{exact:true})).toHaveCount(0);expect(posts).toHaveLength(count);await expect(page.getByText(/Synthetic approval needs review; retain this reason./)).toBeVisible();expect(failedReads).toBe(3);
  complete=true;stage='COMPLETE';receipt();
 }
});
