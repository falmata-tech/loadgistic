import {closeCapacityFilters,capacityDetails,capacityIdentity,expectCapacityDetailLayout,openDispatchSignals} from './capacity-drawer-helper';
import {test,expect} from './browser-test';
import {mkdirSync} from 'node:fs';
import path from 'node:path';

async function selectVisibleVehicle(page:any){
  // Explore the ordinary map so viewport changes continue to load capacity.
  // A fixed truck deep link intentionally suppresses those refresh requests.
  for(let attempt=0;attempt<7;attempt++){
    await expect(page.locator('.capacity-truck-map-marker,.capacity-map-cluster').first()).toBeVisible({timeout:15000});
    const markers=page.locator('.capacity-truck-map-marker');
    const index=await markers.evaluateAll((elements:Element[])=>elements.findIndex(element=>{
      const rect=element.getBoundingClientRect(),map=document.querySelector('.public-map-canvas')!.getBoundingClientRect();
      const x=rect.left+rect.width/2,y=rect.top+rect.height/2,hit=document.elementFromPoint(x,y);
      return x>=map.left&&x<=map.right&&y>=map.top&&y<=map.bottom&&(hit===element||Boolean(hit&&element.contains(hit)));
    }));
    if(index>=0){await markers.nth(index).click();return;}
    const openList=page.locator('.capacity-cluster-open-list:visible');
    if(await openList.count())await openList.click();
    const picker=page.locator('.capacity-cluster-options button:visible');
    if(await picker.count()){await picker.first().click();return;}
    const clusters=page.locator('.capacity-map-cluster');
    const reachable=await clusters.evaluateAll((elements:Element[])=>elements.findIndex(element=>{
      const rect=element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2));
    }));
    expect(reachable).toBeGreaterThanOrEqual(0);
    await clusters.nth(reachable).click();
  }
  throw Error('VISIBLE_CAPACITY_VEHICLE_REQUIRED');
}

async function assertReadableFeedback(page:any,withFeedback=false){
  await expect(page.locator('.public-feed-overlay')).toHaveCount(withFeedback?1:0);
  if(withFeedback)await page.locator('.public-feed-overlay').scrollIntoViewIfNeeded();
  await expect.poll(()=>page.evaluate(()=>{
    const modal=document.querySelector('.capacity-info-card');
    const scroll=document.querySelector('.public-map-canvas')!.getBoundingClientRect();
    const feedback=document.querySelector('.public-feed-overlay')?.getBoundingClientRect();
    const reachable=(element:Element)=>{const r=element.getBoundingClientRect();return element.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));};
    return {
      feedbackReadable:!feedback||(feedback.left>=scroll.left&&feedback.right<=scroll.right&&feedback.top>=scroll.top-1&&feedback.bottom<=scroll.bottom+1),
      retryReachable:[...document.querySelectorAll('.public-feed-overlay button')].every(reachable),
      closeReachable:!modal||reachable(document.querySelector('.capacity-info-card>header button')!),
      zoomInteractionCorrect:[...document.querySelectorAll('.leaflet-control-zoom a')].every(element=>reachable(element)===!modal?.matches(':modal')),
      noOverflow:document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight,
    };
  })).toEqual({feedbackReadable:true,retryReachable:true,closeReachable:true,zoomInteractionCorrect:true,noOverflow:true});
  const panel=capacityDetails(page);
  if(await panel.count())await expectCapacityDetailLayout(panel);
}

test('selected truck feedback stays readable through location denial and refresh recovery',async({page}: {page:any},info:any)=>{
  test.setTimeout(120_000);
  page.setDefaultTimeout(20_000);
  await page.addInitScript(()=>Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
    getCurrentPosition:(_success:unknown,failure:(error:object)=>void)=>failure({code:1,PERMISSION_DENIED:1,TIMEOUT:3,POSITION_UNAVAILABLE:2}),
  }}));
  await page.goto('/?view=private',{waitUntil:'domcontentloaded'});
  await closeCapacityFilters(page);await page.getByRole('button',{name:'Use my location',exact:true}).click();
  await expect(page.getByTestId('visitor-location-state')).toContainText('Location permission is blocked');
  await selectVisibleVehicle(page);await expect(capacityIdentity(page)).toBeVisible({timeout:30000});
  await expect(page.getByTestId('visitor-location-state')).toHaveCount(0);
  const selectedTitle=await page.locator('.capacity-truck-map-marker.selected').getAttribute('aria-label');expect(selectedTitle).toBeTruthy();
  const captures=info.outputPath('map-feedback');
  mkdirSync(captures,{recursive:true});
  const widths=info.project.name.includes('mobile')?[[760,900],[390,844],[320,640]]:[[761,900],[1024,768],[1280,720]];
  const firstDetail=page.getByRole('group',{name:'Map details',exact:true}).getByRole('button').first();
  for(const [width,height] of widths){
    await page.setViewportSize({width,height});
    if(!await page.locator('.capacity-info-card').count()){await openDispatchSignals(page);await firstDetail.click();}
    await expect(capacityDetails(page)).toBeVisible();
    await page.mouse.move(0,0);
    await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0,{timeout:15000});
    await assertReadableFeedback(page);
    await page.screenshot({path:path.join(captures,`selected-${width}.png`),scale:'css'});
  }
  await page.getByRole('button',{name:'Close map signal details'}).click();
  await expect(capacityDetails(page)).toHaveCount(0);
  await assertReadableFeedback(page);
  if(info.project.name==='mobile-chromium'){
    const zoomOut=await page.locator('.leaflet-control-zoom-out').boundingBox();
    expect(zoomOut?.width).toBeGreaterThanOrEqual(44);
    expect(zoomOut?.height).toBeGreaterThanOrEqual(44);
  }
  // Hold a real viewport request, then fail it. The selected record must survive
  // both states, and retry must return to the actual local capacity adapter.
  let release:(()=>void)|undefined;
  await page.route('**/api/public/capacity?**',async(route:any)=>{
    await new Promise<void>(resolve=>{release=resolve;});
    await route.fulfill({status:503,contentType:'application/json',body:'{"error":"Synthetic capacity outage"}'});
  },{times:1});
  try{
    await page.locator('.leaflet-control-zoom-out').click();
    await page.mouse.move(0,0);
    await expect(page.getByTestId('capacity-feed-state')).toContainText('Loading vehicles');
    await assertReadableFeedback(page,true);
    await expect.poll(()=>Boolean(release)).toBe(true);
    release!();
    await expect(page.getByTestId('capacity-feed-state')).toContainText('Capacity could not be loaded');
    await expect(page.locator('.capacity-truck-map-marker.selected')).toHaveAttribute('aria-label',selectedTitle!);
    await assertReadableFeedback(page,true);
    const retry=page.getByRole('button',{name:'Try again',exact:true});
    await expect(retry).toBeVisible();
    const box=await retry.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({path:path.join(captures,`${info.project.name}-refresh-error.png`),scale:'css'});
    await page.unroute('**/api/public/capacity?**');
    await retry.click();
    await page.mouse.move(0,0);
    await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0,{timeout:15000});
    await expect(page.getByTestId('visitor-location-state')).toHaveCount(0);
    await expect(page.locator('.capacity-truck-map-marker.selected')).toHaveAttribute('aria-label',selectedTitle!);
    await assertReadableFeedback(page);

    await openDispatchSignals(page);await firstDetail.click();
    await page.getByRole('button',{name:'Close map signal details'}).click();
    await expect(capacityDetails(page)).toHaveCount(0);
    await closeCapacityFilters(page);
    await page.getByRole('button',{name:'Back to map',exact:true}).click();
    await expect(page.locator('.capacity-truck-map-marker.selected')).toHaveCount(0);
    await expect(page.getByTestId('visitor-location-state')).toContainText('Location permission is blocked');
    // Leaving vehicle inspection restores the retained viewer-location feedback.
    await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0,{timeout:15000});
    await expect(page.locator('.public-feed-overlay')).toHaveCount(0);
  }finally{
    release?.();
    await page.unroute('**/api/public/capacity?**');
  }
});

test('an open Map key leaves the map clear during a viewport refresh',async({page},info)=>{
  test.setTimeout(90000);
  await page.goto('/?view=private');
  const legend=page.locator('.public-map-legend');
  await expect(legend).toBeVisible();
  await expect(page.locator('.public-feed-overlay.loading')).toHaveCount(0,{timeout:30000});
  let resume!:()=>void;
  const blocked=new Promise<void>(resolve=>{resume=resolve;});
  const routePattern='**/api/public/capacity?**';
  await page.route(routePattern,async route=>{
    const response=await route.fetch();
    await blocked;
    await route.fulfill({response});
  });
  try{
    await legend.locator('summary').click();
    await expect(legend.locator('.public-map-legend-items')).toBeVisible();
    await page.locator('.leaflet-control-zoom-in').click();
    const feedback=page.locator('.public-feed-overlay.loading');
    await expect(feedback).toBeVisible({timeout:15000});
    await expect(feedback).toHaveCSS('backdrop-filter','none');
    const frame=await page.locator('.public-map-shell').boundingBox();
    const progress=await feedback.boundingBox();
    expect(frame&&progress).toBeTruthy();
    expect(progress!.height).toBeLessThanOrEqual(4);
    expect(Math.abs(progress!.y-frame!.y)).toBeLessThanOrEqual(2);
    await expect(legend.locator('.public-map-legend-items')).toBeVisible();
    await page.screenshot({path:info.outputPath('clear-map-with-open-key.png'),scale:'css'});
    resume();
    await expect(feedback).toHaveCount(0,{timeout:30000});
  }finally{
    resume();
    await page.unroute(routePattern);
  }
});


test('visitor location returns after vehicle inspection without another location request',async({page},info)=>{
 test.setTimeout(90000);
 await page.addInitScript(()=>{const granted=location.hash==='#viewer-geo-granted';(window as any).__viewerGeoCalls=0;Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(success:any,failure:any){(window as any).__viewerGeoCalls++;if(granted)success({coords:{latitude:9.03,longitude:38.74,accuracy:10}});else failure({code:1,PERMISSION_DENIED:1});}}});});
 for(const outcome of ['granted','denied']){
  // A hash-only goto is same-document navigation and does not rerun init scripts.
  await page.goto('about:blank');await page.goto('/?view=private#viewer-geo-'+outcome);await closeCapacityFilters(page);
  expect(await page.evaluate(()=>(window as any).__viewerGeoCalls)).toBe(0);
  await page.getByRole('button',{name:'Use my location',exact:true}).click();
  const expected=outcome==='granted'?'Location updated':'Location permission is blocked';
  await expect(page.getByTestId('visitor-location-state')).toContainText(expected);
  await selectVisibleVehicle(page);await expect(capacityIdentity(page)).toBeVisible();
  await expect(page.locator('.capacity-visitor-location')).toHaveCount(0);
  const exit=page.getByRole('button',{name:'Back to map',exact:true});await exit.click({timeout:15000});
  await expect(page.locator('.capacity-truck-map-marker.selected')).toHaveCount(0);
  await expect(page.getByTestId('visitor-location-state')).toContainText(expected);
  await expect(page.getByRole('button',{name:outcome==='granted'?'Refresh my location':'Retry location permission',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>(window as any).__viewerGeoCalls)).toBe(1);
  await page.screenshot({path:info.outputPath(`viewer-location-${outcome}-restored.png`),scale:'css'});
 }
});
