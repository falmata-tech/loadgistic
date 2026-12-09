import {focusedBrowserEvidence} from '../../scripts/lib/focused-browser-evidence.mjs';
import {test,expect} from './browser-test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createProviderVehicle} from '../../src/lib/fleet.js';
import {createRegisteredTrackingShipment,cleanupTrackingOwnerFixtures} from './tracking-session-fixtures';
const om:Record<string,string>=JSON.parse(readFileSync('src/lib/i18n/messages/om.json','utf8'));
import {auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles,auditProvider,auditIdentity,auditLogin,auditOpenShipmentTask,checked,localAuditService} from './audit-helpers';

test.use({actionTimeout:15000,trace:'off',screenshot:'off'});
test('Operations keeps the selected shipment map while details and proof history open as focused tasks',async({page},info)=>{
 test.setTimeout(90000);
 const startedAt=Date.now();let stage='FIXTURE';const observations:any={osmResponses:0,osmErrors:0,otherTileResponses:0};
 const service=localAuditService();let actor:any,vehicleId='',shipmentId='';
 // Hash existing local fixes in memory only. Fixture setup must never move
 // managed/protected phones; no coordinates or identities enter diagnostics.
 const locationDigest=async()=>createHash('md5').update(JSON.stringify(checked(await service.from('vehicle_driver_locations').select('*').order('vehicle_id')))).digest('hex');
 const beforeLocations=await locationDigest();
 page.on('response',response=>{const request=response.request();if(request.resourceType()!=='image')return;const host=new URL(response.url()).hostname;
  if(/(^|\.)tile\.openstreetmap\.org$/.test(host)){observations.osmResponses++;if(response.status()>=400)observations.osmErrors++;}
  else if(/(^|\.)(?:basemaps\.cartocdn\.com|tiles\.stadiamaps\.com)$/.test(host))observations.otherTileResponses++;
 });
 try{
 // Fresh configure imports an IN_TRANSIT example with STATUS events only.
 // Operations intentionally has no map until an eligible obscured location
 // exists. Own that precondition rather than borrowing refreshed market data.
 actor=await auditProvider(service,'admin-layout');
 vehicleId=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'Toyota',model:'Admin layout',plate:`ADMIN-${actor.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
 await auditAssignAndPublishSelfDrivenVehicle(service,actor,vehicleId);
 shipmentId=(await createRegisteredTrackingShipment(actor,{vehicleId,originPlaceRef:'builtin:addis ababa',passingPlaceRef:'builtin:adama',destinationPlaceRef:'builtin:dire dawa',expectedDeliveryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),cargoSummary:'Synthetic admin layout shipment',customerEmail:`admin-layout-${actor.suffix}@example.test`,trackingMode:'LOCATION_AND_STATUS'})).id;
 // Exact owned map-layout state only, not a status-reporting acceptance test.
 const record=checked(await service.from('provider_shipments').update({operational_status:'TO_PICKUP'}).eq('id',shipmentId).select('id,code,created_by,operational_status,tracking_mode').single());
 expect(record).toMatchObject({operational_status:'TO_PICKUP',tracking_mode:'LOCATION_AND_STATUS'});
 const admin=await auditIdentity(service,'admin@loadgistic.local');
 const projection=()=>service.rpc('admin_tracking_location',{actor_user_id:admin.id,target_shipment_id:shipmentId});
 stage='FIXTURE_PROJECTION';expect(checked(await projection())).toBeNull();observations.fixtureInitiallyNoLocation=true;
 // Explicit synthetic map-layout event, following tracking-route-map.spec.ts.
 // This does not claim camera/phone-lease/native reporting acceptance.
 checked(await service.from('provider_shipment_events').insert({shipment_id:shipmentId,status:record.operational_status,event_type:'LOCATION',location_area:'Synthetic admin reported area',location_lat:9.03,location_lng:38.76,location_precision_km:10,location_source:'DEVICE_OBSCURED',created_by:actor.id}));
 expect(checked(await projection())).toMatchObject({operational_status:record.operational_status,current_location:{location_lat:9.03,location_lng:38.76,location_precision_km:10}});observations.fixtureLocationEligible=true;
 const writes:string[]=[];page.on('request',request=>{if(request.method()==='POST'&&/\/api\/(?:admin\/records|admin\/tracking-appeals|provider-shipments)\//.test(new URL(request.url()).pathname))writes.push(new URL(request.url()).pathname);});
 stage='SIGN_IN';await auditLogin(page,'admin@loadgistic.local',`/admin/operations/tracking/${record.id}?returnTo=${encodeURIComponent('/admin/operations?view=TRACKING')}`);
 await expect(page.getByRole('heading',{level:1,name:'Tracking · '+record.code,exact:true})).toBeVisible({timeout:30000});
 stage='OVERVIEW';const overview=page.getByRole('region',{name:'Tracking',exact:true});
 observations.overviewHeight=(await overview.boundingBox())!.height;expect(observations.overviewHeight).toBeLessThanOrEqual(300);
 stage='MAP';const map=page.getByTestId('tracking-map-workspace');await expect(map).toBeVisible();
 observations.mapWidth=(await map.boundingBox())!.width;expect(observations.mapWidth).toBeGreaterThan(page.viewportSize()!.width>760?700:270);
 await expect(map.locator('.tracking-planned-route')).toHaveCount(1);observations.routeCount=await map.locator('.tracking-planned-route').count();
 const mapStage=map.locator('.tracking-map-stage'),canvas=map.locator('.tracking-location-map');
 observations.stageHeight=(await mapStage.boundingBox())!.height;observations.canvasHeight=(await canvas.boundingBox())!.height;
 expect(Math.abs(observations.stageHeight-observations.canvasHeight)).toBeLessThanOrEqual(1);
 expect(observations.stageHeight).toBeLessThanOrEqual(480);
 stage='BASEMAP';observations.fonts=await page.evaluate(()=>document.fonts.status==='loaded'?'LOADED':'LOADING');
 await expect.poll(async()=>observations.loadedTiles=await map.locator('.leaflet-tile-loaded').count(),{timeout:20000}).toBeGreaterThan(0);
 await expect(page.locator('.admin-operation-record-card')).not.toBeVisible();await expect(page.locator('.admin-operation-timeline')).not.toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath('admin-tracking-overview-'+page.viewportSize()!.width+'.png'),scale:'css',animations:'disabled'});
 const center=()=>map.locator('.leaflet-map-pane').evaluate(el=>({transform:getComputedStyle(el).transform,html:el.querySelector('.tracking-planned-route')?.getAttribute('d')}));const before=await center();
 stage='DETAILS';await auditOpenShipmentTask(page,'Record details');const details=page.getByRole('dialog',{name:'Record details',exact:true});await expect(details.locator('.admin-operation-record-card')).toBeVisible();expect((await details.locator('.admin-operation-record-card').boundingBox())!.width).toBeGreaterThan((await details.boundingBox())!.width*.8);await expect(details.getByText('Cargo',{exact:true})).toBeVisible();await page.screenshot({path:info.outputPath('admin-tracking-details-'+page.viewportSize()!.width+'.png'),scale:'css',animations:'disabled'});
 await details.getByRole('button',{name:'Overview',exact:true}).click();await expect(details).not.toBeVisible();await expect(page.getByRole('button',{name:'Record details',exact:true})).toBeFocused();expect(await center()).toEqual(before);
 stage='TIMELINE';await auditOpenShipmentTask(page,'Status timeline');const timeline=page.getByRole('dialog',{name:'Status timeline',exact:true});await expect(timeline.locator('.admin-operation-timeline')).toBeVisible();await page.screenshot({path:info.outputPath('admin-tracking-timeline-'+page.viewportSize()!.width+'.png'),scale:'css',animations:'disabled'});await page.keyboard.press('Escape');await expect(timeline).not.toBeVisible();expect(await center()).toEqual(before);
 stage='LOCALE';if(page.viewportSize()!.width===320){await page.locator('.language-picker select').selectOption('om');await expect(page.getByRole('button',{name:om['Record details'],exact:true})).toBeVisible();await auditOpenShipmentTask(page,'Record details');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:info.outputPath('admin-tracking-details-om-320.png'),scale:'css',animations:'disabled'});await page.getByRole('dialog',{name:om['Record details'],exact:true}).getByRole('button',{name:om['Overview'],exact:true}).click();await page.locator('.language-picker select').selectOption('en');await expect(page.getByRole('button',{name:'Record details',exact:true})).toBeVisible();}
 stage='PROVIDER';const profile=checked(await service.from('profiles').select('email').eq('id',record.created_by).single()),auth=checked(await service.auth.admin.getUserById(record.created_by)).user;expect(record.created_by).toBe(actor.id);expect(profile.email).toBe(actor.email);expect(auth.email).toBe(actor.email);expect(actor.email).toMatch(/^admin-layout-[0-9a-f]{8}@loadgistic\.local$/);await auditLogin(page,profile.email,`/app/provider-shipments/${record.id}`);await expect(page.getByRole('button',{name:'Shipment details',exact:true})).toBeVisible();
 // DOM-only layout stress: no saved cargo or managed example is altered.
 const subtitle=page.locator('.page-header .page-subtitle');await subtitle.evaluate(el=>{el.textContent='Long cargo description for layout review. '.repeat(13).slice(0,500);});const line=await subtitle.evaluate(el=>({height:el.getBoundingClientRect().height,line:Number.parseFloat(getComputedStyle(el).lineHeight)}));expect(line.height).toBeLessThanOrEqual(line.line*2+1);await page.screenshot({path:info.outputPath('provider-cargo-layout-stress-'+page.viewportSize()!.width+'.png'),scale:'css',animations:'disabled'});expect(writes).toEqual([]);stage='COMPLETE';
 }catch(error){const evidence=focusedBrowserEvidence({title:info.title,project:info.project.name,stage,error,elapsedMs:Date.now()-startedAt,observations});if(evidence)console.log('CI_BROWSER_FOCUSED_EVIDENCE '+JSON.stringify(evidence));throw error;
 }finally{
  if(shipmentId){checked(await service.from('access_email_deliveries').delete().eq('entity_id',shipmentId));checked(await service.from('audit_logs').delete().eq('entity_id',shipmentId));checked(await service.from('provider_shipments').delete().eq('id',shipmentId));expect(checked(await service.from('provider_shipments').select('id').eq('id',shipmentId))).toEqual([]);}
  if(vehicleId){checked(await service.from('audit_logs').delete().eq('entity_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));expect(checked(await service.from('vehicles').select('id').eq('id',vehicleId))).toEqual([]);}
  if(actor){checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await service.auth.admin.deleteUser(actor.id));expect(checked(await service.from('profiles').select('id').eq('id',actor.id))).toEqual([]);}
  await cleanupTrackingOwnerFixtures();
  observations.protectedLocationsUnchanged=(await locationDigest())===beforeLocations;expect(observations.protectedLocationsUnchanged).toBe(true);
 }
});
