import {auditOpenShipmentTask} from './audit-helpers';
import {writeFileSync} from 'node:fs';
import {expectGeographicCallout} from './map-marker-placement-helper';
import {capacityMapColors} from '../../src/lib/capacity-status-presentation.js';
import {createRegisteredTrackingShipment as createProviderShipment,cleanupTrackingOwnerFixtures} from './tracking-session-fixtures';
import {test,expect} from './browser-test';
import {auditDeleteVehicles,auditLogin,auditProof,auditProvider,auditTrackingOwnerLogin,checked,localAuditService} from './audit-helpers';
import {createProviderVehicle,updateFleetDriverAccess} from '../../src/lib/fleet.js';

import {focusedBrowserEvidence} from '../../scripts/lib/focused-browser-evidence.mjs';
test.use({actionTimeout:15_000,trace:'off',screenshot:'off'});

async function paintedBasemap(map:any){
  await expect.poll(()=>map.locator('.leaflet-container').evaluate((node:HTMLElement)=>{
    const bounds=node.getBoundingClientRect();
    const visible=Array.from(node.querySelectorAll<HTMLImageElement>('img.leaflet-tile')).filter(image=>{
      const tile=image.getBoundingClientRect();
      return tile.right>bounds.left&&tile.left<bounds.right&&tile.bottom>bounds.top&&tile.top<bounds.bottom;
    });
    return visible.length>0&&visible.every(image=>image.complete&&image.naturalWidth>0);
  }),{timeout:30000}).toBe(true);
}

test('Tracking keeps the saved route on its map without a location and hides terminal location',async({page,browser},info)=>{
  test.setTimeout(120000);
  const service=localAuditService();let actor:any;let vehicleId='';let shipmentId='';
  try{
    actor=await auditProvider(service,'route-map');
    vehicleId=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'Toyota',model:'Route test',plate:`TEST-${actor.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
    expect(checked(await service.rpc('set_provider_driving_mode',{actor_user_id:actor.id,requested_drives_truck:true}))).toBe(true);
    await updateFleetDriverAccess(actor,actor.id,{vehicleId,canManageCapacity:true,canManageTracking:true});
    const city=async(name:string)=>checked(await service.from('place_catalog').select('id').eq('normalized_name',name).limit(1).single()).id;
    const expectedDeliveryDate=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
    shipmentId=(await createProviderShipment(actor,{vehicleId,originPlaceRef:await city('addis ababa'),passingPlaceRef:await city('adama'),destinationPlaceRef:await city('dire dawa'),expectedDeliveryDate,cargoSummary:'Synthetic route map',customerEmail:`route-map-${actor.suffix}@example.test`,trackingMode:'LOCATION_AND_STATUS'})).id;
    writeFileSync(info.outputPath('tracking-route-fixture.json'),JSON.stringify({providerId:actor.id,suffix:actor.suffix,vehicleId,shipmentId}),{mode:0o600});
    await auditLogin(page,actor.email);await page.goto(`/app/provider-shipments/${shipmentId}`,{waitUntil:'domcontentloaded'});
    const map=page.getByTestId('tracking-map-workspace');
    await expect(map).toBeVisible();await expect(map.locator('[data-route-stop]')).toHaveCount(3);
    await expect(map.locator('.leaflet-container')).toBeVisible();await expect(map.locator('.tracking-truck-marker')).toHaveCount(0);
    await expect(map.locator('.tracking-progress-float')).toHaveCount(0);
    await expect(page.getByRole('region',{name:'Shipment progress'})).toContainText('Going to pickup');
    await expect(page.locator('.tracking-control-panel')).toBeHidden();
    await expect(page.locator('.tracking-action-form')).toBeHidden();
    await auditOpenShipmentTask(page,'Tracking update');
    const updateTask=page.getByRole('dialog',{name:'Tracking update',exact:true});
    await expect(updateTask.locator('.tracking-control-panel')).toBeVisible();
    await expect(updateTask.locator('.tracking-action-form')).toBeVisible();
    await expect(updateTask.locator('.tracking-journey li')).toHaveCount(2);
    await expect(map.locator('.tracking-control-panel')).toHaveCount(0);
    await updateTask.getByRole('button',{name:'Overview',exact:true}).click();
    await expect(updateTask).toBeHidden();
    await expect(page.getByRole('button',{name:'Tracking update',exact:true})).toBeFocused();
    await paintedBasemap(map);await page.screenshot({path:info.outputPath('tracking-route-only.png')});
    checked(await service.from('provider_shipments').update({operational_status:'LOADING'}).eq('id',shipmentId));
    const mappedPlace=checked(await service.from('place_catalog').select('latitude,longitude').eq('id','builtin:bishoftu').single());
    checked(await service.from('provider_shipment_events').insert({shipment_id:shipmentId,status:'LOADING',event_type:'LOCATION',location_area:'Synthetic reported area',location_lat:mappedPlace.latitude,location_lng:mappedPlace.longitude,location_precision_km:10,location_source:'DEVICE_OBSCURED',created_by:actor.id}));
    await page.reload({waitUntil:'domcontentloaded'});
    await expect(map.locator('.tracking-truck-marker')).toHaveCount(1);
    const reportedArea=map.locator('.tracking-reported-area');
    await expect(reportedArea.locator('strong')).toHaveText('Around Bishoftu, Ethiopia');
    await expect(reportedArea).toHaveAttribute('data-location-radius-km','10');
    await expect(reportedArea).toContainText('Within 10 km of the map pin');
    await expect(map.locator('.tracking-approximate-circle')).toHaveAttribute('stroke',capacityMapColors.location);
    await expectGeographicCallout(map.locator('.tracking-truck-marker'),map.locator('.tracking-approximate-circle'));
    await expectGeographicCallout(map.locator('.map-marker-callout:has(.tracking-city-marker)').first());
    await auditOpenShipmentTask(page,'Shipment details');
    const detailsTask=page.getByRole('dialog',{name:'Shipment details',exact:true});
    await expect(detailsTask.getByRole('button',{name:'Change vehicle',exact:true})).toHaveCount(0);
    await detailsTask.getByRole('button',{name:'Edit details',exact:true}).click();
    const correction=page.getByRole('dialog',{name:'Correct Tracking details',exact:true});
    await expect(correction.locator('input[name="expected_delivery_date"][type="hidden"]')).toHaveValue(expectedDeliveryDate);
    await expect(correction.getByText('Route:',{exact:false})).toBeVisible();
    await correction.getByRole('button',{name:'Cancel',exact:true}).click();await expect(correction).toHaveCount(0);
    await expect(detailsTask.getByRole('button',{name:'Edit details',exact:true})).toBeFocused();
    await detailsTask.getByRole('button',{name:'Overview',exact:true}).click();await expect(detailsTask).toBeHidden();
    await map.getByRole('button',{name:'Open vehicle details'}).click();
    const truck=page.getByRole('dialog',{name:'Vehicle and driver'});await expect(truck).toBeVisible();
    await expect(truck).toContainText('Toyota');await expect(truck).not.toContainText(`TEST-${actor.suffix}`);
    await page.keyboard.press('Escape');await expect(truck).toHaveCount(0);
    await expect(map.getByRole('button',{name:'Open vehicle details'})).toBeFocused();
    await paintedBasemap(map);await page.screenshot({path:info.outputPath('tracking-route-location.png')});
    // The current profile document may be visited from several workflows. A
    // Tracking-origin return must restore this exact shipment without putting
    // the source or its access parameters on the public profile URL.
    checked(await service.from('company_pages').update({published:true}).eq('provider_profile_id',actor.provider_profile_id));
    await map.getByRole('button',{name:'Open vehicle details'}).click();
    const sourcePath=new URL(page.url()).pathname;
    const profileLink=truck.getByRole('link',{name:'Transporter profile',exact:true});
    await expect(profileLink).toHaveAttribute('href','/@route-map-'+actor.suffix);
    const documentRequest=page.waitForRequest((request:any)=>request.isNavigationRequest()&&new URL(request.url()).pathname==='/@route-map-'+actor.suffix);
    await profileLink.click();
    const doc=await documentRequest;
    expect(new URL(doc.url()).search).toBe('');
    expect((await doc.allHeaders()).referer||'').not.toContain(shipmentId);
    const returned=page.locator('.provider-site-back').getByRole('link',{name:'Shipment Tracking',exact:true});
    await expect(returned).toBeVisible({timeout:45_000});await returned.click();
    await expect(page).toHaveURL((url:URL)=>url.pathname===sourcePath);
    await expect(page.getByTestId('tracking-map-workspace')).toBeVisible();
    await expect(page.getByRole('dialog',{name:'Vehicle and driver'})).toBeVisible();
    const direct=await browser.newContext({baseURL:new URL(page.url()).origin});
    try{
      const publicPage=await direct.newPage();
      await publicPage.goto('/@route-map-'+actor.suffix,{waitUntil:'domcontentloaded'});
      const guest=publicPage.getByRole('main');
      await expect(guest.getByRole('heading',{name:'Sign in to view this profile.',exact:true})).toBeVisible();
      await expect(guest.getByRole('link',{name:'Sign in',exact:true})).toHaveAttribute('href',/\/login\?/);
      await expect(guest.getByTestId('tracking-map-workspace')).toHaveCount(0);
      const fallback=guest.getByRole('link',{name:'Discover Transporters',exact:true});
      await expect(fallback).toHaveAttribute('href','/',{timeout:45_000});
    }finally{await direct.close();}
    checked(await service.from('provider_shipments').update({operational_status:'COMPLETED',completed_at:new Date().toISOString()}).eq('id',shipmentId));
    await page.reload({waitUntil:'domcontentloaded'});await expect(map.locator('.leaflet-container')).toBeVisible();await expect(map.locator('.tracking-truck-marker')).toHaveCount(0);await expect(map.locator('[data-route-stop]')).toHaveCount(3);
    checked(await service.from('provider_shipments').update({passing:null,passing_place_ref:null,passing_lat:null,passing_lng:null}).eq('id',shipmentId));
    await page.reload({waitUntil:'domcontentloaded'});await expect(map.locator('[data-route-stop]')).toHaveCount(2);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
    await paintedBasemap(map);await page.screenshot({path:info.outputPath('tracking-legacy-completed.png')});
  }finally{
    if(shipmentId){checked(await service.from('access_email_deliveries').delete().eq('entity_id',shipmentId));checked(await service.from('audit_logs').delete().eq('entity_id',shipmentId));checked(await service.from('provider_shipments').delete().eq('id',shipmentId));}
    if(vehicleId){checked(await service.from('audit_logs').delete().eq('entity_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
    if(actor){checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await service.auth.admin.deleteUser(actor.id));}
  }
});

test('Tracking proof modal fetches authorized images and rechecks revoked access when reopened',async({page,browser}:{page:any;browser:any},info:any)=>{
  test.setTimeout(150000);
  const service=localAuditService();let actor:any;let vehicleId='';let shipmentId='';let proof:any;let guest:any;
  let workflowStage='FIXTURE';const started=Date.now();
  try{
    actor=await auditProvider(service,'proof-modal');
    vehicleId=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'Toyota',model:'Proof modal',plate:`TEST-${actor.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
    expect(checked(await service.rpc('set_provider_driving_mode',{actor_user_id:actor.id,requested_drives_truck:true}))).toBe(true);
    await updateFleetDriverAccess(actor,actor.id,{vehicleId,canManageCapacity:true,canManageTracking:true});
    const city=async(name:string)=>checked(await service.from('place_catalog').select('id').eq('normalized_name',name).limit(1).single()).id;
    const email=`proof-modal-${actor.suffix}@example.test`;
    shipmentId=(await createProviderShipment(actor,{vehicleId,originPlaceRef:await city('addis ababa'),passingPlaceRef:await city('adama'),destinationPlaceRef:await city('dire dawa'),expectedDeliveryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),cargoSummary:'Synthetic proof modal',customerEmail:email,trackingMode:'STATUS_ONLY'})).id;
    proof=await auditProof(service,shipmentId);
    const event=checked(await service.from('provider_shipment_events').insert({shipment_id:shipmentId,status:'LOADING',event_type:'STATUS',note:'Synthetic loading photo',proof_storage_path:proof.path,proof_original_name:proof.originalName,proof_mime_type:proof.mimeType,created_by:actor.id}).select('id').single());
    workflowStage='PROVIDER_SIGN_IN';
    await auditLogin(page,actor.email);await page.goto(`/app/provider-shipments/${shipmentId}`,{waitUntil:'domcontentloaded'});
    await auditOpenShipmentTask(page,'Shipment progress');const open=page.getByRole('button',{name:'Open proof',exact:true});await expect(open).toBeEnabled();
    workflowStage='PROVIDER_PROOF_OPEN';
    await auditOpenShipmentTask(page,'Shipment progress');
    const providerProof=page.waitForResponse((response:any)=>new URL(response.url()).pathname===`/api/provider-shipments/${shipmentId}/proofs/${event.id}`);
    await open.click();const modal=page.getByRole('dialog',{name:'Shipment proof'});
    const providerProofResponse=await providerProof;expect(providerProofResponse.status()).toBe(200);await providerProofResponse.finished();
    await expect(modal).toBeVisible();await expect(modal.getByRole('img',{name:'Shipment proof photo'})).toBeVisible();
    expect(await modal.getByRole('img').getAttribute('src')).toMatch(/^blob:/);
    workflowStage='PROVIDER_PROOF_CLOSE';
    await page.keyboard.press('Escape');await expect(modal).toHaveCount(0);await expect(open).toBeFocused();
    guest=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize(),extraHTTPHeaders:{'x-forwarded-for':'127.0.0.249'}});
    workflowStage='OWNER_SIGN_IN';
    const owner=await guest.newPage();const ownerSession=await auditTrackingOwnerLogin(owner,email,shipmentId);
    workflowStage='OWNER_PROOF_OPEN';
    await owner.getByRole('button',{name:'Shipment progress',exact:true}).click();
    const ownerTimeline=owner.getByRole('dialog',{name:'Shipment progress',exact:true});
    const ownerProof=owner.waitForResponse((response:any)=>new URL(response.url()).pathname===`/api/tracking/sessions/${ownerSession.id}/proof/${event.id}`);
    await ownerTimeline.getByRole('button',{name:'Open proof',exact:true}).click();
    const ownerProofResponse=await ownerProof;expect(ownerProofResponse.status()).toBe(200);await ownerProofResponse.finished();
    const proofDialog=owner.getByRole('dialog',{name:'Shipment proof',exact:true});
    await expect(proofDialog.getByRole('img',{name:'Shipment proof photo'})).toBeVisible();
    workflowStage='OWNER_PROOF_CLOSE';
    await owner.getByRole('button',{name:'Close proof'}).click();
    workflowStage='REVOKE';
    checked(await service.from('provider_tracking_recipients').update({revoked_at:new Date().toISOString()}).eq('shipment_id',shipmentId).eq('recipient_email',email));
    expect((await guest.request.get(`/api/tracking/sessions/${ownerSession.id}/proof/${event.id}`)).status()).toBe(404);
    workflowStage='REOPEN_DENIED';
    const deniedProof=owner.waitForResponse((response:any)=>new URL(response.url()).pathname===`/api/tracking/sessions/${ownerSession.id}/proof/${event.id}`);
    await ownerTimeline.getByRole('button',{name:'Open proof',exact:true}).click();
    expect((await deniedProof).status()).toBe(404);
    await expect(proofDialog.getByRole('alert')).toContainText('Proof is unavailable or access has expired.');
    await expect(proofDialog.getByRole('img')).toHaveCount(0);
    await owner.screenshot({path:info.outputPath('tracking-proof-denied.png')});
    workflowStage='CLOSE_DENIED';
    await owner.getByRole('button',{name:'Close proof'}).click();
    workflowStage='COMPLETE';
  }catch(error){
    console.log('CI_BROWSER_FOCUSED_EVIDENCE '+JSON.stringify(focusedBrowserEvidence({title:info.title,project:info.project.name,stage:workflowStage,error,elapsedMs:Date.now()-started})));
    throw error;
  }finally{
    // Playwright may already have closed the browser after a timeout. Keep the
    // original workflow failure; database and file cleanup below still fail hard.
    await guest?.close().catch(()=>{});
    if(proof){const path=proof.path.replace('supabase://shipment-proof/','');checked(await service.storage.from('shipment-proof').remove([path]));}
    if(shipmentId){checked(await service.from('access_email_deliveries').delete().eq('entity_id',shipmentId));checked(await service.from('audit_logs').delete().eq('entity_id',shipmentId));checked(await service.from('provider_shipments').delete().eq('id',shipmentId));}
    if(vehicleId){checked(await service.from('audit_logs').delete().eq('entity_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
    if(actor){checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await service.auth.admin.deleteUser(actor.id));}
  }
});

// Only newly created local SHIPPER fixtures are removed after shipment/proof cleanup.
test.afterEach(async()=>{await cleanupTrackingOwnerFixtures();});
