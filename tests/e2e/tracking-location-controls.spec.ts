import {auditOpenShipmentTask} from './audit-helpers';
import {createRegisteredTrackingShipment as createProviderShipment,cleanupTrackingOwnerFixtures,issueTrackingFixtureLink,openTrackingFixtureLink} from './tracking-session-fixtures';
import {test,expect} from './browser-test';
import {auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles,auditLogin,auditProvider,auditTrackingOwnerLogin,auditOpenTrackingProgress,checked,localAuditService} from './audit-helpers';
import type {Browser,BrowserContext} from 'playwright-core';
import {randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {createProviderVehicle} from '../../src/lib/fleet.js';

test('Driver selects Tracking privacy radius with truthful cooldown and foreground-only updates',async({page,browser}:{page:any;browser:Browser},info:any)=>{
  test.setTimeout(180000);page.setDefaultTimeout(20000);
  const service=localAuditService();
  let actor:Awaited<ReturnType<typeof auditProvider>>|undefined;
  let vehicleId='',shipmentId='';
  let guest:BrowserContext|undefined;
  const email=`location-controls-${randomUUID()}@example.test`;const marker=`Synthetic Tracking location ${randomUUID()}`;
  try{
    // A registered phone can be active on a shared demo vehicle. This browser
    // scenario owns its driver and vehicle so it never has to revoke that phone.
    actor=await auditProvider(service,'browser-location');
    vehicleId=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'Toyota',model:'Location audit',plate:`LOC-${actor.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
    await auditAssignAndPublishSelfDrivenVehicle(service,actor,vehicleId);
    expect(checked(await service.rpc('real_location_device_in_use',{target_vehicle_id:vehicleId}))).toBe(false);
    const city=async(name:string)=>checked(await service.from('place_catalog').select('id').eq('normalized_name',name).limit(1).single()).id;
    const shipment=await createProviderShipment(actor,{expectedDeliveryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),vehicleId,originPlaceRef:await city('addis ababa'),destinationPlaceRef:await city('adama'),passingPlaceRef:await city('dire dawa'),cargoSummary:marker,customerEmail:email,trackingMode:'LOCATION_AND_STATUS'});
    shipmentId=shipment.id;
    guest=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize(),extraHTTPHeaders:{'x-forwarded-for':'127.0.0.242'}});
    const captures=path.resolve('artifacts/tracking-location-controls-2026-09-14');mkdirSync(captures,{recursive:true});
    const locationPath=`/api/provider-shipments/${shipment.id}/location`;
    let posts=0;page.on('request',(request:any)=>{if(request.method()==='POST'&&request.url().endsWith(locationPath))posts++;});
    // Synthetic sensor only; requests and SQL persistence use the real local app.
    await page.addInitScript(()=>{
      (window as any).testGps=[];
      Object.defineProperty(navigator.geolocation,'getCurrentPosition',{configurable:true,value:(success:any,failure:any)=>{
        if(localStorage.getItem('test-tracking-gps')==='defer'){(window as any).testGps.push({success,failure});return;}
        success({coords:{latitude:9.031234,longitude:38.741234,accuracy:3}});
      }});
    });
    await auditLogin(page,actor.email);
    const firstLocation=page.waitForResponse((response:any)=>response.url().endsWith(locationPath)&&response.request().method()==='POST');
    await page.goto(`/app/provider-shipments/${shipment.id}`);
    await auditOpenTrackingProgress(page);await auditOpenShipmentTask(page,'Current location');const controls=page.getByRole('dialog',{name:'Current location',exact:true}),radius=controls.getByLabel('Location privacy radius');
    await expect(radius.locator('option')).toHaveText(['1 km','3 km','5 km','10 km']);
    await expect(controls.getByRole('status')).toBeVisible();
    expect(await (await firstLocation).json()).toMatchObject({recorded:true});
    await expect.poll(async()=>checked(await service.from('provider_shipment_events').select('id').eq('shipment_id',shipment.id).eq('location_source','DEVICE_OBSCURED')).length).toBe(1);
    let events=checked(await service.from('provider_shipment_events').select('id,location_lat,location_lng,location_precision_km').eq('shipment_id',shipment.id).eq('location_source','DEVICE_OBSCURED'));
    expect(events[0].location_precision_km).toBe(10);expect(events[0].location_lat).not.toBe(9.031234);expect(events[0].location_lng).not.toBe(38.741234);
    // Reload starts the automatic reporter, and a recent fix produces a truthful cooldown.
    await page.reload();await auditOpenTrackingProgress(page);await auditOpenShipmentTask(page,'Current location');await expect(controls.getByRole('status')).toContainText('Waiting for the next location update');
    const radiusReply=page.waitForResponse((response:any)=>response.url().endsWith(`/api/provider-shipments/${shipment.id}/location`));
    await radius.selectOption('5');expect(await (await radiusReply).json()).toMatchObject({recorded:false,reason:'THROTTLED'});
    await expect(controls).toContainText('Last saved radius: 10 km.');
    expect(checked(await service.from('provider_shipment_events').select('id').eq('shipment_id',shipment.id).eq('location_source','DEVICE_OBSCURED'))).toHaveLength(1);
    // Age only this synthetic shipment's event rather than sleeping ten minutes.
    checked(await service.from('provider_shipment_events').update({created_at:new Date(Date.now()-11*60000).toISOString()}).eq('shipment_id',shipment.id).eq('location_source','DEVICE_OBSCURED'));
    const savedLocation=page.waitForResponse((response:any)=>response.url().endsWith(`/api/provider-shipments/${shipment.id}/location`));
    await controls.getByRole('button',{name:'Update location',exact:true}).click();expect(await (await savedLocation).json()).toMatchObject({recorded:true});
    await expect(controls.getByRole('status')).toContainText('Approximate location shared · 5 km');
    events=checked(await service.from('provider_shipment_events').select('id,location_lat,location_lng,location_precision_km').eq('shipment_id',shipment.id).eq('location_source','DEVICE_OBSCURED').order('created_at',{ascending:false}));
    expect(events).toHaveLength(2);expect(events[0].location_precision_km).toBe(5);expect(events[0].location_lat).not.toBe(9.031234);expect(events[0].location_lng).not.toBe(38.741234);
    const before=posts;await controls.getByRole('button',{name:'Update location',exact:true}).click();await expect(controls.getByRole('status')).toContainText('Waiting');expect(posts).toBe(before);
    await page.screenshot({path:path.join(captures,`${info.project.name}-driver-radius.png`),scale:'css'});
    await page.evaluate(()=>localStorage.setItem('test-tracking-gps','defer'));await page.reload();await auditOpenTrackingProgress(page);await auditOpenShipmentTask(page,'Current location');
    await expect(controls.getByRole('status')).toContainText('Finding Driver location');await expect.poll(()=>page.evaluate(()=>(window as any).testGps.length)).toBe(1);
    const hiddenPosts=posts;
    await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));(window as any).testGps.shift().success({coords:{latitude:9.031234,longitude:38.741234}});});
    await expect(controls.getByRole('status')).toContainText('Location updates paused');expect(posts).toBe(hiddenPosts);
    await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});
    await expect.poll(()=>page.evaluate(()=>(window as any).testGps.length)).toBe(1);
    await page.evaluate(()=>(window as any).testGps.shift().failure({code:1,PERMISSION_DENIED:1}));
    await expect(controls.getByRole('alert')).toContainText('Allow location for this site');await expect(controls.getByRole('status')).toContainText('Location update failed');
    await page.screenshot({path:info.outputPath('tracking-permission-guidance.png'),scale:'css'});
    if(info.project.name==='mobile-chromium'){
      const originalViewport=page.viewportSize()!;
      await controls.getByRole('button',{name:'Close',exact:true}).click();
      await page.getByRole('dialog',{name:'Tracking update',exact:true}).getByRole('button',{name:'Close',exact:true}).click();
      await page.setViewportSize({width:320,height:844});
      const om:Record<string,string>=JSON.parse(readFileSync('src/lib/i18n/messages/om.json','utf8'));
      await page.locator('.language-picker select').selectOption('om');
      await expect(page.locator('html')).toHaveAttribute('lang','om');
      await expect(page.locator('.language-picker select')).toBeEnabled();
      await auditOpenTrackingProgress(page);await auditOpenShipmentTask(page,'Current location');
      const translated=page.getByRole('dialog',{name:om['Current location'],exact:true});
      await expect(translated.getByRole('alert')).toHaveText(om['Allow location for this site, then try again.']);
      await expect(translated.getByRole('button',{name:om['Retry location'],exact:true})).toBeInViewport();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.screenshot({path:info.outputPath('tracking-permission-guidance-om-320.png'),scale:'css'});
      await translated.getByRole('button',{name:om['Close'],exact:true}).click();
      await page.getByRole('dialog',{name:om['Tracking update'],exact:true}).getByRole('button',{name:om['Close'],exact:true}).click();
      await page.locator('.language-picker select').selectOption('en');
      await expect(page.locator('html')).toHaveAttribute('lang','en');
      await expect(page.locator('.language-picker select')).toBeEnabled();
      await page.setViewportSize(originalViewport);
      await auditOpenTrackingProgress(page);await auditOpenShipmentTask(page,'Current location');
    }
    const retryReply=page.waitForResponse((response:any)=>response.url().endsWith(`/api/provider-shipments/${shipment.id}/location`));
    await page.evaluate(()=>localStorage.removeItem('test-tracking-gps'));await controls.getByRole('button',{name:'Retry location',exact:true}).click();
    expect(await (await retryReply).json()).toMatchObject({recorded:false,reason:'THROTTLED'});await expect(controls.getByRole('status')).toContainText('Waiting');
    expect(checked(await service.from('provider_shipment_events').select('id').eq('shipment_id',shipment.id).eq('location_source','DEVICE_OBSCURED'))).toHaveLength(2);
    const guestPage=await guest.newPage(),ownerSession=await auditTrackingOwnerLogin(guestPage,email,shipment.id);
    const link=await issueTrackingFixtureLink(guestPage,ownerSession.id,true);await guest.clearCookies();
    const shared=await openTrackingFixtureLink(guestPage,link);expect(shared.tracking.location.source).toBe('MOBILE');
    await expect(guestPage.getByRole('button',{name:'Status timeline',exact:true})).toBeVisible({timeout:20000});
    await expect(guestPage.locator('.tracking-mode-banner')).toContainText('Location and status updates');await expect(guestPage.locator('.tracking-mode-banner')).not.toContainText('pause when it closes or the phone locks');await expect(guestPage.getByLabel('Location privacy radius')).toHaveCount(0);
    await guestPage.locator('.tracking-mode-banner').scrollIntoViewIfNeeded();await guestPage.screenshot({path:path.join(captures,`${info.project.name}-recipient-guidance.png`),scale:'css'});
    await expect(page.getByLabel('Status only',{exact:true})).toHaveCount(0);
  }finally{
    await guest?.close();
    if(shipmentId){
      checked(await service.from('access_email_deliveries').delete().eq('recipient_email',email).eq('delivery_kind','TRACKING_OTP'));
      checked(await service.from('access_email_deliveries').delete().eq('entity_id',shipmentId));
      checked(await service.from('audit_logs').delete().eq('entity_id',shipmentId));
      checked(await service.from('provider_shipments').delete().eq('id',shipmentId).eq('cargo_summary',marker));
    }
    if(vehicleId){
      checked(await service.from('audit_logs').delete().eq('entity_id',vehicleId));
      checked(await auditDeleteVehicles(service,'id',vehicleId));
    }
    if(actor){
      checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
      checked(await service.auth.admin.deleteUser(actor.id));
    }
  }
});

// Only newly created local CUSTOMER fixtures are removed after shipment/proof cleanup.
test.afterEach(async()=>{await cleanupTrackingOwnerFixtures();});
