import {expectGeographicCallout} from './map-marker-placement-helper';
import {openCapacityFilterDialog,closeCapacityFilters,openDispatchSignals} from './capacity-drawer-helper';
import {test,expect} from './browser-test';
import {mkdirSync} from 'node:fs';
import path from 'node:path';

const captures=path.resolve('artifacts/map-clarity-review-2026-09-21');
function distanceKm(a:any,b:any){
  const r=Math.PI/180,dLat=(b.lat-a.lat)*r,dLng=(b.lng-a.lng)*r;
  return 6371*2*Math.asin(Math.sqrt(Math.sin(dLat/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dLng/2)**2));
}

test('city and distance filter matches reported truck locations without GPS permission',async({page}: {page:any},info:any)=>{
  test.setTimeout(90000);mkdirSync(captures,{recursive:true});
  await page.addInitScript(()=>{(window as any).__geoCalls=0;Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(_:any,fail:any)=>{(window as any).__geoCalls++;fail({code:1,PERMISSION_DENIED:1});}}});});
  await page.goto('/?view=private');await expect(page.locator('.leaflet-container')).toBeVisible();
  await openCapacityFilterDialog(page);
  await page.locator('[data-filter-section="location"] > summary').click();
  await page.getByLabel('In or near a city',{exact:true}).fill('Adama');
  const suggestion=page.locator('#capacity-truck-city-results .place-result').first();
  await expect(suggestion).toBeVisible();await suggestion.click();
  const cityRef=await page.locator('input[name="truckCityPlaceRef"]').inputValue();
  expect(cityRef).toBeTruthy();
  await page.getByRole('group',{name:'Vehicle location'}).getByLabel('Distance from city',{exact:true}).selectOption('25');
  await page.locator('.capacity-truck-location-filter').scrollIntoViewIfNeeded();
  await page.screenshot({path:path.join(captures,`${info.project.name}-city-filter.png`),scale:'css'});
  await page.getByRole('button',{name:'Show vehicles'}).click();
  await expect(page).toHaveURL(/truckCityPlaceRef=/);
  const url=new URL(page.url());expect(url.searchParams.get('truckLocationRadiusKm')).toBe('25');
  expect(url.searchParams.has('nearLat')).toBe(false);
  expect(await page.evaluate(()=>(window as any).__geoCalls)).toBe(0);
  const places=await (await page.request.get('/api/places?q=Adama')).json();
  const city=places.results.find((p:any)=>p.id===cityRef);expect(city).toBeTruthy();
  let cursor='';const ids=new Set();let pages=0;
  do{
    const params=new URLSearchParams({truckCityPlaceRef:cityRef,truckLocationRadiusKm:'25',exampleLocations:'1',routeScope:'CURRENT',cursor});
    const response=await page.request.get(`/api/public/capacity?${params}`);expect(response.ok()).toBe(true);
    const data=await response.json();expect(data.filterError).toBeFalsy();
    for(const truck of data.items){
      expect(ids.has(truck.id)).toBe(false);ids.add(truck.id);
      expect(Number.isFinite(truck.location_lat)&&Number.isFinite(truck.location_lng)).toBe(true);
      expect(distanceKm(city,{lat:truck.location_lat,lng:truck.location_lng})).toBeLessThanOrEqual(25+Number(truck.location_precision_km||20)+1.5);
    }
    cursor=data.nextCursor||'';pages++;expect(pages).toBeLessThan(25);
  }while(cursor);
  expect(ids.size).toBeGreaterThan(0);
  const invalid=await (await page.request.get('/api/public/capacity?truckCityPlaceRef=missing-city')).json();
  expect(invalid.items).toEqual([]);expect(invalid.filterError).toContain('Choose a suggested place');
  expect((await page.request.get(`/api/shared-capacity?truckCityPlaceRef=${encodeURIComponent(cityRef)}`)).status()).toBe(410);
  await openCapacityFilterDialog(page,'location');
  await expect(page.getByLabel('In or near a city',{exact:true})).not.toHaveValue('');
  await expect(page.getByRole('group',{name:'Vehicle location'}).getByLabel('Distance from city',{exact:true})).toHaveValue('25');
});

test('blue location feedback stays by controls and the small map key opens within the screen',async({page,context}: {page:any;context:any},info:any)=>{
  test.setTimeout(60000);mkdirSync(captures,{recursive:true});
  // This checks control geometry and colors, not external tile availability.
  // Keep real Leaflet tile loading, using a clearly synthetic image response.
  await page.route('https://tile.openstreetmap.org/**',async(route:any)=>route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#eef3f1"/><path d="M0 128H256M128 0V256" stroke="#d7e1dc"/></svg>'}));
  await context.grantPermissions(['geolocation']);await context.setGeolocation({latitude:9.03,longitude:38.74});
  await page.goto('/?view=private');await closeCapacityFilters(page);
  await page.getByRole('button',{name:'Use my location',exact:true}).click();
  const status=page.getByTestId('visitor-location-state');await expect(status).toContainText('Location updated');
  await expect(page.locator('.capacity-visitor-location').getByTestId('visitor-location-state')).toBeVisible();
  await expect(page.locator('.public-map-shell').getByTestId('visitor-location-state')).toHaveCount(0);
  await expect(page.locator('.public-viewer-location-marker')).toHaveAttribute('fill','#1a73e8');
  await closeCapacityFilters(page);
  const key=page.locator('.public-map-legend');await expect(key).not.toHaveAttribute('open','');
  const summary=key.locator('summary');
  await expect(summary.locator('.app-disclosure-label')).toHaveText('Map key');
  await expect(summary.locator('.app-disclosure-chevron')).toBeVisible();
  const closed=await summary.boundingBox();expect(closed.height).toBeGreaterThanOrEqual(44);
  // Compact means the visible label and styled chevron fit their content, not
  // the old text-only control's arbitrary 100px width.
  const fittedWidth=await summary.evaluate((element:HTMLElement)=>{
    const style=getComputedStyle(element),number=(value:string)=>Number.parseFloat(value)||0;
    return Array.from(element.children).reduce((width,child)=>width+child.getBoundingClientRect().width,0)
      +number(style.columnGap)+number(style.paddingLeft)+number(style.paddingRight)
      +number(style.borderLeftWidth)+number(style.borderRightWidth);
  });
  expect(Math.abs(closed.width-fittedWidth),'Map key fits just its label, chevron and styled spacing').toBeLessThanOrEqual(1);
  const canvas=await page.locator('.public-capacity-map .leaflet-container').boundingBox(),viewport=page.viewportSize();
  expect(closed.x).toBeGreaterThanOrEqual(Math.max(0,canvas.x));
  expect(closed.x+closed.width).toBeLessThanOrEqual(Math.min(viewport.width,canvas.x+canvas.width));
  expect(closed.y).toBeGreaterThanOrEqual(Math.max(0,canvas.y));
  expect(closed.y+closed.height).toBeLessThanOrEqual(Math.min(viewport.height,canvas.y+canvas.height));
  if(info.project.name.includes('mobile')){
    // Allow the full readable content on a 320px canvas; on the CI phone this
    // complete control still uses no more than a third of the actual map.
    expect(closed.width).toBeLessThanOrEqual(Math.max(canvas.width/3,fittedWidth));
  }
  await summary.click();await expect(key.locator('.public-map-legend-items')).toBeVisible();
  const box=await key.locator('.public-map-legend-items').boundingBox();const size=page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(size.width);expect(box.height).toBeLessThan(200);
  const locationColor=await key.locator('.privacy').evaluate((el:HTMLElement)=>getComputedStyle(el,'::before').borderColor);
  expect(locationColor).toContain('47, 112, 218');
  const preferred=key.locator('.capacity-route-key').filter({hasText:/^Preferred route$/}).locator('svg path');
  await expect(preferred).toHaveAttribute('stroke','#526276');
  await expect(preferred).toHaveAttribute('stroke-dasharray',/\d+.* \d+/);
  await expect.poll(()=>page.locator('.leaflet-tile').evaluateAll((tiles:HTMLImageElement[])=>tiles.length>0&&tiles.every(tile=>tile.complete&&tile.naturalWidth>0)),{timeout:20000}).toBe(true);
  await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0,{timeout:30000});
  await page.screenshot({path:path.join(captures,`${info.project.name}-map-key.png`),scale:'css'});
  await summary.click();await expect(key.locator('.public-map-legend-items')).toBeHidden();
});

test('capacity detail scroll leaves camera still and map zoom resumes after dismissal',async({page}:{page:any},info:any)=>{
 test.setTimeout(90000);mkdirSync(captures,{recursive:true});
 const browserErrors:string[]=[];
 page.on('pageerror',(error:Error)=>browserErrors.push(error.message.slice(0,1200)));
 page.on('console',(entry:{type:()=>string;text:()=>string})=>{
  if(entry.type()==='error'&&/hydrat|does not match|cannot (be a|contain)/i.test(entry.text()))browserErrors.push(entry.text().slice(0,1200));
 });
 const data=await(await page.request.get('/api/public/capacity?exampleLocations=1&routeScope=CURRENT')).json();
 const truck=data.items.find((t:any)=>t.current_signal_geometry_visible!==false&&!t.location_is_last_reported&&t.location_lat!=null&&t.location_lng!=null);expect(truck).toBeTruthy();
 await page.goto(`/?truck=${encodeURIComponent(truck.id)}`);
 const circle=page.locator('.map-location-privacy-circle'),radius=page.locator('.map-location-radius'),panel=page.locator('.capacity-info-card');
 const location=page.getByRole('button',{name:'Current Location',exact:true});
 await expect(location.or(page.getByTestId('dispatch-signal-chooser'))).toBeVisible();
 const map=page.locator('.leaflet-proxy'),zoom=()=>map.evaluate((el:HTMLElement)=>el.style.transform);
 const changeZoom=async(direction:'in'|'out',phase:'RADIUS_CLOSE_IN'|'AFTER_DISMISSAL_IN'|'RADIUS_WIDE_OUT',attempt=0)=>test.step(`map zoom: ${phase} attempt=${attempt}`,async()=>{
  const control=page.locator(`.leaflet-control-zoom-${direction}`);
  await test.step('map zoom: READY',async()=>{
   await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0);
   await expect(control).toHaveAttribute('aria-disabled','false');
  });
  const before=await zoom();
  await test.step('map zoom: CLICK',async()=>{await control.click();});
  await test.step('map zoom: CHANGED',async()=>{await expect.poll(zoom).not.toBe(before);});
  await test.step('map zoom: SETTLED',async()=>{await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0);});
 });
 // The initial camera frames every future trip as well as the current vehicle.
 // Keep the tested point in view as a person would, before zooming at map centre.
 const pin=page.locator('.capacity-truck-map-marker.selected');
 await expect(pin).toBeVisible();
 await expect(radius).toBeInViewport();
 await expect(circle).toBeInViewport();
 const diameter=()=>radius.evaluate((path:SVGPathElement)=>path.getBoundingClientRect().width);
 const pan=await pin.evaluate((element:HTMLElement)=>{
  const map=element.closest('.leaflet-container')!.getBoundingClientRect(),pin=element.getBoundingClientRect(),style=getComputedStyle(element);
  return {x:map.left+map.width*.5,y:map.top+map.height*.5,dx:map.left+map.width/2-pin.left+parseFloat(style.marginLeft),dy:map.top+map.height/2-pin.top+parseFloat(style.marginTop)};
 });
 await page.mouse.move(pan.x,pan.y);await page.mouse.down();await page.mouse.move(pan.x+pan.dx,pan.y+pan.dy,{steps:12});await page.waitForTimeout(180);await page.mouse.up();
 for(let attempt=0;attempt<8&&await diameter()<18;attempt++)await changeZoom('in','RADIUS_CLOSE_IN',attempt);
 expect(await diameter()).toBeGreaterThanOrEqual(18);
 await expect(radius).toHaveAttribute('stroke-width','2');
 await expect(radius).toHaveAttribute('fill-opacity','0.09');
 await expect(radius).not.toHaveClass(/leaflet-interactive/);
 await expectGeographicCallout(page.locator('.capacity-truck-map-marker.selected'),radius);
 await page.screenshot({path:info.outputPath('radius-close.png'),scale:'css'});
 await openDispatchSignals(page);await location.focus();
 await page.keyboard.press('Enter');await expect(panel).toHaveAccessibleName('Current Location');
 await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0,{timeout:30000});
 const before=await zoom();const box=await panel.boundingBox();await page.mouse.move(box.x+30,box.y+55);await page.mouse.wheel(0,180);await page.waitForTimeout(400);expect(await zoom()).toBe(before);
 await panel.getByRole('button',{name:'Close map signal details'}).click();await expect(panel).toHaveCount(0);await expect(location.or(page.getByTestId('dispatch-signal-chooser'))).toBeFocused();
 // The proxy changes at zoom animation start; await completion before another action.
 await changeZoom('in','AFTER_DISMISSAL_IN');await expect.poll(zoom).not.toBe(before);
 await openDispatchSignals(page);await location.click();await expect(panel).toHaveClass(/location/);
 await page.screenshot({path:path.join(captures,`${info.project.name}-signal-detail.png`),scale:'css'});
 await panel.getByRole('button',{name:'Close map signal details'}).click();
 for(let attempt=0;attempt<12&&await diameter()>=18;attempt++)await changeZoom('out','RADIUS_WIDE_OUT',attempt);
 // A long route can leave the reported area smaller than the old 18px cutoff.
 await expect(radius).toBeInViewport();
 await expect(circle).toBeInViewport();
 expect(await diameter()).toBeLessThan(18);
 await expectGeographicCallout(pin,radius);
 await expect(location.or(page.getByTestId('dispatch-signal-chooser'))).toBeVisible();
 await page.screenshot({path:info.outputPath('radius-wide.png'),scale:'css'});
 await openDispatchSignals(page);await location.click();
 await expect(panel).toContainText(`Within ${Number(truck.location_precision_km)||20} km`);
 await expect(panel).toContainText('Approximate, not live');
 await expect.poll(diameter).toBeGreaterThanOrEqual(18);
 await panel.getByRole('button',{name:'Close map signal details'}).click();
 await expect.poll(diameter).toBeLessThan(18);
 await expect(radius).toBeInViewport();
 await expect(page.locator('.map-location-radius ~ .map-interactive-signal'),'restored routes must not paint over the small radius').toHaveCount(0);
 expect(browserErrors).toEqual([]);
});
