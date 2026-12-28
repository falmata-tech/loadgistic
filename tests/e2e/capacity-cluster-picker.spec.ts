import {expectGeographicCallout} from './map-marker-placement-helper';
import {test,expect} from './browser-test';
import {closeCapacityFilters} from './capacity-drawer-helper';
import {randomUUID} from 'node:crypto';
import type {Response} from 'playwright-core';

test('public entry keeps ordinary vehicle markers round with compact location badges',async({page},info)=>{
 test.setTimeout(90_000);
 await page.goto('/?view=private',{waitUntil:'domcontentloaded',timeout:45_000});
 await expect(page.locator('.capacity-map-cluster').first()).toBeVisible({timeout:30_000});
 await expectGeographicCallout(page.locator('.capacity-map-cluster').first());
 const readMarkers=()=>page.evaluate(()=>{
  return [...document.querySelectorAll<HTMLElement>('.capacity-truck-map-marker:not(.selected) .vehicle-marker-image')].flatMap(frame=>{
   const badge=frame.querySelector<HTMLElement>(':scope > .capacity-marker-source[data-source]');
   const icon=badge?.querySelector('svg');
   const picture=frame.querySelector('.vehicle-marker-content');
   if(!icon||!badge||!picture||!frame.offsetWidth)return [];
   const shape=frame.getBoundingClientRect(),image=picture.getBoundingClientRect();
   const badgeBox=badge.getBoundingClientRect(),iconBox=icon.getBoundingClientRect();
   const percentage=frame.querySelector('.vehicle-marker-space')?.getBoundingClientRect();
   return [{
    roundFrame:Math.abs(shape.width-shape.height)<=1,
    roundPicture:Math.abs(image.width-image.height)<=1,
    badgePosition:getComputedStyle(badge).position,
    badgeSize:[badgeBox.width,badgeBox.height],
    iconSize:[iconBox.width,iconBox.height],
    intrinsicIconSize:[icon.getAttribute('width'),icon.getAttribute('height')],
    percentageAttached:!percentage||percentage.right<=shape.right+4&&percentage.bottom<=shape.bottom+2,
   }];
  });
 });
 const check=async(name:string)=>{
  await expect(page.locator('.capacity-truck-map-marker.selected')).toHaveCount(0);
  await expect.poll(async()=>(await readMarkers()).length,{timeout:30_000}).toBeGreaterThan(0);
  const markers=await readMarkers();
  expect(markers.length).toBeGreaterThan(0);
  const phone=await page.evaluate(()=>matchMedia('(max-width:760px)').matches);
  for(const marker of markers){
   expect(marker).toEqual({
    roundFrame:true,roundPicture:true,badgePosition:'absolute',
    badgeSize:phone?[18,18]:[22,22],iconSize:phone?[12,12]:[14,14],intrinsicIconSize:['14','14'],percentageAttached:true,
   });
  }
  await page.screenshot({path:info.outputPath(name+'.png'),scale:'css'});
 };
 await check('ordinary-capacity-markers');
 const camera=page.locator('.leaflet-proxy');
 const before=await camera.getAttribute('style');
 await page.locator('.leaflet-control-zoom-in').click();
 await expect.poll(()=>camera.getAttribute('style')).not.toBe(before);
 await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0);
 await check('ordinary-capacity-markers-after-zoom');
});

test('colocated vehicles separate without a duplicate count or automatic picker',async({page}:{page:any},info:any)=>{
 test.setTimeout(90_000);
 const response=await page.request.get('/api/public/capacity?routeScope=CURRENT&exampleLocations=1');
 expect(response.status()).toBe(200);
 const result=await response.json();
 const original=result.items?.find((item:{location_lat:number|null;location_lng:number|null})=>item.location_lat!=null&&item.location_lng!=null);
 expect(original,'The local demo must contain one located vehicle').toBeTruthy();
 const names=['Synthetic overlap one','Synthetic overlap two','Synthetic overlap three'];
 const ids=names.map(()=>randomUUID());
 let anchor:{lat:number;lng:number}|null=null;
 let releaseSynthetic:()=>void=()=>{};
 const syntheticGate=new Promise<void>(resolve=>{releaseSynthetic=resolve;});
 await page.route('**/api/public/capacity?**',(route:any)=>{
  const bounds=new URL(route.request().url()).searchParams.get('viewport')?.split(',').map(Number);
  if(!bounds||bounds.length!==4||bounds.some((value:number)=>!Number.isFinite(value)))throw Error('VISIBLE_VIEWPORT_REQUIRED');
  if(!anchor){
   anchor={lat:(bounds[1]+bounds[3])/2,lng:(bounds[0]+bounds[2])/2};
  }
  // Give all colocated vehicles a matching local plan. A seeded route on
  // the other side of the map would change the selected vehicle's camera.
  const {lat,lng}=anchor;
  const routePoints=[{label:'Test route origin',lat,lng},{label:'Test route destination',lat:lat+.005,lng:lng+.005}];
  const vehicles=names.map((provider_name,index)=>({
   id:ids[index],vehicle_id:ids[index],provider_name,provider_handle:`synthetic-overlap-${index+1}`,
   platform_number:`LG-VEH-OVERLAP-${index+1}`,vehicle_make:original.vehicle_make,vehicle_model:original.vehicle_model,
   cargo_configuration:original.cargo_configuration,status:original.status,available_percent:original.available_percent,
   available_percent_reported_at:original.available_percent_reported_at,capacity_updated_label:original.capacity_updated_label,
   accepts_full_load:original.accepts_full_load,accepts_partial_load:original.accepts_partial_load,
   assigned_driver_first_name:'Example driver',account_is_demo:true,location_is_demo:true,
   location_source:'EXAMPLE',example_location_source:original.example_location_source,
   location_lat:lat,location_lng:lng,location_precision_km:5,location_area:'Example pickup area',
   location_updated_at:original.location_updated_at,location_updated_label:original.location_updated_label,
   current_signal_geometry_visible:true,availability_geometry:'ROUTE',current_route_id:ids[index],
   current_route_points:routePoints,recurring_corridors:[],planned_legs:[],matched_routes:[],
   capacity_area_boundary:[],journey_start_at:null,journey_end_at:null,
  }));
  return syntheticGate.then(()=>route.fulfill({json:{items:vehicles,hasMore:false,nextCursor:null}}));
 });
 await page.goto('/?view=private',{waitUntil:'domcontentloaded'});
 await closeCapacityFilters(page);
 // The server initially renders real demo vehicles. Wait until the synthetic
 // viewport response replaces that marker before exercising cluster taps.
 const cluster=page.locator('.capacity-map-cluster:visible').first();
 await expect(cluster).toBeVisible();
 const initialCluster=await cluster.elementHandle();
 const syntheticResponse=page.waitForResponse((response:Response)=>new URL(response.url()).pathname==='/api/public/capacity'&&response.ok());
 releaseSynthetic();
 await syntheticResponse;
 await expect.poll(()=>initialCluster!.evaluate((element:Element)=>element.isConnected)).toBe(false);
 await expect(cluster).toBeVisible();
 const picker=page.locator('.capacity-cluster-picker:visible');
 await expect(picker).toHaveCount(0);
 const zoomIn=page.locator('.leaflet-control-zoom-in');
 const originalZoomEnabled=await zoomIn.getAttribute('aria-disabled');
 const clusterColor=await cluster.evaluate((node:Element)=>getComputedStyle(node).backgroundColor);
 await cluster.focus();
 await page.keyboard.press('Space');
 const split=page.locator('.capacity-truck-map-marker:has([data-capacity-member])');
 const list=page.locator('[data-cluster-list]');
 await expect(split).toHaveCount(names.length);
 await expect(cluster).toHaveCount(0);
 await expect(picker).toHaveCount(0);
 await expect(list).toBeVisible();
 expect(await zoomIn.getAttribute('aria-disabled')).toBe(originalZoomEnabled);
 for(const pin of await split.all())await pin.click({trial:true});
 await page.mouse.move(0,0);
 if(info.project.name==='mobile-chromium')await expect(page.locator('.capacity-marker-tooltip:visible')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('separated-vehicle-markers.png'),scale:'css'});
 await split.and(page.locator('[aria-label*="Synthetic overlap one"]')).click();
 await expect(page.locator('.capacity-truck-map-marker.selected[aria-label*="Synthetic overlap one"]')).toBeVisible();
 await expect(page.locator('.capacity-truck-map-marker.selected .vehicle-marker-image')).toHaveCSS('background-color',clusterColor);
 await page.getByRole('button',{name:'Back to map',exact:true}).click();
 await expect(cluster).toBeVisible();
 await expect(cluster.locator('span').first()).toHaveText('3');
 await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0);
 await expect(picker).toHaveCount(0);
 if(info.project.name==='mobile-chromium')await cluster.tap();else await cluster.click();
 await expect(split).toHaveCount(3);
 await list.click();
 await expect(picker.getByRole('button',{name:/Synthetic overlap/})).toHaveCount(3);
 await page.keyboard.press('Escape');
 await expect(picker).toHaveCount(0);
 await expect(split).toHaveCount(3);
 await page.keyboard.press('Escape');
 await expect(cluster).toBeVisible();
 await expect(split).toHaveCount(0);
 await cluster.click();
 await expect(split).toHaveCount(3);
 await zoomIn.click();
 await expect(split).toHaveCount(0);
 await expect(cluster).toBeVisible();
});

for(const shortViewport of [false,true])test(`a larger colocated group keeps a bounded, selectable fallback${shortViewport?' in a short viewport':' on phone and desktop'}`,async({page}:{page:any},info:any)=>{
 test.setTimeout(90_000);
 const phone=info.project.name==='mobile-chromium';
 const viewport={width:phone?320:1280,height:shortViewport?568:phone?640:800};
 await page.setViewportSize(viewport);
 const response=await page.request.get('/api/public/capacity?routeScope=CURRENT&exampleLocations=1');
 expect(response.status()).toBe(200);
 const result=await response.json();
 const original=result.items?.find((item:{location_lat:number|null;location_lng:number|null})=>item.location_lat!=null&&item.location_lng!=null);
 expect(original,'The local demo must contain one located vehicle').toBeTruthy();
 const groupSize=12;
 const ids=Array.from({length:groupSize},()=>randomUUID());
 let anchor:{lat:number;lng:number}|null=null;
 await page.route('**/api/public/capacity?**',(route:any)=>{
  if(!anchor){
   const bounds=new URL(route.request().url()).searchParams.get('viewport')?.split(',').map(Number);
   if(!bounds||bounds.length!==4||bounds.some(value=>!Number.isFinite(value)))throw Error('VISIBLE_VIEWPORT_REQUIRED');
   anchor={lat:(bounds[1]+bounds[3])/2,lng:(bounds[0]+bounds[2])/2};
  }
  const vehicles=ids.map((id,index)=>({...original,id,vehicle_id:id,provider_name:`Synthetic fleet ${index+1}`,location_lat:anchor!.lat,location_lng:anchor!.lng,current_signal_geometry_visible:true,planned_legs:[],matched_routes:[]}));
  return route.fulfill({json:{items:vehicles,hasMore:false,nextCursor:null}});
 });
 const loaded=page.waitForResponse((response:Response)=>new URL(response.url()).pathname==='/api/public/capacity'&&response.ok());
 await page.goto('/?view=private',{waitUntil:'domcontentloaded'});
 await closeCapacityFilters(page);
 await loaded;
 await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0,{timeout:30000});
 const picker=page.locator('.capacity-cluster-picker:visible');
 const cluster=page.locator('.capacity-map-cluster').filter({has:page.locator('span').filter({hasText:new RegExp(`^${groupSize}$`)})});
 const pane=page.locator('.public-map-canvas .leaflet-map-pane');
 let compactCamera:string|undefined;
 for(let attempt=0;attempt<8&&await picker.count()===0;attempt+=1){
  await expect(cluster).toBeVisible();
  const mapHeight=(await page.locator('.public-map-canvas').boundingBox())!.height;
  if(mapHeight<260)compactCamera=await pane.evaluate((el:HTMLElement)=>el.style.transform);
  await cluster.click();
  await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0);
  await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0,{timeout:30000});
 }
 await expect(picker).toBeVisible();
 const options=picker.locator('.capacity-cluster-options button');
 if(phone){
  await expect(options).toHaveCount(0);
  await expect(page.locator('.public-map-canvas')).toBeVisible();
  await picker.getByRole('button',{name:'View list',exact:true}).tap();
 }
 await expect(options).toHaveCount(groupSize);
 if(phone)await expect(page.locator('.public-map-canvas .leaflet-control-zoom')).toBeHidden();
 await expect(page.locator('.public-map-legend')).toBeHidden();
 await expect.poll(async()=>{const box=await picker.boundingBox(),filter=await page.locator('.capacity-filter-trigger').boundingBox();return box&&filter?box.y-filter.y-filter.height:-1000;},{timeout:10000}).toBeGreaterThanOrEqual(-1);
 await expect.poll(async()=>{
  const popup=await picker.boundingBox(),map=await page.locator('.public-map-canvas').boundingBox();
  return popup&&map?map.y+map.height-popup.y-popup.height:0;
 },{timeout:10000}).toBeGreaterThanOrEqual(15);
 const bounds=await picker.boundingBox();
 const filterBounds=await page.locator('.capacity-filter-trigger').boundingBox();
 const mapBounds=await page.locator('.public-map-canvas').boundingBox();
 expect(bounds).toBeTruthy();
 expect(filterBounds).toBeTruthy();
 expect(mapBounds).toBeTruthy();
 expect(bounds!.x).toBeGreaterThanOrEqual(0);
 expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(viewport.width);
 expect(bounds!.y).toBeGreaterThanOrEqual(filterBounds!.y+filterBounds!.height-1);
 expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(mapBounds!.y+mapBounds!.height-15);
 await page.screenshot({path:info.outputPath(`large-group-${viewport.width}.png`),scale:'css'});
 if(compactCamera!==undefined)expect(await pane.evaluate((el:HTMLElement)=>el.style.transform)).toBe(compactCamera);
 await options.last().click();
 if(phone)await expect(page.locator('.public-map-canvas .leaflet-control-zoom')).toBeVisible();
 await expect(page.locator('.capacity-truck-map-marker.selected')).toBeVisible();
});
