import {readFileSync} from 'node:fs';
import {test,expect} from './browser-test';
import {auditLogin} from './audit-helpers';
import type {FleetMapVehicle} from '../../src/lib/fleet-map';
import {locationOutOfDate} from '../../src/lib/domain.js';
import {gpsMessages} from '../../src/lib/i18n/gps-messages';
import type {Locator} from 'playwright-core';

function actionGeometry(action:Locator){
 return action.evaluate(element=>{
  const rect=element.getBoundingClientRect();
  const x=(rect.left+rect.right)/2;
  const points=[rect.top+3,(rect.top+rect.bottom)/2,rect.bottom-3].map(y=>{
   const hit=document.elementFromPoint(x,y);
   return {x,y,target:hit?.tagName||null,action:element.contains(hit)};
  });
  const clipping=[];
  for(let parent=element.parentElement;parent;parent=parent.parentElement){
   const {overflowX,overflowY}=getComputedStyle(parent);
   if(overflowX==='visible'&&overflowY==='visible')continue;
   clipping.push({tag:parent.tagName,className:parent.className,overflowX,overflowY,rect:parent.getBoundingClientRect().toJSON(),
    clientHeight:parent.clientHeight,scrollHeight:parent.scrollHeight,scrollTop:parent.scrollTop});
  }
  return {viewport:{width:innerWidth,height:innerHeight},rect:rect.toJSON(),points,clipping};
 });
}

test('fleet list and map share filters, focus the same vehicle and hand off exact Tracking context',async({page},info)=>{
 test.setTimeout(100000);
 if(info.project.use.isMobile)await page.setViewportSize({width:320,height:800});
 await auditLogin(page,'transporter@loadgistic.local','/app/home/vehicles');
 await expect(page.getByRole('region',{name:'Fleet map',exact:true})).toBeVisible();
 await expect(page.getByRole('dialog',{name:'Vehicles',exact:true})).toHaveCount(0);
 const response=await page.request.get('/api/fleet/map');expect(response.ok()).toBe(true);
 expect(response.headers()['cache-control']).toContain('no-store');
 const {items,actorId}: {items:FleetMapVehicle[];actorId:string}=await response.json();
 expect(items.length).toBeGreaterThan(1);
 const vehicle=items.find(item=>item.location&&item.canStartTracking)!;expect(vehicle).toBeDefined();
 const map=page.getByRole('region',{name:'Fleet map',exact:true});
 await expect(map.locator('.leaflet-container')).toBeVisible();
 const chooser=page.getByRole('dialog',{name:'Vehicles',exact:true});
 const sideRoster=map.locator('aside').filter({has:page.getByRole('heading',{name:/^Vehicles/})});
 async function openRoster(){
  if(info.project.use.isMobile){
   await expect(sideRoster).toBeHidden();
   await map.getByRole('button',{name:'Vehicle list',exact:true}).click();
   await expect(chooser).toBeVisible();
   return chooser;
  }
  await expect(sideRoster).toBeVisible();
  return sideRoster;
 }
 await page.screenshot({path:info.outputPath('fleet-map-home.png'),scale:'css'});
 const initialRoster=await openRoster();
 if(info.project.use.isMobile)await page.screenshot({path:info.outputPath('fleet-map-vehicle-list.png'),scale:'css'});
 const inventory=info.project.use.isMobile?chooser:map;
 await expect(inventory.getByRole('link',{name:'All vehicles',exact:true})).toHaveAttribute('href',/layout=list/);
 await initialRoster.getByRole('button').filter({hasText:vehicle.number}).click();
 await expect(page).toHaveURL(new RegExp(`mapVehicle=${vehicle.id}`));
 const selected=page.getByTestId('fleet-map-selected-vehicle');
 await expect(selected.getByRole('heading',{name:vehicle.label,exact:true})).toBeVisible();
 const refresh=map.getByRole('button',{name:'Refresh',exact:true});
 await expect.poll(async()=>{const box=await refresh.boundingBox();return box&&Math.min(box.width,box.height);}).toBeGreaterThanOrEqual(44);
 await expect(map.getByRole('button',{name:/^Back to (map|vehicles)$/})).toBeVisible();
 if(!info.project.use.isMobile){
  await expect(map.getByRole('button',{name:'Vehicle list'})).toBeHidden();
  await expect(map.getByRole('link',{name:'All vehicles'})).toHaveCount(0);
  // Side details fit before the permanent roster. Do not lose the only exit
  // while a narrow workspace can still open the list separately.
  await map.evaluate(element=>{element.style.maxWidth='800px';});
  await expect(map.getByRole('button',{name:'Vehicle list',exact:true})).toBeVisible();
  await expect(map.getByRole('button',{name:'Back to vehicles',exact:true})).toBeVisible();
  await map.evaluate(element=>{element.style.removeProperty('max-width');});
  await map.getByRole('button',{name:'Back to vehicles',exact:true}).click();
  await expect(chooser).toHaveCount(0);
  await expect(page).toHaveURL(url=>!url.searchParams.has('mapVehicle'));
  await initialRoster.getByRole('button').filter({hasText:vehicle.number}).click();
  await expect(selected).toBeVisible();
 }
 const locationIsOld=locationOutOfDate(vehicle.location?.updatedAt);
 if(info.project.use.isMobile){
  await selected.getByRole('button',{name:'Capacity signals',exact:true}).click();
  const detail=page.getByRole('dialog',{name:'Capacity signals'});
  await expect(detail.getByRole('button',{name:locationIsOld?'Last reported area':'Current Location',exact:true})).toBeVisible();
  await expect(detail.getByRole('link',{name:'Manage vehicle capacity'})).toHaveAttribute('href',/view=signals/);
  await page.keyboard.press('Escape');
 }else await expect(map.getByRole('button',{name:locationIsOld?'Last reported area':'Current Location',exact:true})).toBeVisible();
 await expect(selected.getByText('Location out of date',{exact:true})).toHaveCount(locationIsOld?1:0);
 await expect(selected).toContainText(vehicle.driver!.name);
 if(vehicle.location?.source)await expect(selected).toContainText(vehicle.location.source==='GPS'?'GPS device':'Driver’s phone');
 if(vehicle.locationSource&&vehicle.location?.source&&vehicle.locationSource!==vehicle.location.source){
  await expect(selected).toContainText('Selected source');
  await expect(selected).toContainText('Last report');
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 if(info.project.use.isMobile){const box=await selected.boundingBox();expect(box).not.toBeNull();expect(box!.y).toBeLessThan(740);const action=await selected.getByRole('link',{name:'Start Tracking',exact:true}).boundingBox();expect(action!.y+action!.height).toBeLessThan(792);}
 await page.screenshot({path:info.outputPath('fleet-map-selected.png'),scale:'css'});
 if(info.project.use.isMobile)for(const locale of ['en','am','om','so'] as const){
  const catalog=locale==='en'?{}:JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
  if(locale!=='en')await page.locator('.language-picker select').selectOption(locale);
  await expect(page.locator('html')).toHaveAttribute('lang',locale);
  // The longest labels used to push every action under the fixed navigation.
  if(locale==='om')await page.setViewportSize({width:320,height:568});
  const start=selected.getByRole('link',{name:catalog['Start Tracking']||'Start Tracking',exact:true});
  try{
   await expect(start).toBeInViewport({ratio:1});
   await expect.poll(async()=>(await actionGeometry(start)).points.every(point=>point.action)).toBe(true);
  }finally{
   const geometry=await actionGeometry(start).catch(()=>({available:false}));
   await info.attach(`fleet-start-tracking-${locale}-geometry`,{body:JSON.stringify(geometry),contentType:'application/json'});
  }
  const tabs=page.locator('main').getByRole('navigation',{name:catalog['Manage vehicles']||'Manage vehicles',exact:true});
  const localizedMap=page.getByRole('region',{name:catalog['Fleet map']||'Fleet map',exact:true});
  if(locale==='om'){
   // A short phone gives the selected vehicle the navigation row's space.
   // Dismissing it must restore every translated fleet tab immediately.
   await expect(tabs).toBeHidden();
   await selected.getByRole('button',{name:catalog['Back to map'],exact:true}).click();
   await expect(selected).toHaveCount(0);
  }
  await expect(tabs.getByRole('link')).toHaveCount(3);
  await expect(tabs.getByRole('link').nth(0).locator('span span')).toHaveText(String(items.length));
  await expect(tabs.getByRole('link').nth(1).locator('span span')).toHaveText(/^\d+$/);
  await expect(tabs.getByRole('link').nth(2)).toHaveAccessibleName(gpsMessages[locale]['GPS devices']||catalog['GPS devices']||'GPS devices');
  expect(await tabs.evaluate(nav=>{
   const bounds=nav.getBoundingClientRect();
   return nav.scrollWidth<=nav.clientWidth&&[...nav.querySelectorAll('a')].every(link=>{
    const rect=link.getBoundingClientRect(),label=link.querySelector('span');
    if(label?.firstChild?.nodeType===Node.TEXT_NODE){
     // Localized phrases can wrap at spaces. Keep each word intact.
     const word=document.createRange();
     for(const match of (label.firstChild.textContent??'').matchAll(/\S+/g)){
      word.setStart(label.firstChild,match.index);
      word.setEnd(label.firstChild,match.index+match[0].length);
      if(word.getClientRects().length>1)return false;
     }
    }
    return rect.left>=bounds.left&&rect.right<=bounds.right&&rect.right<=innerWidth&&Boolean(label&&label.scrollWidth<=label.clientWidth);
   });
  })).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  if(locale==='om'){
   await localizedMap.getByRole('button',{name:catalog['Vehicle list'],exact:true}).click();
   await page.getByRole('dialog',{name:catalog['Vehicles'],exact:true}).getByRole('button').filter({hasText:vehicle.number}).click();
   await expect(selected).toContainText(vehicle.number);
   await expect(tabs).toBeHidden();
  }
  for(const action of ['Manage vehicle','Capacity signals']){
   const link=selected.getByRole(action==='Capacity signals'?'button':'link',{name:catalog[action]||action,exact:true});
   await expect.poll(async()=>(await actionGeometry(link)).points.every(point=>point.action)).toBe(true);
  }
  if(locale==='om'){
   const control=page.getByRole('button',{name:catalog['Filter'],exact:true});
   expect(await control.evaluate(element=>{const text=Array.from(element.childNodes).find(node=>node.nodeType===Node.TEXT_NODE&&node.textContent?.trim());if(!text)return false;const range=document.createRange();range.selectNodeContents(text);return range.getClientRects().length===1;})).toBe(true);
  }
  const mapKey=localizedMap.locator('[data-map-key]');
  await expect.poll(async()=>{
   const key=await mapKey.boundingBox(),surface=await localizedMap.locator('.leaflet-container').boundingBox();
   const pin=await localizedMap.locator('.capacity-truck-map-marker.selected .vehicle-marker-image').boundingBox();
   // The key belongs to the toolbar, outside the entire route and its numbered stops.
   return Boolean(key&&surface&&pin&&key.width>=44&&key.height>=44&&key.y+key.height<=surface.y&&key.y+key.height<=pin.y);
  }).toBe(true);
  if(locale==='so'){
   await mapKey.click();
   const keyItems=localizedMap.locator('.public-map-legend-items');
   await expect(keyItems).toBeInViewport({ratio:1});
   await page.screenshot({path:info.outputPath('fleet-map-key-so.png'),scale:'css'});
   await page.keyboard.press('Escape');await expect(keyItems).toBeHidden();
  }
  await page.screenshot({path:info.outputPath(`fleet-map-selected-${locale}.png`),scale:'css'});
  if(locale==='om')await page.setViewportSize({width:320,height:800});
 }
 if(info.project.use.isMobile)await page.locator('.language-picker select').selectOption('en');
 await selected.getByRole('link',{name:'Manage vehicle',exact:true}).click();
 await expect(page).toHaveURL(url=>url.pathname===`/app/fleet/${vehicle.id}`&&url.searchParams.get('view')==='details',{timeout:15000});
 const driver=vehicle.driver!;
 await page.getByRole('region',{name:'Vehicle driver'}).getByRole('link',{name:'Manage driver',exact:true}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('driver')===driver.id&&url.searchParams.get('vehicle')===vehicle.id);
 const assignment=page.locator('#driver-access');
 await expect(assignment.getByRole('heading',{level:2})).toContainText(driver.name);
 await expect(assignment.getByRole('link',{name:'Assigned vehicle',exact:true})).toHaveAttribute('aria-current','page');
 await assignment.getByRole('link',{name:/^Vehicle details/}).click();
 await expect(page).toHaveURL(url=>url.pathname===`/app/fleet/${vehicle.id}`&&url.searchParams.get('mapVehicle')===vehicle.id);
 await page.locator('main').getByRole('link',{name:'Manage vehicles',exact:true}).click();
 await expect(page).toHaveURL(url=>url.pathname==='/app/home/vehicles'&&url.searchParams.get('mapVehicle')===vehicle.id&&url.searchParams.get('layout')==='map');
 await expect(selected).toBeVisible();
 await selected.getByRole('link',{name:'Start Tracking',exact:true}).click();
 await expect(page).toHaveURL(url=>url.pathname==='/app/provider-shipments/new'&&url.searchParams.get('vehicleId')===vehicle.id,{timeout:15000});
 await expect(page.locator('select[name=vehicleId]')).toHaveValue(vehicle.id);
 for(const name of ['origin','passing','destination'])await expect(page.locator(`input[name=${name}]`)).toHaveValue('');
 await page.locator('main').getByRole('link',{name:'Manage vehicles',exact:true}).click();
 await expect(selected).toBeVisible();
 await page.getByRole('button',{name:'Filter',exact:true}).click();
 const filter=page.getByRole('dialog',{name:'Filter fleet vehicles',exact:true});
 const beforeFilter=await page.evaluate(()=>performance.timeOrigin);
 await filter.getByRole('searchbox').fill(vehicle.number);
 await filter.getByRole('button',{name:'Filter',exact:true}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('layout')==='map'&&url.searchParams.get('vehicleQuery')===vehicle.number);
 await expect(filter).toHaveCount(0);
 expect(await page.evaluate(()=>performance.timeOrigin),'A map filter must keep the same document').toBe(beforeFilter);
 await expect(selected).toHaveCount(0);
 const filteredRoster=await openRoster();
 await expect(filteredRoster.getByRole('button').filter({hasText:vehicle.number})).toHaveCount(1);
 await expect(inventory.getByRole('link',{name:'All vehicles',exact:true})).toHaveCount(0);
 await inventory.getByRole('link',{name:'Manage vehicles',exact:true}).click();
 await expect(page).toHaveURL(url=>url.pathname==='/app/home/vehicles'&&url.searchParams.get('layout')==='list'&&url.searchParams.get('vehicleQuery')===vehicle.number,{timeout:30000});
 await page.getByRole('button',{name:'Filter',exact:true}).click();
 await expect(filter.getByRole('searchbox',{name:'Search vehicles'})).toHaveValue(vehicle.number);
 await filter.getByRole('button',{name:'Cancel'}).click();
 await expect(page.locator('main article').filter({hasText:vehicle.number})).toHaveCount(1);
 const vehicleLink=page.getByRole('link',{name:'View vehicle',exact:true});
 const card=page.locator('main article').filter({hasText:vehicle.number});
 const target=await vehicleLink.getAttribute('href');
 const title=card.locator('strong').first();
 await title.scrollIntoViewIfNeeded();
 const point=await title.boundingBox();expect(point).not.toBeNull();
 await page.mouse.click(point!.x+5,point!.y+5);
 await expect(page).toHaveURL(new URL(target!,page.url()).href);
 await page.locator('main').getByRole('link',{name:'Manage vehicles',exact:true}).click();
 await vehicleLink.click();
 await expect(page).toHaveURL(url=>url.pathname===`/app/fleet/${vehicle.id}`&&url.searchParams.get('view')==='details');
 await expect(page.getByRole('region',{name:'Vehicle driver'})).toContainText(vehicle.driver!.name);
 const selectedSource=page.getByRole('region',{name:'Location source'});
 if(vehicle.locationSource)await expect(selectedSource).toContainText(vehicle.locationSource==='GPS'?'GPS device':'Driver’s phone');
 await selectedSource.getByRole('link',{name:'Manage location source'}).click();
 await expect(page).toHaveURL(url=>url.pathname===`/app/fleet/${vehicle.id}`&&url.searchParams.get('view')==='location');
 await expect(page.getByRole('heading',{name:'Location source'})).toBeVisible({timeout:15000});
 await page.locator('main').getByRole('link',{name:'Manage vehicles',exact:true}).click();
 await expect(page.getByRole('link',{name:'List',exact:true})).toHaveAttribute('aria-current','page');
 await page.getByRole('link',{name:'Map',exact:true}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('layout')==='map'&&url.searchParams.get('vehicleQuery')===vehicle.number);
 // A stale/foreign requested record must never silently select another vehicle.
 await page.goto('/app/provider-shipments/new?vehicleId=00000000-0000-4000-8000-000000000000');
 await expect(page.locator('main').getByRole('alert')).toHaveText('This vehicle is no longer available for Tracking.');
 await expect(page.locator('form select[name=vehicleId]')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('fleet-tracking-invalid-selection.png'),scale:'css'});
 await page.goto(`/app/home/vehicles?layout=map&mapVehicle=${vehicle.id}`);
 await expect(selected).toBeVisible();
 // A refresh can drop the selected position. Keep its record accessible
 // without inventing a marker or returning to an empty selection.
 const noFix={actorId,items:items.map(item=>item.id===vehicle.id?{...item,location:null}:item)};
 await page.route('**/api/fleet/map',route=>route.fulfill({json:noFix}));
 await map.getByRole('button',{name:'Refresh',exact:true}).click();
 await expect(selected).toHaveCount(0);
 await expect(page).toHaveURL(url=>!url.searchParams.has('mapVehicle'));
 const unlocated=await openRoster();
 const record=unlocated.getByRole('link').filter({hasText:vehicle.number});
 await expect(record).toContainText('Location not updated');
 await record.click();
 await expect(page).toHaveURL(url=>url.pathname==='/app/fleet/'+vehicle.id&&url.searchParams.get('layout')==='map'&&!url.searchParams.has('mapVehicle'));
 await page.unroute('**/api/fleet/map');
 await page.goto(`/app/home/vehicles?layout=map&mapVehicle=${vehicle.id}`);
 await expect(selected).toBeVisible();
 await page.route('**/api/fleet/map',route=>route.fulfill({json:{actorId:'different-owner',items:[]}}));
 await map.getByRole('button',{name:'Refresh',exact:true}).click();
 await expect(selected).toHaveCount(0);
 await expect(map.getByRole('button',{name:'Vehicle list',exact:true})).toHaveCount(0);
 await expect(map.getByRole('link',{name:'All vehicles',exact:true})).toHaveCount(0);
 await expect(map.getByRole('link',{name:'Open workspace',exact:true})).toBeVisible();
 await map.getByRole('link',{name:'Open workspace',exact:true}).click();
 await expect(page).toHaveURL(url=>url.pathname.startsWith('/app/home'));
});

test('owner fleet map denies signed-out and broker requests',async({page})=>{
 expect((await page.request.get('/api/fleet/map')).status()).toBe(401);
 await auditLogin(page,'network-broker@loadgistic.local','/app/business/account');
 expect((await page.request.get('/api/fleet/map')).status()).toBe(403);
});

test('vehicle GPS reads stay with one current assignment, even with a page or invalid selection',async({page})=>{
 const endpoint='/api/fleet/devices';
 const missing='147b51c7-78a8-4b54-aa81-9b10fa5b7bbb';
 expect((await page.request.get(endpoint+'?vehicleId='+missing)).status()).toBe(401);
 await auditLogin(page,'transporter@loadgistic.local','/app/home/vehicles');
 const response=await page.request.get('/api/fleet/map');
 expect(response.ok()).toBe(true);
 const {items}:{items:FleetMapVehicle[]}=await response.json();
 expect(items.length).toBeGreaterThan(1);
 for(const {id} of items.slice(0,2)){
  const read=await page.request.get(endpoint+'?vehicleId='+id+'&page=55');
  expect(read.status()).toBe(200);
  expect(read.headers()['cache-control']).toContain('no-store');
  const data=await read.json();
  expect(data.vehicles.map((row:{id:string})=>row.id)).toEqual([id]);
  const deviceId=data.vehicles[0].selection.deviceId;
  expect(data.devices.map((row:{id:string;vehicleId:string})=>[row.id,row.vehicleId])).toEqual(deviceId?[[deviceId,id]]:[]);
  expect(data.commands.every((row:{deviceId:string})=>deviceId&&row.deviceId===deviceId)).toBe(true);
 }
 for(const value of ['','invalid',items[0].id+'&vehicleId='+items[1].id]){
  expect((await page.request.get(endpoint+'?vehicleId='+value)).status()).toBe(400);
 }
 expect((await page.request.get(endpoint+'?vehicleId='+missing)).status()).toBe(404);
});

test('managers check who can see a vehicle and return to the same filtered map',async({page,isMobile},info)=>{
 test.setTimeout(120000);
 await auditLogin(page,'transporter@loadgistic.local','/app/home/vehicles');
 const response=await page.request.get('/api/fleet/map');
 expect(response.ok()).toBe(true);
 const {items}:{items:FleetMapVehicle[]}=await response.json();
 const vehicle=items.find(item=>item.location&&item.canStartTracking)!;
 expect(vehicle).toBeDefined();
 const query=new URLSearchParams({layout:'map',mapVehicle:vehicle.id,vehicleQuery:vehicle.number});
 await page.goto('/app/home/vehicles?'+query);
 const card=page.getByTestId('fleet-map-selected-vehicle');
 await expect(card).toContainText(vehicle.number);
 if(isMobile)await card.getByRole('button',{name:'Capacity signals',exact:true}).click();
 const share=page.getByRole('link',{name:'Who can see it?',exact:true});
 await expect(share).toBeVisible();
 await page.screenshot({path:info.outputPath('from-fleet.png'),scale:'css',animations:'disabled'});
 await share.click();
 await expect(page).toHaveURL(url=>url.pathname==='/app/network'&&url.searchParams.get('vehicle')===vehicle.id);
 const detail=page.getByRole('article').filter({has:page.getByRole('heading',{name:'Who can see this vehicle'})});
 await expect(detail).toContainText(vehicle.number);
 await expect(detail.getByRole('link',{name:'Back to map'})).toBeInViewport();
 await page.screenshot({path:info.outputPath('vehicle-access.png'),scale:'css'});
 await detail.getByRole('link',{name:'Back to map'}).click();
 await expect(page).toHaveURL(url=>url.pathname==='/app/home/vehicles'&&url.searchParams.get('mapVehicle')===vehicle.id&&url.searchParams.get('vehicleQuery')===vehicle.number);
 await expect(card).toContainText(vehicle.number);
});
