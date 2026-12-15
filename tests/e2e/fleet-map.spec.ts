import {readFileSync} from 'node:fs';
import {test,expect} from './browser-test';
import {auditLogin} from './audit-helpers';
import type {FleetMapVehicle} from '../../src/lib/fleet-map';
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
 await expect(page.getByRole('link',{name:'List',exact:true})).toHaveAttribute('aria-current','page');
 await page.getByRole('link',{name:'Map',exact:true}).click();
 await expect(page).toHaveURL(/layout=map/);
 const response=await page.request.get('/api/fleet/map');expect(response.ok()).toBe(true);
 expect(response.headers()['cache-control']).toContain('no-store');
 const {items}: {items:FleetMapVehicle[]}=await response.json();
 expect(items.length).toBeGreaterThan(1);
 const vehicle=items.find(item=>item.location&&item.canStartTracking)!;expect(vehicle).toBeDefined();
 const map=page.getByRole('region',{name:'Fleet map',exact:true});
 await expect(map.locator('.leaflet-container')).toBeVisible();
 await map.getByRole('button',{name:/^Vehicles/}).click();
 await page.getByRole('dialog',{name:'Vehicles',exact:true}).getByRole('button').filter({hasText:vehicle.number}).click();
 await expect(page).toHaveURL(new RegExp(`mapVehicle=${vehicle.id}`));
 const selected=page.getByTestId('fleet-map-selected-vehicle');
 await expect(selected.getByRole('heading',{name:vehicle.label,exact:true})).toBeVisible();
 await expect(map.getByRole('button',{name:'Current Location',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 if(info.project.use.isMobile){const box=await selected.boundingBox();expect(box).not.toBeNull();expect(box!.y).toBeLessThan(740);const action=await selected.getByRole('link',{name:'Start Tracking',exact:true}).boundingBox();expect(action!.y+action!.height).toBeLessThan(792);}
 await page.screenshot({path:info.outputPath('fleet-map-selected.png'),scale:'css'});
 if(info.project.use.isMobile)for(const locale of ['en','am','om','so'] as const){
  const catalog=locale==='en'?{}:JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
  if(locale!=='en')await page.locator('.language-picker select').selectOption(locale);
  await expect(page.locator('html')).toHaveAttribute('lang',locale);
  const start=selected.getByRole('link',{name:catalog['Start Tracking']||'Start Tracking',exact:true});
  try{
   await expect(start).toBeInViewport({ratio:1});
   await expect.poll(async()=>(await actionGeometry(start)).points.every(point=>point.action)).toBe(true);
  }finally{
   const geometry=await actionGeometry(start).catch(()=>({available:false}));
   await info.attach(`fleet-start-tracking-${locale}-geometry`,{body:JSON.stringify(geometry),contentType:'application/json'});
  }
  const tabs=page.locator('main').getByRole('navigation',{name:catalog['Manage vehicles']||'Manage vehicles',exact:true});
  await expect(tabs.getByRole('link')).toHaveCount(3);
  await expect(tabs.getByRole('link').nth(0).locator('span span')).toHaveText(String(items.length));
  await expect(tabs.getByRole('link').nth(1).locator('span span')).toHaveText(/^\d+$/);
  await expect(tabs.getByRole('link').nth(2)).toHaveAccessibleName(gpsMessages[locale]['GPS devices']||catalog['GPS devices']||'GPS devices');
  expect(await tabs.evaluate(nav=>{
   const bounds=nav.getBoundingClientRect();
   return nav.scrollWidth<=nav.clientWidth&&[...nav.querySelectorAll('a')].every(link=>{
    const rect=link.getBoundingClientRect(),label=link.querySelector('span');
    return rect.left>=bounds.left&&rect.right<=bounds.right&&rect.right<=innerWidth&&Boolean(label&&label.scrollWidth<=label.clientWidth);
   });
  })).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  if(locale==='om')for(const control of [page.getByRole('link',{name:catalog['List'],exact:true}),page.getByRole('link',{name:catalog['Map'],exact:true}),page.getByRole('button',{name:catalog['Filter'],exact:true})]){
   expect(await control.evaluate(element=>{const text=Array.from(element.childNodes).find(node=>node.nodeType===Node.TEXT_NODE&&node.textContent?.trim());if(!text)return false;const range=document.createRange();range.selectNodeContents(text);return range.getClientRects().length===1;})).toBe(true);
  }
  await page.screenshot({path:info.outputPath(`fleet-map-selected-${locale}.png`),scale:'css'});
 }
 if(info.project.use.isMobile)await page.locator('.language-picker select').selectOption('en');
 await selected.getByRole('link',{name:'Manage vehicle',exact:true}).click();
 await expect(page).toHaveURL(url=>url.pathname===`/app/fleet/${vehicle.id}`&&url.searchParams.get('view')==='details');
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
 await filter.getByRole('searchbox').fill(vehicle.number);
 await filter.getByRole('button',{name:'Filter',exact:true}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('layout')==='map'&&url.searchParams.get('vehicleQuery')===vehicle.number);
 await map.getByRole('button',{name:/^Vehicles/}).click();
 await expect(page.getByRole('dialog',{name:'Vehicles',exact:true}).getByRole('button').filter({hasText:vehicle.number})).toHaveCount(1);
 await page.keyboard.press('Escape');
 await page.getByRole('link',{name:'List',exact:true}).click();
 await expect(page).toHaveURL(url=>url.pathname==='/app/home/vehicles'&&!url.searchParams.has('layout')&&url.searchParams.get('vehicleQuery')===vehicle.number,{timeout:30000});
 await expect(page.getByRole('searchbox',{name:'Search vehicles'})).toHaveValue(vehicle.number);
 await expect(page.locator('main article').filter({hasText:vehicle.number})).toHaveCount(1);
 // A stale/foreign requested record must never silently select another vehicle.
 await page.goto('/app/provider-shipments/new?vehicleId=00000000-0000-4000-8000-000000000000');
 await expect(page.locator('main').getByRole('alert')).toHaveText('This vehicle is no longer available for Tracking.');
 await expect(page.locator('form select[name=vehicleId]')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('fleet-tracking-invalid-selection.png'),scale:'css'});
 await page.goto(`/app/home/vehicles?layout=map&mapVehicle=${vehicle.id}`);
 await expect(selected).toBeVisible();
 await page.route('**/api/fleet/map',route=>route.fulfill({json:{actorId:'different-owner',items:[]}}));
 await map.getByRole('button',{name:'Refresh',exact:true}).click();
 await expect(selected).toHaveCount(0);
 await expect(map.getByRole('button',{name:/^Vehicles/})).toBeDisabled();
 await expect(map.getByRole('link',{name:'Open workspace',exact:true})).toBeVisible();
 await map.getByRole('link',{name:'Open workspace',exact:true}).click();
 await expect(page).toHaveURL(url=>url.pathname.startsWith('/app/home'));
});

test('owner fleet map denies signed-out and broker requests',async({page})=>{
 expect((await page.request.get('/api/fleet/map')).status()).toBe(401);
 await auditLogin(page,'network-broker@loadgistic.local','/app/business/account');
 expect((await page.request.get('/api/fleet/map')).status()).toBe(403);
});
