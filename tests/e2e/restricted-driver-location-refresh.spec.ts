import {focusedBrowserEvidence} from '../../scripts/lib/focused-browser-evidence.mjs';
import {test,expect} from './browser-test';
import type {Response} from 'playwright-core';
import {writeFileSync} from 'node:fs';
import {auditLogin,checked} from './audit-helpers';
import {createSmokeDrivingFixture} from './smoke-driving-fixture';
import {updateFleetDriverAccess} from '../../src/lib/fleet.js';
import {publishProviderCapacity} from '../../src/lib/provider-capacity.js';
import {capacityRouteStyle} from '../../src/lib/capacity-route-style.js';
import {routeReportTime} from '../../src/lib/capacity-space-estimate.js';

// Ordinary disposable fleet/employee only. The protected managed phones and
// installed-device fixtures are never used for this foreground browser job.
test('a fleet-managed Driver refreshes Phone location on Home without changing capacity or planned work',async({page,context},info)=>{
 test.setTimeout(150000);
 let lastStage='FIXTURE_SETUP';const startedAt=Date.now();const observed:any={choiceReads:0,locationWrites:0,capacityWrites:0,dutyWrites:0,homeReads:0};const since=new WeakMap<any,number>();
 const identify=(url:string,method:string)=>{const path=new URL(url).pathname;return path==='/api/capacity/manual-location'&&method==='GET'?'choice':path==='/api/capacity/location'&&method==='POST'?'location':path==='/api/capacity'&&method==='POST'?'capacity':path==='/api/capacity/duty'&&method==='POST'?'duty':path==='/app/home'&&method==='GET'?'home':null;};
 page.on('request',request=>{const kind=identify(request.url(),request.method());if(!kind)return;since.set(request,Date.now());const key=kind==='choice'?'choiceReads':kind==='home'?'homeReads':kind+'Writes';observed[key]++;});
 page.on('response',response=>{const kind=identify(response.url(),response.request().method());if(!kind)return;observed[kind+'Status']=response.status();observed.lastEndpoint=kind.toUpperCase();observed.lastResponseMs=Date.now()-(since.get(response.request())??Date.now());});
 const emit=(stage:string,error?:unknown)=>{const value=focusedBrowserEvidence({title:info.title,project:info.project.name,stage,error,elapsedMs:Date.now()-startedAt,observations:observed});if(value)console.log((error?'CI_BROWSER_FOCUSED_EVIDENCE ':'LOCAL_OBSERVER_CHECKPOINT ')+JSON.stringify(value));};
 emit('FIXTURE_SETUP');
 const pair=await createSmokeDrivingFixture(info,'Foreground Phone observer fixture').catch(error=>{emit('FIXTURE_SETUP',error);throw error;});
 let primary:unknown,planSaved=false,planAttempted=false,reportId='',planId='';
 const journal=(stage:string)=>{lastStage=stage;emit(stage);return writeFileSync(info.outputPath('restricted-observer-owned.json'),JSON.stringify({stage,ownerId:pair.owner.id,actorId:pair.actorId,vehicleId:pair.vehicleId,reportId,planId,planSaved,regularDatabaseReset:false,elapsedMs:Date.now()-startedAt,observed},null,2)+'\n',{mode:0o600});};
 journal('CONFIGURING_RESTRICTED_DRIVER');
 try{
  await updateFleetDriverAccess(pair.owner,pair.actorId,{vehicleId:pair.vehicleId,canManageCapacity:false,canManageTracking:true});
  await context.grantPermissions(['geolocation']);await context.setGeolocation({latitude:9.03,longitude:38.76});
  await page.addInitScript(()=>{(window as any).observerGeoReads=0;const original=navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);navigator.geolocation.getCurrentPosition=(...args)=>{(window as any).observerGeoReads++;return original(...args);};});
  await auditLogin(page,pair.actor.email,'/app/home');
  const home=page.getByTestId('restricted-driver-map');
  await expect(home.getByRole('button',{name:'Duty status',exact:true})).toBeVisible();
  await home.getByRole('button',{name:'Location',exact:true}).click();
  const location=page.getByRole('dialog',{name:'Approximate location',exact:true});
  const choice=page.waitForResponse((response:Response)=>new URL(response.url()).pathname==='/api/capacity/manual-location'&&new URL(response.url()).searchParams.get('vehicleId')===pair.vehicleId&&response.request().method()==='GET');
  await location.getByRole('button',{name:'Edit',exact:true}).click();expect((await choice).status()).toBe(200);
  await expect(location.getByRole('button',{name:'Use my phone',exact:true})).toBeEnabled();
  await location.getByRole('button',{name:'Use my phone',exact:true}).click();
  const radius=location.locator('#driver-capacity-location-radius');await expect(radius).toHaveAccessibleName(/^Location privacy radius/);await radius.selectOption('10');
  expect(await page.evaluate(()=>(window as any).observerGeoReads)).toBe(0);
  journal('BEFORE_FIRST_FIX');
  const firstSave=page.waitForResponse((response:Response)=>new URL(response.url()).pathname==='/api/capacity/location'&&response.request().method()==='POST');
  await location.getByRole('button',{name:'Save location',exact:true}).click();expect((await firstSave).status()).toBe(200);await expect(location).toHaveCount(0);
  journal('FIRST_FIX_SAVED');
  expect(await page.evaluate(()=>(window as any).observerGeoReads)).toBe(1);
  const firstFix=checked(await pair.service.from('vehicle_driver_locations').select('*').eq('vehicle_id',pair.vehicleId).single());
  expect(firstFix.driver_user_id).toBe(pair.actorId);expect(firstFix.precision_km).toBe(10);
  expect(firstFix.latitude).not.toBe(9.03);expect(firstFix.longitude).not.toBe(38.76);
  // Unmount the manual first-fix document before owner fixture publication.
  // Its pending router refresh must not start a second observer during setup.
  await page.goto('about:blank',{waitUntil:'commit'});
  const points=[{placeRef:'builtin:addis ababa'},{placeRef:'builtin:adama'}];
  reportId=await publishProviderCapacity(pair.owner,{vehicleId:pair.vehicleId,status:'PARTIAL',availablePercent:35,acceptedLoads:'PTL',visibility:'PRIVATE',availabilityGeometry:'ROUTE',locationSource:'DEVICE_OBSCURED',approximateLat:firstFix.latitude,approximateLng:firstFix.longitude,locationPrecisionKm:10,currentRoutePlaces:points});
  const tripArgs={actor_user_id:pair.owner.id,vehicle:pair.vehicleId};
  const initialPlan=checked(await pair.service.rpc('vehicle_trip_workspace',tripArgs));
  expect(initialPlan.legs).toHaveLength(0);planAttempted=true;journal('CREATING_ONE_FUTURE');
  const plan=checked(await pair.service.rpc('vehicle_trip_workspace',{...tripArgs,command:{assignment:initialPlan.assignment,revision:initialPlan.revision,legs:[{points:[...points].reverse(),starts:new Date(Date.now()+36*3600000).toISOString(),ends:new Date(Date.now()+40*3600000).toISOString(),inquiries:false,reserved:25}]}}));
  expect(plan.legs).toHaveLength(1);planId=plan.legs[0].route_id;planSaved=true;journal('BASELINE_READY');
  const rows=async()=>checked(await pair.service.from('capacities').select('*').eq('vehicle_id',pair.vehicleId).order('id'));
  // Only the current report's location columns and its GENERATED ALWAYS spatial
  // envelope may change. Historical reports and every authored fact stay exact.
  const nonLocation=(items:any[])=>items.map(row=>row.id!==reportId?row:Object.fromEntries(Object.entries(row).filter(([key])=>!key.startsWith('location_')&&key!=='map_envelope')));
  const beforeRows=await rows(),stableBefore=nonLocation(beforeRows);
  const beforeCurrent=beforeRows.find((row:any)=>row.id===reportId);expect(beforeCurrent).toMatchObject({market_status:'PARTIAL',available_percent:35,updated_by:pair.owner.id});expect(beforeCurrent.available_percent_reported_at).toBeTruthy();
  const savedWork=(value:any)=>({currentId:value.current_id,primary:value.primary,legs:value.legs});
  const beforeWork=savedWork(checked(await pair.service.rpc('vehicle_trip_workspace',tripArgs)));
  const assertStable=async()=>{
   const savedRows=await rows();expect(nonLocation(savedRows)).toEqual(stableBefore);
   expect(savedWork(checked(await pair.service.rpc('vehicle_trip_workspace',tripArgs)))).toEqual(beforeWork);
   expect(checked(await pair.service.rpc('capacity_active_driver_id',{target_vehicle_id:pair.vehicleId}))).toBe(pair.actorId);
   const saved=savedRows.find((row:any)=>row.id===reportId),envelope=saved.map_envelope;
   expect(envelope.type).toBe('Polygon');const ring=envelope.coordinates[0];expect(ring.length).toBeGreaterThanOrEqual(4);
   expect(ring.every((point:number[])=>point.length===2&&point.every(Number.isFinite))).toBe(true);
   const west=Math.min(...ring.map((point:number[])=>point[0])),east=Math.max(...ring.map((point:number[])=>point[0]));
   const south=Math.min(...ring.map((point:number[])=>point[1])),north=Math.max(...ring.map((point:number[])=>point[1]));
   for(const [lng,lat] of [[saved.location_lng,saved.location_lat],...beforeWork.primary.map((point:any)=>[point.lng,point.lat])]){
    expect(lng).toBeGreaterThanOrEqual(west-1e-9);expect(lng).toBeLessThanOrEqual(east+1e-9);
    expect(lat).toBeGreaterThanOrEqual(south-1e-9);expect(lat).toBeLessThanOrEqual(north+1e-9);
   }
   // The controlled fix moves north of the existing route; its coarse radius
   // must therefore update the viewport envelope rather than retain old bounds.
   if(saved.location_lat!==beforeCurrent.location_lat||saved.location_lng!==beforeCurrent.location_lng)expect(envelope).not.toEqual(beforeCurrent.map_envelope);
  };
  const denied=await page.request.post('/api/capacity',{headers:{Accept:'application/json'},form:{vehicleId:pair.vehicleId,status:'OFF_DUTY'}});
  expect(denied.status()).toBe(400);expect(await denied.json()).toEqual({error:'You do not have permission to perform that action.'});await assertStable();
  await page.clock.install();await context.setGeolocation({latitude:9.07,longitude:38.83});
  const automatic:Response[]=[];
  const record=(response:Response)=>{if(new URL(response.url()).pathname==='/api/capacity/location'&&response.request().method()==='POST')automatic.push(response);};page.on('response',record);
  const nextAutomatic=()=>page.waitForResponse((response:Response)=>new URL(response.url()).pathname==='/api/capacity/location'&&response.request().method()==='POST',{timeout:10000});
  await page.goto('/app/home',{waitUntil:'domcontentloaded'});await expect(home).toBeVisible();await expect(home.locator('.capacity-setting-truck-marker .vehicle-marker-space')).toHaveText('35%');
  journal('HOME_LOADED');
  journal('AWAITING_FIRST_AUTOMATIC_LOCATION');
  // RED on the missing restricted-driver observer; GREEN must prove a real
  // accepted request and current-pair stored fix, never just a timer callback.
  await expect.poll(()=>automatic.length,{timeout:8000,message:'Available fleet-managed Driver Home automatically reports its selected Phone location'}).toBe(1);
  expect(automatic[0].status()).toBe(200);expect(await page.evaluate(()=>(window as any).observerGeoReads)).toBe(1);
  const refreshed=checked(await pair.service.from('vehicle_driver_locations').select('*').eq('vehicle_id',pair.vehicleId).single());
  expect(refreshed.driver_user_id).toBe(pair.actorId);expect(refreshed.precision_km).toBe(10);expect(refreshed.updated_at).not.toBe(firstFix.updated_at);
  expect(refreshed.latitude).not.toBe(9.07);expect(refreshed.longitude).not.toBe(38.83);await assertStable();
  journal('AUTO_FIX_CONFIRMED');
  const current=checked(await pair.service.from('capacities').select('location_lat,location_lng,location_precision_km,location_source').eq('id',reportId).single());
  expect(current).toEqual({location_lat:refreshed.latitude,location_lng:refreshed.longitude,location_precision_km:10,location_source:'DEVICE_OBSCURED'});
  const map=home.locator('.leaflet-container');
  // A Home RSC response can be a prefetch or remain streamed; its transport
  // lifetime does not identify the refreshed map. Check the rendered geographic
  // anchor against the latest saved obscured fix instead (no React internals).
  await expect(map).toBeVisible();
  await expect(map.locator('.capacity-location-radius')).toBeVisible();
  const marker=map.locator('.leaflet-marker-icon.capacity-setting-truck-marker');
  await expect(marker).toHaveAccessibleName(/Approximate vehicle location · Driver’s phone · Available space: 35%/);
  await expect(marker.locator('.vehicle-marker-content img')).toBeVisible();
  await expect(marker.locator('[data-source="MOBILE"]')).toHaveCount(1);
  await expect.poll(()=>map.evaluate((element:HTMLElement,point:{lat:number;lng:number})=>{
    const proxy=element.querySelector<HTMLElement>('.leaflet-proxy');
    const icon=element.querySelector<HTMLElement>('.leaflet-marker-icon.capacity-setting-truck-marker');
    if(!proxy||!icon||!proxy.style.transform)return false;
    const camera=new DOMMatrixReadOnly(proxy.style.transform),host=element.getBoundingClientRect(),painted=icon.getBoundingClientRect();
    // Leaflet's proxy projects the map center at this zoom. Marker margins
    // encode iconAnchor, so removing them recovers the actual map point.
    const worldSize=512*camera.a,sine=Math.sin(point.lat*Math.PI/180);
    const projectedX=worldSize*(point.lng+180)/360;
    const projectedY=worldSize*(.5-Math.log((1+sine)/(1-sine))/(4*Math.PI));
    const expectedX=element.clientWidth/2+projectedX-camera.e;
    const expectedY=element.clientHeight/2+projectedY-camera.f;
    const actualX=painted.x-Number.parseFloat(icon.style.marginLeft)-host.x;
    const actualY=painted.y-Number.parseFloat(icon.style.marginTop)-host.y;
    return [expectedX,expectedY,actualX,actualY].every(Number.isFinite)
      &&Math.abs(expectedX-actualX)<=2&&Math.abs(expectedY-actualY)<=2;
  },{lat:refreshed.latitude,lng:refreshed.longitude}),{timeout:10000,message:'The rendered Phone marker uses the latest saved obscured fix'}).toBe(true);
  await expect(home.locator('.capacity-setting-truck-marker .vehicle-marker-space')).toHaveText('35%');
  journal('VERIFYING_READ_ONLY_PLANNED_ROUTE');
  const mapNode=await map.elementHandle();
  await map.locator('.leaflet-control-zoom-in').click();
  const plannedPath=map.locator(`.leaflet-overlay-pane path[stroke="${capacityRouteStyle('leg',0).color}"][stroke-dasharray]`);
  await expect(plannedPath).toHaveCount(1);
  await expect.poll(()=>plannedPath.evaluate(async(path:SVGPathElement)=>{
   const signature=()=>{const m=path.getScreenCTM();return JSON.stringify([path.getAttribute('d'),m?.a,m?.d,m?.e,m?.f]);};
   const previous=signature();await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
   return previous===signature()&&!document.querySelector('.leaflet-zoom-anim,.leaflet-pan-anim');
  })).toBe(true);
  // Leaflet can rebase the map pane on restore. The projected center,
  // zoom and the route's painted coordinates must return to the same places.
  const mapSnapshot=async()=>({
   box:await map.boundingBox(),proxy:await map.locator('.leaflet-proxy').getAttribute('style'),
   route:await plannedPath.evaluate((path:SVGPathElement)=>{
    const matrix=path.getScreenCTM();
    if(!matrix||!path.getTotalLength())throw Error('No visible planned route');
    return Array.from({length:21},(_,index)=>{
     const {x,y}=path.getPointAtLength(path.getTotalLength()*index/20).matrixTransform(matrix);
     return [x,y];
    });
   }),
  });
  const mapBefore=await mapSnapshot();
  const hit=await plannedPath.evaluate((path:SVGPathElement)=>{
   const length=path.getTotalLength(),matrix=path.getScreenCTM(),bounds=path.closest('.leaflet-container')!.getBoundingClientRect();
   if(!matrix)return null;
   for(let index=1;index<100;index++){
    const p=path.getPointAtLength(length*index/100).matrixTransform(matrix),point={x:Math.round(p.x),y:Math.round(p.y)};
    if(point.x<Math.max(12,bounds.left+12)||point.x>Math.min(innerWidth-12,bounds.right-12)||point.y<Math.max(12,bounds.top+12)||point.y>Math.min(innerHeight-12,bounds.bottom-12))continue;
    if(document.elementFromPoint(point.x,point.y)===path)return point;
   }
   return null;
  });
  expect(hit,'The displayed planned route has a real exposed tap target').toBeTruthy();
  const routeCommands:string[]=[];const countRouteCommand=(request:{url:()=>string;method:()=>string})=>{const path=new URL(request.url()).pathname;if(request.method()==='POST'&&(path.startsWith('/api/capacity')||path==='/api/mobile/capacity/trip-plan'))routeCommands.push(path);};page.on('request',countRouteCommand);
  writeFileSync(info.outputPath('planned-review-map-hit.json'),JSON.stringify({hit,plannedStroke:await plannedPath.getAttribute('stroke'),normalFutureCount:1},null,2)+'\n');
  if(info.project.name.includes('mobile'))await page.touchscreen.tap(hit!.x,hit!.y);else await page.mouse.click(hit!.x,hit!.y);
  const plannedReview=page.getByRole('dialog',{name:'Planned route',exact:true});await expect(plannedReview).toBeVisible({timeout:8000});
  await expect(plannedReview.getByText('Estimated space available: 75%',{exact:true})).toBeVisible();
  const savedLeg=beforeWork.legs[0];
  for(const [label,time]of [['Departs',savedLeg.starts],['Arrives',savedLeg.ends]])await expect(plannedReview.getByText(`${label} ${routeReportTime(time,'en')} EAT`,{exact:true})).toBeVisible();
  await expect(plannedReview.locator('.signal-route-stops .route-stop-label')).toHaveText(savedLeg.route_points.map((point:any)=>point.label));
  await expect(plannedReview.getByText('Route information only',{exact:true})).toBeVisible();
  await expect(plannedReview.locator('form,input,select,textarea')).toHaveCount(0);
  await expect(plannedReview.getByRole('button',{name:/^(Edit|Save|Start|Remove|Add|Request|Take|Capture)/})).toHaveCount(0);
  await expect(plannedReview.locator('.cargo-space-photo-panel')).toHaveCount(0);
  await expect(map.locator('.capacity-setting-current-route,.capacity-location-radius,.capacity-setting-truck-marker')).toHaveCount(0);
  await expect(plannedPath).toHaveCount(1);
  journal('PLANNED_DIALOG_OPEN');
  const mapDuring=await mapSnapshot();await page.screenshot({path:info.outputPath('restricted-driver-planned-review.png')});
  await plannedReview.getByRole('button',{name:'Close',exact:true}).click();await expect(plannedReview).toHaveCount(0);
  journal('PLANNED_DIALOG_CLOSED');
  const mapAfter=await mapSnapshot();writeFileSync(info.outputPath('planned-review-map-state.json'),JSON.stringify({before:mapBefore,during:mapDuring,after:mapAfter},null,2)+'\n');
  expect(await map.evaluate((node,original)=>node===original,mapNode)).toBe(true);
  expect(mapAfter.box).toEqual(mapBefore.box);
  expect(mapAfter.proxy).toBeTruthy();
  expect(mapAfter.proxy).toEqual(mapBefore.proxy);
  // Reprojecting an SVG path after Leaflet rebases its pane can round an
  // intermediate vertex differently. Bound the error at every sample.
  expect(mapAfter.route).toHaveLength(mapBefore.route.length);
  mapAfter.route.forEach(([x,y],index)=>{
   const [beforeX,beforeY]=mapBefore.route[index];
   expect(Math.abs(x-beforeX)).toBeLessThanOrEqual(1);
   expect(Math.abs(y-beforeY)).toBeLessThanOrEqual(1);
  });
  await expect(home.locator('.capacity-setting-truck-marker .vehicle-marker-space')).toHaveText('35%');expect(routeCommands).toEqual([]);page.off('request',countRouteCommand);await assertStable();
  journal('VERIFYING_EDITOR_AND_VISIBILITY');
  await home.getByRole('button',{name:'Location',exact:true}).click();await location.getByRole('button',{name:'Edit',exact:true}).click();
  await expect(location.getByRole('button',{name:'Save location',exact:true})).toBeEnabled();
  await page.clock.fastForward(660000);expect(automatic).toHaveLength(1);expect(await page.evaluate(()=>(window as any).observerGeoReads)).toBe(1);
  journal('EDITOR_PAUSED');
  await location.getByRole('button',{name:'Cancel',exact:true}).click();
  const resumed=nextAutomatic();await location.getByRole('button',{name:'Close',exact:true}).click();expect((await resumed).status()).toBe(200);await expect.poll(()=>automatic.length).toBe(2);await assertStable();
  journal('EDITOR_RESUMED');
  await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
  await page.clock.fastForward(660000);expect(automatic).toHaveLength(2);expect(await page.evaluate(()=>(window as any).observerGeoReads)).toBe(2);
  journal('HIDDEN_PAUSED');
  const visibleAgain=nextAutomatic();await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});
  expect((await visibleAgain).status()).toBe(200);await expect.poll(()=>automatic.length).toBe(3);await assertStable();
  journal('VISIBLE_RESUMED');
  await page.screenshot({path:info.outputPath('restricted-driver-automatic-phone.png')});
  journal('VERIFYING_OFF_DUTY');
  await home.getByRole('button',{name:'Duty status',exact:true}).click();const duty=page.getByRole('dialog',{name:'Duty status',exact:true});
  const off=page.waitForResponse((response:Response)=>new URL(response.url()).pathname==='/api/capacity/duty'&&response.request().method()==='POST');await duty.getByRole('button',{name:'Go Off Duty',exact:true}).click();expect((await off).status()).toBe(303);
  journal('OFF_DUTY_SAVED');
  await expect(home.locator('.capacity-summary-map-header')).toContainText('Off Duty');
  const offRows=nonLocation(await rows());await page.clock.fastForward(660000);expect(automatic).toHaveLength(3);expect(await page.evaluate(()=>(window as any).observerGeoReads)).toBe(0);expect(nonLocation(await rows())).toEqual(offRows);
  await home.getByRole('button',{name:'Duty status',exact:true}).click();await expect(duty.getByRole('button',{name:'Go On Duty',exact:true})).toBeDisabled();
  await expect(duty).toContainText('Refresh the vehicle location before going On Duty.');await duty.getByRole('button',{name:'Close',exact:true}).click();
  page.off('response',record);journal('COMPLETE');
 }catch(error){emit(lastStage,error);primary=error;await page.screenshot({path:info.outputPath('restricted-observer-failed-before-cleanup.png')}).catch(()=>{});throw error;}
 finally{
  try{
   if(!page.isClosed())await page.goto('about:blank',{waitUntil:'commit',timeout:10000});
   if(planAttempted){const args={actor_user_id:pair.owner.id,vehicle:pair.vehicleId};const current=checked(await pair.service.rpc('vehicle_trip_workspace',args));expect(current.legs.length).toBeLessThanOrEqual(1);
    if(current.legs.length){const owned=current.legs[0];if(planId)expect(owned.route_id).toBe(planId);else planId=owned.route_id;
     expect(owned.route_points.map((point:any)=>point.place_ref)).toEqual(['builtin:adama','builtin:addis ababa']);expect(owned.reserved).toBe(25);journal('REMOVING_EXACT_FUTURE');
     checked(await pair.service.rpc('vehicle_trip_workspace',{...args,command:{assignment:current.assignment,revision:current.revision,legs:[]}}));}
    expect(checked(await pair.service.rpc('vehicle_trip_workspace',args)).legs).toHaveLength(0);planSaved=false;}
   await pair.cleanup(page);journal('CLEANUP_COMPLETE');
  }catch(cleanupError){if(primary)throw new AggregateError([primary,cleanupError],'RESTRICTED_OBSERVER_AND_CLEANUP_FAILED');throw cleanupError;}
 }
});
