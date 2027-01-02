import {randomUUID} from 'node:crypto';
import type {Page, Response as BrowserResponse} from 'playwright-core';
import {test,expect} from './browser-test';
import {auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles,auditLogin,auditOpenRecordTask,auditProof,auditProvider,checked,localAuditService} from './audit-helpers';
import {registeredTrackingOwner,cleanupTrackingOwnerFixtures,issueTrackingFixtureLink,openTrackingFixtureLink} from './tracking-session-fixtures';
import {cleanupBroker} from './tracking-local-database';
import {attachFixtureGps,beginFixtureTransit,elapseFixtureWindow,removeFixtureGps,requireContinuityBrowser} from './tracking-continuity-fixture';
import {formatWeekdayDate} from '../../src/lib/date-calendar.js';
import {approveLocalBusinessDocuments} from './business-verification-helper';
import {chooseDate} from './date-picker-helper';
import {createProviderVehicle} from '../../src/lib/fleet.js';

test.use({trace:'off',screenshot:'off',actionTimeout:15_000});
test.skip(process.env.LOADGISTIC_CONTINUITY_E2E_LOCAL_STACK!=='1','Dedicated tracking continuity stack and clock required.');

function requestReply(page:Page,action:string){
 return page.waitForResponse((r:BrowserResponse)=>new URL(r.url()).pathname==='/api/tracking/requests'
  &&r.request().method()==='POST'&&r.request().postDataJSON()?.action===action,{timeout:45_000});
}

test('owner and transporter agree to a custom GPS window, amend it and see only their private case',async({page,browser},info)=>{
 test.setTimeout(220_000);
 const baseURL=info.project.use.baseURL!;
 requireContinuityBrowser(baseURL);
 const service=localAuditService(),nonce=randomUUID().slice(0,8),handle='tracking-link-'+nonce,gate=randomUUID();
 const settings={baseURL,viewport:page.viewportSize()!,isMobile:Boolean(info.project.use.isMobile),hasTouch:Boolean(info.project.use.hasTouch)};
 const providerContext=await browser.newContext(settings),guestContext=await browser.newContext(settings);
 const driver=await providerContext.newPage(),guest=await guestContext.newPage();
 let ownerId='',workspaceId='',vehicleId='',sessionId='',shipmentId='',proofPath='',supportId='',hardwareReady=false;
 let provider:Awaited<ReturnType<typeof auditProvider>>|undefined;
 try{
  const owner=await registeredTrackingOwner(service,handle+'@example.test');ownerId=owner.id;
  workspaceId=checked(await service.rpc('business_workspace_create',{actor_user_id:owner.id,command:{name:'Tracking link '+nonce,handle,kind:'BROKER'}})).id;
  checked(await service.from('profiles').update({first_name:'Continuity test owner'}).eq('id',ownerId));
  await approveLocalBusinessDocuments(service,ownerId,workspaceId);
  provider=await auditProvider(service,'continuity');
  vehicleId=(await createProviderVehicle(provider,{useBasis:'OWNED',make:'Test',model:'Cargo van',plate:'GPS-'+nonce,cargoConfiguration:'Mini Box Truck',trailerInterchangeable:false})).id;
  checked(await service.from('company_pages').update({published:true}).eq('provider_profile_id',provider.provider_profile_id));
  await auditAssignAndPublishSelfDrivenVehicle(service,provider,vehicleId);
  const number=checked(await service.from('vehicles').select('platform_number').eq('id',vehicleId).single()).platform_number;
  attachFixtureGps(provider.id,vehicleId,gate);hardwareReady=true;

  await auditLogin(page,owner.email,'/app/business/tracking');
  const availability=await page.request.get('/api/tracking/terms-availability');
  expect(availability.status()).toBe(200);
  expect((await availability.json()).data).toEqual({available:true});
  await page.getByRole('button',{name:'Create Tracking session',exact:true}).click();
  for(const [field,prefix,option]of[['Pickup city','Addis',/Addis Ababa, Ethiopia/i],['Delivery city','Dire',/Dire Dawa, Ethiopia/i]] as const){
   await page.getByRole('combobox',{name:field,exact:true}).fill(prefix);
   await page.getByRole('option',{name:option}).first().click();
  }
  await page.getByLabel('Cargo',{exact:true}).fill('Synthetic broker load '+nonce);
  const delivery=new Date(Date.now()+2*86_400_000).toISOString().slice(0,10);
  await chooseDate(page,'Expected delivery',delivery);
  await page.getByRole('checkbox',{name:'Propose a GPS reporting window',exact:true}).check();
  await page.getByLabel('Minutes without a GPS update',{exact:true}).fill('45');
  await page.getByLabel('Handling or handover instructions (optional)',{exact:true}).fill('Check the blue seal');
  const creating=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/tracking/sessions');
  await page.getByRole('button',{name:'Create Tracking session',exact:true}).click();
  const created=await creating;expect(created.status()).toBe(201);
  const pending=(await created.json()).data;sessionId=pending.id;
  expect(pending.continuityTerms).toMatchObject({proposed:{revision:1,reportingWindowMinutes:45,proposedBySide:'OWNER'},accepted:null});
  const picker=page.locator('section').filter({has:page.getByRole('heading',{name:'Request a vehicle',exact:true})}).last();
  await picker.getByLabel('Vehicle number, driver or transporter').fill(number);
  await picker.getByRole('button',{name:'Search',exact:true}).click();
  await picker.getByRole('button',{name:/^Request tracking/}).click();
  await expect(picker.getByText(/Requested vehicle/)).toBeVisible();
  const link=await issueTrackingFixtureLink(page,sessionId,false);
  const visitor=await openTrackingFixtureLink(guest,link);
  expect(visitor.continuityTerms).toBeUndefined();
  await expect(guest.getByText('Check the blue seal',{exact:true})).toHaveCount(0);

  await driver.bringToFront();
  const loadingInbox=requestReply(driver,'INBOX');
  await auditLogin(driver,provider.email,'/app/provider-shipments');
  const inbox=await loadingInbox;
  expect(inbox.status()).toBe(200);
  expect((await inbox.json()).data).toEqual(expect.arrayContaining([expect.objectContaining({id:sessionId})]));
  const row=driver.locator('article').filter({hasText:pending.reference});
  await expect(row).toContainText(number);
  await expect(row).toContainText('Synthetic broker load '+nonce);
  await expect(row).toContainText(formatWeekdayDate(delivery,'en'));
  await expect(row).toContainText('45 minutes without a GPS update');
  await expect(row).toContainText('Check the blue seal');
  await expect(row).toContainText('Photos required at loading and unloading');
  await expect(row).toContainText('Status and approximate location');
  await expect(row.getByRole('checkbox',{name:'Status and approximate location'})).toHaveCount(0);
  const accepting=requestReply(driver,'ACCEPT');
  await row.getByRole('button',{name:'Agree and accept tracking request',exact:true}).click();
  const acceptance=await accepting;expect(acceptance.status()).toBe(200);
  expect(acceptance.request().postDataJSON()).toMatchObject({sessionId,trackingMode:'LOCATION_AND_STATUS',termsRevision:1});
  shipmentId=(await acceptance.json()).data.shipmentId;
  await driver.getByRole('link',{name:'Open Tracking',exact:true}).click();
  await auditOpenRecordTask(driver,'Shipment details');
  await driver.getByRole('button',{name:'Tracking agreement',exact:true}).click();
  const driverAgreement=driver.getByRole('dialog',{name:'Tracking agreement',exact:true});
  await expect(driverAgreement).toContainText('Agreed GPS reporting terms');
  await expect(driverAgreement).toContainText('Synthetic broker load '+nonce);
  await expect(driverAgreement.locator('dt').filter({hasText:/^Delivery$/})).toBeVisible();
  await expect(driverAgreement.getByRole('definition').filter({hasText:formatWeekdayDate(delivery,'en')})).toBeVisible();
  await expect(driverAgreement).toContainText('45 minutes without a GPS update');
  await driverAgreement.getByRole('button',{name:'Propose a different reporting window'}).click();
  await driverAgreement.getByLabel('Minutes without a GPS update',{exact:true}).fill('75');
  await driverAgreement.getByLabel('Handling or handover instructions (optional)',{exact:true}).fill('Call at the delivery gate');
  const proposing=requestReply(driver,'PROPOSE_TERMS');
  await driverAgreement.getByRole('button',{name:'Send proposal',exact:true}).click();
  const proposed=await proposing;expect(proposed.status()).toBe(200);
  expect((await proposed.json()).data.continuityTerms).toMatchObject({accepted:{revision:1},proposed:{revision:2,reportingWindowMinutes:75,proposedBySide:'PROVIDER'},canDecide:false});
  await expect(driverAgreement.getByRole('button',{name:'Agree to these terms'})).toHaveCount(0);

  await page.bringToFront();
  await page.goto('/app/tracking/'+sessionId,{waitUntil:'domcontentloaded'});
  await auditOpenRecordTask(page,'Shipment details');
  await auditOpenRecordTask(page,'Tracking agreement');
  const ownerAgreement=page.getByRole('dialog',{name:'Tracking agreement',exact:true});
  await expect(ownerAgreement).toContainText('45 minutes without a GPS update',{timeout:30_000});
  await expect(ownerAgreement).toContainText('Call at the delivery gate');
  const countersigning=requestReply(page,'ACCEPT_TERMS');
  await ownerAgreement.getByRole('button',{name:'Agree to these terms',exact:true}).click();
  const countersigned=await countersigning;expect(countersigned.status()).toBe(200);
  expect(countersigned.request().postDataJSON()).toMatchObject({sessionId,termsRevision:2});
  expect((await countersigned.json()).data.continuityTerms).toMatchObject({proposed:null,accepted:{revision:2,reportingWindowMinutes:75}});
  await expect(ownerAgreement).toContainText('75 minutes without a GPS update');
  await expect(ownerAgreement).not.toContainText('45 minutes without a GPS update');
  await ownerAgreement.screenshot({path:info.outputPath('signed-reporting-window.png')});

  const proof=await auditProof(service,shipmentId);proofPath=proof.path;
  beginFixtureTransit(sessionId,ownerId,provider.id,vehicleId,proofPath);
  await page.goto('/app/tracking/'+sessionId,{waitUntil:'domcontentloaded'});
  const gps=page.locator('aside').filter({has:page.getByText('GPS reporting',{exact:true})});
  await expect(gps).toContainText('No GPS report is available yet.',{timeout:30_000});
  await expect(gps.getByRole('link',{name:'Contact Support',exact:true})).toHaveAttribute('href',`/app/support?new=1&category=LOAD_TRACKING&trackingSession=${sessionId}`);
  await expect(gps).not.toContainText('Support case reference');
  const caseId=elapseFixtureWindow(sessionId,ownerId,provider.id,vehicleId,proofPath);
  for(const participant of [page,driver]){
   await participant.bringToFront();
   await participant.goto('/app/tracking/'+sessionId,{waitUntil:'domcontentloaded'});
   if(participant===page){
    const saved=page.locator('aside').filter({has:page.getByText('Interruption recorded',{exact:true})});
    await expect(saved).toContainText('Reporting deadline',{timeout:30_000});
    await expect(saved).not.toContainText('Support case reference');
    await saved.getByRole('button',{name:'Request review',exact:true}).click();
   }
   const casePanel=participant.locator('aside').filter({has:participant.getByText('Tracking interruption under review',{exact:true})});
   await expect(casePanel).toContainText(caseId,{timeout:30_000});
   await expect(casePanel).toContainText('Reporting deadline');
   const support=casePanel.getByRole('link',{name:'Contact Support',exact:true});
   const supportPath='/app/support?'+new URLSearchParams({new:'1',category:'LOAD_TRACKING',trackingSession:sessionId,trackingCase:caseId});
   await expect(support).toHaveAttribute('href',supportPath);
   if(participant===page){
    await casePanel.screenshot({path:info.outputPath('private-case-status.png')});
    const supportOpened=page.waitForURL(new URL(supportPath,baseURL).href,{timeout:20000});
    await support.click();
    await supportOpened;
    await expect(page.locator('code').filter({hasText:caseId})).toBeVisible();
    await expect(page.locator('input[name=trackingCase]')).toHaveValue(caseId);
    await expect(page.locator('#support-message')).toHaveValue('');
    const message='Please check reporting for this shipment.';
    await page.locator('#support-message').fill(message);
    await page.getByRole('button',{name:'Send to support',exact:true}).click();
    await page.waitForURL(url=>url.pathname==='/app/support'&&url.searchParams.has('conversation'));
    supportId=new URL(page.url()).searchParams.get('conversation')||'';
    await expect(page.locator('.support-tracking-context')).toContainText(caseId);
    await expect(page.getByText(message,{exact:true})).toBeVisible();
   }
  }
  await guest.bringToFront();
  const privateCase=await guest.request.get('/api/tracking/sessions/'+sessionId+'/continuity');expect(privateCase.status()).toBe(401);
  await guest.getByRole('button',{name:'Refresh updates',exact:true}).click();
  await expect(guest.getByText(caseId,{exact:true})).toHaveCount(0);
  await expect(guest.getByText('Call at the delivery gate',{exact:true})).toHaveCount(0);
 }finally{
  await Promise.allSettled([providerContext.close(),guestContext.close()]);
  if(supportId){
   checked(await service.from('audit_logs').delete().eq('entity_id',supportId));
   checked(await service.from('support_conversations').delete().eq('id',supportId).eq('customer_user_id',ownerId));
  }
  if(proofPath)checked(await service.storage.from('shipment-proof').remove([proofPath.slice('supabase://shipment-proof/'.length)]));
  if(workspaceId)cleanupBroker(workspaceId,ownerId,handle,sessionId,provider?.id||'',vehicleId);
  if(hardwareReady&&provider)removeFixtureGps(provider.id,vehicleId,gate);
  if(vehicleId){checked(await service.from('audit_logs').delete().eq('entity_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
  if(provider){checked(await service.from('audit_logs').delete().eq('actor_user_id',provider.id));checked(await service.auth.admin.deleteUser(provider.id));}
  await cleanupTrackingOwnerFixtures();
 }
});
