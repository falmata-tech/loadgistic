import {auditOpenRecordTask} from './audit-helpers';
import {createRegisteredTrackingShipment as createProviderShipment,cleanupTrackingOwnerFixtures} from './tracking-session-fixtures';
import {createAuditUser,auditDeleteVehicles} from './audit-helpers';
import {chooseDate} from './date-picker-helper';
import {test,expect} from './browser-test';
import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {localAuditService,auditProvider,auditFleetProvider,auditLogin,auditTrackingOwnerLogin,checked} from './audit-helpers';
import {beginTrackingProofCapture,updateProviderShipmentStatus} from '../../src/lib/provider-tracking.js';
import {prepareCameraPhoto} from '../../src/lib/cargo-space-photo/image.js';
import {storePrivateUpload} from '../../src/lib/private-storage.js';
import {updateFleetDriverAccess} from '../../src/lib/fleet.js';
import {localSupportLogin} from './provider-support-helper';
import type {Page,BrowserContext} from 'playwright-core';

test.use({extraHTTPHeaders:{'x-forwarded-for':'127.0.0.245'}});
async function adminBrowser(browser:any,page:any,info:any){
  const context=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize(),isMobile:Boolean(info.project.use.isMobile),extraHTTPHeaders:{'x-forwarded-for':'127.0.0.246'}});
  const admin=await context.newPage();await auditLogin(admin,'admin@loadgistic.local');return {context,page:admin};
}
async function cleanProvider(service:any,actor:any,extraIds:string[]=[],proofs:Array<{shipmentId:string;path:string}>=[]){
  if(proofs.length>10)throw Error('REVIEW_PROOF_CLEANUP_SCOPE_INVALID');
  if(proofs.length){
    const scope=actor.organization_id?'provider_organization_id':'provider_profile_id',scopeId=actor.organization_id||actor.provider_profile_id;
    const owned=checked(await service.from('provider_shipments').select('id').eq(scope,scopeId).in('id',[...new Set(proofs.map(file=>file.shipmentId))]));
    const ownedIds=new Set(owned.map((shipment:{id:string})=>shipment.id)),paths=new Set<string>();
    for(const file of proofs){
      if(!ownedIds.has(file.shipmentId)||!extraIds.includes(file.shipmentId)||!/^supabase:\/\/shipment-proof\/tracking-proof\/\d{4}-\d{2}-\d{2}\/[0-9a-f-]{36}\.jpg$/.test(file.path))throw Error('REVIEW_PROOF_CLEANUP_SCOPE_INVALID');
      paths.add(file.path.slice('supabase://shipment-proof/'.length));
    }
    // Only acknowledged fresh uploads in this run's owned-shipment manifest are removed.
    // Older unidentified test objects are neither discovered nor deleted.
    checked(await service.storage.from('shipment-proof').remove([...paths]));
  }
  const requests=checked(await service.from('verification_requests').select('id,storage_path').eq('submitted_by',actor.id));
  for(const row of requests){
    const match=/^supabase:\/\/verification\/(.+)$/.exec(row.storage_path);
    if(match)checked(await service.storage.from('verification').remove([match[1]]));
  }
  const ids=[actor.id,actor.organization_id||actor.provider_profile_id,...requests.map((r:any)=>r.id),...extraIds].filter(Boolean);
  checked(await service.from('audit_logs').delete().in('entity_id',ids));
  checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
  checked(await service.from('verification_requests').delete().eq('submitted_by',actor.id));
  const scope=actor.organization_id?'provider_organization_id':'provider_profile_id',vehicleScope=actor.organization_id?'organization_id':'provider_profile_id',scopeId=actor.organization_id||actor.provider_profile_id;
  checked(await service.from('provider_shipments').delete().eq(scope,scopeId));
  checked(await auditDeleteVehicles(service,vehicleScope,scopeId));
  if(actor.organization_id)checked(await service.from('organizations').delete().eq('id',actor.organization_id));
  checked(await service.auth.admin.deleteUser(actor.id));
}
async function openReview(page:any,tab:string,id:string,filter:string,status='PENDING'){
  let stage='QUEUE_NAVIGATION';
  try{
    await page.goto(`/admin/reviews?tab=${tab}&status=${status}${filter?`&q=${encodeURIComponent(filter)}`:''}&page=999999`,{waitUntil:'domcontentloaded'});
    await expect(page.getByRole('heading',{name:'Review Center',exact:true})).toBeVisible();
    const route=tab==='documents'?'verifications':tab==='payments'?'payment-proofs':'ratings';
    const form=page.locator(`form[action="/api/admin/${route}/${id}"]`);
    let row;
    if(tab==='documents')row=page.locator('.admin-review-row').filter({has:page.locator(`a[href="/api/files/verification/${id}"]`)});
    else if(tab==='ratings'){
      const db=localAuditService(),review=checked(await db.from('provider_reviews').select('shipment_id').eq('id',id).single()),shipment=checked(await db.from('provider_shipments').select('code').eq('id',review.shipment_id).single());
      row=page.locator('.admin-review-row').filter({has:page.locator(`a[href="/admin/operations?view=TRACKING&q=${encodeURIComponent(shipment.code)}"]`)});
    }else row=page.locator('details.admin-review-row').filter({has:form});
    stage='EXACT_REVIEW_ROW';await expect(row).toHaveCount(1);
    stage='REVIEW_TASK';await row.getByRole('button',{name:tab==='documents'?'Review document':'Review rating',exact:true}).click();
    stage='VISIBLE_REVIEW_ACTIONS';await expect(form).toBeVisible();return {form,row};
  }catch{
    // Keep request/cookie diagnostics out of failure output.
    throw Error('REVIEW_WORKFLOW_FAILED: '+stage);
  }
}
function expectContext(page:any,tab:string,filter:string,status:string){
  const url=new URL(page.url());expect(url.pathname).toBe('/admin/reviews');expect(url.searchParams.get('tab')).toBe(tab);
  expect(url.searchParams.get('status')).toBe(status);expect(url.searchParams.get('page')).toBe('1');
  if(filter)expect(url.searchParams.get('q')).toBe(filter);
}
async function deniedReview(page:any,path:string,form:any){
  const response=await page.request.post(path,{form,headers:{origin:'http://127.0.0.1:3100'},maxRedirects:0});
  expect(response.status()).toBe(303);expect(new URL(response.headers().location).searchParams.has('error')).toBe(true);return response;
}

test('document reviews persist notes and context; each truck excludes its pending or approved permission',async({page,browser}:{page:any;browser:any},info:any)=>{
  test.setTimeout(180000);const service=localAuditService();const actor=await auditFleetProvider(service,'review-doc');
  const vehicles:string[]=[];let admin:any;let guest:any;
  const marker=`review-doc-${actor.suffix}`;const bytes=readFileSync('public/icon-192.png');
  try{
    for(const model of ['Approved first','Needs approval'])vehicles.push(checked(await service.rpc('create_provider_vehicle',{actor_user_id:actor.id,command:{use_basis:'OWNED',make:'Audit',model,plate:`TEST-${randomUUID().slice(0,8)}`,cargo_configuration:'Mini Box Truck'}})).id);
    await auditLogin(page,actor.email,'/app/home/vehicles');admin=await adminBrowser(browser,page,info);guest=await browser.newContext({baseURL:info.project.use.baseURL});
    await page.goto('/app/verification');
    const verificationNavigation=page.getByRole('navigation',{name:'Verification',exact:true});
    const upload=page.locator('form[action="/api/verifications"]');
    await expect(page.getByRole('heading',{name:'Badge status',exact:true})).toBeVisible();
    await expect(upload).toHaveCount(0);
    await verificationNavigation.getByRole('link',{name:'Submit document',exact:true}).click();
    await expect(page).toHaveURL(/view=submit/, {timeout:30000});
    await expect(upload).toBeVisible({timeout:30000});
    await expect(page.getByRole('heading',{name:'Badge status',exact:true})).toHaveCount(0);
    await expect(page.getByRole('heading',{name:'Request history',exact:true})).toHaveCount(0);
    await verificationNavigation.getByRole('link',{name:'Request history',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Request history',exact:true})).toBeVisible();
    await expect(upload).toHaveCount(0);
    await page.goto(`/app/verification?truck=${randomUUID()}`);
    await expect(page.getByRole('alert').getByText('Vehicle unavailable',{exact:true})).toBeVisible();
    await expect(upload).toHaveCount(0);
    await expect(verificationNavigation.getByRole('link',{name:'Badge status',exact:true})).toBeVisible();
    for(let index=0;index<2;index++){
      if(index===0){
        let releaseScripts=()=>{};
        const scriptsReady=new Promise<void>(resolve=>{releaseScripts=resolve;});
        const pattern='**/_next/static/**/*.js';
        await page.route(pattern,async(route:any)=>{await scriptsReady;await route.continue();});
        try{
          await page.goto(`/app/verification?truck=${vehicles[index]}`,{waitUntil:'commit'});
          await expect(page.getByLabel('Document type',{exact:true})).toBeDisabled();
          await expect(page.getByLabel('Profile, driver, or vehicle',{exact:true})).toBeDisabled();
        }finally{releaseScripts();}
      }else await page.goto(`/app/verification?truck=${vehicles[index]}`);
      await page.getByLabel('Document type',{exact:true}).selectOption('VEHICLE_AUTHORIZATION');
      await expect(page.getByLabel('Document type',{exact:true})).toHaveValue('VEHICLE_AUTHORIZATION');
      await expect(page.getByLabel('Profile, driver, or vehicle',{exact:true})).toHaveValue(`VEHICLE:${vehicles[index]}`);
      await expect(page.locator('input[name=relatedVehicleId]')).toHaveValue(vehicles[index]);
      await chooseDate(page,'Permission expires',new Date(Date.now()+60*86400000).toISOString().slice(0,10));
      await page.getByLabel('Document name',{exact:true}).fill(`${marker}-${index}`);
      await page.getByLabel('Document file',{exact:true}).setInputFiles({name:'synthetic-authorization.png',mimeType:'image/png',buffer:bytes});
      await page.getByRole('button',{name:'Submit for review',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'Document submitted for review.'})).toBeVisible();
      expect(new URL(page.url()).searchParams.get('view')).toBe('submit');
      expect(new URL(page.url()).searchParams.get('truck')).toBe(vehicles[index]);
      await expect(page.getByRole('heading',{name:'Badge status',exact:true})).toHaveCount(0);
      const stored=checked(await service.from('verification_requests').select('id,status').eq('submitted_by',actor.id).eq('related_vehicle_id',vehicles[index]).single());
      await deniedReview(page,`/api/admin/verifications/${stored.id}`,{status:'APPROVED'});
      expect(checked(await service.from('verification_requests').select('status').eq('id',stored.id).single()).status).toBe('PENDING');
      await page.reload();
      await expect(page.getByText('Documents already awaiting review are excluded from the choices below. Check Request history for updates.')).toBeVisible();
      await verificationNavigation.getByRole('link',{name:'Request history',exact:true}).click();
      await expect(page.getByText(`${marker}-${index}`,{exact:true})).toBeVisible();
      await expect(upload).toHaveCount(0);
      await page.goto(`/app/verification?truck=${vehicles[index]}`);
      await expect(page.getByLabel('Document type',{exact:true})).toBeEnabled();
      await expect(page.getByLabel('Document type',{exact:true}).locator('option[value=VEHICLE_AUTHORIZATION]')).toHaveCount(0);
      await expect(page.getByLabel('Document type',{exact:true}).locator('option[value=VEHICLE_OWNERSHIP]')).toHaveCount(1);
      await page.screenshot({path:info.outputPath(`pending-document-${index}.png`),fullPage:true});
      let review=await openReview(admin.page,'documents',stored.id,marker);
      const reviewDialog=admin.page.getByRole('dialog',{name:'Review document',exact:true});
      await reviewDialog.getByRole('button',{name:'Close editor',exact:true}).click();await expect(reviewDialog).toHaveCount(0);
      const file=review.row.getByRole('link',{name:'Open private document'});const href=await file.getAttribute('href');
      const popupPromise=admin.page.waitForEvent('popup');await file.click();const popup=await popupPromise;await popup.waitForLoadState();await popup.close();
      const response=await admin.page.request.get(href);expect(response.status()).toBe(200);expect((await response.body()).equals(bytes)).toBe(true);
      expect((await guest.request.get(href)).status()).toBe(401);
      await review.row.getByRole('button',{name:'Review document',exact:true}).click();await expect(reviewDialog).toBeVisible();await expect(review.form).toBeVisible();
      if(index===1){
        await review.form.getByLabel('Review note').fill('Please confirm the truck details.');await review.form.getByRole('button',{name:'Request more information',exact:true}).click();
        expectContext(admin.page,'documents',marker,'PENDING');
        expect(checked(await service.from('verification_requests').select('status,review_note').eq('id',stored.id).single())).toMatchObject({status:'MORE_INFO',review_note:'Please confirm the truck details.'});
        review=await openReview(admin.page,'documents',stored.id,marker,'MORE_INFO');
      }
      await review.form.getByLabel('Review note').fill('Authorization checked for this truck.');await review.form.getByRole('button',{name:'Approve',exact:true}).click();
      expectContext(admin.page,'documents',marker,index===1?'MORE_INFO':'PENDING');await expect(admin.page.locator('.alert.success')).toBeVisible();
      expect(checked(await service.from('verification_requests').select('status,review_note').eq('id',stored.id).single())).toMatchObject({status:'APPROVED',review_note:'Authorization checked for this truck.'});
      await deniedReview(admin.page,`/api/admin/verifications/${stored.id}`,{status:'REJECTED',returnTo:`/admin/reviews?tab=documents&status=APPROVED&q=${marker}&page=1`});
      expect(checked(await service.from('verification_requests').select('status').eq('id',stored.id).single()).status).toBe('APPROVED');
    }
    await admin.page.goto(`/admin/reviews?tab=documents&status=APPROVED&q=${marker}`,{waitUntil:'domcontentloaded'});await expect(admin.page.getByRole('heading',{name:'Review Center',exact:true})).toBeVisible();await expect(admin.page.locator('.admin-review-row')).toHaveCount(2);
    await expect(admin.page.locator('.admin-review-row .verification-review-actions')).toHaveCount(0);await admin.page.screenshot({path:info.outputPath('reviewed-documents.png'),fullPage:true});
  }finally{await admin?.context.close().catch(()=>{});await guest?.close().catch(()=>{});await cleanProvider(service,actor,vehicles);}
});

test('retired payment review cannot mutate retained proof or subscription history',async({page,browser}:{page:any;browser:any},info:any)=>{
 const service=localAuditService(),actor=await auditProvider(service,'review-payment'),proofId=randomUUID(),planId=randomUUID();let admin:any;
 try{
  // New providers have no billing rows. Deliberately retain an expired synthetic
  // subscription to test the retired review endpoint's history boundary.
  checked(await service.from('plans').insert({id:planId,code:`history-${actor.suffix}`,name:'Synthetic historical plan',audience:'DRIVER',active:false}));
  const subscription=checked(await service.from('subscriptions').insert({provider_profile_id:actor.provider_profile_id,plan_id:planId,status:'PAYMENT_UNDER_REVIEW',billing_model:'FLAT_MONTHLY',starts_at:'2025-01-01T00:00:00Z',ends_at:'2025-02-01T00:00:00Z'}).select('*').single());
  checked(await service.from('payment_proofs').insert({id:proofId,subscription_id:subscription.id,amount_minor:125050,reference:`review-payment-${actor.suffix}`,status:'PENDING'}));
  await auditLogin(page,actor.email);expect((await page.request.post(`/api/admin/payment-proofs/${proofId}`,{form:{status:'APPROVED'}})).status()).toBe(403);
  admin=await adminBrowser(browser,page,info);const denied=await admin.page.request.post(`/api/admin/payment-proofs/${proofId}`,{form:{status:'APPROVED'}});
  expect(denied.status()).toBe(410);expect((await denied.json()).error).toBe('This feature is no longer available.');
  expect(checked(await service.from('payment_proofs').select('status').eq('id',proofId).single()).status).toBe('PENDING');
  expect(checked(await service.from('subscriptions').select('*').eq('id',subscription.id).single())).toEqual(subscription);
  await admin.page.goto('/admin/reviews',{waitUntil:'domcontentloaded'});await expect(admin.page.getByRole('heading',{name:'Review Center',exact:true})).toBeVisible();await expect(admin.page.getByRole('link',{name:'Payments',exact:true})).toHaveCount(0);
  await admin.page.screenshot({path:info.outputPath('payment-review-retired.png')});
 }finally{await admin?.context.close().catch(()=>{});checked(await service.from('payment_proofs').delete().eq('id',proofId));await cleanProvider(service,actor,[proofId]);checked(await service.from('plans').delete().eq('id',planId));}
});

test('rating decisions preserve publication rules, require authority and retain their queue',async({page,browser}:{page:any;browser:any},info:any)=>{
  test.setTimeout(120000);const service=localAuditService();const actor=await auditProvider(service,'review-rating');const ids:string[]=[],proofs:Array<{shipmentId:string;path:string}>=[];let admin:any,removedShipmentCode='';
  try{
    const vehicle=checked(await service.rpc('create_provider_vehicle',{actor_user_id:actor.id,command:{use_basis:'OWNED',make:'Audit',model:'Rating review',plate:`TEST-${actor.suffix}`,cargo_configuration:'Mini Box Truck'}}));ids.push(vehicle.id);
    expect(checked(await service.rpc('set_provider_driving_mode',{actor_user_id:actor.id,requested_drives_truck:true}))).toBe(true);
    await updateFleetDriverAccess(actor,actor.id,{vehicleId:vehicle.id,canManageCapacity:true,canManageTracking:true});
    const origin=checked(await service.from('place_catalog').select('id').eq('normalized_name','addis ababa').limit(1).single());const destination=checked(await service.from('place_catalog').select('id').eq('normalized_name','adama').limit(1).single());
    await auditLogin(page,actor.email);admin=await adminBrowser(browser,page,info);
    for(const resolution of ['UPHELD','REMOVED']){
      const ownerEmail=`rating-${randomUUID()}@example.test`;
      const shipment=await createProviderShipment(actor,{expectedDeliveryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),vehicleId:vehicle.id,originPlaceRef:origin.id,destinationPlaceRef:destination.id,passingPlaceRef:checked(await service.from('place_catalog').select('id').eq('normalized_name','dire dawa').limit(1).single()).id,cargoSummary:`Synthetic review ${actor.suffix}`,customerEmail:ownerEmail,trackingMode:'STATUS_ONLY'});ids.push(shipment.id);
      if(resolution==='REMOVED')removedShipmentCode=shipment.code;
      const proofFor=async(status:'LOADING'|'UNLOADING')=>{
        const {captureId}=await beginTrackingProofCapture(actor.id,shipment.id,status);
        const photo=await prepareCameraPhoto(new File([readFileSync('public/icon-192.png')],'synthetic-proof.png',{type:'image/png'}),'shipment-proof.jpg');
        const stored=await storePrivateUpload(photo,'tracking-proof');
        if(!stored)throw Error('SYNTHETIC_FRESH_PROOF_UPLOAD_MISSING');
        proofs.push({shipmentId:shipment.id,path:stored.path});
        return {stored,captureId};
      };
      const loading=await proofFor('LOADING');
      await updateProviderShipmentStatus(actor,shipment.id,'LOADING','Synthetic loading',loading.stored,null,loading.captureId);
      await updateProviderShipmentStatus(actor,shipment.id,'IN_TRANSIT','Synthetic transit');
      const unloading=await proofFor('UNLOADING');
      expect(unloading.captureId).not.toBe(loading.captureId);
      await updateProviderShipmentStatus(actor,shipment.id,'UNLOADING','Synthetic unloading',unloading.stored,null,unloading.captureId);
      const ownerContext=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize(),extraHTTPHeaders:{'x-forwarded-for':'127.0.0.247'}});
      try{const owner=await ownerContext.newPage();const ownerSession=await auditTrackingOwnerLogin(owner,ownerEmail,shipment.id);const approval=owner.waitForResponse((response:any)=>response.request().method()==='POST'&&new URL(response.url()).pathname===`/api/tracking/sessions/${ownerSession.id}/approve`);await owner.getByRole('button',{name:'Approve unloading',exact:true}).click();const approved=await approval;expect(approved.status()).toBe(200);await approved.finished();}finally{await ownerContext.close();}
      const reviewId=randomUUID();ids.push(reviewId);checked(await service.from('provider_reviews').insert({id:reviewId,shipment_id:shipment.id,provider_profile_id:actor.provider_profile_id,rating:2,note:'Synthetic review evidence',status:'PUBLISHED',dispute_status:'PENDING',dispute_reason:'Please inspect this synthetic review.'}));
      await deniedReview(page,`/api/admin/ratings/${reviewId}`,{status:resolution,reviewNote:'Provider cannot moderate.'});
      expect(checked(await service.from('provider_reviews').select('status,dispute_status').eq('id',reviewId).single())).toMatchObject({status:'PUBLISHED',dispute_status:'PENDING'});
      const {form}=await openReview(admin.page,'ratings',reviewId,'');await form.getByLabel('Decision note').fill('Reviewed the shipment and customer evidence.');
      await form.getByRole('button',{name:resolution==='UPHELD'?'Uphold review':'Remove review',exact:true}).click();expectContext(admin.page,'ratings','','PENDING');await expect(admin.page.locator('.alert.success')).toBeVisible();
      const reviewed=checked(await service.from('provider_reviews').select('status,dispute_status,review_note').eq('id',reviewId).single());expect(reviewed).toMatchObject({status:resolution==='UPHELD'?'PUBLISHED':'REMOVED',dispute_status:resolution,review_note:'Reviewed the shipment and customer evidence.'});
      await deniedReview(admin.page,`/api/admin/ratings/${reviewId}`,{status:resolution==='UPHELD'?'REMOVED':'UPHELD',reviewNote:'Cannot replay terminal decision.'});
      expect(checked(await service.from('provider_reviews').select('status,dispute_status,review_note').eq('id',reviewId).single())).toEqual(reviewed);
    }
    await admin.page.goto('/admin/reviews?tab=ratings&status=REMOVED',{waitUntil:'domcontentloaded'});await expect(admin.page.getByRole('heading',{name:'Review Center',exact:true})).toBeVisible();await expect(admin.page.getByLabel('Status',{exact:true})).toHaveValue('REMOVED');
    expect(removedShipmentCode).toBeTruthy();const retained=admin.page.locator('.admin-review-row').filter({has:admin.page.locator(`a[href="/admin/operations?view=TRACKING&q=${encodeURIComponent(removedShipmentCode)}"]`)});await expect(retained).toHaveCount(1);await expect(retained.getByRole('button',{name:'Review rating',exact:true})).toHaveCount(0);
    await admin.page.screenshot({path:info.outputPath('reviewed-rating.png'),fullPage:true});
  }finally{await admin?.context.close().catch(()=>{});await cleanProvider(service,actor,ids,proofs);}
});

// FEAT-REV-001 / FEAT-PLY-001 / NR-43. Run against the reviewed143 catalogue.
// Completed Tracking rows are a synthetic setup for this moderation scenario;
// this case does not claim to exercise Tracking creation, proof or OTP flows.
test('independent content holds survive rating decisions and revoked Trust cannot restore them',async({page,browser},info)=>{
  test.setTimeout(180000);
  const startedAt=Date.now(),budgetMs=info.timeout,elapsed=()=>Math.max(0,Date.now()-startedAt);
  type ContentReceipt={status:number|null;elapsedMs:number|null;category:'NOT_RECEIVED'|'SUCCESS'|'ERROR'|'BOTH'|'NONE'|'MALFORMED';reason:'NONE'|'REVIEWED'|'FORBIDDEN'|'RATE_LIMITED'|'INVALID_INPUT'|'COMMAND_REJECTED'|'UNKNOWN'};
  let lastContent:ContentReceipt={status:null,elapsedMs:null,category:'NOT_RECEIVED',reason:'NONE'};
  function contentReceipt(response:{status():number;headers():Record<string,string>}){
    let category:ContentReceipt['category']='MALFORMED',reason:ContentReceipt['reason']='UNKNOWN';
    try{
      const query=new URL(response.headers().location).searchParams,success=query.has('success'),error=query.has('error');
      category=success&&error?'BOTH':success?'SUCCESS':error?'ERROR':'NONE';
      const reasons=new Map<string,ContentReceipt['reason']>([['You do not have access to that report.','FORBIDDEN'],['Please wait before trying again.','RATE_LIMITED'],['Choose a decision and enter a review note.','INVALID_INPUT'],['The report could not be changed. Refresh its current state.','COMMAND_REJECTED']]);
      reason=error?reasons.get(query.get('error')||'')||'UNKNOWN':success&&query.get('success')==='Content report reviewed.'?'REVIEWED':'UNKNOWN';
    }catch{}
    lastContent={status:response.status(),elapsedMs:elapsed(),category,reason};
  }
  const service=localAuditService(),suffix=randomUUID().slice(0,8),handle=`moderation-ui-${suffix}`;
  const contexts:BrowserContext[]=[],signouts:Array<()=>Promise<unknown>>=[],shipmentIds:string[]=[],reviewIds=[randomUUID(),randomUUID(),randomUUID()],reportIds:string[]=[];
  let providerUserId='',providerId='',trustId='',truckId='',stage='FIXTURES',operation='FIXTURE_SETUP';
  const noteA=`Synthetic held review A ${suffix}`,noteB=`Synthetic held review B ${suffix}`,controlNote=`Synthetic unchanged control ${suffix}`;
  async function publicProjection(count:number,average:number){
    operation='PUBLIC_API_PROJECTION';
    const response=await page.request.get(`/api/mobile/public/providers/${handle}`);expect(response.status()).toBe(200);
    const data=await response.json();expect(data.reviewCount).toBe(count);expect(data.averageRating).toBe(average);
    expect(data.reviews).toEqual([]);
    for(const privateValue of [...reviewIds,noteA,noteB,controlNote])expect(JSON.stringify(data)).not.toContain(privateValue);
    operation='PUBLIC_PAGE_NAVIGATION';const document=await page.goto(`/providers/${handle}`,{waitUntil:'domcontentloaded'});expect(document?.status()).toBe(200);
    operation='PUBLIC_VISIBLE_RATING';
    await auditOpenRecordTask(page,'Verified shipment reviews','Shipment ratings');
    const about=page.getByRole('dialog',{name:'Verified shipment reviews',exact:true});
    await expect(about.getByRole('heading',{name:'Verified shipment reviews',exact:true})).toBeVisible();
    const summary=about.locator('.provider-profile-rating');
    await expect(summary.locator('strong')).toHaveText(`${average} / 5`);
    await expect(summary.locator('p')).toHaveText(`Based on the latest ${count} verified shipment ratings.`);
    for(const note of [noteA,noteB,controlNote])await expect(page.getByText(note,{exact:true})).toHaveCount(0);
    await about.getByRole('button',{name:'Close',exact:true}).click();
  }
  async function contentForm(control:Page,id:string){
    operation='CONTENT_QUEUE_NAVIGATION';await control.goto('/admin/reviews/content?page=999999',{waitUntil:'domcontentloaded'});await expect(control.getByRole('heading',{name:'Content reports',exact:true})).toBeVisible();
    const form=control.locator(`form[action="/api/admin/content/${id}"]`),record=checked(await service.from('content_reports').select('detail').eq('id',id).single()),row=control.locator('section').filter({has:control.getByText(record.detail,{exact:true})});
    // Keep the test bounded without assuming the exact report is on page one.
    for(let n=0;n<10&&!await row.count();n++){
      const next=control.getByRole('link',{name:'Next',exact:true});if(!await next.count())break;await next.click();
    }
    operation='EXACT_CONTENT_ROW';await expect(row).toHaveCount(1);operation='OPEN_CONTENT_REVIEW';await row.getByRole('button',{name:'Review report',exact:true}).click();await expect(control.getByRole('dialog',{name:'Review content report',exact:true})).toBeVisible();await expect(form).toBeVisible();return form;
  }
  async function contentDecision(control:Page,id:string,decision:'HIDE'|'RESTORE'){
    const form=await contentForm(control,id);await form.getByLabel('Decision note',{exact:true}).fill('Synthetic content decision for the moderation workflow.');
    const saved=control.waitForResponse(response=>new URL(response.url()).pathname===`/api/admin/content/${id}`&&response.request().method()==='POST');
    lastContent={status:null,elapsedMs:null,category:'NOT_RECEIVED',reason:'NONE'};
    operation='SUBMIT_CONTENT_'+decision;await form.getByRole('button',{name:decision==='HIDE'?'Hide reported content':'Restore reviewed content',exact:true}).click();
    operation='CONTENT_DECISION_REDIRECT';contentReceipt(await saved);expect(lastContent.status).toBe(303);expect(lastContent.category).toBe('SUCCESS');expect(lastContent.reason).toBe('REVIEWED');
    operation='CONTENT_DECISION_FEEDBACK';await expect(control.locator('.alert.success')).toBeVisible();
    operation='PERSISTED_CONTENT_DECISION';
    expect(checked(await service.from('content_reports').select('status').eq('id',id).single()).status).toBe(decision==='HIDE'?'HIDDEN':'RESTORED');
  }
  async function ratingDecision(control:Page,id:string,resolution:'UPHELD'|'REMOVED'){
    operation='RATING_QUEUE_AND_FORM';
    const {form}=await openReview(control,'ratings',id,'');await form.getByLabel('Decision note',{exact:true}).fill('Synthetic rating decision retains its independent restrictions.');
    operation='SUBMIT_RATING_'+resolution;await form.getByRole('button',{name:resolution==='UPHELD'?'Uphold review':'Remove review',exact:true}).click();
    await expect(control.locator('.alert.success')).toBeVisible();
    operation='PERSISTED_RATING_DECISION';
    expect(checked(await service.from('provider_reviews').select('dispute_status').eq('id',id).single()).dispute_status).toBe(resolution);
  }
  async function report(reviewId:string){
    operation='SUBMIT_SYNTHETIC_CONTENT_REPORT';
    const id=checked(await service.rpc('submit_content_report',{provider_handle:handle,visitor_digest:(randomUUID()+randomUUID()).replaceAll('-',''),report_category:'REVIEW',report_detail:`Synthetic independent content restriction ${suffix}-${reportIds.length+1}.`,target_review_id:reviewId}));
    reportIds.push(id);return id;
  }
  try{
    providerUserId=checked(await createAuditUser(service,{email:`moderation-provider-${suffix}@example.test`,email_confirm:true})).user.id;
    checked(await service.from('profiles').update({role:'DRIVER',active:true,full_name:'Synthetic moderation provider'}).eq('id',providerUserId));
    providerId=checked(await service.from('provider_profiles').insert({user_id:providerUserId,business_name:'Synthetic moderation provider',handle,public_visibility:'PUBLIC'}).select('id').single()).id;
    checked(await service.from('company_pages').insert({provider_profile_id:providerId,published:true}));
    truckId=checked(await service.from('vehicles').insert({provider_profile_id:providerId,label:'Synthetic moderation truck',make:'Synthetic',model:'Moderation',category:'LIGHT',cargo_configuration:'Pickup truck',active:true,use_basis:'OWNED'}).select('id').single()).id;
    const places=checked(await service.from('place_catalog').select('id,name,latitude,longitude').order('id').limit(2));expect(places).toHaveLength(2);
    for(let i=0;i<3;i++){
      const id=randomUUID();shipmentIds.push(id);
      checked(await service.from('provider_shipments').insert({id,code:`MU-${id.slice(0,12)}`,provider_profile_id:providerId,assigned_vehicle_id:truckId,assigned_driver_user_id:providerUserId,origin:places[0].name,origin_place_ref:places[0].id,origin_lat:places[0].latitude,origin_lng:places[0].longitude,destination:places[1].name,destination_place_ref:places[1].id,destination_lat:places[1].latitude,destination_lng:places[1].longitude,cargo_summary:'Synthetic completed moderation fixture',shipper_email:`moderation-owner-${suffix}@example.test`,receiver_email:`moderation-owner-${suffix}@example.test`,operational_status:'COMPLETED',completed_at:new Date().toISOString(),created_by:providerUserId}));
      checked(await service.from('provider_reviews').insert({id:reviewIds[i],shipment_id:id,provider_profile_id:providerId,rating:i===2?5:2,note:[noteA,noteB,controlNote][i],status:'PUBLISHED',...(i<2?{dispute_status:'PENDING',dispute_reason:'Synthetic pending rating dispute.'}:{})}));
    }
    trustId=checked(await createAuditUser(service,{email:`moderation-trust-${suffix}@example.test`,email_confirm:true})).user.id;
    checked(await service.from('profiles').update({role:'SUPPORT',active:true,full_name:'Synthetic Trust reviewer'}).eq('id',trustId));
    // Exact paused staff fixture; no provisioning/availability command may route
    // another local conversation while preparing a moderation test.
    checked(await service.from('support_agent_profiles').insert({user_id:trustId,active:true,available:false,can_manage_support:false,can_manage_trust:true}));
    const admin=checked(await service.from('profiles').select('id').eq('role','ADMIN').eq('active',true).limit(1).single());
    const staffViewport={baseURL:info.project.use.baseURL,viewport:page.viewportSize()!,isMobile:Boolean(info.project.use.isMobile),hasTouch:Boolean(info.project.use.hasTouch)};
    const trustContext=await browser.newContext(staffViewport);contexts.push(trustContext);
    const control=await trustContext.newPage();signouts.push(await localSupportLogin(control,trustId));
    const adminContext=await browser.newContext(staffViewport);contexts.push(adminContext);
    const owner=await adminContext.newPage();signouts.push(await localSupportLogin(owner,admin.id));
    const controlBefore=checked(await service.from('provider_reviews').select('*').eq('id',reviewIds[2]).single());
    expect((await page.request.get('/api/mobile/public/providers/'+handle)).status()).toBe(404);
    signouts.push(await localSupportLogin(page,providerUserId));
    stage='INITIAL_PUBLIC_PROJECTION';await publicProjection(3,3);
    const first=await report(reviewIds[0]),second=await report(reviewIds[0]);
    stage='TWO_CONTENT_HOLDS';await contentDecision(control,first,'HIDE');await contentDecision(control,second,'HIDE');await publicProjection(2,3.5);
    stage='UPHOLD_WITH_CONTENT_HOLDS';await ratingDecision(control,reviewIds[0],'UPHELD');await publicProjection(2,3.5);
    stage='ONE_CONTENT_RESTORE';await contentDecision(control,first,'RESTORE');await publicProjection(2,3.5);
    expect(checked(await service.from('content_reports').select('status').eq('id',second).single()).status).toBe('HIDDEN');
    stage='FINAL_CONTENT_RESTORE';await contentDecision(control,second,'RESTORE');await publicProjection(3,3);
    expect(checked(await service.from('provider_reviews').select('dispute_status').eq('id',reviewIds[0]).single()).dispute_status).toBe('UPHELD');
    const third=await report(reviewIds[1]);
    stage='REMOVE_WITH_CONTENT_HOLD';await contentDecision(control,third,'HIDE');await ratingDecision(control,reviewIds[1],'REMOVED');await publicProjection(2,3.5);
    stage='REVOKED_TRUST_STALE_FORM';const stale=await contentForm(control,third);await stale.getByLabel('Decision note',{exact:true}).fill('Synthetic stale Trust attempt must remain denied.');
    checked(await service.from('support_agent_profiles').update({can_manage_trust:false}).eq('user_id',trustId));
    const denied=control.waitForResponse(response=>new URL(response.url()).pathname===`/api/admin/content/${third}`&&response.request().method()==='POST');
    lastContent={status:null,elapsedMs:null,category:'NOT_RECEIVED',reason:'NONE'};
    operation='REVOKED_TRUST_SUBMIT';await stale.getByRole('button',{name:'Restore reviewed content',exact:true}).click();const rejected=await denied;contentReceipt(rejected);expect(rejected.status()).toBe(303);expect(new URL(rejected.headers().location).searchParams.has('error')).toBe(true);
    expect(checked(await service.from('content_reports').select('status').eq('id',third).single()).status).toBe('HIDDEN');await publicProjection(2,3.5);
    stage='OWNER_RESTORE_PRESERVES_RATING_REMOVAL';await contentDecision(owner,third,'RESTORE');await publicProjection(2,3.5);
    expect(checked(await service.from('provider_reviews').select('status,dispute_status').eq('id',reviewIds[1]).single())).toEqual({status:'REMOVED',dispute_status:'REMOVED'});
    expect(checked(await service.from('provider_reviews').select('*').eq('id',reviewIds[2]).single())).toEqual(controlBefore);
  }catch(error){
    let timeout=false,errorCode='UNKNOWN';
    try{
      if(error&&typeof error==='object'){
        const value=error as {name?:unknown;code?:unknown;message?:unknown;matcherResult?:unknown};
        const codes=new Set(['ECONNRESET','ECONNREFUSED','EPIPE','ENOTFOUND','EAI_AGAIN','ENETUNREACH','EHOSTUNREACH','TIMEOUT','ABORTED','UNKNOWN']);
        const message=typeof value.message==='string'?value.message:'';
        timeout=value.name==='TimeoutError'||/\b(?:Timeout:\s*\d+ms|Timeout\s+\d+ms\s+exceeded|Timed out\s+\d+ms|Test timeout of\s+\d+ms)\b/i.test(message);
        const transport=message.match(/^BROWSER_API_REQUEST_(?:GET|POST|PUT|PATCH|DELETE|HEAD|FETCH)_FAILED_([A-Z_]+)$/)?.[1];
        errorCode=transport&&codes.has(transport)?transport:typeof value.code==='string'&&codes.has(value.code)?value.code:timeout?'TIMEOUT':value.name==='AssertionError'||value.matcherResult?'ASSERTION':'UNKNOWN';
        timeout=timeout||errorCode==='TIMEOUT';
      }
    }catch{errorCode='UNKNOWN';}
    const elapsedMs=elapsed(),budgetExhausted=elapsedMs>=budgetMs;
    try{writeFileSync(info.outputPath('review-moderation-conflict-checks.json'),JSON.stringify({stage,operation,elapsedMs,budgetMs,timeout:timeout||budgetExhausted,budgetExhausted,errorCode,lastContent},null,2),{mode:0o600});}
    catch{throw Error('REVIEW_MODERATION_CONFLICT_FAILED: '+stage+' / '+operation+' / RECEIPT_UNAVAILABLE');}
    throw Error('REVIEW_MODERATION_CONFLICT_FAILED: '+stage+' / '+operation+' / '+errorCode);
  }
  finally{
    let cleanupFailures=0;
    async function clean(operation:()=>Promise<unknown>){try{await operation();}catch{cleanupFailures++;}}
    for(const signout of signouts)await clean(signout);
    for(const context of contexts)await clean(()=>context.close());
    if(providerId)await clean(async()=>checked(await service.from('content_reports').delete().eq('provider_profile_id',providerId)));
    await clean(async()=>checked(await service.from('provider_reviews').delete().in('id',reviewIds)));
    if(shipmentIds.length)await clean(async()=>checked(await service.from('provider_shipments').delete().in('id',shipmentIds)));
    if(truckId)await clean(async()=>checked(await auditDeleteVehicles(service,'id',truckId)));
    const entities=[providerUserId,providerId,trustId,truckId,...shipmentIds,...reviewIds,...reportIds].filter(Boolean);
    if(entities.length)await clean(async()=>checked(await service.from('audit_logs').delete().in('entity_id',entities)));
    for(const id of [providerUserId,trustId].filter(Boolean)){
      await clean(async()=>checked(await service.from('audit_logs').delete().eq('actor_user_id',id)));
      await clean(async()=>checked(await service.auth.admin.deleteUser(id)));
    }
    if(providerId)await clean(async()=>expect(checked(await service.from('content_reports').select('id').eq('provider_profile_id',providerId))).toHaveLength(0));
    if(providerId)await clean(async()=>expect(checked(await service.from('provider_profiles').select('id').eq('id',providerId))).toHaveLength(0));
    if(providerId)await clean(async()=>expect(checked(await service.from('company_pages').select('id').eq('provider_profile_id',providerId))).toHaveLength(0));
    if(trustId)await clean(async()=>expect(checked(await service.from('support_agent_profiles').select('user_id').eq('user_id',trustId))).toHaveLength(0));
    if(shipmentIds.length)await clean(async()=>expect(checked(await service.from('provider_shipments').select('id').in('id',shipmentIds))).toHaveLength(0));
    await clean(async()=>expect(checked(await service.from('provider_reviews').select('id').in('id',reviewIds))).toHaveLength(0));
    if(truckId)await clean(async()=>expect(checked(await service.from('vehicles').select('id').eq('id',truckId))).toHaveLength(0));
    for(const id of [providerUserId,trustId].filter(Boolean))await clean(async()=>expect(checked(await service.from('profiles').select('id').eq('id',id))).toHaveLength(0));
    if(cleanupFailures)throw Error('REVIEW_MODERATION_CONFLICT_FAILED: EXACT_CLEANUP');
  }
});

// Only newly created local CUSTOMER fixtures are removed after shipment/proof cleanup.
test.afterEach(async()=>{await cleanupTrackingOwnerFixtures();});
