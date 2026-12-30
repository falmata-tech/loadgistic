import {writeFileSync} from 'node:fs';
import {test,expect} from './browser-test';
import {capacityMapColors} from '../../src/lib/capacity-status-presentation.js';
import {privateCapacityViewer} from './private-capacity-viewer-helper';
import {capacityDetails,closeCapacityFilters} from './capacity-drawer-helper';
import {auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles,auditProvider,checked,localAuditService} from './audit-helpers';
import {createProviderVehicle} from '../../src/lib/fleet.js';
import {addProviderRegularCapacity,publishProviderCapacity} from '../../src/lib/provider-capacity.js';
import {mapInspectionMetrics,mapInspectionStable} from '../../scripts/lib/map-inspection-metrics.mjs';

test('JAC X200 shared Dire Dawa–Shinile leg keeps Capacity and corridor routes separately tappable',async({page}:{page:any},info:any)=>{
  test.setTimeout(120000);
  const service=localAuditService(),actor=await auditProvider(service,'shared-route');let vehicleId='';
  let viewer:Awaited<ReturnType<typeof privateCapacityViewer>>|undefined;
  try{
  const rows=checked(await service.from('place_catalog').select('id,name,latitude,longitude').in('normalized_name',['dire dawa','shinile','melka jebdu','dengego']));
  const place=(name:string)=>{const found=rows.find((row:{name:string})=>row.name===name);expect(found,`local ${name} place fixture`).toBeTruthy();return found;};
  const city=[place('Dire Dawa'),place('Shinile'),place('Melka Jebdu'),place('Dengego')];
  checked(await service.from('company_pages').update({published:true,headline:'Regional freight from Dire Dawa',about:'Independent driver serving Dire Dawa, Shinile, Melka Jebdu and Dengego.'}).eq('provider_profile_id',actor.provider_profile_id));
  vehicleId=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'JAC',model:'X200',plate:`SHARED-${actor.suffix}`,cargoConfiguration:'Mini Box Truck',trailerInterchangeable:false})).id;
  await auditAssignAndPublishSelfDrivenVehicle(service,actor,vehicleId);
  await publishProviderCapacity(actor,{vehicleId,status:'PARTIAL',availablePercent:45,acceptedLoads:'PTL',availabilityGeometry:'ROUTE',locationSource:'DEVICE_OBSCURED',approximateLat:city[0].latitude+.005,approximateLng:city[0].longitude+.005,locationPrecisionKm:3,currentRoutePlaces:city.slice(0,2).map(row=>({placeRef:row.id}))});
  const regularId=await addProviderRegularCapacity(actor,{vehicleId,expectedDriverId:actor.id,geometry:'ROUTE',routePlaces:city.map(row=>({placeRef:row.id})),areaCenterPlaceRef:'',areaBoundaryPlaces:[]});
  // The visitor map has a fixed demo roster. Exercise the real private
  // projection using a reviewed logistics team with an accepted connection.
  const guest=await page.request.get(`/api/public/capacity?provider=shared-route-${actor.suffix}`);
  expect(guest.ok()).toBe(true);
  expect((await guest.json()).items).toEqual([]);
  viewer=await privateCapacityViewer(page,vehicleId);
  const endpoint=`/api/business-workspaces/${viewer.workspaceId}/capacity`;
  const response=await page.request.get(endpoint+'?status=PARTIAL&routeScope=CURRENT');
  expect(response.ok()).toBe(true);
  const data=await response.json();
  const truck=data.items.find((item:{vehicle_id:string})=>item.vehicle_id===vehicleId);
  expect(truck,'disposable current truck has real published geometry').toBeTruthy();expect(truck.current_route_points[1].label).toMatch(/^Shinile,/);expect(truck.recurring_corridors).toHaveLength(1);expect(truck.recurring_corridors[0].id).toBe(regularId);
  const saved=checked(await service.from('profile_routes').select('assigned_vehicle_id,assigned_driver_user_id').eq('id',regularId).single());expect(saved).toEqual({assigned_vehicle_id:vehicleId,assigned_driver_user_id:actor.id});
  const loaded=page.waitForResponse((r:any)=>new URL(r.url()).pathname===endpoint);
  await page.goto(`/?view=private&status=PARTIAL&truck=${encodeURIComponent(truck.id)}`);await loaded;
  await closeCapacityFilters(page);
  await expect(page.locator('.map-current-route')).toHaveAttribute('stroke',capacityMapColors.current);
  await expect(page.locator('.map-regular-corridor')).toHaveAttribute('stroke',capacityMapColors.selectedPreferred);
  // Selection now fits the complete regular route too. Inspect the shared leg
  // at street scale, where both strokes have room beside the info bubbles.
  await page.locator('.leaflet-control-zoom-in').click();
  await page.locator('.leaflet-control-zoom-in').click();
  // A shorter phone canvas fits the complete service at a smaller initial
  // scale. Establish a real street-scale leg before choosing stroke hit points;
  // the truck marker may otherwise cover most of this short route.
  for(let step=0;step<4;step++){
    await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0);
    const length=await page.locator('.map-current-route').evaluate((path:SVGPathElement)=>path.getTotalLength()*Math.hypot(path.getScreenCTM()!.a,path.getScreenCTM()!.b));
    if(length>=200)break;
    await page.locator('.leaflet-control-zoom-in').click();
  }
  for(let zoom=0;zoom<2;zoom++){
    if(zoom){
      // Search keeps its complete result set; zoom must change geometry, not refetch it.
      const before=await page.locator('.map-current-route').getAttribute('d');
      await page.locator('.leaflet-control-zoom-in').click();
      await expect(page.locator('.map-current-route')).not.toHaveAttribute('d',before!);
    }
    await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0,{timeout:30000});
    await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0);
    {
      // Keep the shared leg in the open map after fitting the complete service.
      const map=await page.locator('.public-capacity-map .leaflet-container').boundingBox(),line=await page.locator('.map-current-route').boundingBox();
      // Finish the test drag on whole CSS pixels. A fractional drag combined
      // with a zoom reset rounds both the pane and the SVG viewport.
      const dx=Math.round(map.x+map.width*.5-line.x-line.width/2);
      const dy=Math.round(map.y+map.height*.65-line.y-line.height/2);
      const start=await page.evaluate(()=>{
        const box=document.querySelector('.public-capacity-map .leaflet-container')!.getBoundingClientRect();
        for(const fx of [.2,.3,.4])for(const fy of [.5,.6,.4]){
          const point={x:Math.round(box.left+box.width*fx),y:Math.round(box.top+box.height*fy)};
          const target=document.elementFromPoint(point.x,point.y);
          if(target?.closest('.leaflet-container')&&!target.closest('.leaflet-interactive,.leaflet-control,.leaflet-marker-icon,.map-info-bubble'))return point;
        }
        return null;
      });
      expect(start,'a clear map background for the drag').toBeTruthy();
      if(!start)throw new Error('CLEAR_MAP_DRAG_POINT_UNAVAILABLE');
      const routePoint=()=>page.locator('.map-current-route').evaluate((path:SVGPathElement)=>{
        const point=path.getPointAtLength(path.getTotalLength()*.4).matrixTransform(path.getScreenCTM()!);
        return{x:point.x,y:point.y};
      });
      const before=await routePoint();
      if(info.project.name.includes('mobile')){
        const touch=await page.context().newCDPSession(page);
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
        for(let i=1;i<=8;i++){
          await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x+Math.round(dx*i/8),y:start.y+Math.round(dy*i/8)}]});
          await page.evaluate(()=>new Promise(requestAnimationFrame));
        }
        await page.waitForTimeout(180); // Hold at the target so inertia does not move the next tap.
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.detach();
      }else{
        await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(start.x+dx,start.y+dy,{steps:8});
        await page.waitForTimeout(180);await page.mouse.up();
      }
      await expect.poll(async()=>{
        const after=await routePoint();return Math.hypot(after.x-before.x,after.y-before.y);
      },{message:'the route moves on screen when the map is dragged'}).toBeGreaterThan(5);
      await expect(page.locator('.leaflet-pan-anim')).toHaveCount(0);
      await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0,{timeout:30000});
    }
    // Read hit points only after Leaflet's pan/zoom inertia and markers settle.
    let lastMatrix='',stableFrames=0;
    await expect.poll(async()=>{const value=await page.locator('.map-current-route').evaluate((el:SVGPathElement)=>JSON.stringify([el.getAttribute('d'),el.getScreenCTM()]));stableFrames=value===lastMatrix?stableFrames+1:0;lastMatrix=value;return stableFrames;},{intervals:[150,150,150,150]}).toBeGreaterThanOrEqual(3);
    const geometry=await page.evaluate(()=>{
      const current=document.querySelector<SVGPathElement>('.map-current-route')!,regular=document.querySelector<SVGPathElement>('.map-regular-corridor')!;
      const map=document.querySelector('.public-capacity-map .leaflet-container')!.getBoundingClientRect();
      const at=(path:SVGPathElement,t:number)=>path.getPointAtLength(path.getTotalLength()*t).matrixTransform(path.getScreenCTM()!);
      const exposed=(path:SVGPathElement,p:{x:number;y:number})=>p.x>map.left+15&&p.x<map.right-15&&p.y>map.top+15&&p.y<map.bottom-15&&document.elementFromPoint(p.x,p.y)===path;
      const preferredSamples=Array.from({length:1201},(_,i)=>at(regular,i/1200));
      const samples=Array.from({length:25},(_,i)=>{
        const planned=at(current,.2+i*.6/24);
        const nearest=preferredSamples.reduce((best,p)=>Math.hypot(p.x-planned.x,p.y-planned.y)<Math.hypot(best.x-planned.x,best.y-planned.y)?p:best);
        // Touch coordinates are rounded by the browser. Avoid a fractional
        // hit at the very end of a dash that rounds into its transparent gap.
        const plannedPixel={x:Math.round(planned.x),y:Math.round(planned.y)},preferredPixel={x:Math.round(nearest.x),y:Math.round(nearest.y)};
        return{distance:Math.hypot(nearest.x-planned.x,nearest.y-planned.y),planned:plannedPixel,preferred:preferredPixel,bothExposed:exposed(current,plannedPixel)&&exposed(regular,preferredPixel)};
      });
      return{minimum:Math.min(...samples.map(s=>s.distance)),target:samples.find(s=>s.bothExposed)};
    });
    // SVG rounding may consume a pixel of the 12px model clearance.
    expect(geometry.minimum,'separation along the shared leg, not an unrelated exposed segment').toBeGreaterThanOrEqual(10);
    expect(geometry.target,'both shared strokes need an unobscured test point').toBeTruthy();
    const cameraSnapshot=(selector:string)=>page.evaluate((currentSignal:string)=>{
      const proxy=document.querySelector<HTMLElement>('.leaflet-proxy'),route=document.querySelector<SVGPathElement>(currentSignal),pane=document.querySelector<HTMLElement>('.leaflet-map-pane'),map=document.querySelector('.public-capacity-map .leaflet-container');
      if(!proxy||!route||!pane||!map)return null;
      const matrixOf=(element:Element)=>{const value=getComputedStyle(element).transform;return new DOMMatrixReadOnly(value==='none'?'matrix(1,0,0,1,0,0)':value);};
      const transform=matrixOf(proxy),position=matrixOf(pane),matrix=route.getScreenCTM();if(!matrix)return null;
      // A temporary zoom resets Leaflet's internal pixel origin. Measure
      // the pane at a fixed geographic anchor (the selected vehicle), not
      // its offset from that disposable origin. Focus hides the vehicle
      // until dismissal, when it must be back at the same screen position.
      const vehicle=map.querySelector('.capacity-truck-map-marker.selected');
      const pin=vehicle?matrixOf(vehicle):null;
      const point=route.getPointAtLength(route.getTotalLength()*.4).matrixTransform(matrix),end=route.getPointAtLength(route.getTotalLength()*.8).matrixTransform(matrix),box=route.getBoundingClientRect(),mapBox=map.getBoundingClientRect();
      return {proxy:[transform.a,transform.e,transform.f],anchor:[point.x,point.y],endAnchor:[end.x,end.y],routeBox:[box.x,box.y,box.width,box.height],pane:pin?[position.e+pin.e,position.f+pin.f]:null,mapSize:[mapBox.width,mapBox.height]};
    },selector);
    for(const [selector,key,label] of [['.map-current-route','planned','Current route'],['.map-regular-corridor','preferred','Preferred route']]){
      const before=await cameraSnapshot(selector).catch(()=>null);let opened:Awaited<ReturnType<typeof cameraSnapshot>>=null;
      try{
      expect(mapInspectionStable(before,before),'finite visible map geometry is required before signal inspection').toBe(true);
      const point=geometry.target[key];
      if(info.project.name.includes('mobile'))await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
      const panel=capacityDetails(page);
      await expect(panel.getByRole('heading',{level:3})).toHaveText(label);
      await expect(page.locator(selector)).toHaveCount(1);
      await expect(page.locator(key==='planned'?'.map-regular-corridor':'.map-current-route')).toHaveCount(0);
      opened=await cameraSnapshot(selector);
      await panel.getByRole('button',{name:'Close map signal details'}).click();
      await expect.poll(async()=>mapInspectionStable(before,await cameraSnapshot(selector)),{message:'signal inspection preserves visible map geometry and must not become a double-tap zoom'}).toBe(true);
      await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0);
      }finally{
        const closed=await cameraSnapshot(selector).catch(()=>null);
        console.log('CI_MAP_INSPECTION_METRICS '+JSON.stringify(mapInspectionMetrics(zoom,key==='planned'?'CURRENT':'PREFERRED',before,opened,closed)));
      }
    }
    await page.mouse.move(0,0);
    await page.screenshot({path:info.outputPath(`actual-shared-leg-${zoom}.png`),scale:'css'});
  }
  // Consume inspection gestures only; ordinary background double-tap remains usable.
  const background=await page.evaluate(()=>{
    const box=document.querySelector('.public-capacity-map .leaflet-container')!.getBoundingClientRect();
    // Signals deliberately accept taps up to 22px outside the visible stroke.
    // A bare Leaflet DOM target can therefore still be a route inspection.
    // Sample every <=4 screen pixels and keep 32px clearance, including rounding.
    const signalPoints=Array.from(document.querySelectorAll<SVGPathElement>('.map-interactive-signal')).flatMap(path=>{
      const matrix=path.getScreenCTM();if(!matrix)return[];
      const length=path.getTotalLength(),steps=Math.max(1,Math.ceil(length*Math.hypot(matrix.a,matrix.b)/4));
      return Array.from({length:steps+1},(_,index)=>{
        const point=path.getPointAtLength(length*index/steps).matrixTransform(matrix);return{x:point.x,y:point.y};
      });
    });
    if(!signalPoints.length)return null;
    for(const fx of [.2,.4,.6,.8])for(const fy of [.3,.5,.7,.8]){
      const point={x:Math.round(box.left+box.width*fx),y:Math.round(box.top+box.height*fy)};
      const target=document.elementFromPoint(point.x,point.y);
      const clearance=signalPoints.reduce((nearest,signal)=>Math.min(nearest,Math.hypot(signal.x-point.x,signal.y-point.y)),Infinity);
      if(clearance>=32&&target?.closest('.leaflet-container')&&!target.closest('.leaflet-interactive,.leaflet-control,.leaflet-marker-icon,.map-info-bubble'))return{...point,signalClearancePx:clearance};
    }
    return null;
  });
  expect(background,'a real unobscured background zoom target outside signal touch buffers').toBeTruthy();
  const zoomScale=()=>page.locator('.leaflet-proxy').evaluate((element:HTMLElement)=>Number(element.style.transform.match(/scale\(([\d.]+)\)/)?.[1]));
  const beforeBackground=await zoomScale();expect(beforeBackground).toBeGreaterThan(0);expect(beforeBackground).toBeLessThan(16384);
  // Keep the ordinary gestures unchanged while retaining enough event evidence
  // to distinguish a real background interception from touch timing in CI.
  await page.evaluate(()=>{
    const events:any[]=[];(window as any).__backgroundTouchDiagnostic=events;
    for(const type of ['pointerdown','pointerup','touchstart','touchend','click','dblclick']){
      for(const capture of [true,false])window.addEventListener(type,event=>{
        if(events.length>=40)return;
        const target=event.target instanceof Element?event.target:null;
        if(!target?.closest('.public-capacity-map'))return;
        const pointer=event as PointerEvent,mouse=event as MouseEvent;
        events.push({type,capture,at:performance.now(),detail:mouse.detail,pointerType:pointer.pointerType,
          defaultPrevented:event.defaultPrevented,trusted:event.isTrusted,target:target.tagName,
          targetClass:target.getAttribute('class'),onSignal:Boolean(target.closest('.map-interactive-signal')),
          onMap:Boolean(target.closest('.leaflet-container'))});
      },{capture,passive:true});
    }
  });
  if(info.project.name.includes('mobile')){await page.touchscreen.tap(background!.x,background!.y);await page.touchscreen.tap(background!.x,background!.y);}
  else await page.mouse.dblclick(background!.x,background!.y);
  try{await expect(capacityDetails(page),'real background taps do not open a signal task').toHaveCount(0);await expect.poll(zoomScale).toBe(beforeBackground*2);}finally{
    const events=await page.evaluate(()=>(window as any).__backgroundTouchDiagnostic||[]);
    const diagnostic=info.outputPath('background-touch-diagnostic.json');
    writeFileSync(diagnostic,JSON.stringify({background,beforeBackground,afterBackground:await zoomScale(),events},null,2)+'\n');
    await info.attach('background-touch-diagnostic',{path:diagnostic,contentType:'application/json'});
  }
  }finally{
    await viewer?.cleanup();
    const routes=checked(await service.from('profile_routes').select('id').eq('provider_profile_id',actor.provider_profile_id));
    const capacities=vehicleId?checked(await service.from('capacities').select('id').eq('vehicle_id',vehicleId)):[];
    const ids=[vehicleId,...routes.map((row:{id:string})=>row.id),...capacities.map((row:{id:string})=>row.id)].filter(Boolean);
    if(ids.length)checked(await service.from('audit_logs').delete().in('entity_id',ids));
    checked(await service.from('profile_routes').delete().eq('provider_profile_id',actor.provider_profile_id));
    if(vehicleId){checked(await service.from('capacities').delete().eq('vehicle_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
    checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await service.auth.admin.deleteUser(actor.id));
  }
});
