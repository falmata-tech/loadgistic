import {test,expect} from './browser-test';
import {capacityDetails,closeCapacityFilters} from './capacity-drawer-helper';
import {randomUUID} from 'node:crypto';
import {initialCapacityCamera} from '../../src/lib/map-initial-camera.js';

// Renderer stress fixture only: the local server supplies the selected truck;
// its viewport response gets coincident geometry. No stored geography is changed.
test('coincident Planned routes and Preferred coverage remain separately tappable through zoom',async({page}:{page:any},info:any)=>{
  test.setTimeout(90000);
  const initial=await page.request.get('/api/public/capacity?exampleLocations=1&routeScope=CURRENT');
  expect(initial.status(),'PUBLIC_CAPACITY_INITIAL_HTTP_STATUS').toBe(200);
  expect(initial.headers()['content-type']||'','PUBLIC_CAPACITY_INITIAL_CONTENT_TYPE').toContain('application/json');
  const data=await initial.json();
  expect(Array.isArray(data?.items),'PUBLIC_CAPACITY_INITIAL_ITEMS_ARRAY').toBe(true);
  const located=data.items.filter((item:{location_lat:number|null;location_lng:number|null})=>item.location_lat!=null&&item.location_lng!=null);
  expect(located.length,`PUBLIC_CAPACITY_LOCATED_ITEMS of ${data.items.length}`).toBeGreaterThan(0);
  // Start with the signal that actually centers the public map. A first-ranked
  // vehicle may be under the map's Search or Filter overlay at phone widths.
  const {latitude:lat,longitude:lng}=initialCapacityCamera(located.map((item:{location_lat:number;location_lng:number})=>({latitude:item.location_lat,longitude:item.location_lng})));
  const original=located.find((item:{location_lat:number;location_lng:number})=>Number(item.location_lat)===lat&&Number(item.location_lng)===lng);
  expect(original,'the initial camera centers a located public example').toBeTruthy();
  const points=Array.from({length:5},(_,i)=>({lat:lat+Math.sin(i*Math.PI*2/5)*.17,lng:lng+Math.cos(i*Math.PI*2/5)*.17,label:`Test boundary ${i+1}`,place_ref:`test-${i}`}));
  const rendererId=randomUUID();let routeMode=false;
  await page.route('**/api/public/capacity?**',(route:any)=>{
    const loop=[...points,points[0]],reverseLoop=[...loop].reverse();
    const truck={...original,id:rendererId,vehicle_id:rendererId,provider_name:'Synthetic overlap renderer',status:'EMPTY',current_signal_geometry_visible:true,location_precision_km:20,work_radius_km:20,
      planned_legs:[],matched_routes:[],
      availability_geometry:'ROUTE',current_route_points:loop,
      recurring_corridors:[{id:'overlap-renderer-fixture',geometry:routeMode?'ROUTE':'RADIUS',area_boundary:[...points].reverse(),route_points:reverseLoop,area_center_label:'Synthetic overlap test'}]};
    return route.fulfill({json:{items:[truck],hasMore:false,nextCursor:null}});
  });
  for(const mode of ['area','closed-route']){
    routeMode=mode==='closed-route';
    // A distinct renderer identity cannot reuse the initial Leaflet marker's
    // accessible marker name. Verify the viewport fixture before selecting its marker.
    const loaded=page.waitForResponse((response:any)=>new URL(response.url()).pathname==='/api/public/capacity'&&response.request().method()==='GET');
    await page.goto('/?view=private',{waitUntil:'domcontentloaded'});
    const response=await loaded;expect(response.ok()).toBe(true);
    expect(await response.json()).toMatchObject({items:[{id:rendererId,provider_name:'Synthetic overlap renderer',availability_geometry:'ROUTE'}],hasMore:false,nextCursor:null});
    await closeCapacityFilters(page);
    await page.locator('.capacity-truck-map-marker[aria-label*="Synthetic overlap renderer"]').click();
    await closeCapacityFilters(page);
    await expect(page.locator('.map-regular-corridor')).toHaveAttribute('aria-label',/Test boundary/);
    await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0,{timeout:20000});
    const current='.map-current-route';
    await expect(page.locator(current)).toBeVisible();
    // The approximate location outline is intentionally hidden when it would
    // be too small to distinguish from the vehicle marker.
    const locationOutline=page.locator('.map-location-privacy-circle');
    for(let step=0;step<4&&await locationOutline.count()===0;step++){
      await page.locator('.leaflet-control-zoom-in').click();
      await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0);
    }
    await expect(locationOutline).toBeAttached();
    for(let zoom=0;zoom<2;zoom++){
      if(zoom){
        // Search keeps its complete result set; zoom must change geometry, not refetch it.
        const before=await page.locator(current).getAttribute('d');
        await page.locator('.leaflet-control-zoom-in').click();
        await expect(page.locator(current)).not.toHaveAttribute('d',before!);
        await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0);
      }
      if(info.project.name.includes('mobile')){
        // Collapse details and pan the boundary into the open map on a phone.
        const map=await page.locator('.public-capacity-map .leaflet-container').boundingBox(),line=await page.locator(current).boundingBox();
        const start={x:map.x+map.width*.5,y:map.y+map.height*.5};
        const dx=map.x+map.width*.35-line.x,dy=map.y+map.height*.55-line.y-line.height/2;
        const pane=page.locator('.leaflet-map-pane'),before=await pane.getAttribute('style');
        const touch=await page.context().newCDPSession(page);
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
        for(let i=1;i<=8;i++){
          await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x+dx*i/8,y:start.y+dy*i/8}]});
          await page.evaluate(()=>new Promise(requestAnimationFrame));
        }
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.detach();
        await expect(pane).not.toHaveAttribute('style',before!);await expect(page.locator('.leaflet-pan-anim')).toHaveCount(0);
      }
      for(const [selector,label] of [[current,'Current route'],['.map-regular-corridor',mode==='area'?'Preferred area':'Preferred route'],['.map-location-privacy-circle','Current Location']]){
        const signal=page.locator(selector);
        await expect.poll(()=>signal.evaluate(async(element:SVGPathElement)=>{
          const signature=()=>{const m=element.getScreenCTM();return JSON.stringify([element.getAttribute('d'),m?.a,m?.d,m?.e,m?.f]);};
          const before=signature();
          await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
          return before===signature()&&!document.querySelector('.leaflet-zoom-anim');
        })).toBe(true);
        // Choose an actual exposed stroke point, not a bounding-box center or
        // forced click; card/controls must not obscure the candidate.
        const point=await signal.evaluate((element:SVGPathElement)=>{
          const path=element as SVGPathElement,length=path.getTotalLength(),matrix=path.getScreenCTM()!;
          const map=document.querySelector('.public-capacity-map .leaflet-container')!.getBoundingClientRect();
          for(let i=0;i<300;i++){
            const raw=path.getPointAtLength(length*i/300).matrixTransform(matrix);
            const p={x:Math.round(raw.x),y:Math.round(raw.y)};
            if(p.x<map.left+15||p.x>map.right-15||p.y<map.top+15||p.y>map.bottom-15)continue;
            if(document.elementFromPoint(p.x,p.y)===element)return{x:p.x,y:p.y};
          }
          return null;
        });
        expect(point,`${mode}: ${label} needs an exposed touch point`).toBeTruthy();
        // Use the measured viewport point directly: locator-relative SVG clicks
        // may scroll a clipped path and invalidate its screen-space coordinates.
        if(info.project.name.includes('mobile'))await page.touchscreen.tap(point!.x,point!.y);
        else await page.mouse.click(point!.x,point!.y);
        const panel=capacityDetails(page);
        await expect(panel.getByRole('heading',{level:3}),`${mode} zoom ${zoom}: ${label}`).toContainText(new RegExp(label,'i'));
        await panel.getByRole('button',{name:'Close map signal details'}).click();
        await signal.focus();await page.keyboard.press('Enter');await expect(panel).toBeVisible();
        await panel.getByRole('button',{name:'Close map signal details'}).click();
      }
      await page.mouse.move(0,0);
      await page.screenshot({path:info.outputPath(`${mode}-zoom-${zoom}.png`),scale:'css'});
    }
  }
});
