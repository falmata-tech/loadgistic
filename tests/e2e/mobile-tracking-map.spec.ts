import {createRegisteredTrackingShipment as createProviderShipment} from './tracking-session-fixtures';
import {test,expect} from './browser-test';
import type {Page} from 'playwright-core';
import {auditProvider,auditProof,auditDeleteVehicles,checked,localAuditService} from './audit-helpers';
import {issueNativeTrackingLink,openNativeTrackingLink,nativeTrackingAccountLogin,registerNativeTrackingCleanup,cleanupNativeTrackingFixtures} from './native-tracking-fixtures';
import {localMailpitNumericCode} from './mailpit-helper';
import {createProviderVehicle,updateFleetDriverAccess} from '../../src/lib/fleet.js';


// Actual Expo browser UI + local API/Auth/Storage; not installed Android evidence.
// Keep account codes and one-load credentials out of automatic traces and failure captures.
test.use({trace:'off',screenshot:'off'});
const preview='http://localhost:8084';
type PreviewInfo={project:{name:string};outputPath:(name:string)=>string};
async function fixture(prefix:string,mode='STATUS_ONLY'){
 const service=localAuditService(),actor=await auditProvider(service,prefix);
 let vehicle='',shipment='',proof:any;
 const additionalShipments:string[]=[];
 const email=`${prefix}-${actor.suffix}@example.test`;
 const cleanup=async()=>{
  if(proof)checked(await service.storage.from('shipment-proof').remove([proof.path.replace('supabase://shipment-proof/','')]));
  checked(await service.from('access_email_deliveries').delete().eq('recipient_email',email));
  for(const id of [...additionalShipments,...(shipment?[shipment]:[])]){
   checked(await service.from('access_email_deliveries').delete().eq('entity_id',id));
   checked(await service.from('audit_logs').delete().eq('entity_id',id));
   checked(await service.from('provider_shipments').delete().eq('id',id));
  }
  if(vehicle){checked(await service.from('audit_logs').delete().eq('entity_id',vehicle));checked(await auditDeleteVehicles(service,'id',vehicle));}
  checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await service.auth.admin.deleteUser(actor.id));
 };
 registerNativeTrackingCleanup(cleanup);
 {
  checked(await service.from('company_pages').update({published:true,contact_phone:'+251900000000',show_contact_phone:true}).eq('provider_profile_id',actor.provider_profile_id));
  vehicle=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'Native map',model:'Synthetic truck',plate:`NMAP-${actor.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
  expect(checked(await service.rpc('set_provider_driving_mode',{actor_user_id:actor.id,requested_drives_truck:true}))).toBe(true);
  await updateFleetDriverAccess(actor,actor.id,{vehicleId:vehicle,canManageCapacity:true,canManageTracking:true});
  const city=async(name:string)=>checked(await service.from('place_catalog').select('id').eq('normalized_name',name).limit(1).single()).id;
  const routeRefs={originPlaceRef:await city('addis ababa'),passingPlaceRef:await city('adama'),destinationPlaceRef:await city('dire dawa')};
  shipment=(await createProviderShipment(actor,{vehicleId:vehicle,...routeRefs,expectedDeliveryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),cargoSummary:'Synthetic native Tracking map',customerEmail:email,trackingMode:mode})).id;
  return{service,actor,email,vehicle,routeRefs,shipment,additionalShipments,async attachProof(){proof=await auditProof(service,shipment);return proof;}};
 }
}
async function providerLogin(page:Page,email:string){
 await page.goto(preview+'/account');await page.getByLabel('Email',{exact:true}).fill(email);
 const since=Date.now();await page.getByRole('button',{name:'Send code',exact:true}).click();
 await page.getByLabel('Sign-in code',{exact:true}).fill(await localMailpitNumericCode(email,since,'Your Loadgistic sign-in code'));
 await page.getByRole('button',{name:'Sign in',exact:true}).last().click();
 await expect(page.getByRole('button',{name:'Home',exact:true})).toBeVisible({timeout:30000});
}
async function visitorLogin(page:Page,email:string,shipmentId:string,allowLocation=false){
 const access=await issueNativeTrackingLink(page,email,shipmentId,allowLocation);
 const session=await openNativeTrackingLink(page,access.link);expect(session.id).toBe(access.sessionId);return access;
}
test('Expo provider Tracking separates current status, route map, update, and vehicle details',async({page}:{page:Page},info:PreviewInfo)=>{
 test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');test.setTimeout(150000);
 const data=await fixture('native-map-provider');
 let authorization='';
 page.on('request',request=>{if(new URL(request.url()).pathname.startsWith('/api/mobile/')&&request.headers().authorization)authorization=request.headers().authorization;});
 {
  await providerLogin(page,data.actor.email);
  const legacy={vehicleId:data.vehicle,originPlaceRef:data.routeRefs.originPlaceRef,destinationPlaceRef:data.routeRefs.destinationPlaceRef,cargoSummary:'Synthetic older client route',customerEmail:data.email,expectedDeliveryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),trackingMode:'STATUS_ONLY'};
  const unauthorized=await page.request.post(preview+'/api/mobile/shipments',{data:legacy});expect(unauthorized.status()).toBe(401);
  expect(Boolean(authorization)).toBe(true);
  const direct=await page.request.post(preview+'/api/mobile/shipments',{headers:{Authorization:authorization},data:legacy});
  expect(direct.status()).toBe(201);
  const directId=(await direct.json()).id;data.additionalShipments.push(directId);
  expect(checked(await data.service.from('provider_shipments').select('origin_place_ref,passing_place_ref,destination_place_ref').eq('id',directId).single())).toEqual({
   origin_place_ref:data.routeRefs.originPlaceRef,passing_place_ref:null,destination_place_ref:data.routeRefs.destinationPlaceRef
  });
  const invalidRoute=await page.request.post(preview+'/api/mobile/shipments',{headers:{Authorization:authorization},data:{...legacy,passingPlaceRef:legacy.originPlaceRef}});expect(invalidRoute.status()).toBe(400);expect((await invalidRoute.json()).error.code).toBe('INVALID_INPUT');
  expect(checked(await data.service.from('provider_shipments').select('id').eq('provider_profile_id',data.actor.provider_profile_id))).toHaveLength(2);
  const loaded=page.waitForResponse(response=>new URL(response.url()).pathname===`/api/mobile/shipments/${data.shipment}`&&response.request().method()==='GET');
  await page.goto(`${preview}/shipment-detail?id=${data.shipment}`,{waitUntil:'domcontentloaded'});expect((await loaded).status()).toBe(200);
  const provider=page.getByTestId('tracking-provider-workspace');await expect(provider).toBeVisible();
  await expect(provider.getByRole('button',{name:'Open shipment progress',exact:true})).toHaveCount(0);
  await expect(page.locator('[data-marker-id^="tracking-city-"]')).toHaveCount(3,{timeout:30000});
  await expect(page.locator('[data-marker-id="tracking-reported-truck"]')).toHaveCount(0);
  const frame=await provider.locator('.maplibregl-map').boundingBox();expect(frame?.height).toBeGreaterThan(250);
  await expect(page.getByRole('radio')).toHaveCount(0);await page.getByRole('button',{name:'Tracking update',exact:true}).click();
  await expect(page.getByRole('radio')).toHaveCount(2);await expect(page.getByText('Synthetic native Tracking map',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Close',exact:true}).click();await expect(page.getByRole('radio')).toHaveCount(0);
  await page.getByRole('button',{name:'Vehicle details',exact:true}).last().click();
  const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();await expect(dialog).toContainText('Native map');
  await expect(dialog).not.toContainText(`NMAP-${data.actor.suffix}`);await expect(dialog).not.toContainText(`Audit Driver ${data.actor.suffix}`);
  await expect(dialog.getByRole('link',{name:/Call driver/})).toHaveAttribute('href','tel:+251900000000');
  await page.screenshot({path:info.outputPath('native-tracking-public-truck.png')});
  await dialog.getByRole('link',{name:'Transporter profile',exact:true}).click();await expect(page).toHaveURL(/\/transporter\?/);await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goBack();await expect(page.getByTestId('tracking-provider-workspace')).toBeVisible();await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.screenshot({path:info.outputPath('native-tracking-route-only.png')});
 }
});
test('Expo phone link shows only the reported radius; private proof requires the registered owner and rechecks revocation',async({page}:{page:Page},info:PreviewInfo)=>{
 test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');test.setTimeout(150000);
 const data=await fixture('native-map-viewer','LOCATION_AND_STATUS');
 {
  const proof=await data.attachProof();
  const place=checked(await data.service.from('place_catalog').select('latitude,longitude').eq('normalized_name','adama').order('population',{ascending:false,nullsFirst:false}).limit(1).single());
  const nearby=checked(await data.service.rpc('provider_capacity_nearest_place',{point_lat:place.latitude,point_lng:place.longitude}));
  expect(nearby.place_ref).toBeTruthy();
  const locationLabel=`Around ${nearby.place_label} · Within 3 km of the map pin`;
  checked(await data.service.from('provider_shipments').update({operational_status:'LOADING'}).eq('id',data.shipment));
  checked(await data.service.from('provider_shipment_events').insert([{shipment_id:data.shipment,status:'LOADING',event_type:'STATUS',note:'Synthetic private loading photo',proof_storage_path:proof.path,proof_original_name:proof.originalName,proof_mime_type:proof.mimeType,created_by:data.actor.id},{shipment_id:data.shipment,status:'LOADING',event_type:'LOCATION',note:'Synthetic obscured center',location_area:'Historical test area',location_lat:place.latitude,location_lng:place.longitude,location_precision_km:3,location_source:'DEVICE_OBSCURED',created_by:data.actor.id}]));
  await visitorLogin(page,data.email,data.shipment,true);
  await expect(page.locator('[data-marker-id^="tracking-city-"]')).toHaveCount(3,{timeout:30000});await expect(page.locator('[data-marker-id="tracking-reported-area"]')).toBeVisible();
  await expect(page.getByText(locationLabel,{exact:true})).toBeVisible();
  await expect(page.getByText(/Historical test area/)).toHaveCount(0);
  await page.getByRole('button',{name:'Open shipment progress',exact:true}).click();
  await expect(page.getByText(/^Approximate location · Driver’s phone · Location updated /)).toBeVisible();
  await expect(page.getByRole('button',{name:'Open proof',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Approve unloading',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Publish review',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Close Tracking',exact:true}).click();
  await nativeTrackingAccountLogin(page,data.email);
  const listed=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/tracking/sessions'&&response.request().method()==='GET');
  await page.goto(preview+'/business-tracking');const list=await (await listed).json();expect(list.ok).toBe(true);
  const sessions=list.data.sessions.filter((session:any)=>session.shipmentId===data.shipment);expect(sessions).toHaveLength(1);const sessionId=sessions[0].id;
  await page.getByRole('button',{name:`${sessions[0].reference} · ${sessions[0].cargoSummary}`,exact:true}).click();
  await expect(page.getByText(locationLabel,{exact:true})).toBeVisible();
  await expect(page.getByText(/^Approximate location · Driver’s phone · Location updated /)).toBeVisible();
  const proofAction=page.getByRole('button',{name:'Open proof',exact:true});await expect(proofAction).toBeVisible();
  const proofLoaded=page.waitForResponse(response=>new URL(response.url()).pathname.startsWith(`/api/tracking/sessions/${sessionId}/proof/`)&&response.request().method()==='GET');
  await proofAction.click();expect((await proofLoaded).status()).toBe(200);
  await expect(page.getByRole('img',{name:'Submitted document',exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('native-tracking-private-proof.png')});
  await page.getByRole('button',{name:'Close document',exact:true}).click();
  checked(await data.service.from('provider_tracking_recipients').update({revoked_at:new Date().toISOString()}).eq('shipment_id',data.shipment).eq('recipient_role','OWNER'));
  const proofDenied=page.waitForResponse(response=>new URL(response.url()).pathname.startsWith(`/api/tracking/sessions/${sessionId}/proof/`)&&response.request().method()==='GET');
  await proofAction.click();expect((await proofDenied).status()).toBe(404);await expect(page.getByText('This shipment is not available.',{exact:true})).toBeVisible();await expect(page.getByRole('img',{name:'Submitted document',exact:true})).toHaveCount(0);
  await page.screenshot({path:info.outputPath('native-tracking-proof-denied.png')});
 }
});

test('Expo phone Tracking fits the first reported area and preserves the camera on later refreshes',async({page}:{page:Page},info:PreviewInfo)=>{
 test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');test.setTimeout(150000);
 const data=await fixture('native-map-first-area','LOCATION_AND_STATUS');
 {
  const access=await visitorLogin(page,data.email,data.shipment,true);
  const map=page.getByTestId('tracking-native-map-workspace').locator('.maplibregl-map');
  await expect(page.locator('[data-marker-id^="tracking-city-"]')).toHaveCount(3,{timeout:30000});
  await expect(page.locator('[data-marker-id="tracking-reported-area"]')).toHaveCount(0);
  await expect(page.getByText('Planned city route · not driving directions',{exact:true})).toBeVisible();
  await expect(page.getByText(/km of the map pin/)).toHaveCount(0);
  const canvas=await map.locator('canvas').elementHandle();expect(canvas).not.toBeNull();
  // This synthetic obscured center lies offshore, outside both the route frame and nearby catalog coverage.
  const reported=async(latitude:number,longitude:number)=>checked(await data.service.from('provider_shipment_events').insert({shipment_id:data.shipment,status:'CREATED',event_type:'LOCATION',location_area:'Around current device area',location_lat:latitude,location_lng:longitude,location_precision_km:3,location_source:'DEVICE_OBSCURED',created_by:data.actor.id}));
  await reported(3,48);
  await page.getByRole('button',{name:'Open shipment progress',exact:true}).click();
  await page.getByRole('button',{name:'Refresh updates',exact:true}).click();
  await expect(page.getByText('Reported approximate area · Within 3 km of the map pin',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Close shipment progress',exact:true}).click();
  const truck=page.locator('[data-marker-id="tracking-reported-area"]');
  await expect.poll(async()=>{
   const [frame,marker]=await Promise.all([map.boundingBox(),truck.boundingBox()]);
   if(!frame||!marker)return false;
   const x=marker.x+marker.width/2,y=marker.y+marker.height/2;
   return x>frame.x&&x<frame.x+frame.width&&y>frame.y&&y<frame.y+frame.height;
  },{timeout:30000}).toBe(true);
  expect(await canvas!.evaluate(element=>element.isConnected)).toBe(true);
  const city=page.locator('[data-marker-id="tracking-city-0"]'),before=await city.boundingBox();expect(before).not.toBeNull();
  await reported(3.1,48.1);
  await page.getByRole('button',{name:'Open shipment progress',exact:true}).click();
  const refreshed=page.waitForResponse(response=>new URL(response.url()).pathname===`/api/tracking/sessions/${access.sessionId}`&&response.status()===200);
  await page.getByRole('button',{name:'Refresh updates',exact:true}).click();await refreshed;
  await page.getByRole('button',{name:'Close shipment progress',exact:true}).click();
  const after=await city.boundingBox();expect(after).not.toBeNull();
  expect(Math.abs(after!.x-before!.x)).toBeLessThan(1);expect(Math.abs(after!.y-before!.y)).toBeLessThan(1);
  expect(await canvas!.evaluate(element=>element.isConnected)).toBe(true);
 }
});

test.afterEach(async({page})=>{await cleanupNativeTrackingFixtures(page);});
