import {createProviderShipment} from '../../src/lib/provider-tracking.js';
import {registeredLogisticsOwner,cleanupTrackingOwnerFixtures} from './tracking-session-fixtures';
import {auditOpenTrackingProgress,auditOpenShipmentTask} from './audit-helpers';
import {auditDeleteVehicles} from './audit-helpers';
import {test,expect} from './browser-test';
import {randomUUID} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {localDatabase} from './tracking-local-database';
import {localAuditService,checked,auditLogin,auditProvider,auditTrackingOwnerLogin} from './audit-helpers';
import {createProviderVehicle,updateFleetDriverAccess} from '../../src/lib/fleet.js';

import {cleanupFixtureProofs} from './tracking-proof-cleanup.mjs';
import {stageTrackingCameraPhoto,trackingCameraLaunchOptions} from './tracking-camera-helper';

// A normal account notification never grants anonymous Tracking access.
async function completionNotification(email:string,requestedAt:number,origin:string){
  for(let attempt=0;attempt<40;attempt++){
    const inbox=await (await fetch('http://127.0.0.1:55324/api/v1/messages')).json();
    const message=(inbox.messages||[]).find((item:any)=>item.Subject==='Your Loadgistic delivery record'
      &&new Date(item.Created).getTime()>=requestedAt-2000
      &&item.To?.some((to:any)=>to.Address===email));
    if(message){
      const detail=await (await fetch(`http://127.0.0.1:55324/api/v1/message/${encodeURIComponent(message.ID)}`)).json();
      const text=String(detail.Text||''),html=String(detail.HTML||''),target=new URL('/login?from=tracking',origin).toString();
      expect(text).toContain('leave a review');expect(text).toContain('Sign in to your Loadgistic account');
      expect(text.split(/\r?\n/).map((line:string)=>line.trim())).toContain(target);
      expect([...html.matchAll(/<a href="([^"]+)"/g)].map(match=>match[1])).toEqual([target]);
      expect(html).toContain('<span lang="en">Open your shipments</span>');
      expect(text).not.toMatch(/LG-RV-|Tracking code|verify this email|six-digit|no new code/i);return target;
    }
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  throw new Error('Synthetic registered customer did not receive its completion notification.');
}

test.use({actionTimeout:15_000,trace:'off',screenshot:'off',launchOptions:trackingCameraLaunchOptions});

test('completed delivery notifies its registered owner and accepts exactly one account review',async({page,browser}:{page:any;browser:any},info:any)=>{
  // Two actors, camera proof, email readback and exact teardown share this
  // budget. Keep per-action deadlines strict, including on a cold dev server.
  test.setTimeout(240000);
  const service=localAuditService();let actor:any;let vehicleId='';let shipmentId='';let ownerContext:any;
  const owned={actorId:'',providerId:'',vehicleId:'',shipmentId:'',ownerId:'',ownerCreated:false,sessionId:''};
  const recordOwned=()=>writeFileSync(info.outputPath('completion-owned.json'),JSON.stringify(owned,null,2),{mode:0o600});
  recordOwned();
  try{
    actor=await auditProvider(service,'demo-review');
    owned.actorId=actor.id;owned.providerId=actor.provider_profile_id;recordOwned();
    const vehicle=await createProviderVehicle(actor,{useBasis:'OWNED',make:'Toyota',model:'Review audit',plate:`TEST-${actor.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false});
    vehicleId=vehicle.id;
    owned.vehicleId=vehicleId;recordOwned();
    expect(checked(await service.rpc('set_provider_driving_mode',{actor_user_id:actor.id,requested_drives_truck:true}))).toBe(true);
    await updateFleetDriverAccess(actor,actor.id,{vehicleId,canManageCapacity:true,canManageTracking:true});
    const origin=checked(await service.from('place_catalog').select('id').eq('normalized_name','addis ababa').limit(1).single());
    const destination=checked(await service.from('place_catalog').select('id').eq('normalized_name','adama').limit(1).single());
    const email=`completion-${randomUUID()}@example.test`;
    const trackingOwner=await registeredLogisticsOwner(service,email);
    owned.ownerId=trackingOwner.id;owned.ownerCreated=trackingOwner.created;recordOwned();
    const shipment=await createProviderShipment(actor,{expectedDeliveryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),vehicleId,originPlaceRef:origin.id,destinationPlaceRef:destination.id,passingPlaceRef:checked(await service.from('place_catalog').select('id').eq('normalized_name','dire dawa').limit(1).single()).id,cargoSummary:'Synthetic demo completion',customerEmail:'',trackingMode:'STATUS_ONLY'});
    shipmentId=shipment.id;
    owned.shipmentId=shipmentId;recordOwned();
    await auditLogin(page,actor.email);await page.goto(`/app/provider-shipments/${shipmentId}`);
    await auditOpenShipmentTask(page,'Shipment details');
    const details=page.getByRole('dialog',{name:'Shipment details',exact:true});
    await details.getByLabel('Logistics team email',{exact:true}).fill(email);
    const attachment=page.waitForResponse((r:any)=>new URL(r.url()).pathname==='/api/tracking/sessions/partner'&&r.request().method()==='POST');
    await details.getByRole('button',{name:'Add partner',exact:true}).click();
    expect((await attachment).status()).toBe(200);
    await expect(page.getByText(email,{exact:true}).first()).toBeVisible({timeout:15000});
    await page.reload();
    await expect(page.getByRole('button',{name:'Add partner',exact:true})).toHaveCount(0);
    const repeatedAttachment=await page.request.post('/api/tracking/sessions/partner',{data:{shipmentId,email}});
    expect(repeatedAttachment.status()).toBe(409);
    const completedAfter=Date.now();
    for(const [status,label] of [['TO_PICKUP','Going to pickup'],['LOADING','Loading'],['IN_TRANSIT','En route'],['UNLOADING','Unloading']]){
      await auditOpenTrackingProgress(page);
      await page.locator(`input[name=nextStatus][value=${status}]`).check();
      if(['LOADING','UNLOADING'].includes(status))await stageTrackingCameraPhoto(page);
      // Native POST redirects stream the workspace shell before the result.
      // Await this submission's full destination response, not a prior flash.
      const destination=page.waitForResponse((response:any)=>{
        const url=new URL(response.url());
        return response.request().isNavigationRequest()&&url.pathname===`/app/provider-shipments/${shipmentId}`&&url.searchParams.has('success');
      },{timeout:30000});
      await page.getByRole('button',{name:`Save ${label}`,exact:true}).click({noWaitAfter:true});
      const saved=await destination;expect(saved.status()).toBe(200);await saved.finished();
      await expect(page.locator('.alert.success')).toContainText(status==='COMPLETED'?'Tracking complete.':'Tracking status updated.');
      expect(checked(await service.from('provider_shipments').select('operational_status').eq('id',shipmentId).single()).operational_status).toBe(status);
    }
    await expect(page.locator('input[name=nextStatus][value=COMPLETED]')).toHaveCount(0);
    ownerContext=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize()!,isMobile:Boolean(info.project.use.isMobile),hasTouch:Boolean(info.project.use.hasTouch),extraHTTPHeaders:{'x-forwarded-for':'127.0.0.248'}});
    const customer=await ownerContext.newPage();const ownerSession=await auditTrackingOwnerLogin(customer,email,shipmentId);
    owned.sessionId=ownerSession.id;recordOwned();
    await customer.goto('/app/tracking');
    const currentRow=customer.getByRole('button').filter({hasText:ownerSession.reference});
    await expect(currentRow.locator('.status')).toHaveText('Unloading');
    await currentRow.click();
    await customer.getByRole('button',{name:'Shipment progress',exact:true}).click();
    const progress=customer.getByRole('dialog',{name:'Shipment progress',exact:true});
    const openProof=progress.getByRole('listitem').filter({has:customer.getByText('Unloading',{exact:true})}).getByRole('button',{name:'Open proof',exact:true});
    await expect(openProof).toBeVisible();
    const [proofResponse]=await Promise.all([
      customer.waitForResponse((response:any)=>new URL(response.url()).pathname.startsWith(`/api/tracking/sessions/${ownerSession.id}/proof/`)),
      openProof.click()
    ]);
    expect(proofResponse.status()).toBe(200);
    const proof=customer.getByRole('dialog',{name:'Shipment proof',exact:true});
    const photo=proof.getByRole('img',{name:'Shipment proof photo',exact:true});
    await expect(photo).toBeVisible();
    await expect.poll(()=>photo.evaluate((image:HTMLImageElement)=>image.complete&&image.naturalWidth>0)).toBe(true);
    await proof.getByRole('button',{name:'Close proof',exact:true}).click();
    await progress.getByRole('button',{name:'Close',exact:true}).click();
    const approval=customer.waitForResponse((response:any)=>{
      const url=new URL(response.url());
      return response.request().method()==='POST'&&url.pathname===`/api/tracking/sessions/${ownerSession.id}/approve`;
    });
    await customer.getByRole('button',{name:'Approve unloading',exact:true}).click();
    const approved=await approval;expect(approved.status()).toBe(200);await approved.finished();
    await customer.getByRole('button',{name:'Back',exact:true}).click();
    await expect(currentRow.locator('.status')).toHaveText('Completed');
    const handover=checked(await service.from('provider_shipments').select('operational_status,handover_approved_at').eq('id',shipmentId).single());
    expect(handover.operational_status).toBe('COMPLETED');expect(handover.handover_approved_at).toBeTruthy();
    // The provider returns to the same open record after the owner's decision.
    // A notification alone must not leave its status and next action stale.
    await page.bringToFront();
    await expect(page.getByText('Completed',{exact:true}).first()).toBeVisible({timeout:20000});
    await expect(page.getByText('Waiting for shipment owner approval',{exact:true})).toHaveCount(0);
    await page.screenshot({path:info.outputPath('provider-confirmed-completion.png'),fullPage:true});
    await customer.bringToFront();
    const notificationTarget=await completionNotification(email,completedAfter,new URL(customer.url()).origin);
    expect(notificationTarget).toBe(new URL('/login?from=tracking',customer.url()).toString());
    const scope=checked(await service.from('tracking_sharing_controls').select('business_workspace_id').eq('shipment_id',shipmentId).single());
    expect(scope.business_workspace_id).toBeTruthy();
    // Verify the actual list read from the notification landing page, including
    // its team boundary. A redirect through personal Tracking can be transient.
    const [ownerList]=await Promise.all([
      customer.waitForResponse((response:any)=>{
        const url=new URL(response.url());
        return response.request().method()==='GET'&&url.pathname==='/api/tracking/sessions'
          &&url.searchParams.get('workspaceId')===scope.business_workspace_id&&url.searchParams.get('page')==='1';
      },{timeout:30_000}),
      customer.goto(notificationTarget,{waitUntil:'domcontentloaded'})
    ]);
    await expect(customer).toHaveURL((url:URL)=>url.pathname==='/app/business/tracking');
    expect(ownerList.status()).toBe(200);
    const listData=(await ownerList.json()).data;
    expect(listData.workspaceId).toBe(scope.business_workspace_id);
    const ownerRows=listData.sessions.filter((row:{id:string})=>row.id===ownerSession.id);
    expect(ownerRows).toHaveLength(1);
    const sessionPath=`/api/tracking/sessions/${ownerSession.id}`;
    const savedLoad=customer.getByRole('button').filter({hasText:ownerSession.reference});
    const readSession=()=>customer.waitForResponse((response:any)=>{
      const url=new URL(response.url());
      return url.pathname===sessionPath&&url.searchParams.get('workspaceId')===scope.business_workspace_id
        &&response.request().method()==='GET';
    },{timeout:30_000});
    async function openCompletedShipment(){
      await expect(savedLoad).toHaveCount(1,{timeout:15_000});
      const [detail]=await Promise.all([readSession(),savedLoad.click()]);
      expect(detail.status()).toBe(200);
      expect((await detail.json()).data).toMatchObject({id:ownerSession.id,reference:ownerSession.reference});
      await expect(customer.getByRole('heading',{name:ownerSession.reference,exact:true})).toBeVisible({timeout:15_000});
    }
    await openCompletedShipment();
    await customer.getByRole('button',{name:'Review transporter',exact:true}).click();
    await expect(customer.getByLabel('Review code',{exact:true})).toHaveCount(0);
    await expect(customer.getByLabel('Rating',{exact:true})).toBeVisible({timeout:15000});
    await customer.getByLabel('Rating',{exact:true}).selectOption('4');
    await customer.getByLabel('Comment').fill('Synthetic customer review after delivery.');
    await customer.getByRole('checkbox',{name:'I agree to the Terms and content rules.'}).check();
    // The write acknowledges publication. The dialog reflects the subsequent
    // session read, which must carry this review for this exact shipment.
    const [published,refreshed]=await Promise.all([
      customer.waitForResponse((response:any)=>new URL(response.url()).pathname===sessionPath+'/review'&&response.request().method()==='POST'),
      readSession(),
      customer.getByRole('button',{name:'Publish review'}).click()
    ]);
    expect(published.status()).toBe(200);
    expect(refreshed.status()).toBe(200);
    expect((await refreshed.json()).data).toMatchObject({id:ownerSession.id,tracking:{review:{rating:4}}});
    await expect(customer.getByRole('dialog',{name:'Your review',exact:true})).toBeVisible();
    await expect(customer.getByRole('button',{name:'Publish review'})).toHaveCount(0);
    const reviews=checked(await service.from('provider_reviews').select('rating,status,note').eq('shipment_id',shipmentId));
    expect(reviews).toEqual([{rating:4,status:'PUBLISHED',note:'Synthetic customer review after delivery.'}]);
    const duplicate=await customer.request.post(`/api/tracking/sessions/${ownerSession.id}/review`,{data:{rating:5,note:'Duplicate must be refused',termsAccepted:true}});
    expect(duplicate.status()).toBe(403);expect(checked(await service.from('provider_reviews').select('id').eq('shipment_id',shipmentId))).toHaveLength(1);
    await customer.reload();
    await openCompletedShipment();
    await customer.getByRole('button',{name:'Your review',exact:true}).click();
    await expect(customer.getByRole('dialog',{name:'Your review',exact:true})).toBeVisible();
    await expect(customer.getByText('Synthetic customer review after delivery.',{exact:true})).toBeVisible();
    await customer.screenshot({path:info.outputPath('customer-published-review.png'),fullPage:true});
  }finally{
    await ownerContext?.close();
    if(shipmentId){
      await cleanupFixtureProofs(service,{actor,vehicleId,shipmentId});
      checked(await service.from('provider_reviews').delete().eq('shipment_id',shipmentId));
      checked(await service.from('access_email_deliveries').delete().eq('entity_id',shipmentId));
      checked(await service.from('audit_logs').delete().eq('entity_id',shipmentId));
      checked(await service.from('provider_shipments').delete().eq('id',shipmentId));
    }
    if(vehicleId){checked(await service.from('audit_logs').delete().eq('entity_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
    if(actor){checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await service.auth.admin.deleteUser(actor.id));}
  }
});

// Only newly created local SHIPPER fixtures are removed after shipment/proof cleanup.
test.afterEach(async({},info)=>{
 await cleanupTrackingOwnerFixtures();
 const manifest=info.outputPath('completion-owned.json');if(!existsSync(manifest))return;
 const owned=JSON.parse(readFileSync(manifest,'utf8'));
 const scopes=[['profiles',owned.actorId],['provider_profiles',owned.providerId],['vehicles',owned.vehicleId],
  ['provider_shipments',owned.shipmentId],['tracking_sessions',owned.sessionId],
  ...(owned.ownerCreated?[['profiles',owned.ownerId]]:[])];
 const reads=[];
 for(const [table,id]of scopes){
  if(!id)continue;
  if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))throw Error('EXACT_COMPLETION_FIXTURE_REQUIRED');
  reads.push(`jsonb_build_object('table','${table}','id','${id}','remaining',(select count(*)from public.${table} where id='${id}'::uuid))`);
 }
 // Tracking tables deliberately have no direct REST grant. Verify only these
 // exact local fixture IDs, without changing any application permission.
 const sql=`begin read only;set local statement_timeout='5s';select jsonb_build_array(${reads.join(',')});rollback;`;
 const counts=JSON.parse(execFileSync('docker',['exec',localDatabase(),'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',sql],{encoding:'utf8',timeout:10000,stdio:'pipe'}));
 writeFileSync(info.outputPath('completion-cleanup.json'),JSON.stringify(counts,null,2),{mode:0o600});
 for(const row of counts)expect(row.remaining,`Exact ${row.table} fixture should be removed`).toBe(0);
});
