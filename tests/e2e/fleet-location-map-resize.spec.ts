import {auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles} from './audit-helpers';
import {test,expect} from './browser-test';
import {auditLogin,auditProvider,localAuditService,checked} from './audit-helpers';

test('truck location remains in view after owner map container resizes',async({page,context}:{page:any;context:any},info:any)=>{
 test.setTimeout(90000);
 await context.grantPermissions(['geolocation']);await context.setGeolocation({latitude:9.03,longitude:38.76});
 const service=localAuditService(),actor=await auditProvider(service,'map-resize');let vehicleId='';
 try{
 const created=checked(await service.rpc('create_provider_vehicle',{actor_user_id:actor.id,command:{use_basis:'OWNED',make:'Resize test',model:'Mini',plate:`RESIZE-${actor.suffix}`,cargo_configuration:'Mini Box Truck'}}));vehicleId=created.id;
 await auditAssignAndPublishSelfDrivenVehicle(service,actor,vehicleId);
 checked(await service.rpc('refresh_provider_capacity_location',{actor_user_id:actor.id,command:{vehicle_id:vehicleId,approximate_lat:9.03,approximate_lng:38.76,location_precision_km:20}}));
 await auditLogin(page,actor.email);await page.goto(`/app/fleet/${vehicleId}`);
 await page.getByRole('button',{name:'Edit current capacity: Off Duty',exact:true}).click();
 const firstCapacity=page.getByRole('dialog',{name:'Current capacity',exact:true});
 await firstCapacity.getByRole('button',{name:'Empty',exact:true}).click();
 await expect(firstCapacity.getByRole('heading',{name:'Current route',exact:true})).toBeVisible();
 for(const [label,name] of [['City 1','Addis Ababa'],['City 2','Sebeta']]){
  await firstCapacity.getByRole('combobox',{name:label,exact:true}).fill(name);
  await firstCapacity.getByRole('option',{name:new RegExp(`^${name}, Ethiopia`)}).first().click();
 }
 const saved=page.waitForResponse((response:any)=>response.url().endsWith('/api/capacity')&&response.request().method()==='POST');
 await firstCapacity.getByRole('button',{name:'Save',exact:true}).click();expect(await (await saved).json()).toMatchObject({ok:true});
 await expect(firstCapacity).toHaveCount(0);await expect(page.getByRole('button',{name:'Edit current capacity: Available space: 100%',exact:true})).toBeEnabled({timeout:15000});
 const map=page.getByTestId('capacity-summary').locator('.leaflet-container');await expect(map).toBeVisible();
 const marker=map.locator('.capacity-setting-truck-marker');await expect(marker).toBeVisible();
 async function inView(){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))));
  await expect.poll(async()=>{const host=await map.boundingBox(),point=await marker.boundingBox();return Boolean(host&&point&&point.x>=host.x&&point.x+point.width<=host.x+host.width&&point.y>=host.y&&point.y+point.height<=host.y+host.height);},{timeout:10000}).toBe(true);
 }
 await inView();
 const original=page.viewportSize()!;
 await page.setViewportSize({width:1000,height:800});await inView();
 await page.setViewportSize({width:320,height:700});await inView();
 await page.setViewportSize({width:1200,height:800});await inView();
 // Layout-only resize: no browser resize event to repair Leaflet's cached size.
 await page.locator('.fleet-truck-capacity-workspace').evaluate((host:HTMLElement)=>{host.style.width='320px';});
 await inView();
 await page.locator('.fleet-truck-capacity-workspace').evaluate((host:HTMLElement)=>host.style.removeProperty('width'));
 await page.setViewportSize(original);await inView();
 await map.screenshot({path:info.outputPath('truck-location-after-resize.png')});
 // The painted callout can shift to stay on screen. Measure Leaflet's geographic
 // anchor separately from the SVG tip after choosing a new zoom.
 const frame=()=>map.evaluate((element:HTMLElement)=>{
  const proxy=element.querySelector<HTMLElement>('.leaflet-proxy')!;
  const camera=new DOMMatrixReadOnly(proxy.style.transform);
  const icon=element.querySelector<HTMLElement>('.leaflet-marker-icon.map-point-callout:has(.capacity-setting-truck-marker)')!;
  const bounds=icon.getBoundingClientRect();
  const tip=icon.querySelector<SVGPolygonElement>('.map-pin-tip polygon')!;
  const paintedTip=tip.points.getItem(1).matrixTransform(tip.getScreenCTM()!);
  const host=element.getBoundingClientRect();
  // Leaflet applies -iconAnchor as the icon's pixel margins.
  const anchorX=bounds.x-Number.parseFloat(icon.style.marginLeft)-host.x;
  const anchorY=bounds.y-Number.parseFloat(icon.style.marginTop)-host.y;
  return {zoom:camera.a,centerX:camera.e,centerY:camera.f,anchorX,anchorY,tipX:paintedTip.x-host.x,tipY:paintedTip.y-host.y,width:host.width,height:host.height};
 });
 const fit=await frame();
 await map.locator('.leaflet-control-zoom-out').click();
 await expect.poll(async()=>(await frame()).zoom).toBe(fit.zoom/2);
 await expect(map.locator('.leaflet-map-pane')).not.toHaveClass(/\bleaflet-zoom-anim\b/);
 await inView();
 const editCapacity=page.getByRole('button',{name:/^Edit current capacity:/});
 await expect(editCapacity).toBeEnabled();
 const before=await frame();
 await editCapacity.click();
 const dialog=page.getByRole('dialog',{name:'Current capacity',exact:true});await expect(dialog).toBeVisible();await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await expect(dialog).toHaveCount(0);
 await inView();const after=await frame();
 const delta=(key:'centerX'|'centerY'|'anchorX'|'anchorY'|'tipX'|'tipY')=>Math.abs(after[key]-before[key]);
 await info.attach('Fleet map camera before and after editor',{body:JSON.stringify({before,after}),contentType:'application/json'});
 expect(after.zoom).toBe(before.zoom);
 expect(delta('centerX')).toBeLessThan(2);expect(delta('centerY')).toBeLessThan(2);
 expect(delta('anchorX')).toBeLessThan(2);expect(delta('anchorY')).toBeLessThan(2);
 expect(delta('tipX')).toBeLessThan(2);expect(delta('tipY')).toBeLessThan(2);
 }finally{
  checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
  if(vehicleId){checked(await service.from('capacities').delete().eq('vehicle_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
  checked(await service.auth.admin.deleteUser(actor.id));
 }

});
