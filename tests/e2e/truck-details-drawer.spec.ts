import {appendFileSync} from 'node:fs';
import {test,expect} from './browser-test';
import {expectCapacityDetailLayout,openDispatchSignals,dispatchVehicleDetails,closeCompactDispatchSheet} from './capacity-drawer-helper';
import {auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles,auditProvider,checked,localAuditService} from './audit-helpers';
import {createProviderVehicle} from '../../src/lib/fleet.js';
import {addProviderRegularCapacity,publishProviderCapacity,removeProviderRegularCapacity} from '../../src/lib/provider-capacity.js';

async function currentPairModalFixture(page:any,journalPath:string){
 const record=(event:string,data:Record<string,unknown>={})=>appendFileSync(journalPath,JSON.stringify({at:new Date().toISOString(),event,...data})+'\n',{mode:0o600});
 const db=localAuditService(),actor=await auditProvider(db,'truck-modal');let vehicleId='',routeId='';
 record('ACTOR_CREATED',{actorId:actor.id,email:actor.email,providerId:actor.provider_profile_id,suffix:actor.suffix});
 const scope=()=>({vehicleId,expectedDriverId:actor.id});
 const cleanup=async()=>{
  record('CLEANUP_STARTED',{actorId:actor.id,vehicleId,routeId});
  if(routeId)await removeProviderRegularCapacity(actor,routeId,scope());
  const capacities=vehicleId?checked(await db.from('capacities').select('id').eq('vehicle_id',vehicleId)):[];
  const entities=[vehicleId,routeId,...capacities.map((row:{id:string})=>row.id)].filter(Boolean);
  if(entities.length)checked(await db.from('audit_logs').delete().in('entity_id',entities));
  if(vehicleId){checked(await db.from('capacities').delete().eq('vehicle_id',vehicleId));checked(await auditDeleteVehicles(db,'id',vehicleId));}
  checked(await db.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await db.auth.admin.deleteUser(actor.id));
  record('CLEANUP_COMPLETE');
 };
 try{
  checked(await db.auth.admin.updateUserById(actor.id,{app_metadata:{fixture_source:'loadgistic'}}));
  vehicleId=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'Synthetic',model:'Modal route',plate:`MOD-${actor.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
  record('VEHICLE_CREATED',{vehicleId});
  expect(checked(await db.from('vehicles').select('publication_status').eq('id',vehicleId).single()).publication_status).toBe('DRAFT');
  expect(checked(await db.rpc('capacity_active_driver_id',{target_vehicle_id:vehicleId}))).toBeNull();
  await auditAssignAndPublishSelfDrivenVehicle(db,actor,vehicleId);
  checked(await db.rpc('set_provider_capacity_sharing',{actor_user_id:actor.id,target_vehicle_id:vehicleId,sharing_mode:'PUBLIC'}));
  checked(await db.from('company_pages').update({published:true}).eq('provider_profile_id',actor.provider_profile_id));
  const places=checked(await db.from('place_catalog').select('id,normalized_name').in('normalized_name',['addis ababa','adama']));
  const routePlaces=['addis ababa','adama'].map(name=>{const place=places.find((row:{normalized_name:string})=>row.normalized_name===name);expect(place).toBeTruthy();return {placeRef:place.id};});
  await publishProviderCapacity(actor,{vehicleId,status:'PARTIAL',availablePercent:45,acceptedLoads:'PTL',availabilityGeometry:'ROUTE',visibility:'OPEN',locationSource:'DEVICE_OBSCURED',approximateLat:9.03,approximateLng:38.76,locationPrecisionKm:10,currentRoutePlaces:routePlaces});
  routeId=await addProviderRegularCapacity(actor,{...scope(),geometry:'ROUTE',routePlaces,areaCenterPlaceRef:'',areaBoundaryPlaces:[]});
  record('PREFERRED_ROUTE_CREATED',{routeId});
  const saved=checked(await db.from('profile_routes').select('assigned_vehicle_id,assigned_driver_user_id,route_points_json').eq('id',routeId).single());
  expect(saved).toMatchObject({assigned_vehicle_id:vehicleId,assigned_driver_user_id:actor.id});expect(saved.route_points_json).toHaveLength(2);
  // A published, managed example can still be outside the visitor's 19-vehicle network.
  const provider='truck-modal-'+actor.suffix;
  const published=checked(await db.rpc('public_capacity_page',{query:{provider,status:'PARTIAL'}}));
  expect(published).toHaveLength(1);
  const report=published[0].payload;
  expect(report.vehicle_id).toBe(vehicleId);expect(report.current_route_points).toHaveLength(2);
  expect(report.recurring_corridors).toHaveLength(1);expect(report.recurring_corridors[0].route_points).toHaveLength(2);
  const denied=await page.request.get('/api/public/capacity?'+new URLSearchParams({provider,status:'PARTIAL'}));
  expect(denied.ok()).toBe(true);
  expect(await denied.json()).toMatchObject({items:[],hasMore:false});

  // Use the designated read-only mobile-source example with both a current
  // corridor and a distinct preferred route, independent of report order.
  const response=await page.request.get('/api/public/capacity?provider=genet-tadesse-transport&status=PARTIAL&routeScope=CURRENT&exampleLocations=1');
  expect(response.ok()).toBe(true);
  const result=await response.json();expect(result.items).toHaveLength(1);const truck=result.items[0];
  expect(truck).toMatchObject({account_is_demo:true,platform_number:'LG-VEH-O06',provider_handle:'genet-tadesse-transport',status:'PARTIAL',
    current_signal_geometry_visible:true,location_precision_km:40,available_percent:70});
  expect(truck.current_route_points).toHaveLength(3);expect(truck.recurring_corridors).toHaveLength(1);
  expect(truck.recurring_corridors[0].route_points).toHaveLength(2);
  expect(JSON.stringify(result)).not.toMatch(/storage_path|original_name|supabase:\/\/verification/);
  record('FIXTURE_READY',{capacityId:truck.id});
  return {truck,cleanup,checkpoint:(event:string)=>record(event)};
 }catch(error){await cleanup();throw error;}
}

// Leaflet's animation proxy encodes the projected center and zoom. Unlike
// raster tiles it survives zoom transitions and does not depend on tile loading.
async function cameraView(page:any){
 await expect(page.locator('.leaflet-container')).not.toHaveClass(/leaflet-zoom-anim/);
 return page.locator('.leaflet-proxy').evaluate((element:HTMLElement)=>{
  const matrix=new DOMMatrix(element.style.transform);
  return {zoom:Math.log2(matrix.a)+1,x:Math.round(matrix.e*100)/100,y:Math.round(matrix.f*100)/100};
 });
}

type CameraView=Awaited<ReturnType<typeof cameraView>>;
function sameCamera(actual:CameraView,expected:CameraView){
 // Leaflet rounds the pixel center when an odd-width map changes columns.
 return actual.zoom===expected.zoom&&Math.hypot(actual.x-expected.x,actual.y-expected.y)<=1;
}

test('selected vehicle has a readable inspector and an exit restoring the filtered camera',async({page}:{page:any},info:any)=>{
 test.setTimeout(120000);
 const {truck,cleanup,checkpoint}=await currentPairModalFixture(page,info.outputPath('selected-vehicle-fixture-journal.jsonl'));
 try{
 if(info.project.name==='desktop-chromium'){
  await page.goto(`/?status=PARTIAL&provider=${encodeURIComponent(truck.provider_handle)}`);
  const truckMarker=page.getByRole('button',{name:/LG-VEH-O06.*Available space: 70%/});
  await expect(truckMarker).toBeVisible({timeout:30000});
  await truckMarker.hover();
  const preview=page.locator('[data-marker-preview]');
  await expect(preview.getByText('70%',{exact:true})).toBeVisible();
  await expect(preview.getByText('Available space',{exact:true})).toBeVisible();
  // Secondary coverage stays on the accessible marker and selected inspector.
  await expect(preview).toContainText('Current route');
  await expect(preview).not.toContainText('Preferred route');
  await expect(truckMarker).toHaveAccessibleName(/Preferred route/);
  await expect(preview.locator('[data-update="capacity"]')).toContainText('Capacity · Today');
  await expect(truckMarker).toHaveAccessibleName(/phone/);
  expect((await preview.boundingBox())!.width).toBeLessThanOrEqual(232);
  await expect(preview).not.toContainText('Capacity route');
  await expect(preview).not.toContainText('Partial capacity');
  await expect(preview).not.toContainText('Partial shipments only');
  await expect.poll(()=>preview.evaluate((element:HTMLElement)=>{
   const hover=element.getBoundingClientRect(),map=element.closest('.leaflet-container')!.getBoundingClientRect();
   return hover.left>=map.left&&hover.top>=map.top&&hover.right<=map.right&&hover.bottom<=map.bottom;
  })).toBe(true);
  await page.screenshot({path:info.outputPath('truck-marker-hover.png')});
 }
 await page.goto(`/?status=PARTIAL&truck=${encodeURIComponent(truck.id)}`);
 const drawer=page.locator('#capacity-filter-drawer'),card=page.locator('.capacity-info-card'),marker=page.locator('.capacity-truck-map-marker.selected'),exit=page.getByRole('button',{name:'Back to map',exact:true}),map=page.locator('.leaflet-container');
 await expect(marker).toBeVisible({timeout:30000});await expect(drawer).toBeHidden();await expect(card).toHaveCount(0);
 const sourceBadge=marker.locator('[data-source="MOBILE"]');
 await expect(sourceBadge).toHaveCount(1);
 await expect(sourceBadge).toHaveAttribute('title',/Driver’s phone|Simulated driver phone/);
 await expect(marker).toHaveAccessibleName(/Driver’s phone|Simulated driver phone/);
 await expect(sourceBadge.locator('svg rect')).toHaveCount(1);
 const location=page.getByRole('button',{name:'Current Location',exact:true}),regular=page.locator('[data-signal="regular"]'),capacity=page.getByRole('button',{name:'Current route',exact:true});
 // A deep link paints its marker before Leaflet fits the selected vehicle.
 // Record the framed view, including the route and the visible marker.
 await expect(marker).toBeInViewport({ratio:1});
 await expect(map.locator('.map-current-route').first()).toBeVisible();
 const before=await cameraView(page);
 const identity=await dispatchVehicleDetails(page);
 await expect(identity.getByRole('link',{name:'Transporter profile',exact:true})).toHaveCount(1);
 await closeCompactDispatchSheet(page);
 await openDispatchSignals(page);await location.click();await expect(card).toHaveAccessibleName('Current Location');
 expect(truck.location_area).toMatch(/^.+, Ethiopia$/);
 await expect(card.getByText('Around '+truck.location_area.replace(/^Around /,''),{exact:true})).toBeVisible();
 await expect(card.getByText('Within 40 km of the map pin',{exact:true})).toBeVisible();
 await expect(card).toContainText('Approximate, not live');
 await expect(map.locator('.map-location-radius')).toBeVisible();
 await expect(map.locator('.map-current-route,.map-regular-corridor')).toHaveCount(0);
 await expect(card).toContainText(/Driver’s phone|Simulated driver phone/);
 const compact=info.project.name==='mobile-chromium';
 await expect(card).toHaveRole(compact?'dialog':'region');
 expect(await card.evaluate((el:HTMLElement)=>el.matches(':modal'))).toBe(compact);
 await expect(card).not.toContainText('share private capacity with your email');
 await expect(card).not.toContainText('Available space: 70%');await expect(card).not.toContainText('Partial capacity');
 await page.screenshot({path:info.outputPath('truck-modal.png')});
 await page.keyboard.press('Escape');await expect(card).toHaveCount(0);await expect(compact?page.getByTestId('dispatch-signal-chooser'):location).toBeFocused();await expect(marker).toBeVisible();
 await openDispatchSignals(page);await capacity.click();
 await expect(card.locator('.signal-route-stops .route-stop-label')).toHaveText(truck.current_route_points.map((point:{label:string})=>point.label));
 await expect(card).toContainText('Available space: 70%');
 await expectCapacityDetailLayout(card);
 await expect(map.locator('.map-current-route')).toBeVisible();
 await expect(map.locator('.map-regular-corridor,.map-location-radius')).toHaveCount(0);
 if(compact)await expect.poll(()=>card.evaluate((el:HTMLElement)=>{
  const map=el.closest('.public-capacity-map')!.querySelector('.leaflet-container')!.getBoundingClientRect();
  return Math.min(el.getBoundingClientRect().top,map.bottom)-map.top;
 })).toBeGreaterThan(140);
 const mapBox=await page.locator('.public-capacity-map').boundingBox();
 const body=card.locator('.capacity-info-content');
 expect(await body.evaluate((el:HTMLElement)=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
 const photoAction=body.getByRole('link',{name:'Request a new photo',exact:true});
 await photoAction.scrollIntoViewIfNeeded();
 const photoBox=await photoAction.boundingBox(),bodyBox=await body.boundingBox();
 expect(photoBox.y+photoBox.height).toBeLessThanOrEqual(bodyBox.y+bodyBox.height+1);
 await body.evaluate((el:HTMLElement)=>{el.scrollTop=0;});
 expect(await card.evaluate((el:HTMLElement)=>getComputedStyle(el).getPropertyValue('--signal-color'))).toBe('#155eef');
 await page.screenshot({path:info.outputPath('route-modal.png')});
 if(compact){
  // The phone sheet traps focus. The desktop pane leaves the map interactive.
  await page.keyboard.press('Tab');expect(await card.evaluate((el:HTMLElement)=>el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Shift+Tab');expect(await card.evaluate((el:HTMLElement)=>el.contains(document.activeElement))).toBe(true);
  await page.mouse.click(mapBox.x+5,Math.max(1,(await card.boundingBox()).y-8));
 }else await page.keyboard.press('Escape');
 await expect(card).toHaveCount(0);
 await openDispatchSignals(page);await location.click();expect(await card.evaluate((el:HTMLElement)=>getComputedStyle(el).getPropertyValue('--signal-color'))).toBe('#2f70da');
 await card.getByRole('button',{name:'Close map signal details'}).click();
 await openDispatchSignals(page);await regular.click();expect(await card.evaluate((el:HTMLElement)=>getComputedStyle(el).getPropertyValue('--signal-color'))).toBe('#526276');await expect(card).toContainText('Both directions');
 await expect(card.locator('.signal-route-stops .route-stop-label')).toHaveText(truck.recurring_corridors[0].route_points.map((point:{label:string})=>point.label));
 await expect(map.locator('.map-regular-corridor')).toBeVisible();
 await expect(map.locator('.map-current-route,.map-location-radius')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('regular-modal.png')});
 await card.getByRole('button',{name:'Close map signal details'}).click();await expect(marker).toBeVisible();
 await expect(card).toHaveCount(0);
 await expect.poll(async()=>{
  const restored=await cameraView(page);
  return sameCamera(restored,before)?'restored':{before,restored};
 }).toBe('restored');
 await expect(exit).toHaveCount(1);
 const exitBox=await exit.boundingBox();expect(exitBox.width).toBe(44);expect(exitBox.height).toBe(44);
 if(compact){
  // A compact camera pan can move the marker offscreen and must leave the exit in place.
  await map.focus();await page.keyboard.press('ArrowLeft');
  await expect.poll(async()=>sameCamera(await cameraView(page),before)).toBe(false);
  await expect(exit).toBeInViewport({ratio:1});
  expect(await exit.boundingBox()).toEqual(exitBox);
 }else{
  // The return control belongs to the stationary vehicle header, so it
  // remains reachable even if a dispatcher pans away from the marker.
  const header=page.getByTestId('capacity-vehicle-identity');
  await expect(header.getByRole('button',{name:'Back to map',exact:true})).toBeInViewport({ratio:1});
  const bounds=await header.boundingBox();
  expect(exitBox.x).toBeGreaterThan(bounds.x+bounds.width/2);
  expect(exitBox.x+exitBox.width).toBeLessThanOrEqual(bounds.x+bounds.width+1);
 }
 await page.screenshot({path:info.outputPath('selection-exit.png')});
 // Return from the direct link, pan/zoom the filtered map, then select and exit
 // twice. Selection must not overwrite the original camera or the query/draft.
 await expect.poll(()=>exit.evaluate((element:HTMLElement)=>{const box=element.getBoundingClientRect();return [[box.left+box.width/2,box.top+box.height/2],[box.left+8,box.top+box.height/2],[box.right-8,box.top+box.height/2]].every(([x,y])=>element.contains(document.elementFromPoint(x,y)));}),{message:'The vehicle exit owns its visible hit target, without map controls covering it.'}).toBe(true);
 checkpoint('FIRST_EXIT_CLICK_BEGIN');
 await exit.click({timeout:15000});checkpoint('FIRST_EXIT_CLICK_DONE');await expect(marker).toHaveCount(0);await expect(drawer).toBeHidden();
 if(compact)await expect(map).toBeFocused();
 const url=page.url();await page.getByRole('button',{name:'Search transporters',exact:true}).click();
 const search=drawer.getByRole('searchbox',{name:'Search transporters'});await search.fill('Unsubmitted draft');
 await drawer.getByTestId('capacity-search-back').click();checkpoint('SEARCH_DRAFT_CLOSED');
 for(let attempt=0;attempt<6&&await page.locator('.capacity-truck-map-marker').count()===0;attempt++)await page.locator('.leaflet-control-zoom-in').click();
 await expect(page.locator('.capacity-truck-map-marker').first()).toBeVisible();
 const canvas=await page.locator('.leaflet-container').boundingBox();
 await page.mouse.move(canvas.x+30,canvas.y+canvas.height/2);await page.mouse.down();await page.mouse.move(canvas.x+65,canvas.y+canvas.height/2+25,{steps:8});await page.mouse.up();
 // Let Leaflet's bounded inertia finish before recording the return camera.
 await page.waitForTimeout(400);
 for(let cycle=0;cycle<2;cycle++){
  checkpoint(`CYCLE_${cycle}_SELECT_BEGIN`);
  const camera=await cameraView(page);
  await page.locator('.capacity-truck-map-marker').first().click();await expect(marker).toBeVisible();await expect(card).toHaveCount(0);
  // Changing the selected camera must not change the saved return position.
  await page.locator('.leaflet-control-zoom-in').click();
  checkpoint(`CYCLE_${cycle}_EXIT_BEGIN`);
  await exit.focus();await page.keyboard.press('Enter');checkpoint(`CYCLE_${cycle}_EXIT_KEY_PRESSED`);await expect(marker).toHaveCount(0);await expect(drawer).toBeHidden();
  if(compact)await expect(map).toBeFocused();
  await expect.poll(async()=>sameCamera(await cameraView(page),camera)).toBe(true);
  expect(page.url()).toBe(url);
 }
 await page.getByRole('button',{name:'Search transporters',exact:true}).click();await expect(search).toHaveValue('Unsubmitted draft');
 }finally{await cleanup();}
});
