import {auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles,auditFleetDriver,auditFleetProvider,auditProvider,checked,localAuditService} from './audit-helpers';
import {auditLogin} from './audit-helpers';
import {expect,test} from './browser-test';
import type {Page} from 'playwright-core';
import nextEnv from '@next/env';
import {createClient} from '@supabase/supabase-js';
import {createProviderVehicle} from '../../src/lib/fleet.js';
import {publishProviderCapacity} from '../../src/lib/provider-capacity.js';
import {calendarDay} from '../../src/lib/date-calendar';

async function login(page:any,email='driver@loadgistic.local'){await auditLogin(page,email);}

async function expectReportedSpace(page:Page,percent:string){
  const summary=page.getByTestId('capacity-summary');
  const marker=summary.locator('.capacity-setting-truck-marker');
  await expect(marker.locator('.vehicle-marker-space')).toBeVisible();
  await expect(marker.locator('.vehicle-marker-space')).toHaveText(percent+'%');
  await expect(marker).toHaveAccessibleName(new RegExp('Available space: '+percent+'% · Capacity updated: Today'));
  await expect(summary.locator('header.sr-only')).toContainText('Available space: '+percent+'%');
  await expect(summary.locator('.capacity-summary-map-header')).toHaveCount(0);
}

async function save(page:any,dialog:any,button='Save',endpoint='/api/capacity'){
  const saved=page.waitForResponse((response:any)=>response.url().endsWith(endpoint)&&response.request().method()==='POST',{timeout:30_000});
  await dialog.getByRole('button',{name:button,exact:true}).click();
  const response=await saved;
  expect(await response.json()).toMatchObject({ok:true});
  await expect(dialog).toHaveCount(0);
}

test('focused capacity dialogs keep map, discard drafts, save preferences and recover from errors',async({page,context}:{page:any;context:any},testInfo:any)=>{
  test.setTimeout(90_000);
  page.setDefaultTimeout(30_000);
  const service=localAuditService(),actor=await auditProvider(service,'capacity-dialogs');let vehicleId='';
  try{
  vehicleId=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'Dialog editor',model:'Assigned truck',plate:`CDLG-${actor.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
  await auditAssignAndPublishSelfDrivenVehicle(service,actor,vehicleId);
  const places=checked(await service.from('place_catalog').select('id,normalized_name').in('normalized_name',['addis ababa','adama']));
  const routePlaces=['addis ababa','adama'].map(name=>{const place=places.find((row:{normalized_name:string})=>row.normalized_name===name);expect(place).toBeTruthy();return {placeRef:place.id};});
  await publishProviderCapacity(actor,{vehicleId,status:'EMPTY',acceptedLoads:'BOTH',availabilityGeometry:'ROUTE',visibility:'PRIVATE',locationSource:'DEVICE_OBSCURED',approximateLat:9.03,approximateLng:38.76,locationPrecisionKm:20,currentRoutePlaces:routePlaces});
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({latitude:9.03,longitude:38.76});
  const [automatic]=await Promise.all([
    page.waitForResponse((response:any)=>response.url().endsWith('/api/capacity/location')&&response.request().method()==='POST'),
    login(page,actor.email),
  ]);
  expect(automatic.ok()).toBe(true);
  const map=page.getByTestId('capacity-summary').locator('.leaflet-container');
  await expect(map).toBeVisible();
  await map.evaluate((element:HTMLElement)=>element.setAttribute('data-original-map','yes'));
  await expect(page.getByRole('button',{name:/Edit all/i})).toHaveCount(0);
  const capacity=page.getByRole('button',{name:'Current capacity',exact:true});
  const sharing=page.getByRole('button',{name:'Who can see it?',exact:true});
  const rail=page.getByRole('navigation',{name:'Capacity signals',exact:true});
  await expect(rail.locator('button, a')).toHaveCount(6);
  await expect(rail.getByRole('button',{name:'Current trip photo',exact:true})).toBeEnabled();
  await expect(rail.getByRole('button',{name:/^Edit current coverage:/})).toHaveCount(0);
  await expect(rail.getByRole('button',{name:/^Edit shipment preferences:/})).toHaveCount(0);
  const expectClearMarker=async()=>{
    await expectReportedSpace(page,'100');
    const marker=map.locator('.capacity-setting-truck-marker');
    await expect.poll(async()=>{
      const truck=await marker.boundingBox(),tools=await rail.boundingBox();
      return Boolean(truck&&tools&&tools.y+tools.height<=truck.y);
    },{message:'The action bar must leave the truck and its available space visible'}).toBe(true);
    await expect(marker).toBeInViewport({ratio:1});
  };
  await capacity.click();
  const previewDialog=page.getByRole('dialog',{name:'Current capacity',exact:true});
  await expect(previewDialog).toBeVisible();
  await expect(previewDialog).toContainText('Available space: 100%');
  await expect(previewDialog).toContainText('Addis Ababa');
  await expect(previewDialog.getByTestId('capacity-form')).toHaveCount(0);
  await page.screenshot({path:testInfo.outputPath('current-capacity-review.png')});
  await previewDialog.getByRole('button',{name:'Edit',exact:true}).click();
  const statusPrecedesLoad=await previewDialog.locator('.capacity-status-load-grid').evaluate((grid:HTMLElement)=>{
    const status=grid.querySelector('.capacity-status-choice-column'),load=grid.querySelector('.capacity-load-choice-column');
    return Boolean(status&&load&&(status.compareDocumentPosition(load)&Node.DOCUMENT_POSITION_FOLLOWING));
  });
  expect(statusPrecedesLoad).toBe(true);
  const coveragePrecedesStops=await previewDialog.evaluate((dialog:HTMLElement)=>{
    const coverage=[...dialog.querySelectorAll('h3')].find(node=>node.textContent?.includes('Current route'));
    const stops=[...dialog.querySelectorAll('h4')].find(node=>node.textContent?.trim()==='Stops');
    return Boolean(coverage&&stops&&(coverage.compareDocumentPosition(stops)&Node.DOCUMENT_POSITION_FOLLOWING));
  });
  expect(coveragePrecedesStops).toBe(true);
  await page.screenshot({path:testInfo.outputPath(testInfo.project.name.includes('desktop')?'capacity-editor-desktop.png':'capacity-editor-default-phone.png')});
  await previewDialog.getByRole('button',{name:'Close editor',exact:true}).click();
  await expect(previewDialog).toHaveCount(0);
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:testInfo.outputPath('fleet-capacity-home-phone.png')});
  await expectClearMarker();
  const locationDock=page.locator('.capacity-location-dock');
  const mobileNavigation=page.getByRole('navigation',{name:'Mobile navigation',exact:true});
  await locationDock.scrollIntoViewIfNeeded();
  const dockBounds=await locationDock.boundingBox(),navigationBounds=await mobileNavigation.boundingBox();
  expect(dockBounds!.y+dockBounds!.height+8).toBeLessThanOrEqual(navigationBounds!.y);
  await page.setViewportSize({width:320,height:640});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await expectClearMarker();
  await expect(capacity).toBeInViewport();
  await locationDock.scrollIntoViewIfNeeded();
  const narrowDockBounds=await locationDock.boundingBox(),narrowNavigationBounds=await mobileNavigation.boundingBox();
  expect(narrowDockBounds!.y+narrowDockBounds!.height+8).toBeLessThanOrEqual(narrowNavigationBounds!.y);
  await page.screenshot({path:testInfo.outputPath('fleet-capacity-home-narrow.png')});
  await page.setViewportSize({width:390,height:844});
  await capacity.click();
  let dialog=page.getByRole('dialog',{name:'Current capacity',exact:true});
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button',{name:'Edit',exact:true}).click();
  await expect(dialog.getByText('Choose where this vehicle is available.',{exact:true})).toHaveCount(0);
  await page.screenshot({path:testInfo.outputPath('capacity-editor-phone.png')});
  expect(await dialog.evaluate((element:HTMLDialogElement)=>element.matches(':modal'))).toBe(true);
  await expect(map).toHaveAttribute('data-original-map','yes');
  await expect(dialog.getByRole('combobox',{name:/^City \d+$/})).toHaveCount(2);
  await expect(dialog.getByRole('button',{name:'Example Network',exact:true})).toHaveCount(0);
  await expect(dialog.getByRole('combobox',{name:'City 1',exact:true})).toHaveValue(/Addis Ababa/);
  await expect(dialog.getByRole('combobox',{name:'City 2',exact:true})).toHaveValue(/Adama/);
  const originalStatus=await dialog.locator('input[name="status"]').inputValue();
  const originalSpace=originalStatus==='PARTIAL'?await dialog.getByLabel('Available space',{exact:true}).inputValue():'100';
  await expect(dialog.getByRole('button',{name:'Empty',exact:true})).toBeVisible();
  await expect(dialog.getByRole('button',{name:'Partial',exact:true})).toBeVisible();
  await expect(dialog.getByRole('button',{name:'Off Duty',exact:true})).toBeVisible();
  const originalPick=await dialog.getByLabel('Multiple pickups').isChecked();
  const originalDrop=await dialog.getByLabel('Multiple drop-offs').isChecked();
  await expect(dialog.getByRole('radio',{name:'Partial or full vehicle shipments',exact:true})).toBeVisible();
  const invalidArea=await page.request.post('/api/capacity',{headers:{Accept:'application/json'},form:{vehicleId:await dialog.locator('input[name="vehicleId"]').inputValue(),status:'PARTIAL',availablePercent:'45',availabilityGeometry:'RADIUS'}});
  expect(invalidArea.status()).toBe(400);
  expect(await invalidArea.json()).toEqual({error:'Choose the cities for the current route.'});
  const nextStatus=originalStatus==='PARTIAL'?'Empty':'Partial';
  await dialog.getByRole('button',{name:nextStatus,exact:true}).click();
  if(nextStatus==='Partial')await dialog.getByLabel('Available space',{exact:true}).fill('45');
  await save(page,dialog);
  await expect(capacity).toBeEnabled({timeout:15000});
  await expectReportedSpace(page,nextStatus==='Partial'?'45':'100');
  await sharing.click();
  dialog=page.getByRole('dialog',{name:'Who can see it?',exact:true});
  await expect(dialog.getByRole('button',{name:'Empty',exact:true})).toHaveCount(0);
  await expect(dialog.getByRole('radio')).toHaveCount(0);
  const privateNotice=dialog.getByText('Only selected partners can see your private capacity and location updates.',{exact:true});
  await expect(privateNotice).toBeVisible();
  const manageSharing=dialog.getByRole('link',{name:'Manage vehicle sharing',exact:true});
  await expect(manageSharing).toHaveAttribute('href',`/app/network?view=vehicles&vehicle=${vehicleId}&returnTo=%2Fapp%2Fhome`);
  await expect(dialog.locator('input[name=sharingMode]')).toHaveCount(0);
  await page.screenshot({path:testInfo.outputPath('capacity-dialog.png')});
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(sharing).toBeFocused();
  await sharing.click();
  await expect(privateNotice).toBeVisible();
  await dialog.getByRole('button',{name:'Close',exact:true}).click();

  await capacity.click();
  dialog=page.getByRole('dialog',{name:'Current capacity',exact:true});
  await dialog.getByRole('button',{name:'Edit',exact:true}).click();
  await expect(dialog.getByRole('combobox',{name:'City 1',exact:true})).toHaveValue(/Addis Ababa/);
  await expect(dialog.getByRole('combobox',{name:'City 2',exact:true})).toHaveValue(/Adama/);
  const pickups=dialog.getByLabel('Multiple pickups'),dropoffs=dialog.getByLabel('Multiple drop-offs');
  await pickups.check();await dropoffs.check();
  await save(page,dialog);
  await capacity.click();
  dialog=page.getByRole('dialog',{name:'Current capacity',exact:true});
  await dialog.getByRole('button',{name:'Edit',exact:true}).click();
  await page.route('**/api/capacity',(route:any)=>route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:'Please retry this save.'})}),{times:1});
  await dialog.getByRole('button',{name:'Save',exact:true}).click();
  await expect(dialog.getByRole('alert')).toHaveText('Please retry this save.');
  await expect(dialog.getByRole('button',{name:'Save',exact:true})).toBeEnabled();
  await expect(map).toHaveAttribute('data-original-map','yes');
  await save(page,dialog);
  await expect(page).toHaveURL(/\/app\/home$/);
  await expect(map).toHaveAttribute('data-original-map','yes');
  await capacity.click();
  dialog=page.getByRole('dialog',{name:'Current capacity',exact:true});
  await dialog.getByRole('button',{name:'Edit',exact:true}).click();
  await expect(dialog.getByLabel('Multiple pickups')).toBeChecked();
  await expect(dialog.getByLabel('Multiple drop-offs')).toBeChecked();
  await dialog.getByLabel('Multiple pickups').setChecked(originalPick);
  await dialog.getByLabel('Multiple drop-offs').setChecked(originalDrop);
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  await capacity.click();
  dialog=page.getByRole('dialog',{name:'Current capacity',exact:true});
  await dialog.getByRole('button',{name:'Edit',exact:true}).click();
  await dialog.getByRole('button',{name:originalStatus==='PARTIAL'?'Partial':'Empty',exact:true}).click();
  if(originalStatus==='PARTIAL')await dialog.getByLabel('Available space',{exact:true}).fill(originalSpace);
  if(originalStatus==='EMPTY')await dialog.getByRole('radio',{name:'Partial or full vehicle shipments',exact:true}).check();
  await save(page,dialog);
  await expect(capacity).toBeEnabled({timeout:15000});
  await expectReportedSpace(page,originalSpace);
  await sharing.click();
  await manageSharing.click();
  await expect(page.getByRole('tab',{name:'Vehicle sharing',exact:true})).toHaveAttribute('aria-selected','true',{timeout:20_000});
  // The sole vehicle opens directly. A stale target below must still
  // require an explicit selection, even with a single vehicle.
  await expect(page).toHaveURL((url:URL)=>url.pathname==='/app/network'&&url.searchParams.get('vehicle')===vehicleId);
  await expect(page.locator('[data-vehicle-sharing]')).toHaveCount(0);
  const sharingDetails=page.getByRole('article').filter({has:page.getByRole('heading',{name:'Dialog editor Assigned truck',exact:true})});
  await expect(sharingDetails.getByRole('link',{name:'Return to capacity',exact:true})).toHaveAttribute('href','/app/home');
  await expect(page.getByRole('heading',{name:'Who can see this vehicle',exact:true})).toBeVisible();
  // A stale link must not fall back to editing the first accessible vehicle.
  await page.goto('/app/network?view=vehicles&vehicle=00000000-0000-4000-8000-000000000000');
  await expect(page.getByText('This vehicle is no longer available in your workspace.',{exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Who can see this vehicle',exact:true})).toHaveCount(0);
  await page.locator(`[data-vehicle-sharing="${vehicleId}"]`).click();
  await expect(page.getByRole('heading',{name:'Who can see this vehicle',exact:true})).toBeVisible();
  }finally{
    const capacityIds=vehicleId?checked(await service.from('capacities').select('id').eq('vehicle_id',vehicleId)):[];
    const ids=[vehicleId,...capacityIds.map((row:{id:string})=>row.id)].filter(Boolean);
    if(ids.length)checked(await service.from('audit_logs').delete().in('entity_id',ids));
    if(vehicleId){checked(await service.from('capacities').delete().eq('vehicle_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
    checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await service.auth.admin.deleteUser(actor.id));
  }
});

test('regular service and location edit in bounded dialogs with real saves',async({page,context}:{page:any;context:any},testInfo:any)=>{
  test.setTimeout(120_000);page.setDefaultTimeout(30000);
  const service=localAuditService(),actor=await auditProvider(service,'regular-location');let vehicleId='';
  try{
  vehicleId=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'Route editor',model:'Assigned truck',plate:`RLOC-${actor.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
  await auditAssignAndPublishSelfDrivenVehicle(service,actor,vehicleId);
  const places=checked(await service.from('place_catalog').select('id,name').in('normalized_name',['addis ababa','adama']));
  const from=places.find((place:{name:string})=>place.name==='Addis Ababa'),to=places.find((place:{name:string})=>place.name==='Adama');expect(from&&to).toBeTruthy();
  await publishProviderCapacity(actor,{vehicleId,status:'EMPTY',acceptedLoads:'BOTH',availabilityGeometry:'ROUTE',visibility:'PRIVATE',locationSource:'DEVICE_OBSCURED',approximateLat:9.03,approximateLng:38.76,locationPrecisionKm:20,currentRoutePlaces:[{placeRef:from.id},{placeRef:to.id}]});
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({latitude:9.03,longitude:38.76});
  await login(page,actor.email);
  const map=page.getByTestId('capacity-summary').locator('.leaflet-container');
  await expect(map).toBeVisible();
  await map.evaluate((element:HTMLElement)=>element.setAttribute('data-original-map','yes'));
  await page.getByRole('button',{name:'Preferred route',exact:true}).click();
  const regular=page.getByRole('dialog',{name:'Preferred route',exact:true});
  await regular.getByRole('button',{name:'Edit',exact:true}).click();
  await expect(regular.locator('input[name="vehicleId"]')).toHaveValue(vehicleId);
  await expect(regular.locator('input[name="expectedDriverId"]')).toHaveValue(actor.id);
  await expect(regular.getByRole('combobox').first()).toHaveValue('');
  for(const [index,city] of [[1,'Addis Ababa'],[2,'Adama']]){
    await regular.getByRole('combobox',{name:`Route city ${index}`,exact:true}).fill(city);
    await regular.getByRole('option',{name:new RegExp(`^${city},`)}).first().click();
  }
  await expect(regular.getByRole('button',{name:'Empty',exact:true})).toHaveCount(0);
  if(testInfo.project.name.includes('mobile'))await page.setViewportSize({width:320,height:640});
  await expect(regular.getByRole('button',{name:'Save',exact:true})).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const dialogBounds=await regular.boundingBox();
  expect(dialogBounds!.height).toBeLessThan(page.viewportSize()!.height);
  await page.screenshot({path:testInfo.outputPath('regular-service-dialog.png')});
  await save(page,regular,'Save','/api/capacity/corridors');
  const savedRoute=checked(await service.from('profile_routes').select('assigned_vehicle_id,assigned_driver_user_id,route_points_json').eq('assigned_vehicle_id',vehicleId).single());
  expect(savedRoute.assigned_driver_user_id).toBe(actor.id);expect(savedRoute.route_points_json).toHaveLength(2);
  await expect(map).toHaveAttribute('data-original-map','yes');
  const currentLane=map.locator('.capacity-setting-current-route'),corridorLane=map.locator('.capacity-setting-corridor-route');
  await expect(currentLane).toBeVisible();await expect(corridorLane).toBeVisible({timeout:20_000});
  // Leaflet fits the saved corridor and projects its parallel lane on the
  // next zoom/resize. Check the actual visible clearance after that fit.
  await expect.poll(()=>map.evaluate((element:HTMLElement)=>{
    const current=element.querySelector<SVGPathElement>('.capacity-setting-current-route')!;
    const corridor=element.querySelector<SVGPathElement>('.capacity-setting-corridor-route')!;
    const a=current.getPointAtLength(current.getTotalLength()/2),b=corridor.getPointAtLength(corridor.getTotalLength()/2);
    const halfStroke=(Number(current.getAttribute('stroke-width'))+Number(corridor.getAttribute('stroke-width')))/2;
    return Math.hypot(a.x-b.x,a.y-b.y)-halfStroke;
  }),{message:'Current and preferred routes need separately visible strokes'}).toBeGreaterThan(0);
  const locationAction=page.getByRole('navigation',{name:'Capacity signals'}).getByRole('button',{name:'Location',exact:true});
  await expect(locationAction).toBeEnabled({timeout:20000});
  await map.getByRole('button',{name:/^Approximate vehicle location · Driver’s phone · Available space: 100%/}).click();
  const location=page.getByRole('dialog',{name:'Approximate location',exact:true});
  await expect(location.getByTestId('capacity-form')).toHaveCount(0);
  await location.getByRole('button',{name:'Edit',exact:true}).click();
  // The source read may take several seconds on a freshly started local API.
  await expect(location.getByRole('combobox')).toHaveCount(1,{timeout:20000});
  const originalRadius=await location.getByLabel('Location privacy radius').inputValue();
  const nextRadius=originalRadius==='10'?'5':'10';
  await location.getByLabel('Location privacy radius').selectOption(nextRadius);
  await location.getByRole('button',{name:'Cancel'}).click();
  await location.getByRole('button',{name:'Edit',exact:true}).click();
  await expect(location.getByLabel('Location privacy radius')).toHaveValue(originalRadius,{timeout:20_000});
  await location.getByLabel('Location privacy radius').selectOption(nextRadius);
  const response=page.waitForResponse((response:any)=>response.url().endsWith('/api/capacity/location'));
  await location.getByRole('button',{name:'Save location'}).click();
  expect((await response).ok()).toBe(true);
  await expect(location).toHaveCount(0);
  await expect(page.getByRole('region',{name:'Approximate vehicle location controls'}).getByRole('button',{name:'Approximate location radius',exact:true})).toHaveText(`${nextRadius} km`);
  await expect(map).toHaveAttribute('data-original-map','yes');
  await expect(locationAction).toBeEnabled();
  const rail=await page.getByRole('navigation',{name:'Capacity signals'}).boundingBox();
  const dock=await page.getByRole('region',{name:'Approximate vehicle location controls'}).boundingBox();
  expect(rail!.y+rail!.height+4).toBeLessThanOrEqual(dock!.y);
  await expect(map.locator('.capacity-location-radius')).toHaveAttribute('fill','#2f70da');
  await expect(map.locator('.capacity-setting-truck-label')).toHaveCount(0);
  await expect(page.getByTestId('capacity-location-state')).toHaveCount(0);
  await page.screenshot({path:testInfo.outputPath('saved-map.png')});
  }finally{
    const routeIds=checked(await service.from('profile_routes').select('id').eq('provider_profile_id',actor.provider_profile_id));
    const capacityIds=vehicleId?checked(await service.from('capacities').select('id').eq('vehicle_id',vehicleId)):[];
    const ids=[vehicleId,...routeIds.map((row:{id:string})=>row.id),...capacityIds.map((row:{id:string})=>row.id)].filter(Boolean);
    if(ids.length)checked(await service.from('audit_logs').delete().in('entity_id',ids));
    checked(await service.from('profile_routes').delete().eq('provider_profile_id',actor.provider_profile_id));
    if(vehicleId){checked(await service.from('capacities').delete().eq('vehicle_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
    checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await service.auth.admin.deleteUser(actor.id));
  }
});

test('fleet owners edit capacity but cannot substitute their device location',async({page}:{page:any})=>{
  test.setTimeout(90_000);
  const service=localAuditService(),owner=await auditFleetProvider(service,'capacity-owner-location');
  let vehicleId='',driver:Awaited<ReturnType<typeof auditFleetDriver>>|null=null;
  try{
  vehicleId=(await createProviderVehicle(owner,{useBasis:'OWNED',make:'Audit fleet',model:'Location owner',plate:`COL-${owner.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
  driver=await auditFleetDriver(service,owner,vehicleId);
  checked(await service.rpc('set_provider_vehicle_publication',{actor_user_id:owner.id,target_vehicle_id:vehicleId,requested_state:'LIVE'}));
  checked(await service.rpc('refresh_provider_capacity_location',{actor_user_id:driver.id,command:{vehicle_id:vehicleId,approximate_lat:9.03,approximate_lng:38.76,location_precision_km:20}}));
  const places=checked(await service.from('place_catalog').select('id,normalized_name').in('normalized_name',['addis ababa','adama']));
  const routePlaces=['addis ababa','adama'].map(name=>{const place=places.find((row:{normalized_name:string})=>row.normalized_name===name);expect(place).toBeTruthy();return {placeRef:place.id};});
  await publishProviderCapacity(owner,{vehicleId,status:'EMPTY',acceptedLoads:'BOTH',availabilityGeometry:'ROUTE',visibility:'PRIVATE',locationSource:'PRESERVE_DRIVER',currentRoutePlaces:routePlaces});
  await auditLogin(page,owner.email,`/app/fleet/${vehicleId}`);
  await expect(page.getByRole('button',{name:'Refresh vehicle location'})).toHaveCount(0);
  await page.getByRole('navigation',{name:'Edit capacity signals'}).getByRole('link',{name:'Manage location source'}).click();
  await expect(page).toHaveURL(/\?view=location$/,{timeout:15000});
  await expect(page.getByRole('heading',{name:'Location source'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Refresh vehicle location'})).toHaveCount(0);
  const editSource=page.getByRole('button',{name:'Edit location source'});
  if(await editSource.isVisible()){
    await editSource.click();
    const source=page.getByRole('dialog',{name:'Location source'});
    await expect(source.getByRole('radio',{name:'Manually entered'})).toHaveCount(0);
    await expect(source.getByRole('radio',{name:'Driver’s phone'})).toBeVisible();
    await source.getByRole('button',{name:'Cancel'}).click();
  }
  await page.getByRole('navigation',{name:'Vehicle'}).getByRole('link',{name:'Capacity signals'}).click();
  await page.getByRole('button',{name:/^Edit current capacity:/}).click();
  await expect(page.getByRole('dialog',{name:'Current capacity',exact:true})).toBeVisible();
  await expect(page.getByTestId('capacity-summary')).toBeVisible();
  }finally{
    if(vehicleId){checked(await service.from('capacities').delete().eq('vehicle_id',vehicleId));checked(await service.from('telematics_location_sources').delete().eq('vehicle_id',vehicleId));checked(await service.from('driver_vehicle_assignments').delete().eq('vehicle_id',vehicleId));}
    if(driver){checked(await service.from('drivers').delete().eq('user_id',driver.id));checked(await service.from('organization_members').delete().eq('user_id',driver.id));checked(await service.from('audit_logs').delete().eq('actor_user_id',driver.id));checked(await service.auth.admin.deleteUser(driver.id));}
    checked(await auditDeleteVehicles(service,'organization_id',owner.organization_id));checked(await service.from('company_pages').delete().eq('organization_id',owner.organization_id));checked(await service.from('organization_members').delete().eq('user_id',owner.id));checked(await service.from('audit_logs').delete().eq('actor_user_id',owner.id));checked(await service.from('audit_logs').delete().eq('organization_id',owner.organization_id));checked(await service.from('organizations').delete().eq('id',owner.organization_id));checked(await service.auth.admin.deleteUser(owner.id));
  }
});

test('anonymous JSON capacity mutations stay denied',async({request}:{request:any})=>{
  for(const endpoint of ['/api/capacity','/api/capacity/corridors']){
    const response=await request.post(endpoint,{headers:{Accept:'application/json'},form:{action:'REMOVE'}});
    expect(response.status()).toBe(401);
    expect(await response.json()).toHaveProperty('error');
  }
});

test('first capacity publishes from its modal and Partial keeps its planned route',async({page,context}:{page:any;context:any},testInfo:any)=>{
  test.setTimeout(150_000);
  nextEnv.loadEnvConfig(process.cwd(),true,{info(){},error(){}});
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL||'';
  if(!['127.0.0.1','localhost'].includes(new URL(url).hostname))throw new Error('This fixture-writing test requires isolated local Supabase.');
  const service=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({latitude:9.03,longitude:38.76});
  const actor=await auditProvider(service,'modal-capacity');
  let vehicleId='';
  try{
  await auditLogin(page,actor.email,'/app/home/vehicles');
  const created=await page.request.post('/api/fleet/vehicles',{form:{useBasis:'OWNED',make:'Modal test',model:'Mini truck',cargoConfiguration:'Mini Box Truck',plate:`MODAL-${Date.now()}`},maxRedirects:0});
  expect(created.status()).toBe(303);
  const destination=new URL(created.headers().location);
  vehicleId=destination.pathname.split('/').pop()!;
  expect(vehicleId).toMatch(/^[a-f0-9-]{36}$/);
    await auditAssignAndPublishSelfDrivenVehicle(service,actor,vehicleId);
    await page.goto(destination.pathname);
    // Assigning a driver creates an Off Duty snapshot; publishing begins by
    // explicitly choosing Empty, just as it does for a newly assigned truck.
    await page.screenshot({path:testInfo.outputPath('first-capacity-before-update.png')});
    await page.getByRole('button',{name:'Edit current capacity: Off Duty',exact:true}).click();
    let dialog=page.getByRole('dialog',{name:'Current capacity',exact:true});
    await dialog.getByRole('button',{name:'Empty',exact:true}).click();
    await expect(dialog.getByRole('button',{name:'Save',exact:true})).toBeDisabled();
    async function choose(label:string,query:string){
      await dialog.getByRole('combobox',{name:label,exact:true}).fill(query);
      await dialog.getByRole('option',{name:new RegExp(`^${query}, Ethiopia`)}).first().click();
    }
    await choose('City 1','Sebeta');
    await choose('City 2','Alem Gena');
    await dialog.getByRole('button',{name:'Use my location'}).click();
    await expect(dialog.getByRole('status')).toContainText('Location ready');
    await save(page,dialog);
    await expect(page.getByRole('button',{name:'Edit current capacity: Available space: 100%',exact:true})).toBeEnabled({timeout:15000});
    await expect(page.getByTestId('capacity-summary').locator('.leaflet-container')).toBeVisible();
    await page.getByRole('button',{name:'Edit current capacity: Available space: 100%',exact:true}).click();
    dialog=page.getByRole('dialog',{name:'Current capacity',exact:true});
    await dialog.getByRole('button',{name:'Partial',exact:true}).click();
    await expect(dialog.getByRole('button',{name:'Area',exact:true})).toHaveCount(0);
    await expect(dialog.getByRole('combobox',{name:'City 1',exact:true})).toHaveValue(/Sebeta/);
    await expect(dialog.getByRole('combobox',{name:'City 2',exact:true})).toHaveValue(/Alem Gena/);
    const availableSpace=dialog.getByRole('spinbutton',{name:'Available space',exact:true});
    await expect(availableSpace).toHaveAttribute('required','');
    await expect(availableSpace).toHaveValue('');
    await dialog.getByRole('button',{name:'Save',exact:true}).click();
    await expect(availableSpace).toBeFocused();
    await availableSpace.fill('65');
    await save(page,dialog);
    const partialRoute=checked(await service.from('capacities').select('market_status,available_percent,availability_geometry,current_route_points_json,visibility').eq('vehicle_id',vehicleId).order('updated_at',{ascending:false}).limit(1).single());
    expect(partialRoute).toMatchObject({market_status:'PARTIAL',available_percent:65,availability_geometry:'ROUTE',visibility:'PRIVATE'});
    expect(partialRoute.current_route_points_json.map((point:{label:string})=>point.label)).toEqual([expect.stringMatching(/Sebeta/),expect.stringMatching(/Alem Gena/)]);
    await page.getByRole('button',{name:'Edit current capacity: Available space: 65%',exact:true}).click();
    dialog=page.getByRole('dialog',{name:'Current capacity',exact:true});
    await dialog.getByRole('button',{name:'Off Duty',exact:true}).click();
    await save(page,dialog);
    await expect(page.getByRole('button',{name:'Edit current capacity: Off Duty',exact:true})).toBeEnabled({timeout:15_000});
    await expect(page.getByRole('button',{name:/^Edit current coverage:/})).toHaveCount(0);
    const {data:offDuty}=await service.from('capacities').select('market_status').eq('vehicle_id',vehicleId).order('updated_at',{ascending:false}).limit(1);
    expect(offDuty?.[0]?.market_status).toBe('OFF_DUTY');
  }finally{
    if(vehicleId){
      const {data}=await service.from('capacities').select('id').eq('vehicle_id',vehicleId);
      const ids=[vehicleId,...(data||[]).map((row:{id:string})=>row.id)];
      await service.from('audit_logs').delete().in('entity_id',ids).throwOnError();
      await service.from('capacities').delete().eq('vehicle_id',vehicleId).throwOnError();
      await auditDeleteVehicles(service,'id',vehicleId).then(checked);
    }
    checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
    checked(await service.auth.admin.deleteUser(actor.id));
  }
});

test('transporter continues a current route or starts its one planned route and keeps preferred corridors independent',async({page},info)=>{
  test.setTimeout(150_000);
  const service=localAuditService(),actor=await auditProvider(service,'planned-route');
  let vehicleId='';
  try{
    vehicleId=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'Route',model:'Test truck',plate:'ROUTE-'+actor.suffix,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
    await auditAssignAndPublishSelfDrivenVehicle(service,actor,vehicleId);
    await publishProviderCapacity(actor,{vehicleId,status:'EMPTY',acceptedLoads:'BOTH',availabilityGeometry:'ROUTE',visibility:'PRIVATE',locationSource:'DEVICE_OBSCURED',approximateLat:9.03,approximateLng:38.76,locationPrecisionKm:20,journeyStartAt:new Date(Date.now()-3*3600000).toISOString(),journeyEndAt:new Date(Date.now()-3600000).toISOString(),currentRoutePlaces:[{placeRef:'builtin:addis ababa'},{placeRef:'builtin:adama'}]});
    await login(page,actor.email);
    const dialog=page.locator('dialog.capacity-signal-dialog');
    const plan=page.getByRole('navigation',{name:'Capacity signals'}).getByRole('button',{name:'Planned route',exact:true});
    await expect(plan).toHaveAccessibleDescription('Review route timing');
    await plan.click();
    await expect(dialog.getByText('Expected arrival has passed.',{exact:false})).toBeVisible();
    await dialog.getByRole('button',{name:'Continue current route',exact:true}).click();
    await expect(dialog).toHaveAccessibleName('Current capacity');
    const manage=dialog.getByRole('button',{name:'Planned route',exact:true});
    const plannedHeading=dialog.getByRole('heading',{name:'Planned route',exact:true});
    const currentHeading=dialog.getByRole('heading',{name:'Current route',exact:true});
    await manage.click();
    await expect(plannedHeading).toBeFocused();
    await dialog.getByRole('button',{name:'Continue current route',exact:true}).click();
    await expect(currentHeading).toBeFocused();
    await manage.click();
    await expect(plannedHeading).toBeFocused();
    await dialog.locator('.trip-plan-panel').getByRole('button',{name:'Close',exact:true}).click();
    await expect(manage).toBeFocused();
    await manage.click();
    const cities=async(parent:typeof dialog,names:string[])=>{
      for(const [i,city] of names.entries()){
        await parent.getByRole('combobox').nth(i).fill(city);
        await parent.getByRole('option',{name:new RegExp('^'+city+',','i')}).first().click();
      }
    };
    const commitTrip=async(label:string)=>{
      const response=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/mobile/capacity/trip-plan',{timeout:30_000});
      await dialog.getByRole('button',{name:label,exact:true}).click();
      expect((await response).status()).toBe(200);
    };
    const scheduledDay=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
    const chooseTime=async(label:string,hour:string,period:'AM'|'PM')=>{
      const field=dialog.getByRole('group',{name:label,exact:true});
      await field.locator('.date-picker-trigger').click();
      const picker=page.getByRole('dialog',{name:'Choose date',exact:true});
      const day=picker.getByRole('button',{name:new RegExp('^'+calendarDay(scheduledDay,'en').label)});
      if(!await day.isVisible())await picker.getByRole('button',{name:'Next week',exact:true}).click();
      await day.click();
      await field.getByLabel('Hour',{exact:true}).selectOption(hour);
      await field.getByLabel('AM/PM',{exact:true}).selectOption(period);
    };
    await dialog.getByRole('button',{name:'Add planned route'}).click();
    await expect(dialog.locator('[data-trip-heading]')).toBeInViewport();
    await cities(dialog,['Hawassa','Adama']);
    await chooseTime('Departure (EAT)','9','AM');
    await expect(dialog.getByRole('button',{name:'Save planned route'})).toBeDisabled();
    await chooseTime('Arrival (EAT)','8','AM');
    await expect(dialog.getByText('Journey arrival must be after departure.',{exact:true})).toBeVisible();
    await expect(dialog.getByRole('button',{name:'Save planned route'})).toBeDisabled();
    await chooseTime('Arrival (EAT)','1','PM');
    await dialog.getByLabel('Estimated space taken (%)').fill('100');
    await dialog.getByRole('checkbox',{name:'Open to freight inquiries'}).check();
    await commitTrip('Save planned route');
    await expect(dialog.getByRole('button',{name:'Add planned route'})).toHaveCount(0);
    await expect(dialog.getByRole('button',{name:'Edit',exact:true})).toHaveCount(1);
    await expect(dialog.getByRole('button',{name:'Start planned route',exact:true})).toBeVisible();
    await expect(dialog.getByText('Estimated space available: 0%')).toBeVisible();
    const dated=dialog.locator('.trip-route-date').filter({hasText:'9:00 AM'});
    await expect(dated).toContainText(calendarDay(scheduledDay,'en').weekday);
    await expect(dated).toContainText('1:00 PM EAT');
    await page.screenshot({path:info.outputPath('planned-route.png')});
    const schedule=await page.request.get('/api/mobile/capacity/trip-plan?vehicle='+vehicleId);
    expect(schedule.ok()).toBe(true);const saved=await schedule.json();expect(saved.legs.map((leg:{reserved:number|null})=>leg.reserved)).toEqual([100]);
    const newLeg={points:[{placeRef:'builtin:addis ababa'},{placeRef:'builtin:adama'}],starts:'',ends:'',inquiries:true};
    const postPlan=(revision:number,legs:unknown[])=>page.request.post(schedule.url(),{
      headers:{Origin:new URL(page.url()).origin},data:{assignment:saved.assignment,revision,legs}
    });
    expect((await postPlan(saved.revision,[newLeg,newLeg])).status()).toBe(409);
    await dialog.getByRole('button',{name:'Start planned route',exact:true}).click();
    await expect(dialog.locator('[data-trip-heading]')).toBeInViewport();
    await expect(dialog.getByText(/^Scheduled departure:/)).toBeVisible();
    await expect(dialog.getByRole('button',{name:'Confirm and start route'})).toBeDisabled();
    expect((await (await page.request.get(schedule.url())).json()).current_id).toBe(saved.current_id);
    await dialog.getByLabel('Space available now (%)').fill('35');
    await commitTrip('Confirm and start route');
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole('button',{name:'Current capacity',exact:true})).toBeEnabled({timeout:15000});
    await expectReportedSpace(page,'35');
    const started=await (await page.request.get('/api/mobile/capacity/trip-plan?vehicle='+vehicleId)).json();
    expect(started.current_id).toEqual(saved.legs[0].route_id);expect(started.legs).toEqual([]);
    const competing=await Promise.all([25,75].map(reserved=>postPlan(started.revision,[{...newLeg,reserved}])));
    expect(competing.map(response=>response.status()).sort()).toEqual([200,409]);
    const latest=await (await page.request.get(schedule.url())).json();
    expect(latest.legs).toHaveLength(1);
    expect(latest.current_id).toBe(started.current_id);
    expect(checked(await service.from('capacities').select('market_status,available_percent').eq('vehicle_id',vehicleId).order('updated_at',{ascending:false}).limit(1).single())).toMatchObject({market_status:'PARTIAL',available_percent:35});
    await page.goto('/app/company-page?vehicle='+vehicleId+'#preferred-corridors');
    const preferred=page.locator('#preferred-corridors');
    await preferred.getByRole('button',{name:'Add preferred route'}).click();
    await expect(preferred.getByRole('checkbox',{name:'All vehicles'})).not.toBeChecked();
    await cities(preferred,['Hawassa','Addis Ababa']);
    const saveCorridor=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/mobile/profile/corridors',{timeout:30_000});
    await preferred.getByRole('button',{name:'Save preferred route'}).click();
    expect((await saveCorridor).status()).toBe(200);
    await expect(preferred.getByRole('button',{name:'Edit',exact:true})).toBeVisible({timeout:15_000});
    const corridors=await page.request.get('/api/mobile/profile/corridors');expect(corridors.ok()).toBe(true);
    expect((await corridors.json()).corridors[0].vehicles).toEqual([vehicleId]);
    await preferred.getByRole('button',{name:'Remove',exact:true}).click();
    const removeCorridor=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/mobile/profile/corridors',{timeout:30_000});
    await preferred.getByRole('button',{name:'Confirm removal'}).click();
    expect((await removeCorridor).status()).toBe(200);
    await expect(preferred.getByRole('button',{name:'Edit',exact:true})).toHaveCount(0);
  }finally{
    checked(await service.from('profile_routes').delete().eq('created_by',actor.id));
    if(vehicleId){checked(await service.from('capacities').delete().eq('vehicle_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
    checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
    await expect.poll(async()=>{const {error}=await service.auth.admin.deleteUser(actor.id);return error?.status===404?null:error?.message||null;},{timeout:15000}).toBeNull();
  }
});
