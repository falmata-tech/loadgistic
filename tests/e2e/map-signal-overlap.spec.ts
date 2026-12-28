import {test,expect} from './browser-test';
import {capacityDetails,closeCapacityFilters} from './capacity-drawer-helper';
import {randomUUID} from 'node:crypto';
import {initialCapacityCamera} from '../../src/lib/map-initial-camera.js';
import type {Locator,Page} from 'playwright-core';

type Point={x:number;y:number};

async function dragMap(page:Page,from:Point,to:Point,mobile:boolean){
  const pane=page.locator('.leaflet-map-pane'),before=await pane.getAttribute('style');
  // Release after the pointer stops so Leaflet does not add kinetic scrolling.
  const hold=()=>page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,75)));
  if(mobile){
    const touch=await page.context().newCDPSession(page);
    try{
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
      for(let step=1;step<=8;step++){
        await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*step/8,y:from.y+(to.y-from.y)*step/8}]});
        await page.evaluate(()=>new Promise(requestAnimationFrame));
      }
      await hold();await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }finally{await touch.detach();}
  }else{
    await page.mouse.move(from.x,from.y);
    await page.mouse.down();
    try{await page.mouse.move(to.x,to.y,{steps:8});await hold();}
    finally{await page.mouse.up();}
  }
  await expect(pane).not.toHaveAttribute('style',before!);
  await expect(page.locator('.leaflet-pan-anim')).toHaveCount(0);
}

async function stableSignal(signal:Locator){
  await expect.poll(()=>signal.evaluate(async(path:SVGPathElement)=>{
    const signature=()=>{const m=path.getScreenCTM();return JSON.stringify([path.getAttribute('d'),m?.a,m?.d,m?.e,m?.f]);};
    const before=signature();
    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    return before===signature()&&!document.querySelector('.leaflet-zoom-anim,.leaflet-pan-anim');
  })).toBe(true);
}

async function exposedPoint(signal:Locator){
  return signal.evaluate((path:SVGPathElement)=>{
    const length=path.getTotalLength(),matrix=path.getScreenCTM()!;
    const map=path.closest('.leaflet-container')!.getBoundingClientRect();
    for(let i=0;i<300;i++){
      const raw=path.getPointAtLength(length*i/300).matrixTransform(matrix);
      const point={x:Math.round(raw.x),y:Math.round(raw.y)};
      if(point.x<map.left+15||point.x>map.right-15||point.y<map.top+15||point.y>map.bottom-15)continue;
      if(document.elementFromPoint(point.x,point.y)===path)return point;
    }
    return null;
  });
}

async function revealLocationStroke(page:Page,signal:Locator,mobile:boolean){
  const pan=await signal.evaluate((path:SVGPathElement)=>{
    const container=path.closest('.leaflet-container')!,map=container.getBoundingClientRect();
    const left=Math.max(15,map.left+15),right=Math.min(innerWidth-15,map.right-15);
    const top=Math.max(15,map.top+15),bottom=Math.min(innerHeight-15,map.bottom-15);
    const open:Point[]=[];
    for(const xPart of [.2,.4,.6,.8])for(const yPart of [.2,.4,.6,.8]){
      const x=Math.round(left+(right-left)*xPart),y=Math.round(top+(bottom-top)*yPart),target=document.elementFromPoint(x,y);
      if(target&&container.contains(target)&&!target.closest('.leaflet-interactive,.leaflet-control,.leaflet-tooltip,.leaflet-popup'))open.push({x,y});
    }
    const length=path.getTotalLength(),matrix=path.getScreenCTM()!;
    let best:{from:Point;to:Point;distance:number}|null=null;
    for(let i=0;i<300;i++){
      const edge=path.getPointAtLength(length*i/300).matrixTransform(matrix);
      for(const point of open){
        const dx=point.x-edge.x,dy=point.y-edge.y,distance=Math.hypot(dx,dy);
        if(distance<28||best&&distance>=best.distance)continue;
        const from=open.find(start=>start.x+dx>=left&&start.x+dx<=right&&start.y+dy>=top&&start.y+dy<=bottom);
        if(from)best={from,to:{x:from.x+dx,y:from.y+dy},distance};
      }
    }
    return best;
  });
  expect(pan,'The map must be draggable toward the clipped location boundary').toBeTruthy();
  await dragMap(page,pan!.from,pan!.to,mobile);
  await stableSignal(signal);
  return exposedPoint(signal);
}

// Renderer stress fixture only: the local server supplies the selected truck;
// its viewport response gets coincident geometry. No stored geography is changed.
test('coincident routes and preferred coverage remain separately tappable through zoom',async({page}:{page:any},info:any)=>{
  test.setTimeout(90000);
  const mobile=info.project.name.includes('mobile');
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
      location_is_last_reported:false,planned_legs:[],matched_routes:[],
      availability_geometry:'ROUTE',current_route_points:loop,
      recurring_corridors:[{id:'overlap-renderer-fixture',geometry:routeMode?'ROUTE':'RADIUS',area_boundary:[...points].reverse(),route_points:reverseLoop,area_center_label:'Synthetic overlap test'}]};
    return route.fulfill({json:{items:[truck],hasMore:false,nextCursor:null}});
  });
  for(const mode of ['area','closed-route']){
    // Stop the previous map's polling before switching fixtures. A late
    // response from its document can otherwise win the next navigation's wait.
    if(mode==='closed-route')await page.goto('about:blank');
    routeMode=mode==='closed-route';
    // A distinct renderer identity cannot reuse the initial Leaflet marker's
    // accessible marker name. Verify the viewport fixture before selecting its marker.
    const loaded=page.waitForResponse((response:any)=>new URL(response.url()).pathname==='/api/public/capacity'&&response.request().method()==='GET');
    await page.goto('/?view=private',{waitUntil:'domcontentloaded'});
    const response=await loaded;expect(response.ok()).toBe(true);
    expect(await response.json()).toMatchObject({items:[{
      id:rendererId,provider_name:'Synthetic overlap renderer',availability_geometry:'ROUTE',
      recurring_corridors:[{geometry:routeMode?'ROUTE':'RADIUS'}],
    }],hasMore:false,nextCursor:null});
    await closeCapacityFilters(page);
    await page.locator('.capacity-truck-map-marker[aria-label*="Synthetic overlap renderer"]').click();
    await closeCapacityFilters(page);
    await expect(page.locator('.map-regular-corridor')).toHaveAttribute('aria-label',/Test boundary/);
    await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0,{timeout:20000});
    const current='.map-current-route';
    await expect(page.locator(current)).toBeVisible();
    const locationOutline=page.locator('.map-location-privacy-circle');
    await expect(locationOutline).toBeInViewport();
    await expect(page.locator('.map-location-radius')).toBeInViewport();
    for(let zoom=0;zoom<2;zoom++){
      if(zoom){
        // Search keeps its complete result set; zoom must change geometry, not refetch it.
        const before=await page.locator(current).getAttribute('d');
        await page.locator('.leaflet-control-zoom-in').click();
        await expect(page.locator(current)).not.toHaveAttribute('d',before!);
        await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0);
      }
      if(mobile){
        // Collapse details and pan the boundary into the open map on a phone.
        const map=await page.locator('.public-capacity-map .leaflet-container').boundingBox(),line=await page.locator(current).boundingBox();
        const start={x:map.x+map.width*.5,y:map.y+map.height*.5};
        const dx=map.x+map.width*.35-line.x,dy=map.y+map.height*.55-line.y-line.height/2;
        await dragMap(page,start,{x:start.x+dx,y:start.y+dy},mobile);
      }
      const signals=[[current,'Current route'],['.map-regular-corridor',mode==='area'?'Preferred area':'Preferred route']];
      // The approximate radius can extend beyond the visible map after zooming.
      // Its on-map activation is exercised before that second zoom.
      if(!zoom)signals.push(['.map-location-privacy-circle','Current Location']);
      for(const [selector,label] of signals){
        const signal=page.locator(selector);
        await stableSignal(signal);
        // Choose an actual exposed stroke point, not a bounding-box center or
        // forced click; card/controls must not obscure the candidate.
        let point=await exposedPoint(signal);
        if(!point&&selector==='.map-location-privacy-circle')point=await revealLocationStroke(page,signal,mobile);
        expect(point,`${mode}: ${label} needs an exposed touch point`).toBeTruthy();
        // Use the measured viewport point directly: locator-relative SVG clicks
        // may scroll a clipped path and invalidate its screen-space coordinates.
        if(mobile)await page.touchscreen.tap(point!.x,point!.y);
        else await page.mouse.click(point!.x,point!.y);
        const panel=capacityDetails(page);
        await expect(panel.getByRole('heading',{level:3}),`${mode} zoom ${zoom}: ${label}`).toContainText(new RegExp(label,'i'));
        await expect(page.locator('.map-interactive-signal'), 'Inspection must isolate a single authorized signal').toHaveCount(1);
        await expect(signal).toBeAttached();
        if(selector!=='.map-location-privacy-circle')await expect(page.locator('.capacity-truck-map-marker')).toHaveCount(0);
        await panel.getByRole('button',{name:'Close map signal details'}).click();
        await expect(page.locator('.map-current-route,.map-regular-corridor')).toHaveCount(2);
        await expect(page.locator('.capacity-truck-map-marker.selected')).toBeVisible();
        await signal.focus();await page.keyboard.press('Enter');await expect(panel).toBeVisible();
        await panel.getByRole('button',{name:'Close map signal details'}).click();
        if(selector!=='.map-location-privacy-circle'){
          await stableSignal(signal);
          const near=await signal.evaluate((path:SVGPathElement,touchMargin:number)=>{
            const paths=[...document.querySelectorAll<SVGPathElement>('.map-current-route,.map-regular-corridor,.map-planned-leg,.map-location-privacy-circle')];
            const map=path.closest('.leaflet-container')!;
            const controls='.public-map-legend,.leaflet-control,.leaflet-tooltip,.leaflet-popup,button,summary,a[href],input,select,textarea,[role="button"],[role="link"]';
            const controlRects=[...document.querySelectorAll(controls)].flatMap(control=>control instanceof HTMLElement?[...control.getClientRects()]:[]);
            // A touch can be retargeted to an adjacent HTML control even when
            // elementFromPoint reports the underlying map at its center.
            const nearControl=(x:number,y:number)=>controlRects.some(rect=>x>=rect.left-touchMargin&&x<=rect.right+touchMargin&&y>=rect.top-touchMargin&&y<=rect.bottom+touchMargin);
            const points=(shape:SVGPathElement)=>{
              const matrix=shape.getScreenCTM()!,length=shape.getTotalLength();
              return Array.from({length:180},(_,i)=>shape.getPointAtLength(length*i/179).matrixTransform(matrix));
            };
            const own=points(path),other=paths.filter(shape=>shape!==path).flatMap(points);
            const distance=(x:number,y:number,samples:DOMPoint[])=>Math.min(...samples.map(p=>Math.hypot(x-p.x,y-p.y)));
            for(const p of own){
              for(const offset of [8,12,17])for(const [dx,dy] of [[offset,0],[-offset,0],[0,offset],[0,-offset]]){
                const x=Math.round(p.x+dx),y=Math.round(p.y+dy),target=document.elementFromPoint(x,y);
                if(!target||!map.contains(target)||target.closest('.leaflet-interactive')||nearControl(x,y))continue;
                const nearest=distance(x,y,own);
                if(nearest>=5&&nearest<=18&&distance(x,y,other)>nearest+3)return {x,y};
              }
            }
            return null;
          },mobile?12:0);
          expect(near,`${mode}: ${label} has a larger target beside its visible stroke`).toBeTruthy();
          if(mobile)await page.touchscreen.tap(near!.x,near!.y);
          else await page.mouse.click(near!.x,near!.y);
          await expect(panel.getByRole('heading',{level:3}),`${mode} zoom ${zoom}: near ${label}`).toContainText(new RegExp(label,'i'));
          if(!zoom&&selector==='.map-regular-corridor')await page.screenshot({path:info.outputPath(`${mode}-nearby-tap-details.png`),scale:'css'});
          await panel.getByRole('button',{name:'Close map signal details'}).click();
        }
      }
      await page.mouse.move(0,0);
      await page.screenshot({path:info.outputPath(`${mode}-zoom-${zoom}.png`),scale:'css'});
    }
  }
});
