import {createRegisteredTrackingShipment as createProviderShipment,cleanupTrackingOwnerFixtures,issueTrackingFixtureLink,openTrackingFixtureLink} from './tracking-session-fixtures';
import {auditOpenTrackingProgress,auditOpenShipmentTask} from './audit-helpers';
import {auditIdentity,auditLogin,auditTrackingOwnerLogin,checked,localAuditService} from './audit-helpers';
import {test,expect} from './browser-test';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import type {Route} from 'playwright-core';
import {getProviderTrackingWorkspace,updateProviderShipmentStatus} from '../../src/lib/provider-tracking.js';
import {stageTrackingCameraPhoto,trackingCameraLaunchOptions} from './tracking-camera-helper';

async function login(page:any,email:string){
 await page.context().clearCookies();await auditLogin(page,email);
}

test.use({actionTimeout:15_000,trace:'off',screenshot:'off',launchOptions:trackingCameraLaunchOptions});

test('camera Tracking proof opens for provider, admin and registered owner while link guests remain read-only',async({page,browser}:{page:any;browser:any},info:any)=>{
  test.setTimeout(240000);
  const service=localAuditService();
  const actor=await auditIdentity(service,'driver@loadgistic.local');
  const workspace=await getProviderTrackingWorkspace(actor);
  const origin=await service.from('place_catalog').select('id').eq('normalized_name','addis ababa').limit(1).single();
  const destination=await service.from('place_catalog').select('id').eq('normalized_name','adama').limit(1).single();
  const email=`proof-audit-${randomUUID()}@example.test`;
  const marker=`Synthetic proof audit ${randomUUID()}`;
  const shipment=await createProviderShipment(actor,{expectedDeliveryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),vehicleId:workspace.vehicles[0].id,originPlaceRef:origin.data!.id,destinationPlaceRef:destination.data!.id,passingPlaceRef:checked(await service.from('place_catalog').select('id').eq('normalized_name','dire dawa').limit(1).single()).id,cargoSummary:marker,customerEmail:email,trackingMode:'STATUS_ONLY'});
  const guest=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize(),extraHTTPHeaders:{'x-forwarded-for':'127.0.0.243'}});
  const ownerContext=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize(),extraHTTPHeaders:{'x-forwarded-for':'127.0.0.244'}});
  try{
    await login(page,'driver@loadgistic.local');
    await page.goto(`/app/provider-shipments/${shipment.id}`);
    await auditOpenTrackingProgress(page);
    await page.locator('input[name=nextStatus][value=LOADING]').check();
    const oldClient=await page.request.post(`/api/provider-shipments/${shipment.id}/status`,{maxRedirects:0,multipart:{nextStatus:'LOADING',
      proof:{name:'gallery.png',mimeType:'image/png',buffer:readFileSync('public/icon-192.png')}}});
    expect(oldClient.status()).toBe(303);
    expect(new URL(oldClient.headers().location,'http://localhost:3100').searchParams.get('error')).toContain('Take a photo');
    const savedProofs=()=>service.from('provider_shipment_events').select('id,proof_capture_verification').eq('shipment_id',shipment.id).not('proof_storage_path','is',null);
    expect(checked(await savedProofs())).toHaveLength(0);
    await stageTrackingCameraPhoto(page);
    expect(checked(await savedProofs())).toHaveLength(0);
    await page.screenshot({path:info.outputPath('driver-drafted-proof.png')});const progressTask=page.getByRole('dialog',{name:'Tracking update',exact:true});if(await progressTask.isVisible()){await progressTask.getByRole('button',{name:'Close',exact:true}).click();await expect(progressTask).not.toBeVisible();await auditOpenTrackingProgress(page);await expect(page.getByText('Photo ready',{exact:true})).toBeVisible();}
    const save=page.getByRole('button',{name:'Save Loading',exact:true});
    const statusPath=`/api/provider-shipments/${shipment.id}/status`,statusEndpoint=`**${statusPath}`;
    const statusReadback=await page.request.get(statusPath);
    expect(statusReadback.status()).toBe(200);
    expect(statusReadback.headers()['cache-control']).toContain('no-store');
    expect(await statusReadback.json()).toEqual({ok:true,status:'CREATED',canCaptureProof:true});
    expect((await guest.request.get(statusPath)).status()).toBe(401);
    await page.route(statusEndpoint,(route:Route)=>route.fulfill({status:503,contentType:'text/plain',body:'Temporarily unavailable'}),{times:1});
    await save.click();
    await expect(page.getByText('Could not confirm this change. Refresh before retrying.',{exact:true})).toBeVisible();
    await expect(page.getByText('Photo ready',{exact:true})).toBeVisible();
    await expect(save).toBeDisabled();
    await expect(page.getByText('Nothing changes until you save.',{exact:true})).toHaveCount(0);
    expect(checked(await savedProofs())).toHaveLength(0);
    await page.screenshot({path:info.outputPath('driver-proof-save-retry.png')});if(await progressTask.isVisible()){await progressTask.getByRole('button',{name:'Close',exact:true}).click();await expect(progressTask).not.toBeVisible();await page.evaluate(({actorId,shipmentId}:{actorId:string;shipmentId:string})=>window.dispatchEvent(new CustomEvent('loadgistic-shipment-approval-refresh',{detail:{actorId,shipmentId,approvedAt:new Date().toISOString()}})),{actorId:actor.id,shipmentId:shipment.id});await auditOpenTrackingProgress(page);await expect(save).toBeDisabled();await expect(page.getByText('Photo ready',{exact:true})).toBeVisible();await expect(page.getByText('Could not confirm this change. Refresh before retrying.',{exact:true})).toBeVisible();}
    await page.getByRole('button',{name:'Refresh shipment',exact:true}).click();
    await expect(save).toBeEnabled({timeout:20000});
    await expect(page.getByText('Photo ready',{exact:true})).toBeVisible();
    await save.click();
    await expect(page.getByText('Tracking status updated.',{exact:true})).toBeVisible({timeout:15000});
    await auditOpenShipmentTask(page,'Shipment progress');const open=page.getByRole('button',{name:'Open proof',exact:true});
    await expect(open).toBeVisible();await open.click();
    await expect(page.getByRole('dialog',{name:'Shipment proof'}).getByRole('img',{name:'Shipment proof photo'})).toBeVisible();
    await page.getByRole('button',{name:'Close proof'}).click();
    const event=checked(await savedProofs().single());
    expect(event.proof_capture_verification).toBe('CAMERA_ONLY');
    const href=`/api/provider-shipments/${shipment.id}/proofs/${event.id}`;
    const file=await page.request.get(href);
    expect(file.status()).toBe(200);const bytes=await file.body();
    expect(file.headers()['content-type']).toContain('image/jpeg');
    expect(bytes.subarray(0,2)).toEqual(Buffer.from([255,216]));
    expect(file.headers()['cache-control']).toContain('no-store');
    expect(file.headers()['x-content-type-options']).toBe('nosniff');
    expect((await guest.request.get(href)).status()).toBe(404);
    await page.screenshot({path:info.outputPath('provider-proof.png')});

    const ownerPage=await ownerContext.newPage(),ownerSession=await auditTrackingOwnerLogin(ownerPage,email,shipment.id);
    expect((await ownerContext.request.get(statusPath)).status()).toBe(404);
    await ownerPage.getByRole('button',{name:'Shipment progress',exact:true}).click();
    const ownerTimeline=ownerPage.getByRole('dialog',{name:'Shipment progress',exact:true});
    await ownerTimeline.getByRole('button',{name:'Open proof',exact:true}).click();
    await expect(ownerPage.getByRole('dialog',{name:'Shipment proof'}).getByRole('img',{name:'Shipment proof photo'})).toBeVisible();
    await ownerPage.getByRole('button',{name:'Close proof'}).click();
    const accountHref=`/api/tracking/sessions/${ownerSession.id}/proof/${event.id}`,ownerFile=await ownerContext.request.get(accountHref);
    expect(ownerFile.status()).toBe(200);expect((await ownerFile.body()).equals(bytes)).toBe(true);
    expect(ownerFile.headers()['content-type']).toContain('image/jpeg');expect(ownerFile.headers()['cache-control']).toContain('no-store');expect(ownerFile.headers()['x-content-type-options']).toBe('nosniff');
    const link=await issueTrackingFixtureLink(ownerPage,ownerSession.id),guestPage=await guest.newPage();
    const shared=await openTrackingFixtureLink(guestPage,link);expect(shared.tracking.events.some((event:any)=>event.hasProof)).toBe(false);
    await expect(guestPage.getByRole('button',{name:'Open proof',exact:true})).toHaveCount(0);
    expect((await guest.request.get(accountHref)).status()).toBe(401);expect((await guest.request.get(href)).status()).toBe(404);
    const detailUrl=`/api/tracking/sessions/${ownerSession.id}`;
    expect((await guest.request.get(detailUrl+'?view=manager')).status()).toBe(401);
    const guestDetail=await guest.request.get(detailUrl);
    expect(guestDetail.status()).toBe(200);
    const guestProjection=(await guestDetail.json()).data;
    expect(guestProjection).toMatchObject({id:ownerSession.id,workspaceId:null,links:[]});
    expect(Object.values(guestProjection.capabilities).some(Boolean)).toBe(false);
    expect(guestProjection.tracking.events.some((entry:any)=>entry.hasProof||entry.proofCaptureVerification)).toBe(false);
    await guestPage.screenshot({path:info.outputPath('link-guest-no-proof.png')});
    expect((await service.from('provider_tracking_recipients').update({revoked_at:new Date().toISOString()}).eq('shipment_id',shipment.id).eq('recipient_email',email)).error).toBeNull();
    expect((await ownerContext.request.get(accountHref)).status()).toBe(404);
    expect((await guest.request.get(detailUrl)).status()).toBe(401);
    expect((await guest.request.get(detailUrl+'?view=manager')).status()).toBe(401);

    await login(guestPage,'transporter@loadgistic.local');
    expect((await guest.request.get(href)).status()).toBe(404);
    await login(guestPage,'admin@loadgistic.local');
    await guestPage.goto(`/admin/operations/tracking/${shipment.id}`);await auditOpenShipmentTask(guestPage,'Status timeline');
    await expect(guestPage.getByRole('button',{name:'Open proof',exact:true})).toBeVisible();
    expect((await guest.request.get(href)).status()).toBe(200);

    const next=await updateProviderShipmentStatus(actor,shipment.id,'IN_TRANSIT','En route');
    expect(next.status).toBe('IN_TRANSIT');
    await page.goto(`/app/provider-shipments/${shipment.id}`);
    await auditOpenTrackingProgress(page);
    await page.locator('input[name=nextStatus][value=UNLOADING]').check();
    await stageTrackingCameraPhoto(page);
    let committedStatus:number|undefined;
    await page.route(statusEndpoint,async (route:Route)=>{
      committedStatus=(await route.fetch()).status();
      await route.fulfill({status:503,contentType:'text/plain',body:'Response lost after save'});
    },{times:1});
    await page.getByRole('button',{name:'Save Unloading',exact:true}).click();
    await expect(page.getByRole('button',{name:'Refresh shipment',exact:true})).toBeVisible();
    expect(committedStatus).toBe(200);
    expect(checked(await savedProofs())).toHaveLength(2);
    expect(await (await page.request.get(statusPath)).json()).toEqual({ok:true,status:'UNLOADING',canCaptureProof:true});
    await page.getByRole('button',{name:'Refresh shipment',exact:true}).click();
    await expect(page.getByRole('region',{name:'Shipment progress',exact:true})).toContainText('Waiting for shipment owner approval',{timeout:20000});
    await expect(page.getByText('Photo ready',{exact:true})).toHaveCount(0);
    expect(checked(await savedProofs())).toHaveLength(2);
  }finally{
    const rows=await service.from('provider_shipment_events').select('proof_storage_path').eq('shipment_id',shipment.id).not('proof_storage_path','is',null);
    expect(rows.error).toBeNull();
    for(const row of rows.data||[]){
      const match=/^supabase:\/\/shipment-proof\/(.+)$/.exec(row.proof_storage_path);
      if(!match)throw new Error('Test proof cleanup reference invalid');
      expect((await service.storage.from('shipment-proof').remove([match[1]])).error).toBeNull();
    }
    expect((await service.from('access_email_deliveries').delete().eq('recipient_email',email).eq('delivery_kind','TRACKING_OTP')).error).toBeNull();
    expect((await service.from('audit_logs').delete().eq('entity_id',shipment.id).eq('entity_type','provider_shipment')).error).toBeNull();
    expect((await service.from('provider_shipments').delete().eq('id',shipment.id).eq('cargo_summary',marker)).error).toBeNull();
    await guest.close();
    await ownerContext.close();
  }
});

// Only newly created local SHIPPER fixtures are removed after shipment/proof cleanup.
test.afterEach(async()=>{await cleanupTrackingOwnerFixtures();});
