import {auditOpenRecordTask} from './audit-helpers';
import {auditOpenShipmentTask} from './audit-helpers';
import {capacityRouteStyle} from '../../src/lib/capacity-route-style.js';
import {selectedVehicleDiameter} from '../../src/lib/capacity-cluster-callouts.js';
import {expectGeographicCallout} from './map-marker-placement-helper';
import {expandPhoneDirectoryDetails} from './directory-filter-helper';
import {workspaceIntroFor} from './workspace-intro-helper';
import {approximateLocationPlace} from '../../src/lib/place-labels.js';
import {capacityMapColors,capacityStatusPresentation} from '../../src/lib/capacity-status-presentation.js';
import {createRegisteredTrackingShipment as createProviderShipment,cleanupTrackingOwnerFixtures,registeredLogisticsOwner,issueTrackingFixtureLink,openTrackingFixtureLink} from './tracking-session-fixtures';
import {auditOpenTrackingProgress} from './audit-helpers';
import {chooseDate} from './date-picker-helper';
import {capacityDetails,capacityIdentity,expectCapacityDetailLayout,openCapacityFilters,closeCapacityFilters,openCapacityFilterDialog,openDispatchSignals,dispatchVehicleDetails,closeCompactDispatchSheet} from './capacity-drawer-helper';
import { test, expect } from './browser-test';
import type {Locator} from 'playwright-core';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {localMailpitNumericCode} from './mailpit-helper';
import {localSupportLogin} from './provider-support-helper';
import {privateCapacityViewer} from './private-capacity-viewer-helper';
import {localAuditService,checked,auditLogin,auditTrackingOwnerLogin,acceptAuditContentPolicy,auditProvider,auditFleetProvider,auditDeleteVehicles,auditAssignAndPublishSelfDrivenVehicle} from './audit-helpers';
import {getProviderCapacityWorkspace,addProviderRegularCapacity,publishProviderCapacity} from '../../src/lib/provider-capacity.js';
import {createProviderVehicle,updateFleetDriverAccess} from '../../src/lib/fleet.js';
import {removePrivateUpload} from '../../src/lib/private-storage.js';
import {removeProviderProfileImage} from '../../src/lib/provider-profile.js';
import {stageTrackingCameraPhoto,trackingCameraLaunchOptions} from './tracking-camera-helper';
import {createSmokeDrivingFixture} from './smoke-driving-fixture';

// Browser launch options belong to the worker. Camera access is still granted
// only in the test that captures a shipment photo.
test.use({launchOptions:trackingCameraLaunchOptions});

async function login(page:any,email:string,destination?:string){
  // Fixture aliases can be migrated to the owner's deliverable +addresses.
  // Use the shared local-only identity resolver; OTP has its own visible tests.
  await auditLogin(page,email,destination);
}

async function choosePlace(page:any,label:string,query:string,option:RegExp){
  const accessibleLabel=new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?: \\(optional\\))?$`,'i');
  const input=page.getByRole('combobox',{name:accessibleLabel});
  await input.fill(query);
  await expect(page.getByRole('option',{name:option}).first()).toBeVisible({timeout:30_000});
  await page.getByRole('option',{name:option}).first().click();
}

async function findCapacitySignal(page:any,query:Record<string,string>,predicate:(item:any)=>boolean){
  let cursor='';
  for(let pageNumber=0;pageNumber<24;pageNumber+=1){
    const params=new URLSearchParams(query);
    if(cursor)params.set('cursor',cursor);
    const response=await page.request.get(`/api/public/capacity?${params.toString()}`);
    expect(response.ok()).toBeTruthy();
    const result=await response.json();
    const match=result.items.find(predicate);
    if(match)return match;
    if(!result.nextCursor)break;
    cursor=result.nextCursor;
  }
  return null;
}

// This overview test needs a route large enough to draw at the zoom fitting all
// saved signals. A valid short local trip can collapse below one screen pixel
// beside a much longer preferred corridor; that is not a missing SVG renderer.
function routeVisibleInOverview(item:any){
  const current=item.current_route_points||[];
  if(item.availability_geometry!=='ROUTE'||item.matched_preferred===true||current.length<2)return false;
  const points=[...current,...(item.planned_legs||[]).flatMap((leg:any)=>leg.route_points||[]),
    ...(item.recurring_corridors||[]).flatMap((route:any)=>route.geometry==='RADIUS'?route.area_boundary||[]:route.route_points||[])];
  if(item.location_lat!=null&&item.location_lng!=null)points.push({lat:Number(item.location_lat),lng:Number(item.location_lng)});
  const span=(values:any[])=>Math.max(
    Math.max(...values.map(p=>p.lat))-Math.min(...values.map(p=>p.lat)),
    Math.max(...values.map(p=>p.lng))-Math.min(...values.map(p=>p.lng)));
  return span(current)>=.1&&span(current)>=span(points)*.15;
}

async function expectPaintedCapacityRoute(signal:Locator,timeout=5_000){
  const deadline=Date.now()+timeout;
  await expect(signal).toBeAttached({timeout});
  await expect.poll(()=>signal.evaluateAll(elements=>{
    if(elements.length!==1)return {singlePath:false};
    const path=elements[0];
    if(!(path instanceof SVGGeometryElement)||!path.isConnected)return {connectedPath:false};
    const map=path.closest('.leaflet-container'),matrix=path.getScreenCTM(),style=getComputedStyle(path);
    const strokeWidth=parseFloat(style.strokeWidth);
    if(!map||!matrix)return {mapTransform:false};
    // A horizontal or vertical SVG centerline has a zero axis, even when painted.
    const bounds=path.getBoundingClientRect(),viewport=map.getBoundingClientRect();
    const strokeX=strokeWidth*Math.hypot(matrix.a,matrix.c)/2,strokeY=strokeWidth*Math.hypot(matrix.b,matrix.d)/2;
    return {
      singlePath:true,connectedPath:true,mapTransform:true,
      nonemptyPath:path.getTotalLength()>0,
      visiblePaint:style.visibility==='visible'&&style.display!=='none'&&style.stroke!=='none'
        &&strokeWidth>0&&Number(style.strokeOpacity)>0&&Number(style.opacity)>0,
      usableMap:viewport.width>0&&viewport.height>0,
      horizontalIntersection:bounds.right+strokeX>viewport.left&&bounds.left-strokeX<viewport.right,
      verticalIntersection:bounds.bottom+strokeY>viewport.top&&bounds.top-strokeY<viewport.bottom
    };
  }),{timeout:Math.max(1,deadline-Date.now()),message:'The current route has a painted SVG stroke within the map'}).toMatchObject({
    singlePath:true,connectedPath:true,mapTransform:true,nonemptyPath:true,visiblePaint:true,
    usableMap:true,horizontalIntersection:true,verticalIntersection:true
  });
}

test('public entry makes capacity immediately usable without an account',async({page}:{page:any})=>{
  test.setTimeout(60_000);
  await page.goto('/');
  await expect(page.getByRole('heading',{name:workspaceIntroFor(page).title,level:1,exact:true})).toHaveCount(1);
  await expect(page.locator('.map-workspace-heading')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Providers',exact:true})).toHaveCount(0);
  await expect(page.getByTestId('transporter-directory')).toBeVisible();
  await page.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Dispatch Vehicles',exact:true}).click();
  const drawer=await openCapacityFilters(page);
  await expect(drawer.getByRole('searchbox',{name:'Search transporters'})).toBeVisible();
  const filterDialog=await openCapacityFilterDialog(page);
  await expect(filterDialog.getByRole('group',{name:'Vehicle availability',exact:true})).toBeVisible();
  await openCapacityFilterDialog(page,'availability');

  await choosePlace(filterDialog,'Origin','Adama',/Adama, Ethiopia/i);
  await choosePlace(filterDialog,'Destination','Hawassa',/Hawassa, Ethiopia/i);
  await expect(filterDialog.getByRole('group',{name:'Vehicle type',exact:true})).toBeVisible();
  await filterDialog.locator('.capacity-configuration-picker summary').click();await expect(filterDialog.getByRole('checkbox',{name:'Cargo van',exact:true})).toHaveCount(1);await filterDialog.locator('.capacity-configuration-picker summary').click();
  await filterDialog.locator('[data-filter-section="location"] > summary').click();
  const nearToggle=filterDialog.getByLabel('Show vehicles near my area');
  await expect(nearToggle).toBeVisible();
  if(await nearToggle.isEnabled()){await nearToggle.check();await expect(filterDialog.locator('#capacity-near-radius')).toBeVisible();}

  await expect(filterDialog.getByRole('combobox',{name:'Origin range',exact:true})).toBeVisible();
  await expect(filterDialog.getByRole('combobox',{name:'Destination range',exact:true})).toBeVisible();
  await expect(filterDialog.getByRole('radiogroup',{name:'Capacity signal'})).toHaveCount(0);
  await expect(filterDialog.getByRole('combobox',{name:'Direction',exact:true})).toBeVisible();
  await expect(filterDialog.getByRole('group',{name:'Space needed',exact:true})).toHaveCount(0);
  await expect(filterDialog.getByLabel('Minimum available space')).toHaveCount(0);
  await filterDialog.locator('[data-filter-section="more"] summary').click();
  await expect(filterDialog.getByRole('group',{name:'Stops',exact:true})).toBeVisible();
  await expect(filterDialog.getByRole('group',{name:'Updated',exact:true})).toBeVisible();
  await filterDialog.getByRole('button',{name:'Close filters'}).click();
  await expect(filterDialog).toBeHidden();
  await expect(page.getByRole('button',{name:'Map',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'List',exact:true})).toHaveCount(0);
  await expect(page.locator('.public-capacity-map')).toBeVisible();
  await expect(drawer.getByRole('button',{name:'Use my location',exact:true})).toHaveCount(0);
  await closeCapacityFilters(page);await expect(page.getByRole('button',{name:'Use my location',exact:true})).toBeVisible();
  await expect(page.locator('.capacity-truck-map-marker[aria-label*="Example location · Example location"]')).toHaveCount(0);
});

test('an example dispatch link opens with the chosen fleet in view',async({page}:{page:any})=>{
    const example=await findCapacitySignal(page,{exampleLocations:'1'},(row:any)=>row.account_is_demo&&Boolean(row.provider_handle));
    expect(example).toBeTruthy();
    await page.goto('/?view=example&provider='+encodeURIComponent(example.provider_handle));
    await expect(page.locator('.public-capacity-map')).toBeVisible();
    await expect.poll(()=>page.locator('.capacity-truck-map-marker,.capacity-map-cluster').count()).toBeGreaterThan(0);
    await expect(page.getByText('Loading vehicles in this map area…',{exact:true})).toHaveCount(0,{timeout:20_000});
    const inMapTarget=async(selector:string)=>page.locator(selector+':visible').evaluateAll((elements:any[],className:string)=>{
      const map=document.querySelector('.leaflet-container')?.getBoundingClientRect();
      if(!map)return -1;
      return elements.findIndex(element=>{
        const bounds=element.getBoundingClientRect(),x=(bounds.left+bounds.right)/2,y=(bounds.top+bounds.bottom)/2;
        return bounds.width>0&&bounds.height>0&&x>map.left+12&&x<map.right-12&&y>map.top+12&&y<map.bottom-12&&document.elementFromPoint(x,y)?.closest(className)===element;
      });
    },selector);
    let selectedFromCluster=false;
    for(let attempt=0;attempt<8;attempt+=1){
      await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0);
      if(await inMapTarget('.capacity-truck-map-marker')>=0)break;
      const clusterIndex=await inMapTarget('.capacity-map-cluster');
      if(clusterIndex<0){
        const zoom=page.locator('.leaflet-control-zoom-in');
        if((await zoom.getAttribute('class'))?.includes('leaflet-disabled'))break;
        await zoom.click();
        await page.waitForTimeout(180);
        continue;
      }
      await page.locator('.capacity-map-cluster:visible').nth(clusterIndex).click();
      await page.waitForTimeout(180);
      const pins=page.locator('.capacity-truck-map-marker:has([data-capacity-member])');
      if(await pins.count()){
        await pins.first().click();
        selectedFromCluster=true;
        break;
      }
      const picker=page.locator('.capacity-cluster-picker:visible');
      if(await picker.count()){
        const preview=picker.getByRole('button',{name:'View list',exact:true});
        if(await preview.isVisible())await preview.click();
        await picker.locator('.capacity-cluster-options button').first().click();
        selectedFromCluster=true;
        break;
      }
    }
    if(selectedFromCluster)await expect(page.locator('.capacity-truck-map-marker.selected')).toBeVisible();
    else{
      const markerIndex=await inMapTarget('.capacity-truck-map-marker');
      expect(markerIndex,'A filtered vehicle marker must be reachable in the map viewport').toBeGreaterThanOrEqual(0);
      await page.locator('.capacity-truck-map-marker:visible').nth(markerIndex).click();
    }
    await expect(capacityIdentity(page)).toBeVisible();
});

test('legacy capacity URL opens an independent transporter search',async({page}:{page:any})=>{
  await page.goto('/capacity?q=Fuso');
  await expect(page).toHaveURL(url=>url.searchParams.get('view')==='private'&&url.searchParams.get('q')==='Fuso');
  await page.locator('.capacity-drawer-handle').waitFor({state:'attached',timeout:15000});
  const drawer=await openCapacityFilters(page);
  await expect(drawer.getByRole('searchbox',{name:'Search transporters'})).toHaveValue('Fuso');
  await expect(drawer.getByRole('button',{name:'Clear search'})).toBeEnabled();
  await closeCapacityFilters(page);
  await page.getByRole('button',{name:'Vehicle filters',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Vehicle filters'}).getByRole('searchbox',{name:'Search transporters'})).toHaveCount(0);
});

test('public shell puts audience workspaces first and keeps shipment lookup reachable',async({page}:{page:any})=>{
  test.setTimeout(60_000);
  await page.goto('/');
  const mobile=(page.viewportSize()?.width||0)<=760;
  const appNav=page.getByRole('navigation',{name:'Mobile navigation'});
  if(!mobile){
    await expect(appNav).toBeHidden();
    const workspaceNav=page.getByRole('navigation',{name:'Site navigation'});
    await expect(workspaceNav).toBeVisible();
    await expect(workspaceNav.getByRole('link',{name:'Logistics Teams',exact:true})).toHaveAttribute('aria-current','page');
    const destinations=['Logistics Teams','Transporters','About','Install to desktop','Get it on Google Play','Privacy','Terms'];
    await expect(workspaceNav.getByRole('link')).toHaveCount(destinations.length);
    for(const label of destinations)await expect(workspaceNav.getByRole('link',{name:label,exact:true})).toBeVisible();
    await expect(workspaceNav.getByRole('link',{name:'Join',exact:true})).toHaveCount(0);
    await Promise.all([
      page.waitForURL(/\/privacy$/),
      workspaceNav.getByRole('link',{name:'Privacy',exact:true}).click()
    ]);
    await expect(page.getByRole('heading',{name:'Privacy',exact:true,level:1})).toBeVisible();
    await expect(page.getByRole('link',{name:'Delete account and data',exact:true})).toBeVisible();
    await expect(page.getByRole('navigation',{name:'Site navigation'}).getByRole('link',{name:'Privacy',exact:true})).toHaveAttribute('aria-current','page');
    await expect(page.locator('.home-footer')).toHaveCount(0);
    return;
  }

  await expect(appNav).toBeVisible();
  await expect(appNav.getByRole('link')).toHaveCount(2);
  for(const label of ['Logistics Teams','Transporters']){
    const destination=appNav.getByRole('link',{name:label,exact:true});
    await expect(destination).toBeVisible();
    const box=await destination.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }
  await expect(page.locator('.public-session-compact').getByRole('link',{name:'Sign in'})).toBeVisible();
  await expect(page.locator('.home-footer')).toBeHidden();
  const marketTop=await page.locator('#capacity-market').evaluate((section:any)=>section.getBoundingClientRect().top);
  expect(marketTop).toBeLessThan(page.viewportSize()!.height);

  const more=appNav.getByRole('button',{name:'More',exact:true});
  const menu=page.getByRole('dialog',{name:'More navigation'});
  await more.click();
  await expect(menu.getByRole('link',{name:'About',exact:true})).toBeVisible();
  await expect(menu.getByRole('link',{name:'Track a shipment',exact:true})).toHaveCount(0);
  await menu.getByRole('link',{name:'About',exact:true}).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole('navigation',{name:'Mobile navigation'})).toBeVisible();
  await expect(more).toHaveAttribute('aria-current','page');
});

test('Truck Market profile results focus the provider trucks',async({page}:{page:any})=>{
  await page.goto('/?view=private');const drawer=await openCapacityFilters(page);
  await drawer.getByRole('searchbox',{name:'Search transporters'}).fill('BlueLine');
  await drawer.getByRole('button',{name:'Search',exact:true}).click();await openCapacityFilters(page);
  const profile=page.locator('[data-result-kind="COMPANY"]').first();await expect(profile).toBeVisible();
  await expect(profile.getByRole('link',{name:'Profile',exact:true})).toBeVisible();
  await profile.getByRole('link',{name:'Show vehicles on map',exact:true}).click();
  await expect(page).toHaveURL(/provider=/);await expect(page.locator('.leaflet-container')).toBeVisible();
  await expect(page.locator('[data-result-kind="TRUCK"]')).toHaveCount(0);
});

test('public search and filters use every multi-city route point',async({page}:{page:any})=>{
  const routeSignal=await findCapacitySignal(page,{geometry:'ROUTE'},(item:any)=>item.current_route_points.length>=3);
  expect(routeSignal).toBeTruthy();
  const origin=routeSignal.current_route_points[1];
  const destination=routeSignal.current_route_points[2];
  const routeQuery=new URLSearchParams({
    geometry:'ROUTE',originPlaceRef:origin.place_ref,origin:origin.label,originRadiusKm:'10',
    destinationPlaceRef:destination.place_ref,destination:destination.label,destinationRadiusKm:'10',directionMode:'DIRECT'
  });
  const routeMatchResponse=await page.request.get(`/api/public/capacity?${routeQuery.toString()}`);
  expect(routeMatchResponse.ok()).toBeTruthy();
  expect((await routeMatchResponse.json()).items.some((item:any)=>item.id===routeSignal.id)).toBe(true);

  const combinedRouteQuery=new URLSearchParams(routeQuery);
  combinedRouteQuery.set('status',routeSignal.status);
  combinedRouteQuery.set('vehicleCategory',routeSignal.cargo_configuration);
  if(routeSignal.accepts_full_load)combinedRouteQuery.set('loadType','FTL');
  else if(routeSignal.accepts_partial_load)combinedRouteQuery.set('loadType','PTL');
  if(routeSignal.accepts_multi_pick)combinedRouteQuery.set('stopOption','MULTI_PICK');
  else if(routeSignal.accepts_multi_drop)combinedRouteQuery.set('stopOption','MULTI_DROP');
  const combinedRouteResponse=await page.request.get(`/api/public/capacity?${combinedRouteQuery.toString()}`);
  expect(combinedRouteResponse.ok()).toBeTruthy();
  expect((await combinedRouteResponse.json()).items.some((item:any)=>item.id===routeSignal.id)).toBe(true);
  combinedRouteQuery.set('status',routeSignal.status==='EMPTY'?'PARTIAL':'EMPTY');
  if(combinedRouteQuery.get('status')==='PARTIAL'&&combinedRouteQuery.get('loadType')==='FTL'){
    const invalidCombination=await page.request.get(`/api/public/capacity?${combinedRouteQuery.toString()}`);
    expect(invalidCombination.status()).toBe(400);
    // Test status exclusion with a valid request, separately from validation.
    combinedRouteQuery.delete('loadType');
  }
  const contradictoryRouteResponse=await page.request.get(`/api/public/capacity?${combinedRouteQuery.toString()}`);
  expect(contradictoryRouteResponse.ok()).toBeTruthy();
  expect((await contradictoryRouteResponse.json()).items.some((item:any)=>item.id===routeSignal.id)).toBe(false);

  const retiredAreaResponse=await page.request.get('/api/public/capacity?geometry=RADIUS');
  expect(retiredAreaResponse.ok()).toBeTruthy();
  expect((await retiredAreaResponse.json()).items.every((item:any)=>item.availability_geometry!=='RADIUS'&&!item.capacity_area_boundary?.length)).toBe(true);

  await page.goto('/?view=private');
  await openCapacityFilters(page);
  const search=page.locator('.market-command-column').getByRole('searchbox',{name:'Search transporters'});
  await search.fill(routeSignal.provider_name);
  await page.locator('.market-command-column').getByRole('button',{name:'Search',exact:true}).click();await openCapacityFilters(page);
  await expect(page.locator('.capacity-result-card').first()).toBeVisible({timeout:30_000});
});

test('route filters accept either endpoint without requiring the other',async({page}:{page:any})=>{
  await page.goto('/capacity');
  await openCapacityFilters(page);
  const filterDialog=await openCapacityFilterDialog(page,'availability');

  await choosePlace(filterDialog,'Origin','Adama',/Adama, Ethiopia/i);
  await filterDialog.getByRole('button',{name:'Show vehicles'}).click();
  await expect(page).toHaveURL(/originPlaceRef=/);
  expect(new URL(page.url()).searchParams.get('destinationPlaceRef')).toBe('');
  await expect(page.locator('.public-capacity-map')).toBeVisible();
  await expect.poll(()=>page.locator('.capacity-truck-map-marker,.capacity-map-cluster,.capacity-overview-cell').count(),{timeout:30_000}).toBeGreaterThan(0);

  await page.goto('/capacity');
  await openCapacityFilterDialog(page,'availability');

  await choosePlace(filterDialog,'Destination','Hawassa',/Hawassa, Ethiopia/i);
  await filterDialog.getByRole('button',{name:'Show vehicles'}).click();
  await expect(page).toHaveURL(/destinationPlaceRef=/);
  expect(new URL(page.url()).searchParams.get('originPlaceRef')).toBe('');
  await expect.poll(()=>page.locator('.capacity-truck-map-marker,.capacity-map-cluster,.capacity-overview-cell').count(),{timeout:30_000}).toBeGreaterThan(0);
});

test('capacity Market keeps truck markers and bounded map batches alongside search results',async({page}:{page:any})=>{
  await page.goto('/capacity');
  const phone=(page.viewportSize()?.width??1280)<=760,map=page.locator('.leaflet-container');
  await expect(map).toBeVisible();const mapNode=await map.elementHandle();
  await expect(page.getByRole('button',{name:'Use my location',exact:true})).toBeVisible();
  const commandColumn=await openCapacityFilters(page);
  await expect(commandColumn.getByRole('searchbox',{name:'Search transporters'})).toBeVisible();
  if(phone){
    await expect(page.getByRole('button',{name:'Vehicle filters',exact:true})).toHaveCount(0);
    await expect(page.locator('#capacity-map-view')).toHaveAttribute('aria-hidden','true');
  }else{
    await expect(page.getByRole('button',{name:'Vehicle filters',exact:true})).toBeVisible();
    await expect(page.locator('#capacity-map-view')).not.toHaveAttribute('aria-hidden','true');
  }
  await expect(commandColumn.getByRole('button',{name:/location/i})).toHaveCount(0);
  await expect(page.locator('.capacity-visitor-location')).toHaveCount(0);
  expect(await map.evaluate((node:Element,previous:Element)=>node===previous,mapNode)).toBe(true);
  await expect(page.locator('.public-capacity-map')).toBeVisible();
  await expect(page.locator('.public-capacity-grid')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Map',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'List',exact:true})).toHaveCount(0);
  await expect(page.getByRole('navigation',{name:'Truck list pagination'})).toHaveCount(0);
  await expect(commandColumn.getByRole('searchbox',{name:'Search transporters'})).toBeVisible();
  await closeCapacityFilters(page);
  await expect(page.getByRole('button',{name:'Vehicle filters',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Use my location',exact:true})).toBeVisible();
  expect(await map.evaluate((node:Element,previous:Element)=>node===previous,mapNode)).toBe(true);
  const filters=await openCapacityFilterDialog(page);
  const configurations=filters.getByRole('group',{name:'Vehicle type',exact:true});await configurations.locator('summary').click();
  await expect(configurations.getByRole('checkbox',{name:'Courier motorcycle',exact:true})).toHaveCount(0);
  await expect(configurations.getByRole('checkbox',{name:'Courier car',exact:true})).toHaveCount(0);
  await expect(configurations.getByRole('checkbox',{name:'Mini Open Body Truck',exact:true})).toHaveCount(1);
  await expect(configurations.getByRole('checkbox',{name:'Heavy Rigid Stake Body Truck + Trailer',exact:true})).toHaveCount(1);
  const response=await page.request.get('/api/public/capacity');
  expect(response.ok()).toBeTruthy();
  const result=await response.json();
  expect(result.items).toHaveLength(14);
  expect(result.hasMore).toBe(true);
  expect(result.nextCursor).toBeTruthy();
});

test('heavy rigid trailer trucks keep their own recognizable map artwork',async({page},info)=>{
  test.setTimeout(120_000);
  const configuration='Heavy Rigid Stake Body Truck + Trailer';
  // This example belongs to the wider catalog. Only its connected recipient
  // can select it in Dispatch, even when a visitor knows its configuration.
  const db=localAuditService();
  const vehicle=checked(await db.from('vehicles').select('id,organization_id,provider_profile_id,cargo_configuration')
    .eq('platform_number','LG-VEH-O12').single());
  expect(vehicle.cargo_configuration).toBe(configuration);
  expect(checked(await db.rpc('capacity_example_account',{owner_org:vehicle.organization_id,owner_profile:vehicle.provider_profile_id}))).toBe(true);
  expect(await findCapacitySignal(page,{vehicleCategory:configuration,exampleLocations:'1'},item=>item.vehicle_id===vehicle.id)).toBeNull();
  const viewer=await privateCapacityViewer(page,vehicle.id);
  try{
    writeFileSync(info.outputPath('trailer-viewer.private.json'),JSON.stringify({actorId:viewer.actorId,workspaceId:viewer.workspaceId,grantId:viewer.grantId})+'\n',{mode:0o600});
    const query=new URLSearchParams({vehicleCategory:configuration,exampleLocations:'1'});
    const response=await page.request.get(`/api/business-workspaces/${viewer.workspaceId}/capacity?${query}`);
    expect(response.ok()).toBe(true);
    const {items}=await response.json();
    expect(items).toHaveLength(1);
    const [truck]=items;
    expect(truck).toMatchObject({vehicle_id:vehicle.id,cargo_configuration:configuration});
    await page.goto(`/?view=private&${query}&truck=${encodeURIComponent(truck.id)}`);
    const marker=page.locator('.capacity-truck-map-marker.selected.trailer-configuration');
    await expect(marker).toBeVisible({timeout:30_000});
    await expect(marker.locator('img')).toHaveAttribute('src','/vehicle-configurations/heavy-rigid-stake-body-truck-trailer.jpg');
    await expect.poll(()=>marker.locator('img').evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
    await expect(await dispatchVehicleDetails(page)).toContainText('Trailer');
  }finally{
    await viewer.cleanup();
    expect((await db.auth.admin.getUserById(viewer.actorId)).error?.status).toBe(404);
  }
});

test('map clusters dense capacity and keeps truck and overlapping signal dialogs within the viewport',async({page}:{page:any},info:any)=>{
  test.setTimeout(90000);
  await page.goto('/capacity');
  await expect(page.locator('.public-capacity-map')).toBeVisible({timeout:20000});
  await expect(page.locator('.capacity-map-cluster,.capacity-truck-map-marker').first()).toBeVisible({timeout:20000});
  await expect(page.getByText('Loading vehicles in this map area…',{exact:true})).toHaveCount(0,{timeout:30000});
  await expect(page.getByRole('button',{name:/Show area summaries|More trucks in this area|^Show trucks$/})).toHaveCount(0);
  await expect.poll(()=>page.locator('.leaflet-tile:visible').evaluateAll((tiles:any[])=>tiles.length>0&&tiles.every(tile=>tile.complete&&tile.naturalWidth>0)),{timeout:20000}).toBe(true);
  const captures=path.resolve('artifacts/capacity-viewport-2026-09-14');mkdirSync(captures,{recursive:true});
  await page.screenshot({path:path.join(captures,`${info.project.name}-map.png`),scale:'css'});
  const initialMapCanvasBox=await page.locator('.public-map-canvas').boundingBox();
  expect(initialMapCanvasBox).toBeTruthy();
  await expect(page.locator('.capacity-map-cluster,.capacity-truck-map-marker').first()).toBeVisible({timeout:30_000});
  const initialClusters=page.locator('.capacity-map-cluster:visible');
  if(await initialClusters.count()){
    const clusterStatuses=await initialClusters.evaluateAll((clusters:HTMLElement[])=>clusters.map(cluster=>({states:['empty','partial','full'].filter(status=>cluster.classList.contains(status)),label:cluster.textContent?.trim()})));
    expect(clusterStatuses.every((cluster:{states:string[];label?:string})=>cluster.states.length===1&&cluster.label?.toLowerCase().endsWith(cluster.states[0]))).toBe(true);
    expect(clusterStatuses.every((cluster:{label?:string})=>Number.parseInt(cluster.label||'0',10)<=8)).toBe(true);
  }
  // Assert settled labels after automatic viewport loading.
  await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0);
  await expect(page.getByText('Loading vehicles in this map area…',{exact:true})).toHaveCount(0,{timeout:20000});
  await expect.poll(async()=>{
    const labels=await page.locator('.capacity-map-cluster small:visible').evaluateAll((elements:any[])=>elements.map(label=>{const box=label.getBoundingClientRect();const marker=label.closest('.capacity-map-cluster');return{status:['empty','partial','full'].find(status=>marker?.classList.contains(status)),left:box.left,right:box.right,top:box.top,bottom:box.bottom};}));
    return labels.every((label:any,index:number)=>labels.slice(index+1).every((other:any)=>label.status===other.status||label.right<=other.left||other.right<=label.left||label.bottom<=other.top||other.bottom<=label.top));
  },{timeout:10000}).toBe(true);
  await expect(page.locator('.ethiopia-map-label')).toHaveCount(0);
  for(let attempt=0;attempt<8;attempt+=1){
    if(await page.locator('.capacity-truck-map-marker.vehicle-image-marker:visible').count())break;
    const cluster=page.locator('.capacity-map-cluster:visible').first();
    if(!await cluster.count())break;
    await cluster.click();
    await page.waitForTimeout(180);
  }
  const visibleVehicleImage=page.locator('.capacity-truck-map-marker.vehicle-image-marker img:visible').first();
  await expect(visibleVehicleImage).toBeVisible();
  await expect(visibleVehicleImage).toHaveAttribute('src',/\/vehicle-configurations\/.+\.(?:jpg|png)$/);
  await expect.poll(async()=>page.locator('.capacity-truck-map-marker.vehicle-image-marker img:visible').evaluateAll((images:any[])=>Math.max(0,...images.map((image:any)=>image.naturalWidth))),{timeout:10000}).toBeGreaterThan(0);
  await page.mouse.move(0,0);
  await expect(page.locator('.capacity-marker-tooltip')).toHaveCount(0);
  if((page.viewportSize()?.width||0)>760){
    await visibleVehicleImage.dispatchEvent('mouseover');
    const hoverSummary=page.locator('.capacity-marker-tooltip');
    await expect(hoverSummary).toBeVisible();
    await expect.poll(()=>hoverSummary.evaluate((tooltip:HTMLElement)=>{
      const map=tooltip.closest('.leaflet-container')?.getBoundingClientRect();
      const card=tooltip.getBoundingClientRect();
      return Boolean(map&&card.left>=Math.max(0,map.left)-1&&card.top>=Math.max(0,map.top)-1
        &&card.right<=Math.min(innerWidth,map.right)+1&&card.bottom<=Math.min(innerHeight,map.bottom)+1);
    })).toBe(true);
    const direction=await hoverSummary.evaluate((tooltip:HTMLElement)=>['top','right','bottom','left'].find(side=>tooltip.classList.contains('leaflet-tooltip-'+side)));
    expect(direction).toBeTruthy();
    const arrowWidth=await hoverSummary.evaluate((tooltip:HTMLElement,side:string)=>getComputedStyle(tooltip,'::before').getPropertyValue('border-'+side+'-width'),direction!);
    expect(parseFloat(arrowWidth)).toBeGreaterThan(0);
  }
  const legend=page.locator('.public-map-legend');
  await expect(legend).toBeVisible();
  if(await legend.getAttribute('open')===null)await legend.getByText('Map key',{exact:true}).click();
  await expect(legend.locator('.public-map-legend-items')).toBeVisible();
  await expect(legend.locator('.empty-status')).toHaveText('Empty');
  await expect(legend.locator('.partial-status')).toHaveText('Partial');
  await expect(legend.locator('.radius')).toHaveCount(0);
  await expect(legend.locator('.capacity-route-key')).toHaveText(['Current route','Planned route','Preferred route']);
  const legendColors=await legend.evaluate((key:HTMLElement)=>Object.fromEntries(['empty-status','partial-status','privacy'].map(className=>{const style=getComputedStyle(key.querySelector(`.${className}`)!,'::before');return [className,{background:style.backgroundColor,border:style.borderColor,borderTop:style.borderTopColor}];})));
  expect(legendColors['empty-status'].background).toBe('rgb(21, 94, 239)');
  expect(legendColors['partial-status'].background).toBe('rgb(35, 54, 88)');
  expect(legendColors.privacy.border).toContain('rgb(47, 112, 218)');
  const routeKeys=legend.locator('.capacity-route-key svg path');
  expect(await routeKeys.evaluateAll((paths:SVGPathElement[])=>paths.map(path=>path.getAttribute('stroke')))).toEqual([capacityRouteStyle('current'),capacityRouteStyle('leg',0),capacityRouteStyle('regular')].map(route=>route.color));
  expect(await routeKeys.evaluateAll((paths:SVGPathElement[])=>paths.map(path=>path.getAttribute('stroke-dasharray')))).toEqual(
    (['current','leg','regular'] as const).map(kind=>capacityRouteStyle(kind).dash.map(value=>value*(kind==='regular'?3.5:3)).join(' ')||null));
  expect(new Set(await routeKeys.evaluateAll((paths:SVGPathElement[])=>paths.map(path=>path.getAttribute('stroke-dasharray')))).size).toBe(3);
  const partialTruck=await findCapacitySignal(page,{status:'PARTIAL',routeScope:'CURRENT',exampleLocations:'1'},
    (item:any)=>item.status==='PARTIAL'&&item.current_signal_geometry_visible!==false&&routeVisibleInOverview(item)&&item.location_lat!=null);
  expect(partialTruck).toBeTruthy();
  await page.goto(`/?status=PARTIAL&truck=${encodeURIComponent(partialTruck.id)}`);
  const location=page.getByRole('button',{name:'Current Location',exact:true});
  await openDispatchSignals(page);await location.click();
  await expect(capacityDetails(page,'Current Location')).toContainText('Approximate, not live');
  await expect(page.locator('.public-capacity-map .leaflet-container')).toBeVisible();
  const selectedMapCanvas=page.locator('.public-map-canvas');
  const selectedIdentity=capacityIdentity(page);
  const compact=info.project.name.includes('mobile');
  await expectCapacityDetailLayout(capacityDetails(page));
  const selectedLeafletBox=await page.locator('.public-map-canvas .leaflet-container').boundingBox();
  if(compact)expect(Math.abs(selectedLeafletBox!.width-initialMapCanvasBox!.width)).toBeLessThanOrEqual(2);
  else expect(selectedLeafletBox!.width).toBeLessThan(initialMapCanvasBox!.width-300);
  await expect(selectedMapCanvas).toBeVisible();
  await expect(selectedIdentity).toBeVisible();
  await expect(page.locator('.capacity-truck-map-marker.selected')).toHaveCount(1);
  await expect(page.locator('.capacity-truck-map-marker.selected img')).toHaveAttribute('src',/\/vehicle-configurations\/.+\.(?:jpg|png)$/);
  await expect(page.locator('.capacity-truck-map-marker.selected strong')).toHaveCount(0);
  await expect(page.locator('.capacity-truck-map-marker.selected')).toHaveAttribute('aria-label',/Available space/);
  const selectedMarker=page.locator('.capacity-truck-map-marker.selected');
  await expectGeographicCallout(selectedMarker);
  await expect(selectedMarker.locator('.vehicle-marker-image')).toHaveCSS('background-color','rgb(35, 54, 88)');
  await expect(page.locator('.capacity-truck-map-marker.selected')).toHaveClass(/\bpartial\b/);
  const selectedMarkerFit=await selectedMarker.evaluate((element:HTMLElement)=>{const marker=element.getBoundingClientRect();const image=element.querySelector('img')!.getBoundingClientRect();const content=element.querySelector('.vehicle-marker-content')!.getBoundingClientRect();const frame=getComputedStyle(element.querySelector('.vehicle-marker-image')!);return {markerWidth:marker.width,markerHeight:marker.height,imageWidth:image.width,imageHeight:image.height,contentWidth:content.width,contentHeight:content.height,outlineWidth:parseFloat(frame.outlineWidth),outlineOffset:parseFloat(frame.outlineOffset),outlineStyle:frame.outlineStyle};});
  // The open inspector changes the map's available width and height. Check
  // the selected size for this map, including the inset and artwork zoom.
  const diameter=selectedVehicleDiameter([selectedLeafletBox!.width,selectedLeafletBox!.height]);
  const artworkSize=(diameter-28)*(await selectedMarker.evaluate((el:Element)=>el.classList.contains('trailer-configuration'))?1.38:1.2);
  await expect.poll(()=>selectedMarker.locator('img').evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
  expect(selectedMarkerFit.markerWidth).toBeGreaterThanOrEqual(44);
  expect(selectedMarkerFit.markerHeight).toBeGreaterThanOrEqual(44);
  expect(selectedMarkerFit.markerWidth).toBeCloseTo(diameter,1);
  expect(selectedMarkerFit.markerHeight).toBeCloseTo(diameter,1);
  expect(selectedMarkerFit.imageWidth).toBeCloseTo(artworkSize,1);
  expect(selectedMarkerFit.imageHeight).toBeCloseTo(artworkSize,1);
  expect(selectedMarkerFit.outlineWidth).toBeGreaterThanOrEqual(2);
  expect(selectedMarkerFit.outlineOffset).toBeGreaterThan(0);
  expect(selectedMarkerFit.outlineStyle).toBe('solid');
  expect(selectedMarkerFit.imageWidth).toBeGreaterThanOrEqual(selectedMarkerFit.contentWidth-10);
  expect(selectedMarkerFit.imageHeight).toBeGreaterThanOrEqual(selectedMarkerFit.contentHeight-10);
  writeFileSync(info.outputPath('selected-marker-responsive-fit.json'),JSON.stringify({mapWidth:selectedLeafletBox!.width,mapHeight:selectedLeafletBox!.height,diameter,artworkSize,...selectedMarkerFit},null,2)+'\n');
  await expect(page.locator('.selected-truck-label')).toHaveCount(0);
  await expect(page.locator('.capacity-map-cluster')).toHaveCount(0);
  await expect(page.locator('.capacity-truck-map-marker:not(.selected)')).toHaveCount(0);
  const summaryZoom=()=>page.locator('.leaflet-proxy').evaluate((element:HTMLElement)=>Number(element.style.transform.match(/scale\(([\d.]+)\)/)?.[1]));
  const initialZoom=await summaryZoom();expect(initialZoom).toBeGreaterThan(0);
  await page.getByRole('button',{name:'Close map signal details'}).click();
  await expect((await dispatchVehicleDetails(page)).getByRole('link',{name:'Transporter profile',exact:true})).toBeVisible();
  await closeCompactDispatchSheet(page);
  await expect(selectedIdentity.getByRole('link',{name:/^Call (driver|transporter)$/})).toHaveAttribute('href','/login?from=shared-capacity');
  await openDispatchSignals(page);await location.click();
  const sheetMetrics=await page.locator('.capacity-info-content').evaluate((element:any)=>({clientHeight:element.clientHeight,scrollHeight:element.scrollHeight,height:element.getBoundingClientRect().height,viewport:window.innerHeight,overflow:getComputedStyle(element).overflowY}));
  expect(sheetMetrics.overflow).toBe('auto');
  // The drawer scrolls independently; it must not forward wheel input to the map.
  // Opening the same location reframes the map after the sheet is laid out.
  await expect.poll(summaryZoom).toBe(initialZoom);
  const detailsBounds=await capacityDetails(page,'Current Location').boundingBox();
  if(!detailsBounds)throw Error('Current Location details did not render a visible frame');
  await page.mouse.move(detailsBounds.x+detailsBounds.width/2,detailsBounds.y+detailsBounds.height/2);
  await page.mouse.wheel(0,120);await page.waitForTimeout(500);
  expect(await summaryZoom()).toBe(initialZoom);
  const truckSummaryTargets=await selectedIdentity.locator('button,a').evaluateAll((elements:any[])=>elements.map(element=>{const box=element.getBoundingClientRect();return {width:box.width,height:box.height};}));
  for(const target of truckSummaryTargets){expect(target.width).toBeGreaterThanOrEqual(44);expect(target.height).toBeGreaterThanOrEqual(44);}
  await expect(capacityDetails(page,'Current Location')).toBeVisible();
  await expect(page.locator('.map-current-route')).toHaveCount(0);
  await page.getByRole('button',{name:'Close map signal details'}).click();
  const partialAvailabilitySignal=page.locator('.map-current-route');
  await expect(partialAvailabilitySignal).toHaveClass(/\bcapacity-partial\b/);
  await expectPaintedCapacityRoute(partialAvailabilitySignal);
  await expect(partialAvailabilitySignal).toHaveAttribute('stroke',capacityMapColors.current);
  const interactiveSignal=partialAvailabilitySignal.and(page.locator('.map-interactive-signal'));
  await expect(interactiveSignal).toBeAttached();
  await interactiveSignal.focus();await page.keyboard.press('Enter');
  const signalInspector=page.locator('.capacity-info-card');
  await expect(signalInspector).toBeVisible();
  await expect(signalInspector.locator('article')).toHaveCount(1);
  const inspectorStyle=await signalInspector.evaluate((element:any)=>({background:getComputedStyle(element).backgroundColor,signalColor:getComputedStyle(element).getPropertyValue('--signal-color'),color:getComputedStyle(element).color}));
  expect(inspectorStyle.background).toContain('255, 255, 255');
  expect(inspectorStyle.signalColor).toMatch(/^#[a-f0-9]{6}$/i);
  expect(inspectorStyle.color).toBe('rgb(11, 29, 58)');
  await expectCapacityDetailLayout(signalInspector);
  await interactiveSignal.dispatchEvent('click');
  await expect(signalInspector).toBeVisible();
  await expect(signalInspector.locator('article')).toHaveCount(1);
  const signalCloseBox=await signalInspector.getByRole('button',{name:'Close map signal details'}).boundingBox();
  expect(signalCloseBox?.width).toBeGreaterThanOrEqual(44);
  expect(signalCloseBox?.height).toBeGreaterThanOrEqual(44);
  const signalBorderColors=await signalInspector.locator('article').evaluateAll((articles:any[])=>articles.map(article=>getComputedStyle(article).borderLeftColor));
  expect(new Set(signalBorderColors).size).toBe(1);
  await signalInspector.getByRole('button',{name:'Close map signal details'}).click();
  await expect(signalInspector).toBeHidden();
  await openDispatchSignals(page);await location.click();
  await expect(capacityDetails(page,'Current Location')).toBeVisible();
  await page.screenshot({path:path.join(captures,`${info.project.name}-selected-truck.png`),scale:'css'});
  const closeCard=page.getByRole('button',{name:'Close map signal details'});
  await expect(closeCard).toBeVisible();
  await closeCard.click();
  await expect(capacityDetails(page)).toHaveCount(0);
  if(compact)await page.getByRole('button',{name:'Map key',exact:true}).click();
  await expect(page.locator('.public-map-legend .radius')).toHaveCount(0);
  await expect(page.locator('.public-map-legend .capacity-route-key').first()).toHaveText('Current route');
  await expect(page.locator('.public-map-legend .preferred-area')).toHaveText('Preferred area');
  await expect(page.locator('.public-map-legend .capacity-route-key').last()).toHaveText('Preferred route');
  await expect(page.locator('.public-map-legend')).not.toContainText('Next trip');
  await closeCompactDispatchSheet(page);
  await page.getByRole('button',{name:'Back to map',exact:true}).click();
  await expect.poll(async()=>Math.round((await page.locator('.public-map-canvas').boundingBox())?.width||0)).toBe(Math.round(initialMapCanvasBox!.width));
  await expect.poll(async()=>page.locator('.public-map-canvas,.leaflet-container').evaluateAll((elements:any[])=>{const [map,leaflet]=elements.map(element=>element.getBoundingClientRect().width);return Math.abs(map-leaflet);})).toBeLessThanOrEqual(2);
  await expect(page.locator('.capacity-overview-cell,.capacity-map-cluster,.capacity-truck-map-marker').first()).toBeVisible();

  const emptyTruck=await findCapacitySignal(page,{status:'EMPTY',routeScope:'CURRENT'},
    (item:any)=>item.status==='EMPTY'&&item.current_signal_geometry_visible!==false&&routeVisibleInOverview(item));
  expect(emptyTruck).toBeTruthy();
  await page.goto(`/capacity?truck=${encodeURIComponent(emptyTruck.id)}`);
  const emptyAvailabilitySignal=page.locator('.map-current-route.capacity-empty');
  await expectPaintedCapacityRoute(emptyAvailabilitySignal,30_000);
  await expect(emptyAvailabilitySignal).toHaveAttribute('stroke',capacityMapColors.current);
  await expect(page.locator('.capacity-truck-map-marker.selected')).toHaveClass(/\bempty\b/);
  await expect(page.locator('.capacity-truck-map-marker.selected strong')).toHaveCount(0);
  await expect(page.locator('.capacity-truck-map-marker.selected')).toHaveAttribute('aria-label',/Available space: 100%/);
  await expect(page.locator('.capacity-truck-map-marker.selected .vehicle-marker-image')).toHaveCSS('background-color','rgb(21, 94, 239)');
});

test('visitor location is requested explicitly, centers the map, and may be refreshed',async({page,context}:{page:any;context:any})=>{
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({latitude:9.03,longitude:38.74});
  await page.goto('/?view=private');await closeCapacityFilters(page);
  await expect(page.getByTestId('visitor-location-state')).toHaveCount(0);
  await page.getByRole('button',{name:'Use my location',exact:true}).click();
  await expect(page.getByTestId('visitor-location-state')).toContainText('Location updated');
  await expect(page.getByRole('button',{name:'Refresh my location'})).toBeVisible();
  await expect(page.locator('.capacity-location-tooltip')).toHaveCount(0);
  await page.locator('.public-viewer-location-marker').dispatchEvent('mouseover');
  await expect(page.locator('.capacity-location-tooltip')).toContainText('Your location');
  await expect(page.locator('.public-capacity-map')).toBeVisible();
  const mapBox=await page.locator('.public-capacity-map .leaflet-container').boundingBox();
  const viewerMarkerBox=await page.locator('.public-viewer-location-marker').boundingBox();
  expect(mapBox&&viewerMarkerBox).toBeTruthy();
  expect(Math.abs((viewerMarkerBox!.x+viewerMarkerBox!.width/2)-(mapBox!.x+mapBox!.width/2))).toBeLessThan(mapBox!.width*.2);
  expect(Math.abs((viewerMarkerBox!.y+viewerMarkerBox!.height/2)-(mapBox!.y+mapBox!.height/2))).toBeLessThan(mapBox!.height*.2);
  await context.setGeolocation({latitude:9.08,longitude:38.78});
  let proximityRequests=0;
  page.on('request',(request:any)=>{const url=new URL(request.url());if(url.pathname==='/api/public/capacity'&&url.searchParams.get('nearLat')&&request.method()==='GET')proximityRequests+=1;});
  await page.getByRole('button',{name:'Refresh my location'}).click({force:true});
  await expect(page.getByTestId('visitor-location-state')).toContainText('Location updated');
  await page.waitForTimeout(250);
  expect(proximityRequests).toBe(0);
  if((page.viewportSize()?.width||0)>760)await expect(page.getByText('Your precise location remains on this device.',{exact:true})).toBeVisible();
  const filterDialog=await openCapacityFilterDialog(page);
  await filterDialog.locator('[data-filter-section="location"] > summary').click();
  const nearby=page.getByLabel('Show vehicles near my area');
  await expect(nearby).toBeEnabled();
  await nearby.check();
  await page.locator('#capacity-near-radius').selectOption('50');
  await page.getByRole('button',{name:'Show vehicles'}).click();
  await expect(page).toHaveURL(/nearLat=.*nearLng=.*nearRadiusKm=50/);
  await expect(page.getByTestId('visitor-location-state')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'List',exact:true})).toHaveCount(0);
  await expect(page.locator('.capacity-map-cluster,.capacity-truck-map-marker').first()).toBeVisible({timeout:30_000});
});

test('denied visitor location keeps the map usable and exposes a real retry',async({page}:{page:any})=>{
  await page.addInitScript(()=>{
    (window as any).__locationRequestCount=0;
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
      getCurrentPosition:(_success:any,failure:any)=>{(window as any).__locationRequestCount+=1;failure({code:1,PERMISSION_DENIED:1,TIMEOUT:3,POSITION_UNAVAILABLE:2});}
    }});
  });
  await page.goto('/?view=private');await closeCapacityFilters(page);
  await expect(page.getByTestId('visitor-location-state')).toHaveCount(0);
  await page.getByRole('button',{name:'Use my location',exact:true}).click();
  await expect(page.getByTestId('visitor-location-state')).toContainText('Location permission is blocked');
  await expect(page.locator('.public-capacity-map')).toBeVisible();
  const retry=page.getByRole('button',{name:'Retry location permission'});
  await expect(retry).toBeVisible();
  expect(await page.evaluate(()=>(window as any).__locationRequestCount)).toBe(1);
  await retry.click();
  await expect.poll(()=>page.evaluate(()=>(window as any).__locationRequestCount)).toBe(2);
});

test('provider directory search reaches a transporter’s profile and reviewed public truck details',async({page}:{page:any})=>{
  test.setTimeout(120_000);
  await page.goto('/providers?q=BlueLine',{waitUntil:'domcontentloaded'});
  await expect(page).toHaveURL((url:URL)=>url.searchParams.get('view')==='directory'&&url.searchParams.get('q')==='BlueLine');
  const directory=page.getByTestId('transporter-directory');
  await expect(directory.getByRole('textbox',{name:'Search transporters'})).toHaveValue('BlueLine');
  await directory.getByRole('button',{name:'BlueLine Transport PLC',exact:true}).click();
  const details=directory.getByTestId('directory-provider-card');
  const returnTrail=details.getByRole('navigation',{name:'Transporter search'});
  const facts=details.getByTestId('directory-provider-facts');
  const publicFleet=directory.getByTestId('directory-fleet-list');
  await expandPhoneDirectoryDetails(details);
  await expect(returnTrail.getByRole('button',{name:'Find transporters',exact:true})).toBeInViewport();
  await expect(facts.getByText(/Based in /)).toBeInViewport();
  await expect(facts.getByRole('heading',{name:'Reviewed transporter documents'})).toBeInViewport();
  await expect(facts.getByText('Connected logistics teams',{exact:true})).toBeInViewport();
  const [factsBox,fleetBox]=await Promise.all([facts.boundingBox(),publicFleet.boundingBox()]);
  expect(factsBox!.y+factsBox!.height).toBeLessThanOrEqual(fleetBox!.y);
  const publicTruck=publicFleet.getByRole('button').first();
  await expect(publicTruck.locator('img[src^="/vehicle-configurations/"]')).toBeVisible();
  const publicNumber=(await publicTruck.locator('small').innerText()).split(' · ')[0];
  await publicTruck.click();
  await expect(directory.getByTestId('directory-provider-card')).toContainText(publicNumber);
  await page.goBack();
  await expandPhoneDirectoryDetails(details);
  await expect(publicFleet).toBeVisible();
  await page.goForward();
  await expect(directory.getByTestId('directory-provider-card')).toContainText(publicNumber);
  await expect(facts).toHaveCount(0);
  await returnTrail.getByRole('button',{name:'BlueLine Transport PLC',exact:true}).click();
  await expandPhoneDirectoryDetails(details);
  await expect(publicFleet).toBeVisible();
  await returnTrail.getByRole('button',{name:'Find transporters',exact:true}).click();
  await expect(directory.getByRole('textbox',{name:'Search transporters'})).toHaveValue('BlueLine');
  await directory.getByRole('button',{name:'BlueLine Transport PLC',exact:true}).click();
  const profile=directory.getByRole('link',{name:'View transporter profile'});
  await expect(profile).toHaveAttribute('href','/@blueline-transport');
  await profile.click();
  await expect(page.locator('.provider-handle')).toHaveText('Multi Fleet Operator');
  await expect(page.locator('.provider-site-identity > p').first().locator('span').first()).toHaveText('@blueline-transport');
  await auditOpenRecordTask(page,'Account documents');
  const documents=page.getByRole('dialog',{name:'Account documents',exact:true});
  await expect(documents.getByRole('heading',{name:'Account documents',exact:true})).toBeVisible();
  await expect(documents.locator('.verification-badge').first()).toBeVisible();
  await documents.getByRole('button',{name:'Close',exact:true}).click();
  const map=page.getByTestId('transporter-directory');
  await expect(map.locator('.leaflet-container')).toBeVisible();
  const card=map.getByTestId('directory-provider-card');
  const fleet=card.getByTestId('directory-fleet-list');
  await expect(card).toBeVisible({timeout:30000});
  await expandPhoneDirectoryDetails(card);
  const truck=fleet.getByRole('button').first();
  const number=await truck.locator('small').textContent();
  await truck.click();
  await expect(card).toContainText(number!.split(' · ')[0]);
  await expect(page.locator('.provider-profile-facts')).toContainText('Connected logistics teams');
  await expect(card.getByRole('button',{name:'BlueLine Transport PLC',exact:true})).toBeVisible();
  await expect(card.getByTestId('directory-provider-facts')).toHaveCount(0);
  await expect(page.locator('.capacity-truck-map-marker')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await expect(page.locator('.provider-microsite')).not.toContainText('null → null');
  await expect(page.locator('.provider-site-hero')).not.toHaveAttribute('style',/provider-primary/);
  await card.getByRole('button',{name:'BlueLine Transport PLC',exact:true}).click();
  await expandPhoneDirectoryDetails(card);
  await expect(fleet).toBeVisible();
  const transporterDetails=page.getByRole('dialog',{name:'Transporter details',exact:true});
  if(await transporterDetails.isVisible()){
    await transporterDetails.getByRole('button',{name:'Collapse details',exact:true}).click();
    await expect(transporterDetails).toBeHidden();
  }
  await page.locator('.provider-site-back').getByRole('link',{name:'Discover Transporters'}).click();
  await expect(details).toBeVisible({timeout:30000});
  await expandPhoneDirectoryDetails(details);
  await expect(publicFleet).toBeVisible();
  await returnTrail.getByRole('button',{name:'Find transporters',exact:true}).click();
  await expect(directory.getByRole('textbox',{name:'Search transporters'})).toHaveValue('BlueLine');
});

test('transporter map action keeps its trucks visible after visitor location refresh',async({page,context}:{page:any;context:any})=>{
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({latitude:14.0,longitude:40.0});
  // Guest Dispatch only includes the managed example roster, even for a
  // direct link to a directory profile outside that roster.
  expect(await findCapacitySignal(page,{q:'BlueLine Transport PLC',provider:'blueline-transport'},()=>true)).toBeNull();
  const provider='sheger-freight-network-01';
  const query=new URLSearchParams({q:'Sheger Freight Network',provider});
  await page.goto(`/?${query}#capacity-market`);
  await expect(page).toHaveURL(/provider=sheger-freight-network-01#capacity-market$/);
  await closeCapacityFilters(page);await page.getByRole('button',{name:'Use my location',exact:true}).click();
  await expect(page.getByTestId('visitor-location-state')).toContainText('Location updated');
  const response=await page.request.get(`/api/public/capacity?${query}`);
  expect(response.ok()).toBeTruthy();
  const trucks=(await response.json()).items;
  expect(trucks).toHaveLength(5);
  expect(trucks.every((item:any)=>item.provider_handle===provider&&item.account_is_demo===true)).toBe(true);
  await expect(page.locator('.capacity-map-cluster,.capacity-truck-map-marker').first()).toBeInViewport({timeout:30_000});
});

test('provider edits business facts without designing the Loadgistic microsite',async({page}:{page:any},info:any)=>{
  test.setTimeout(90_000);
  const service=localAuditService(),actor=await auditFleetProvider(service,'smoke-profile'),accountName=`Synthetic smoke provider ${actor.suffix}`;
  writeFileSync(info.outputPath('profile-owned-fixture.json'),JSON.stringify({userId:actor.id,organizationId:actor.organization_id})+'\n',{mode:0o600});
  try{
  await localSupportLogin(page,actor.id);
  await page.goto('/app/company-page',{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('button',{name:'Save transporter information'})).toHaveCount(0);
  await page.getByRole('button',{name:'Edit profile',exact:true}).click();
  const editor=page.getByRole('dialog',{name:'Transporter profile',exact:true});
  await expect(page.getByText('Describe your transport business clearly so customers can assess your services.')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Page colors'})).toHaveCount(0);
  await expect(page.getByLabel('YouTube video ID')).toHaveCount(0);
  await editor.getByLabel('Account name',{exact:true}).fill(accountName);
  await editor.getByLabel('About the business',{exact:true}).fill('Regional freight with owner-led dispatch.');
  await editor.getByLabel('Region or city administration',{exact:true}).selectOption('ADDIS_ABABA');
  await choosePlace(editor,'Base city or town','Addis',/Addis Ababa, Ethiopia/i);
  await editor.getByText('Publish transporter profile',{exact:true}).click();
  await expect(editor.getByRole('checkbox',{name:/^Publish transporter profile/})).toBeChecked();
  const saved=page.waitForResponse((response:any)=>new URL(response.url()).pathname==='/api/company-page'&&response.request().method()==='POST');
  await editor.getByRole('button',{name:'Save transporter information'}).click();expect((await saved).status()).toBe(303);
  await expect(editor).toHaveCount(0);
  expect(checked(await service.from('company_pages').select('about,published').eq('organization_id',actor.organization_id).single())).toMatchObject({about:'Regional freight with owner-led dispatch.',published:true});
  await page.getByRole('button',{name:'Change photo',exact:true}).click();
  const imageEditor=page.getByRole('dialog',{name:'Transporter image',exact:true});
  await imageEditor.getByLabel('Choose image').setInputFiles({name:'provider.png',mimeType:'image/png',buffer:readFileSync('public/icon-192.png')});
  const imageSaved=page.waitForResponse((response:any)=>new URL(response.url()).pathname==='/api/company-page/image'&&response.request().method()==='POST');
  await imageEditor.getByRole('button',{name:/^(Upload|Replace) image$/}).click();const imageResponse=await imageSaved;expect(imageResponse.status()).toBe(303);
  const imageDestination=new URL(imageResponse.headers().location,page.url());expect(imageDestination.searchParams.get('success')).toBe('Transporter photo updated.');
  await page.waitForURL(imageDestination.href,{waitUntil:'domcontentloaded'});
  await expect(page.getByText('Transporter photo updated.')).toBeVisible();
  const publicImageLoaded=page.waitForResponse((response:any)=>new URL(response.url()).pathname===`/api/public/providers/smoke-profile-${actor.suffix}/image`&&response.request().method()==='GET');
  await Promise.all([page.waitForURL(new RegExp(`/@smoke-profile-${actor.suffix}$`),{waitUntil:'domcontentloaded'}),page.getByRole('link',{name:'View profile'}).click()]);
  await expect(page.getByRole('heading',{name:accountName,exact:true,level:1})).toBeVisible();
  const publicImage=await publicImageLoaded;expect(publicImage.status()).toBe(200);await publicImage.finished();
  const photo=page.getByRole('img',{name:`${accountName} transporter profile`,exact:true});await expect(photo).toBeVisible();
  await expect.poll(()=>photo.evaluate((image:HTMLImageElement)=>image.complete&&image.naturalWidth>0)).toBe(true);
  await expect(page.getByText(actor.email,{exact:true})).toHaveCount(0);
  }finally{
    test.setTimeout(info.timeout+30_000);
    const image=checked(await service.from('company_pages').select('profile_image_path').eq('organization_id',actor.organization_id).single());
    if(image.profile_image_path)await removeProviderProfileImage(actor);
    checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
    checked(await service.auth.admin.deleteUser(actor.id));checked(await service.from('organizations').delete().eq('id',actor.organization_id));
  }
});

test('fleet Driver access shows only current capacity and Tracking permissions',async({page}:{page:any})=>{
  await login(page,'transporter@loadgistic.local','/app/fleet?view=drivers');
  await page.getByRole('link',{name:'Manage',exact:true}).first().click();await page.getByRole('button',{name:'Edit assignment',exact:true}).click();
  await expect(page.getByLabel('Capacity updates').first()).toBeVisible();
  await expect(page.getByLabel('Tracking updates').first()).toBeVisible();
  for(const retired of ['Shipment Board','Call Businesses','Agree + assign shipments']){
    await expect(page.getByText(retired,{exact:true})).toHaveCount(0);
  }
});

test('administrator Operations shows provider-owned Tracking and no retired Network view',async({page}:{page:any})=>{
  await login(page,'admin@loadgistic.local');
  if((page.viewportSize()?.width||0)<=700){
    // Phone navigation enters records through the visible Overview cards;
    // desktop record tabs are intentionally hidden at this breakpoint.
    const overview=page.locator('.admin-overview-page'),tracking=overview.getByRole('link',{name:/^Tracking\b/});
    await expect(tracking).toHaveAttribute('href','/admin/operations?view=TRACKING');
    await expect(overview.getByRole('link',{name:/^Network\b/})).toHaveCount(0);
    await Promise.all([page.waitForURL(/\/admin\/operations\?view=TRACKING$/,{waitUntil:'domcontentloaded'}),tracking.click()]);
    await expect(page.getByRole('textbox',{name:'Search Tracking',exact:true})).toBeVisible();
  }else{
    await page.goto('/admin/operations?view=TRACKING');
    const inventory=page.getByRole('navigation',{name:'Platform record type',exact:true});
    await expect(inventory.getByRole('link',{name:'Tracking',exact:true})).toHaveAttribute('href','/admin/operations?view=TRACKING');await expect(inventory.getByRole('link',{name:'Tracking',exact:true})).toHaveClass(/active/);
    await expect(inventory.getByRole('link',{name:'Network',exact:true})).toHaveCount(0);
  }
  await expect(page.getByText('Tracking',{exact:true}).first()).toBeVisible();
  await expect(page.getByText(/customer owner email/i)).toHaveCount(0);
});

test('public Tracking submission shows progress and a visible invalid-code result',async({page}:{page:any})=>{
  await page.goto('/track/'+'A'.repeat(43));
  await expect(page.getByLabel('Email',{exact:true})).toHaveCount(0);
  await expect(page.getByLabel('Tracking link',{exact:true})).toHaveCount(0);
  await page.getByLabel('Tracking code',{exact:true}).fill('0000-0000');
  const denied=page.waitForResponse((response:any)=>new URL(response.url()).pathname==='/api/tracking/access'&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Open tracking',exact:true}).click();expect((await denied).status()).toBe(401);
  await expect(page.locator('.tracking-unlock-panel').getByRole('alert')).toContainText('This Tracking link or code is unavailable. Check both and try again.');
  await expect(page.getByRole('button',{name:'Open tracking',exact:true})).toBeEnabled();
});

test.describe('Tracking camera handoff',()=>{
test('provider starts Tracking for a registered owner, who shares a per-load status link and separate code',async({page}:{page:any},info:any)=>{
  test.setTimeout(180000);
  // Keep synthetic email workflows independent of other tests' client rate
  // buckets without disabling origin or recipient rate limits.
  await page.context().setExtraHTTPHeaders({'x-forwarded-for':info.project.name.startsWith('mobile')?'127.0.0.249':'127.0.0.248'});
  const service=localAuditService();let provider:any,sharedLink:any,vehicleId='',shipmentId='',ownerEmail='',trackingPartyEmail='';
  let primaryFailure:unknown;
  try{
  await test.step('tracking: prepare synthetic provider and vehicle',async()=>{
  provider=await auditProvider(service,'smoke-owner-share');
  vehicleId=(await createProviderVehicle(provider,{useBasis:'OWNED',make:'Toyota',model:'Tracking smoke',plate:`TEST-${provider.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
  expect(checked(await service.rpc('set_provider_driving_mode',{actor_user_id:provider.id,requested_drives_truck:true}))).toBe(true);
  await updateFleetDriverAccess(provider,provider.id,{vehicleId,canManageCapacity:true,canManageTracking:true});
  });
  // Exercise ordinary email login, including when fixture-password disclosure
  // is disabled in the local preview.
  await test.step('tracking: provider email sign-in',async()=>{
  const email=provider.email;
  await page.goto('/login',{waitUntil:'domcontentloaded'});
  const access=page.getByTestId('email-code-request-form');await access.getByLabel('Email',{exact:true}).fill(email);
  const loginRequested=Date.now();await access.getByRole('button',{name:'Email me a code'}).click();
  await expect(page.getByTestId('email-code-form')).toBeVisible({timeout:30000});
  await page.getByLabel('Six-digit code',{exact:true}).fill(await localMailpitNumericCode(email,loginRequested,['Your Loadgistic signup code','Your Loadgistic sign-in code']));
  await page.getByRole('button',{name:'Continue',exact:true}).click();await expect(page).toHaveURL(/\/app\/home/,{timeout:30000});await expect(page.locator('.app-main')).toBeVisible();
  });
  await test.step('tracking: create shipment and open provider detail',async()=>{
  await page.goto('/app/provider-shipments/new');
  await page.getByRole('combobox',{name:'Vehicle',exact:true}).selectOption(vehicleId);
  await page.getByLabel('Cargo summary').fill('Workshop machine parts');
  await choosePlace(page,'Origin','Addis',/Addis Ababa, Ethiopia/i);
  await expect(page.getByRole('combobox',{name:'Passing through city (optional)',exact:true})).not.toHaveAttribute('required','');
  await expect(page.locator('input[name="passingPlaceRef"]')).toHaveValue('');
  await choosePlace(page,'Destination','Adama',/Adama, Ethiopia/i);
  ownerEmail=`owner-${provider.suffix}@example.test`;await registeredLogisticsOwner(service,ownerEmail);
  trackingPartyEmail=`dispatch-${provider.suffix}@example.test`;
  await chooseDate(page,'Expected delivery',new Date(Date.now()+2*86400000).toISOString().slice(0,10));
  await page.getByLabel('Logistics team email').fill(ownerEmail);
  await expect(page.getByLabel('Additional tracking emails')).toHaveCount(0);
  const createResponse=page.waitForResponse((response:any)=>response.url().endsWith('/api/provider-shipments')&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Start Tracking'}).click();
  const created=await createResponse;expect(created.status()).toBe(201);
  shipmentId=(await created.json()).id;
  expect(checked(await service.from('provider_shipments').select('passing_place_ref').eq('id',shipmentId).single()).passing_place_ref).toBeNull();
  await expect(page.getByText('Tracking started')).toBeVisible({timeout:10_000});
  await expect(page.getByRole('button',{name:'Tracking agreement',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Copy code',exact:true})).toHaveCount(0);
  const openTracking=page.getByRole('link',{name:'Open Tracking'});
  const trackingHref=await openTracking.getAttribute('href');
  expect(trackingHref).toMatch(/^\/app\/provider-shipments\/[0-9a-f-]{36}$/);
  await Promise.all([
    page.waitForURL(/\/app\/provider-shipments\/[0-9a-f-]{36}$/,{timeout:15_000}),
    openTracking.click()
  ]);
  await expect(page.getByRole('heading',{name:/^LGX-/})).toBeVisible({timeout:10_000});await auditOpenShipmentTask(page,'Shipment details');
  await expect(page.getByText(ownerEmail,{exact:true})).toBeVisible();await page.getByRole('dialog',{name:'Shipment details',exact:true}).getByRole('button',{name:'Close',exact:true}).click();
  expect(checked(await service.from('provider_tracking_recipients').select('recipient_role').eq('shipment_id',shipmentId))).toEqual([{recipient_role:'OWNER'}]);
  });
  await test.step('tracking: provider status and proof',async()=>{
  await auditOpenTrackingProgress(page);await expect(page.locator('.tracking-journey li')).toHaveCount(2);
  await expect(page.getByLabel('Report a problem')).toBeEnabled();
  await expect(page.locator('.tracking-journey strong')).toHaveText(['Going to pickup','Loading']);
  await page.locator('input[name="nextStatus"][value="LOADING"]').check();
  await stageTrackingCameraPhoto(page);
  await page.getByRole('button',{name:'Save Loading'}).click();
  await expect(page.getByText('Tracking status updated.')).toBeVisible({timeout:30_000});
  await auditOpenTrackingProgress(page);await page.getByLabel('En route').check();
  await expect(page.getByRole('button',{name:'Open camera',exact:true})).toHaveCount(0);
  await page.getByRole('dialog',{name:'Tracking update',exact:true}).getByRole('button',{name:'Close',exact:true}).click();
  await auditOpenShipmentTask(page,'Shipment details');
  const details=page.getByRole('dialog',{name:'Shipment details',exact:true});
  await expect(details.getByText('The shipment owner manages who can follow this shipment.')).toBeVisible();
  await details.getByRole('button',{name:'Close',exact:true}).click();
  });
  await test.step('tracking: registered owner issues a per-load status link',async()=>{
   const session=await auditTrackingOwnerLogin(page,ownerEmail,shipmentId);
   await page.getByRole('button',{name:'Shipment progress',exact:true}).click();
   await expect(page.getByRole('dialog',{name:'Shipment progress',exact:true}).getByRole('button',{name:'Open proof',exact:true})).toBeVisible();
   sharedLink=await issueTrackingFixtureLink(page,session.id,false);
   expect(checked(await service.from('provider_tracking_recipients').select('recipient_role').eq('shipment_id',shipmentId))).toEqual([{recipient_role:'OWNER'}]);
  });
  await test.step('tracking: link guest has restricted per-load detail without an email identity',async()=>{
   await page.context().clearCookies();const shared=await openTrackingFixtureLink(page,sharedLink);
   expect(shared.tracking.shipmentId).toBe(shipmentId);expect(shared.tracking.location).toBeNull();
   await expect(page.locator('[data-route-stop]')).toHaveCount(2);
   for(const name of['Open proof','Team access','Create customer link','Approve unloading','Publish review'])await expect(page.getByRole('button',{name,exact:true})).toHaveCount(0);
   expect(checked(await service.from('profiles').select('id').eq('email',trackingPartyEmail))).toHaveLength(0);
   expect(checked(await service.from('access_email_deliveries').select('id').eq('recipient_email',trackingPartyEmail))).toHaveLength(0);
  });
  }catch(error){primaryFailure=error;throw error;
  }finally{
    try{
    await test.step('tracking: clean up synthetic records',async()=>{
    if(shipmentId){
      const proofs=checked(await service.from('provider_shipment_events').select('proof_storage_path').eq('shipment_id',shipmentId).not('proof_storage_path','is',null));
      for(const proof of proofs){
        const reference=String(proof.proof_storage_path||'');
        if(!/^supabase:\/\/shipment-proof\/tracking-proof\/[0-9]{4}-[0-9]{2}-[0-9]{2}\/[a-f0-9-]{36}\.jpg$/.test(reference))throw Error('UNEXPECTED_SYNTHETIC_PROOF_SCOPE');
        await removePrivateUpload(reference);
      }
      checked(await service.from('access_email_deliveries').delete().eq('entity_id',shipmentId));
      checked(await service.from('audit_logs').delete().eq('entity_id',shipmentId));
      checked(await service.from('provider_shipments').delete().eq('id',shipmentId));
    }
    if(vehicleId){checked(await service.from('audit_logs').delete().eq('entity_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
    if(provider){checked(await service.from('audit_logs').delete().eq('actor_user_id',provider.id));checked(await service.auth.admin.deleteUser(provider.id));}
    });
    }catch(cleanupError){
      if(!primaryFailure)throw cleanupError;
      test.info().annotations.push({type:'synthetic-cleanup-failed',description:'Tracking fixture cleanup failed after the primary test error.'});
    }
  }
});

});

test('assigned Driver shares only an approximate location during travel',async({page,context}:{page:any;context:any},info:any)=>{
  test.setTimeout(120000);
  const pair=await createSmokeDrivingFixture(info,'Workshop steel inputs');let shipmentId='';let primaryFailure:unknown;
  try{
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({latitude:9.03,longitude:38.76});
  await login(page,pair.actor.email,'/app/home');
  await page.goto('/app/provider-shipments/new');
  await expect(page.getByText('My vehicle',{exact:true})).toBeVisible();
  await expect(page.getByRole('combobox',{name:'Vehicle',exact:true})).toHaveCount(0);
  await expect(page.locator('input[type=hidden][name=vehicleId]')).toHaveValue(pair.vehicleId);
  await page.getByLabel('Cargo summary').fill('Workshop steel inputs');
  await choosePlace(page,'Origin','Addis',/Addis Ababa, Ethiopia/i);
  await choosePlace(page,'Passing through city (optional)','Dire',/Dire Dawa, Ethiopia/i);
  await choosePlace(page,'Destination','Adama',/Adama, Ethiopia/i);
  const ownerEmail=`location.owner.${Date.now()}@example.test`;await registeredLogisticsOwner(pair.service,ownerEmail);
  await chooseDate(page,'Expected delivery',new Date(Date.now()+2*86400000).toISOString().slice(0,10));
  await page.getByLabel('Logistics team email').fill(ownerEmail);
  await page.getByLabel('Status and approximate location').check();
  const started=page.waitForResponse((response:any)=>new URL(response.url()).pathname==='/api/provider-shipments'&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Start Tracking'}).click();
  const startResponse=await started;expect(startResponse.status()).toBe(201);
  shipmentId=(await startResponse.json()).id;pair.recordShipment(shipmentId);expect(shipmentId).toMatch(/^[0-9a-f-]{36}$/);
  await expect(page.getByText('Tracking started')).toBeVisible();
  await expect(page.getByRole('button',{name:'Tracking agreement',exact:true})).toBeVisible();
  expect(new URL((await page.getByRole('link',{name:'Open Tracking',exact:true}).getAttribute('href'))!,page.url()).pathname.split('/').at(-1)).toBe(shipmentId);
  expect(checked(await pair.service.from('provider_shipments').select('assigned_vehicle_id,assigned_driver_user_id,tracking_mode').eq('id',shipmentId).single())).toEqual({assigned_vehicle_id:pair.vehicleId,assigned_driver_user_id:pair.actorId,tracking_mode:'LOCATION_AND_STATUS'});
  await Promise.all([
    page.waitForURL(new RegExp(`/app/provider-shipments/${shipmentId}$`),{waitUntil:'domcontentloaded'}),
    page.getByRole('link',{name:'Open Tracking'}).click()
  ]);
  await auditOpenTrackingProgress(page);await expect(page.getByLabel('Going to pickup')).toBeChecked();
  const statusUpdate=page.waitForResponse((response:any)=>response.url().includes('/status')&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Save Going to pickup'}).click();
  expect((await statusUpdate).status()).toBe(303);
  await expect(page.getByText('Tracking status updated.')).toBeVisible({timeout:30_000});
  const location=checked(await pair.service.from('provider_shipment_events').select('location_lat,location_lng,location_precision_km').eq('shipment_id',shipmentId).eq('location_source','DEVICE_OBSCURED').order('created_at',{ascending:false}).limit(1).single());
  expect([1,3,5,10,20]).toContain(location.location_precision_km);expect(location.location_lat).not.toBe(9.03);expect(location.location_lng).not.toBe(38.76);
  const ownerSession=await auditTrackingOwnerLogin(page,ownerEmail,shipmentId),link=await issueTrackingFixtureLink(page,ownerSession.id,true);
  await context.clearCookies();const guest=await openTrackingFixtureLink(page,link);
  expect(guest.tracking.location.source).toBe('MOBILE');expect(guest.tracking.location.radiusKm).toBe(location.location_precision_km);
  const place=approximateLocationPlace(guest.tracking.location.label);
  const reportedArea=page.locator('.tracking-reported-area');
  await expect(reportedArea.locator('strong')).toHaveText(place?`Around ${place}`:'Reported approximate area',{timeout:30000});
  await expect(reportedArea).toHaveAttribute('data-location-radius-km',String(location.location_precision_km));
  await expect(reportedArea).toContainText(`Within ${location.location_precision_km} km of the map pin`);
  await expect(page.locator('.tracking-location-map .leaflet-container')).toBeVisible();
  await expect(page.getByText('Vehicle circle shows an approximate location, not exact GPS.',{exact:true})).toBeVisible();
  await auditOpenShipmentTask(page,'Status timeline');
  const timeline=page.getByRole('dialog',{name:'Status timeline',exact:true});
  await expect(timeline.getByText('Going to pickup',{exact:true}).first()).toBeVisible();
  }catch(error){primaryFailure=error;await page.screenshot({path:info.outputPath('driver-failed-before-cleanup.png'),fullPage:true}).catch(()=>{});throw error;}finally{
   try{await pair.cleanup(page);}catch(cleanupError){if(primaryFailure)throw new AggregateError([primaryFailure,cleanupError],'SMOKE_DRIVER_AND_CLEANUP_FAILED');throw cleanupError;}
  }
});

test('Driver Home stays focused on capacity and keeps Tracking in navigation',async({page,context}:{page:any;context:any},info:any)=>{
  const pair=await createSmokeDrivingFixture(info,'Fabricated window frames');let primaryFailure:unknown;
  try{
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({latitude:9.07,longitude:38.76});
  // Shipment creation has its own visible workflow above. This case starts
  // with an assigned shipment and exercises Home/Account/Tracking navigation.
  const place=async(name:string)=>checked(await pair.service.from('place_catalog').select('id').eq('normalized_name',name).limit(1).single()).id;
  const created=await createProviderShipment(pair.actor,{vehicleId:pair.vehicleId,originPlaceRef:await place('addis ababa'),passingPlaceRef:await place('dire dawa'),destinationPlaceRef:await place('bishoftu'),cargoSummary:'Fabricated window frames',customerEmail:`home-${randomUUID()}@example.test`,expectedDeliveryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),trackingMode:'STATUS_ONLY'});
  const shipmentId=created.id;pair.recordShipment(shipmentId);
  expect(checked(await pair.service.from('provider_shipments').select('assigned_vehicle_id,assigned_driver_user_id,tracking_mode').eq('id',shipmentId).single())).toEqual({assigned_vehicle_id:pair.vehicleId,assigned_driver_user_id:pair.actorId,tracking_mode:'STATUS_ONLY'});
  const trackingCode=created.code;
  await login(page,pair.actor.email,'/app/home');
  await expect(page.getByRole('heading',{name:'Capacity management',exact:true})).toHaveCount(1);
  await expect(page.getByRole('heading',{name:'Capacity',exact:true})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Truck availability'})).toHaveCount(0);
  await expect(page.getByText('Verify before you commit.')).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Tracking now'})).toHaveCount(0);
  await expect(page.locator('.driver-active-tracking')).toHaveCount(0);
  await expect(page.getByText(trackingCode)).toHaveCount(0);
  if((page.viewportSize()?.width||0)<=760){
    const mobileNav=page.getByRole('navigation',{name:'Mobile navigation'});
    await expect(mobileNav.getByRole('link')).toHaveCount(3);
    for(const label of ['Home','Manage partners','Tracking'])await expect(mobileNav.getByRole('link',{name:label,exact:true})).toBeVisible();
    await expect(mobileNav.getByRole('link',{name:'Transport Network',exact:true})).toHaveCount(0);
    await expect(mobileNav.getByRole('link',{name:'Fleet',exact:true})).toHaveCount(0);
    await mobileNav.getByRole('button',{name:'More',exact:true}).click();
    const more=page.getByRole('dialog',{name:'More navigation'});
    await expect(more.getByRole('link',{name:'Account',exact:true})).toBeVisible();
    await expect(more.getByRole('link',{name:'Support',exact:true})).toBeVisible();
    await Promise.all([
      page.waitForURL(/\/app\/more$/,{waitUntil:'domcontentloaded'}),
      more.getByRole('link',{name:'Account',exact:true}).click()
    ]);
    await expect(page.getByRole('heading',{name:'Account',exact:true})).toBeVisible({timeout:30_000});
    await expect(page.getByRole('form',{name:'Account details'})).toHaveCount(0);
    await expect(page.getByRole('navigation',{name:'Account sections'}).getByRole('link',{name:'Transporter profile',exact:true})).toHaveCount(0);
    await page.getByRole('button',{name:'Edit details',exact:true}).click();
    const accountTask=page.getByRole('dialog',{name:'Account details',exact:true});await expect(accountTask.getByRole('form',{name:'Account details'})).toBeVisible();
    await accountTask.getByRole('button',{name:'Close editor',exact:true}).click();
    await expect(page.locator('.workspace-menu-grid')).toHaveCount(0);
    await expect(page.getByRole('button',{name:'Sign out'})).toBeVisible();
    await page.goto('/app/home',{waitUntil:'domcontentloaded'});
  }
  const primaryNavigation=(page.viewportSize()?.width||0)<=760
    ?page.getByRole('navigation',{name:'Mobile navigation'})
    :page.getByRole('navigation',{name:'Site navigation'});
  await Promise.all([
    page.waitForURL(/\/app\/provider-shipments$/,{waitUntil:'domcontentloaded'}),
    primaryNavigation.getByRole('link',{name:'Tracking',exact:true}).click()
  ]);
  await expect(page.getByRole('heading',{name:'Tracking',exact:true})).toBeVisible();
  const assigned=page.locator('.provider-shipment-list .tracking-row').filter({hasText:trackingCode});
  await expect(assigned).toBeVisible();
  await expect(assigned).toContainText('Fabricated window frames');
  expect(new URL(await assigned.getAttribute('href'),page.url()).pathname).toBe('/app/provider-shipments/'+shipmentId);
  if((page.viewportSize()?.width||0)>760){
    await expect(page.getByText('Share private shipment updates with logistics teams and customers.')).toBeVisible();
  }
  }catch(error){primaryFailure=error;await page.screenshot({path:info.outputPath('driver-failed-before-cleanup.png'),fullPage:true}).catch(()=>{});throw error;}finally{
   try{await pair.cleanup(page);}catch(cleanupError){if(primaryFailure)throw new AggregateError([primaryFailure,cleanupError],'SMOKE_DRIVER_HOME_AND_CLEANUP_FAILED');throw cleanupError;}
  }
});

test('capacity summary keeps the map visible and Driver refresh persists location',async({page,context}:{page:any;context:any},info:any)=>{
  test.setTimeout(120_000);
  page.setDefaultTimeout(30_000);
  const service=localAuditService(),actor=await auditProvider(service,'summary-location');let vehicleId='';
  const owned:any={actorId:actor.id,email:actor.email,providerProfileId:actor.provider_profile_id,createdAt:new Date().toISOString()};let primaryFailure:unknown;
  const journal=(state:string)=>{owned.state=state;writeFileSync(info.outputPath('summary-location-owned.private.json'),JSON.stringify(owned,null,2)+'\n',{mode:0o600});};
  journal('ACTOR_CREATED');
  try{
  vehicleId=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'Summary editor',model:'Assigned truck',plate:`CSUM-${actor.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
  owned.vehicleId=vehicleId;journal('VEHICLE_CREATED');
  await auditAssignAndPublishSelfDrivenVehicle(service,actor,vehicleId);
  const places=checked(await service.from('place_catalog').select('id,normalized_name').in('normalized_name',['addis ababa','adama']));
  const routePlaces=['addis ababa','adama'].map(name=>{const place=places.find((row:{normalized_name:string})=>row.normalized_name===name);expect(place).toBeTruthy();return {placeRef:place.id};});
  await publishProviderCapacity(actor,{vehicleId,status:'EMPTY',acceptedLoads:'BOTH',availabilityGeometry:'ROUTE',visibility:'PRIVATE',locationSource:'DEVICE_OBSCURED',approximateLat:9.03,approximateLng:38.76,locationPrecisionKm:20,currentRoutePlaces:routePlaces});
  const workspace=await getProviderCapacityWorkspace(actor),vehicle=workspace.vehicles[0];
  expect(workspace.vehicles).toHaveLength(1);expect(vehicle.assigned_driver.id).toBe(actor.id);
  const scope={vehicleId:vehicle.id,expectedDriverId:actor.id};
  owned.preferredRouteId=await addProviderRegularCapacity(actor,{...scope,geometry:'ROUTE',routePlaces,areaCenterPlaceRef:'',areaBoundaryPlaces:[]});journal('ROUTE_CREATED');
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({latitude:9.07,longitude:38.76});
  const [automaticLocationSave]=await Promise.all([
    page.waitForResponse((response:any)=>response.url().endsWith('/api/capacity/location')&&response.request().method()==='POST'),
    login(page,actor.email),
  ]);
  expect(automaticLocationSave.ok()).toBe(true);
  await expect(page.getByTestId('capacity-location-state')).toHaveCount(0);
  const summary=page.getByTestId('capacity-summary');
  await expect(summary).toBeVisible();
  await expect(summary.locator('.leaflet-container')).toBeVisible();
  const marker=summary.locator('.capacity-setting-truck-marker');
  await expect(marker).toBeVisible();
  await expect(summary.locator('.capacity-setting-truck-label')).toHaveCount(0);
  await expect(marker).toHaveRole('button');
  await expect(marker).toHaveAccessibleName('Approximate vehicle location · Driver’s phone · Available space: 100% · Capacity updated: Today');
  await expect(marker.locator('[data-source="MOBILE"]')).toBeVisible();
  await expect(marker.locator('.vehicle-marker-content img')).toHaveAttribute('src','/vehicle-configurations/pickup-truck.jpg');
  await expect(marker.locator('.vehicle-marker-space')).toHaveText('100%');
  await expect(marker.locator('.vehicle-marker-space')).toBeVisible();
  await expect(summary.locator('header.sr-only')).toContainText('Available space: 100%');
  await expect(summary.locator('.capacity-summary-map-header')).toHaveCount(0);
  await expect(summary.locator('.capacity-location-dock').getByText('Capacity updated: Today',{exact:true})).toBeVisible();
  await expect(summary.getByRole('navigation',{name:'Capacity signals'})).toBeVisible();
  const mapKey=summary.getByRole('button',{name:'Map key',exact:true});
  await expect(mapKey).toBeVisible();
  const keyDialog=summary.getByRole('dialog',{name:'Map key',exact:true});
  await expect(keyDialog).toHaveCount(0);
  await expect(summary.getByRole('region',{name:'Approximate vehicle location controls'})).toBeVisible();
  const zones=await summary.evaluate((root:HTMLElement)=>{
    const box=(selector:string)=>{const rect=(root.querySelector(selector) as HTMLElement|null)?.getBoundingClientRect();return rect?{left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom}:null;};
    const overlaps=(first:ReturnType<typeof box>,second:ReturnType<typeof box>)=>Boolean(first&&second&&first.left<second.right-1&&first.right>second.left+1&&first.top<second.bottom-1&&first.bottom>second.top+1);
    const selectedTruck=box('.capacity-setting-truck-marker');
    const editRail=box('[data-driver-tools]');
    const legend=box('[data-map-key]');
    const locationDock=box('.capacity-location-dock');
    const attribution=box('.leaflet-control-attribution');
    const zoom=box('.leaflet-control-zoom');
    return {
      selectedTruck,editRail,legend,locationDock,
      selectedTruckOverlapsRail:overlaps(selectedTruck,editRail),
      railOverlapsZoom:overlaps(editRail,zoom),
      railOverlapsSpace:overlaps(editRail,box('.vehicle-marker-space')),
      selectedTruckOverlapsDock:overlaps(selectedTruck,locationDock),
      selectedTruckOverlapsLegend:overlaps(selectedTruck,legend),
      selectedTruckOverlapsZoom:overlaps(selectedTruck,zoom),
      legendOverlapsDock:overlaps(legend,locationDock),
      legendOverlapsAttribution:overlaps(legend,attribution),
      dockOverlapsAttribution:overlaps(locationDock,attribution)
    };
  });
  expect(zones.selectedTruck).not.toBeNull();
  expect(zones.editRail).not.toBeNull();
  expect(zones.legend).not.toBeNull();
  expect(zones.locationDock).not.toBeNull();
  expect(zones.editRail!.bottom).toBeLessThanOrEqual(zones.selectedTruck!.top);
  expect(zones.legend!.bottom).toBeLessThanOrEqual(zones.locationDock!.top);
  expect(zones.selectedTruck!.top).toBeLessThan(zones.legend!.top);
  expect(zones.editRail!.top).toBeLessThan(zones.locationDock!.top);
  expect(zones.selectedTruckOverlapsRail).toBe(false);
  expect(zones.railOverlapsZoom).toBe(false);
  expect(zones.railOverlapsSpace).toBe(false);
  expect(zones.selectedTruckOverlapsDock).toBe(false);
  expect(zones.selectedTruckOverlapsLegend).toBe(false);
  expect(zones.selectedTruckOverlapsZoom).toBe(false);
  expect(zones.legendOverlapsDock).toBe(false);
  expect(zones.legendOverlapsAttribution).toBe(false);
  expect(zones.dockOverlapsAttribution).toBe(false);
  const expectedCapacityColor=capacityStatusPresentation.EMPTY.color.match(/\w\w/g)!.map(pair=>parseInt(pair,16));
  await expect(summary.locator('.capacity-setting-current-route')).toHaveAttribute('stroke',capacityMapColors.current);
  await expect(marker.locator('.vehicle-marker-image')).toHaveCSS('background-color',`rgb(${expectedCapacityColor.join(', ')})`);
  await expect(summary.locator(".capacity-location-radius")).toHaveAttribute("fill",capacityMapColors.selectedLocation);
  await mapKey.click();
  await expect(keyDialog).toContainText('Preferred route');
  await expect(keyDialog).toContainText('Available space: 100%');
  await keyDialog.getByRole('button',{name:'Close',exact:true}).click();
  await expect(mapKey).toBeFocused();
  await summary.locator('.capacity-radius-action').click();
  const privacyDialog=page.getByRole('dialog',{name:'Approximate location',exact:true});
  await privacyDialog.getByRole('button',{name:'Edit',exact:true}).click();
  await privacyDialog.getByRole('button',{name:'Use my phone',exact:true}).click();
  const privacy=privacyDialog.getByLabel('Location privacy radius');
  const currentPrivacy=await privacy.inputValue();
  const nextPrivacy=currentPrivacy==='5'?'10':'5';
  const privacySave=page.waitForResponse((response:any)=>response.url().endsWith('/api/capacity/location')&&response.request().method()==='POST');
  await privacy.selectOption(nextPrivacy);
  await privacyDialog.getByRole('button',{name:'Save location'}).click();
  expect((await privacySave).ok()).toBe(true);
  await expect(privacyDialog).toHaveCount(0);
  await expect(summary.locator('.capacity-radius-action')).toHaveText(`${nextPrivacy} km`);
  await expect(page.getByTestId('capacity-form')).toHaveCount(0);
  const save=page.waitForResponse((response:any)=>response.url().endsWith('/api/capacity/location')&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Refresh vehicle location'}).click();
  const saved=await save;
  expect(saved.ok()).toBe(true);
  await expect(page.getByTestId('capacity-location-state')).toContainText('Approximate vehicle location saved');
  await expect(page.getByTestId('capacity-location-state')).toHaveCount(0,{timeout:6_000});
  await expect(page.getByTestId('capacity-form')).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Availability'})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Available by radius or corridor'})).toHaveCount(0);
  await expect(summary).toContainText('Location updated: Today');
  await expect(summary).not.toContainText('Next trip');
  const preferred=summary.getByRole('navigation',{name:'Capacity signals'}).getByRole('button',{name:'Preferred route',exact:true});
  await expect(preferred).toBeInViewport();
  await expect(page.locator('.capacity-market-planning')).toHaveCount(0);
  await preferred.click();
  await page.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).click();
  const planningEditor=page.getByTestId('capacity-planning-editor');
  await expect(planningEditor).toBeVisible();
  await expect(planningEditor.getByRole('button',{name:/^Preferred route Both directions$/})).toHaveAttribute('aria-pressed','true');
  await expect(planningEditor.getByText('Route cities',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Close editor'}).click();
  await page.getByRole('button',{name:'Current capacity',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Availability'})).toBeVisible();
  await expect(page.getByRole('group',{name:'Shipments accepted'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Current route',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Partial',exact:true}).click();
  const availableSpace=page.getByLabel('Available space',{exact:true});
  await expect(availableSpace).toBeVisible();
  await expect(availableSpace).toHaveAttribute('name','availablePercent');
  await expect(availableSpace).toHaveAttribute('min','1');
  await expect(availableSpace).toHaveAttribute('max','99');
  await expect(page.getByRole('heading',{name:'Available by radius or corridor'})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Approximate current location'})).toHaveCount(0);
  await page.goto('/app/home/market');
  await expect(page).toHaveURL(/\/app\/home\/market$/);
  await expect(page.getByTestId('provider-home')).toHaveAttribute('data-view','market');
  await expect(page.locator('.map-workspace-heading')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'List',exact:true})).toHaveCount(0);
  await expect(page.getByTestId('transporter-directory')).toBeVisible();
  }catch(error){primaryFailure=error;throw error;}finally{
    journal('CLEANUP_STARTED');
    try{
    const identity=checked(await service.auth.admin.getUserById(actor.id)).user;
    expect(identity.email).toBe(actor.email);expect(actor.email).toMatch(/^summary-location-[a-f0-9]{8}@loadgistic\.local$/);
    expect(checked(await service.from('provider_profiles').select('user_id').eq('id',actor.provider_profile_id).single()).user_id).toBe(actor.id);
    if(vehicleId)expect(checked(await service.from('vehicles').select('provider_profile_id,organization_id').eq('id',vehicleId).single())).toEqual({provider_profile_id:actor.provider_profile_id,organization_id:null});
    const routeIds=checked(await service.from('profile_routes').select('id').eq('provider_profile_id',actor.provider_profile_id));
    const capacityIds=vehicleId?checked(await service.from('capacities').select('id').eq('vehicle_id',vehicleId)):[];
    const ids=[vehicleId,...routeIds.map((row:{id:string})=>row.id),...capacityIds.map((row:{id:string})=>row.id)].filter(Boolean);
    owned.cleanupEntityIds=ids;journal('CLEANUP_SCOPED');
    if(ids.length)checked(await service.from('audit_logs').delete().in('entity_id',ids));
    checked(await service.from('profile_routes').delete().eq('provider_profile_id',actor.provider_profile_id));
    if(vehicleId){checked(await service.from('capacities').delete().eq('vehicle_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
    checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await service.auth.admin.deleteUser(actor.id));
    journal('AUTH_DELETED');
    const missing=await service.auth.admin.getUserById(actor.id);expect(missing.data.user).toBeNull();expect(missing.error?.status).toBe(404);
    expect(checked(await service.from('profiles').select('id').eq('id',actor.id))).toHaveLength(0);
    expect(checked(await service.from('provider_profiles').select('id').eq('id',actor.provider_profile_id))).toHaveLength(0);
    expect(checked(await service.from('profile_routes').select('id').eq('provider_profile_id',actor.provider_profile_id))).toHaveLength(0);
    if(vehicleId){expect(checked(await service.from('vehicles').select('id').eq('id',vehicleId))).toHaveLength(0);expect(checked(await service.from('capacities').select('id').eq('vehicle_id',vehicleId))).toHaveLength(0);}
    writeFileSync(info.outputPath('summary-location-cleanup.json'),JSON.stringify({authActors:0,profiles:0,providers:0,vehicles:0,capacityReports:0,preferredRoutes:0},null,2)+'\n');journal('CLEANUP_COMPLETE');
    }catch(cleanupError){journal('CLEANUP_FAILED');if(primaryFailure)throw new AggregateError([primaryFailure,cleanupError],'SUMMARY_LOCATION_PRIMARY_AND_CLEANUP_FAILED');throw cleanupError;}
  }
});

test('retired demand URLs redirect to the public supply market',async({page,request}:{page:any;request:any})=>{
  await page.goto('/app/loads');
  await expect(page).toHaveURL(/\/$/);
  const pageResponse=await request.get('/app/shipments/retired-id',{maxRedirects:0});
  expect(pageResponse.status()).toBe(307);
  expect(pageResponse.headers().location).toBe('/app/provider-shipments');
  const response=await request.post('/api/shipments',{form:{title:'retired'}});
  expect(response.status()).toBe(410);
  expect(await response.json()).toMatchObject({error:{code:'DEMAND_WORKFLOW_RETIRED'}});
  const nestedResponse=await request.post('/api/shipments/retired-id/status',{form:{status:'COMPLETED'}});
  expect(nestedResponse.status()).toBe(410);
  const proofResponse=await request.get('/api/files/proof/retired-id');
  expect(proofResponse.status()).toBe(410);
  const networkResponse=await request.post('/api/network',{form:{action:'REQUEST'}});
  expect(networkResponse.status()).toBe(410);
});

test('login page never publishes fixture credentials',async({page}:{page:any})=>{
  await page.goto('/login');
  await expect(page.getByTestId('email-code-request-form').getByLabel('Email',{exact:true})).toHaveValue('');
  const fixture=page.locator('details.auth-fixture-login>summary');
  if(await fixture.count()){
    await fixture.click();
    await expect(page.getByTestId('login-form').getByLabel('Email',{exact:true})).toHaveValue('');
    await expect(page.getByTestId('login-form').getByLabel('Password')).toHaveValue('');
  }else{
    await expect(page.getByTestId('login-form')).toHaveCount(0);
    const disabled=await page.request.post('/api/auth/login',{maxRedirects:0,form:{}});
    expect(disabled.status()).toBe(303);
    expect(new URL(disabled.headers().location,'http://localhost').searchParams.get('error')).toBe('Password login is available only for local fixture testing.');
  }
  await expect(page.getByText('@loadgistic.local')).toHaveCount(0);
  await expect(page.getByText('Loadgistic123!',{exact:false})).toHaveCount(0);
});

// Only newly created local CUSTOMER fixtures are removed after shipment/proof cleanup.
test.afterEach(async()=>{await cleanupTrackingOwnerFixtures();});
