import {dispatchVehicleDetails,openDispatchSignals} from './capacity-drawer-helper';
import {test,expect} from './browser-test';
import type {Page,Locator} from 'playwright-core';
import {readFileSync} from 'node:fs';
import {translateMessage} from '../../src/lib/i18n/core';
import {workflowRows} from '../../apps/mobile/src/localization/workflow-messages';
import {availableSpacePercent} from '../../src/lib/capacity-space-estimate.js';
import {transporterKindLabel} from '../../src/lib/transporter-kind.js';
const preview='http://localhost:8084';
async function bounded(page:Page,target:Locator){const box=await target.boundingBox(),viewport=page.viewportSize()!;expect(box).not.toBeNull();expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(viewport.width+.5);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
async function actualPortrait(target:Locator,label:string,path:string){
 const portrait=target.getByRole('img',{name:label,exact:true}).first();await expect(portrait).toBeVisible();
 if(!path){expect(await portrait.evaluate(element=>element instanceof HTMLImageElement||Boolean(element.querySelector('img')))).toBe(false);return;}
 await expect.poll(()=>portrait.evaluate(element=>{const image=element instanceof HTMLImageElement?element:element.querySelector('img');return Boolean(image?.complete&&image.naturalWidth>0);}),{timeout:30_000}).toBe(true);
 const expected=new URL(path,preview);expect(await portrait.evaluate(element=>{const image=element instanceof HTMLImageElement?element:element.querySelector('img');const source=new URL(image?.currentSrc||image?.src||'');return source.pathname+source.search;})).toBe(expected.pathname+expected.search);
}


async function directoryProfile(page:Page){
 const response=await page.request.get('/api/public/transporter-directory');
 expect(response.ok()).toBe(true);
 const {items}=await response.json() as {items:Array<{handle:string;example:boolean;company:boolean;hasPublicProfile?:boolean}>};
 expect(items.length).toBeGreaterThan(0);
 expect(items.every(item=>item.example===true)).toBe(true);
 const listed=items.filter(item=>item.hasPublicProfile!==false);
 const profile=listed.find(item=>item.company)||listed[0];
 expect(profile).toBeTruthy();
 return profile;
}

test('native transporter cards retain real facts and destinations in readable bounded groups',async({page},info)=>{
 test.setTimeout(150_000);const truck=await directoryProfile(page),errors:string[]=[];page.on('pageerror',error=>errors.push(error.name));
 const widths=info.project.name==='mobile-chromium'?[390,320]:[1280];
 for(const width of widths){
  await page.setViewportSize({width,height:width===320?640:width===1280?900:844});await page.goto(`${preview}/transporter?handle=${encodeURIComponent(truck.handle)}`);
  const provider=await test.step(`public card: PROVIDER_PROJECTION_GET width=${width}`,async()=>{const providerResponse=await page.request.get(`/api/mobile/public/providers/${encodeURIComponent(truck.handle)}?view=map`);expect(providerResponse.ok()).toBe(true);const value=await providerResponse.json();expect(value.trucks).toEqual([]);return value;});await expect(page.getByRole('heading',{name:provider.name,exact:true})).toBeVisible({timeout:30_000});await bounded(page,page.getByRole('heading',{name:provider.name,exact:true}));
  expect(provider.exampleAccount).toBe(true);await expect(page.getByText('Example profile',{exact:true})).toHaveCount(1);
  if(provider.exampleAccount&&provider.youtubeId){
   await expect(page.getByRole('button',{name:'Play cover video',exact:true})).toBeVisible();
   await expect(page.locator('iframe[title="Cover video"]')).toHaveCount(0);
   await page.getByRole('link',{name:'Add to Network',exact:true}).click({trial:true});
  }
  expect(Object.values(provider.contacts).some(Boolean)).toBe(false);
  await expect(page.getByRole('button',{name:/^(Contact details|Call transporter|WhatsApp|Email transporter|Website)$/})).toHaveCount(0);
  await actualPortrait(page.locator('body'),provider.name,provider.image);
  await page.getByRole('button',{name:'Account documents',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Account documents',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Transporter profile',exact:true}).click();
  const map=page.getByTestId('profile-fleet-map');
  if(provider.exampleAccount){await expect(map.locator('.maplibregl-canvas')).toBeVisible();await bounded(page,map);}
  else await expect(map).toHaveCount(0);
  await expect(page.getByTestId('provider-fleet-disclosure')).toHaveCount(0);
  await page.screenshot({path:info.outputPath(`native-transporter-${width}.png`),scale:'css'});
  await page.getByRole('button',{name:'Report content',exact:true}).first().scrollIntoViewIfNeeded();await expect(page.getByRole('button',{name:'Report content',exact:true}).first()).toBeVisible();
 }
 expect(errors).toEqual([]);
});

test('native Capacity facts remain readable while details close and selected exit preserves applied filters',async({page},info)=>{
 test.setTimeout(150_000);
 const response=await page.request.get('/api/public/capacity?routeScope=CURRENT&exampleLocations=1');
 expect(response.status()).toBe(200);
 const payload=await response.json();
 expect(Array.isArray(payload.items)).toBe(true);
 const eligible=payload.items.filter((item:{current_signal_geometry_visible?:boolean})=>item.current_signal_geometry_visible!==false);
 expect(eligible.length).toBeGreaterThan(0);
 const signal=eligible.find((item:{assigned_driver_portrait_url?:string})=>item.assigned_driver_portrait_url)||eligible[0];
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.name));
 const percent=availableSpacePercent(signal.status,signal.available_percent,signal.available_percent_reported_at);
 const configurationLabel=signal.cargo_configuration;
 const hasLocation=signal.location_lat!=null&&signal.location_lng!=null&&['GPS','TELEMATICS','MOBILE','DEVICE_OBSCURED','EXAMPLE'].includes(signal.location_source);
 const header=page.getByTestId('capacity-vehicle-header');
 const closeDetail=page.getByRole('button',{name:'Close map signal details',exact:true}).or(page.getByTestId('capacity-side-inspector').getByRole('button',{name:'Back',exact:true}));
 for(const width of info.project.name==='mobile-chromium'?[390,320]:[1280]){
  await page.setViewportSize({width,height:width===320?640:width===1280?900:844});const params=new URLSearchParams({truck:signal.id});await page.goto(`${preview}/?${params}`);await expect(header).toBeVisible({timeout:45_000});
  await page.getByRole('button',{name:/^Vehicle filters/}).click();await page.getByRole('button',{name:'All vehicle types',exact:true}).click();await page.getByRole('checkbox',{name:configurationLabel,exact:true}).check();await page.getByRole('button',{name:'Close',exact:true}).click();
  const applied=page.waitForResponse(response=>{const url=new URL(response.url());return url.pathname==='/api/public/capacity'&&url.searchParams.get('vehicleCategory')===signal.cargo_configuration;});await page.getByRole('button',{name:'Show vehicles',exact:true}).click();const filterResponse=await applied;expect(filterResponse.status(),`Capacity filter HTTP status at ${width}px`).toBe(200);await expect(page.getByRole('progressbar',{name:'Loading vehicle availability',exact:true})).toHaveCount(0,{timeout:30_000});
  await expect(page.getByText('Example vehicles',{exact:true})).toHaveCount(0);
  const marker=page.locator('[data-marker-id]').getByRole('button',{name:new RegExp(percent===null?'Available space not reported':`Available space: ${percent}%`)});
  await expect(marker).toBeVisible();
  await expect(marker).not.toHaveAccessibleName(/Example location, Example location/);
  if(percent!==null)await expect(marker).toContainText(`${percent}%`);
  await expect(page.getByRole('button',{name:'Vehicle and driver',exact:true})).toHaveCount(0);
  await expect(header).toBeVisible();
  await bounded(page,header);
  const phone=info.project.name==='mobile-chromium';
  const signals=header.getByRole('button',{name:'Capacity signals',exact:true});
  if(phone){
   await expect(signals).toBeInViewport({ratio:1});
   await header.getByRole('button',{name:/^Vehicle details/}).click();
   await expect(page.getByRole('heading',{name:'Vehicle details',exact:true})).toBeVisible();
  }
  const details=phone?page:header;
  const people=[...new Set([signal.assigned_driver_first_name,signal.provider_handle?'@'+signal.provider_handle:signal.provider_name].filter(Boolean))].join(' · ');
  await expect(details.getByText(people,{exact:true})).toBeVisible();
  const profile=details.getByRole('link',{name:'Transporter profile',exact:true});
  const profileURL=new URL(await profile.getAttribute('href')||'',preview);
  expect(profileURL.pathname).toBe('/transporter');
  expect(profileURL.searchParams.get('handle')).toBe(signal.provider_handle);
  expect(profileURL.searchParams.has('vehicle')).toBe(false);expect(profileURL.searchParams.has('truck')).toBe(false);
  expect(profileURL.searchParams.get('origin')).toBe('capacity');
  await profile.click({trial:true});
  await page.screenshot({path:info.outputPath(`native-truck-details-${width}.png`),scale:'css'});
  if(phone)await closeDetail.click();
  const confirmation=page.getByText('Confirm availability directly.',{exact:true});
  await expect(confirmation).toHaveCount(signal.availability_geometry!=='ROUTE'&&signal.capacity_confirmation_needed?1:0);
  if(signal.account_is_demo){await expect(page.getByText('Example vehicle',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Call driver',exact:true})).toHaveCount(0);expect(signal.assigned_driver_phone).toBeNull();}
  await page.screenshot({path:info.outputPath(`native-truck-updates-${width}.png`),scale:'css'});
  if(phone)await signals.click();
  const location=page.getByRole('button',{name:'Current Location',exact:true});
  await expect(location).toHaveCount(hasLocation?1:0);
  if(hasLocation){
   await location.click();
   await expect(page.getByRole('heading',{name:'Current Location',exact:true})).toBeVisible();
   await expect(page.getByText(`Within ${signal.location_precision_km||20} km of the map pin`,{exact:true})).toBeVisible();
   await closeDetail.click();
   await expect(page.getByRole('heading',{name:'Current Location',exact:true})).toHaveCount(0);
   await expect(header).toBeVisible();
  }else if(phone)await closeDetail.click();
  await expect(page.getByRole('button',{name:'Back to map',exact:true})).toBeVisible();
  if(signal.availability_geometry==='ROUTE'){
   await expect(page.getByRole('button',{name:'View photo',exact:true})).toHaveCount(0);
   if(phone)await signals.click();
   await page.getByRole('button',{name:/^Current route/}).click();await expect(page.getByRole('heading',{name:'Current route',exact:true})).toBeVisible();
   // The accessible route always retains the full place names. The compact
   // stops omit the shared country only when every stop is domestic.
   const labels:string[]=signal.current_route_points.map((point:{label:string})=>point.label.trim());
   const route=page.getByLabel(labels.join(' → '),{exact:true});
   await expect(route).toBeVisible();
   const stops=route.locator(':scope > *');
   await expect(stops).toHaveCount(labels.length);
   const domestic=labels.length>1&&labels.every(name=>name.endsWith(', Ethiopia'));
   for(const [index,label] of labels.entries()){
    const city=domestic?label.replace(/, Ethiopia$/,''):label;
    await expect(stops.nth(index).getByText(city,{exact:true})).toBeVisible();
   }
   if(signal.capacity_confirmation_needed)await expect(confirmation).toBeVisible();
   if(signal.account_is_demo)await expect(page.getByRole('button',{name:'View photo',exact:true})).toBeVisible();
   await closeDetail.click();
  }
  await page.getByRole('button',{name:'Back to map',exact:true}).click();await expect(header).toHaveCount(0);await expect(page.locator('.maplibregl-canvas').first()).toBeVisible();
  await page.getByRole('button',{name:/^Vehicle filters/}).click();await expect(page.getByRole('button',{name:configurationLabel,exact:true})).toBeVisible();await page.getByRole('button',{name:'Close filters',exact:true}).click();
  await page.goto(`${preview}/transporter?handle=${encodeURIComponent(signal.provider_handle)}`);
  await expect(page.getByRole('heading',{name:signal.provider_name,exact:true})).toBeVisible({timeout:30_000});
  const fleet=page.getByTestId('profile-fleet-map');
  await expect(fleet.locator('.maplibregl-canvas')).toBeVisible();
  await expect(fleet.getByTestId('transporter-directory')).toBeVisible();
  await expect(fleet.getByText(/Available space:|Reserved capacity/)).toHaveCount(0);
  const selectedTruck=signal.id;
  const marketScope=page.waitForResponse(response=>{const url=new URL(response.url());return url.pathname==='/api/public/capacity'&&url.searchParams.get('provider')===signal.provider_handle&&url.searchParams.get('truck')===selectedTruck;});
  await page.goto(`${preview}/?${new URLSearchParams({provider:signal.provider_handle,truck:selectedTruck})}`);
  const market=await marketScope;expect(market.ok()).toBe(true);
  const selectedSignal=(await market.json()).items.find((item:{id:string})=>item.id===selectedTruck);expect(selectedSignal).toBeTruthy();
  await expect(header).toBeVisible();
  const incompatible=selectedSignal.cargo_configuration==='Pickup truck'?'Cargo van':'Pickup truck';
  await page.getByRole('button',{name:/^Vehicle filters/}).click();await page.getByRole('button',{name:'All vehicle types',exact:true}).click();await page.getByRole('checkbox',{name:incompatible,exact:true}).check();await page.getByRole('button',{name:'Close',exact:true}).click();
  const excluded=page.waitForResponse(response=>{const url=new URL(response.url());return url.pathname==='/api/public/capacity'&&url.searchParams.get('vehicleCategory')===incompatible;});await page.getByRole('button',{name:'Show vehicles',exact:true}).click();const excludedResult=await excluded;expect(excludedResult.ok()).toBe(true);expect((await excludedResult.json()).items.some((item:{id:string})=>item.id===selectedTruck)).toBe(false);
  await expect(page.getByRole('progressbar',{name:'Loading vehicle availability',exact:true})).toHaveCount(0,{timeout:30_000});await expect(header).toHaveCount(0);
 }
 expect(errors).toEqual([]);
});

test('web dispatch keeps vehicle identity and actions readable on phones',async({page},info)=>{
 test.setTimeout(120_000);const errors:string[]=[];page.on('pageerror',error=>errors.push(error.name));
 for(const width of info.project.name==='mobile-chromium'?[390,320]:[1280]){
  await page.setViewportSize({width,height:width===320?640:width===1280?900:844});
  const response=await page.request.get('/api/public/capacity?routeScope=CURRENT&exampleLocations=1');
  expect(response.ok()).toBe(true);
  const payload=await response.json();
  const signal=payload.items.find((item:{current_signal_geometry_visible?:boolean;location_lat?:number|null;location_lng?:number|null})=>item.current_signal_geometry_visible!==false&&item.location_lat!=null&&item.location_lng!=null);
  expect(signal).toBeTruthy();
  await page.goto(`/?view=private&truck=${encodeURIComponent(signal.id)}`);
  const identity=page.getByTestId('capacity-vehicle-identity');
  await expect(identity).toBeVisible({timeout:20_000});
  await bounded(page,identity);
  expect(signal.account_is_demo).toBe(true);
  await expect(page.getByText('Example vehicles',{exact:true})).toHaveCount(0);
  await expect(identity.getByText('Example vehicle',{exact:true})).toBeVisible();
  await expect(identity.locator('a[href^="tel:"]')).toHaveCount(0);
  expect(signal.assigned_driver_phone).toBeNull();
  await expect(identity.getByRole('link',{name:/^Call (driver|transporter)$/})).toHaveAttribute('href','/login?from=shared-capacity');
  await expect(identity.getByRole('link',{name:'Assign shipment',exact:true})).toHaveAttribute('href','/login?from=shared-capacity');
  await expect(identity.getByRole('link',{name:/Connect with Transporter|Add to Network/})).toHaveCount(0);
  // Each action needs its entire touch target available, including when the
  // identity wraps above it. Visibility alone does not catch clipped buttons.
  for(const action of await identity.locator('a,button').all()){
   await expect(action).toBeInViewport({ratio:.99});
   expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(44);
   await action.click({trial:true});
  }
  await page.screenshot({path:info.outputPath(`web-truck-details-${width}.png`),scale:'css'});
  const details=await dispatchVehicleDetails(page);
  await expect(details.getByRole('link',{name:'Transporter profile',exact:true})).toBeVisible();
  if(width<=760)await page.keyboard.press('Escape');
  const signals=await openDispatchSignals(page);
  await expect(signals).toHaveAccessibleName('Map details');
  await expect(signals.getByRole('button',{name:'Current Location',exact:true})).toBeVisible();
  expect(await signals.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
 }
 expect(errors).toEqual([]);
});

test('native card labels translate in Amharic and Oromo while public record content stays unchanged',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','One phone language review covers the changed native card labels.');test.setTimeout(180_000);await page.setViewportSize({width:390,height:844});
 const truck=await directoryProfile(page);const names={am:'አማርኛ',om:'Afaan Oromo'};let previous:Record<string,string>={};
 await page.goto(`${preview}/transporter?handle=${encodeURIComponent(truck.handle)}`);
 for(const locale of ['am','om'] as const){
  const column={am:1,om:2,so:3,ti:4}[locale],catalog={...JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8')),...Object.fromEntries(workflowRows.map(row=>[row[0],row[column]]))},t=(message:string)=>translateMessage(catalog,message);
  await page.getByRole('button',{name:translateMessage(previous,'Language'),exact:true}).click();await page.getByRole('radio',{name:names[locale],exact:true}).click();await page.getByRole('dialog').getByRole('button').click();await expect(page.getByRole('dialog')).toHaveCount(0);
  const providerResponse=await page.request.get(`/api/mobile/public/providers/${encodeURIComponent(truck.handle)}`);expect(providerResponse.ok()).toBe(true);const provider=await providerResponse.json();
  const summary=page.getByTestId('public-summary-card');
  const identity=summary.getByRole('heading',{name:provider.name,exact:true});await expect(identity).toBeVisible({timeout:30_000});await bounded(page,identity);
  const kind=transporterKindLabel(provider.operatingModel??(provider.isCompany?'FLEET_TRANSPORTER':null));
  await expect(identity.locator('..').getByText(t(kind),{exact:true})).toBeVisible();await expect(identity.locator('..').getByText('@'+provider.handle,{exact:true})).toBeVisible();
  await expect(page.getByTestId('profile-fleet-map')).toHaveCount(provider.exampleAccount?1:0);
  // Published record text retains its original values beside translated labels.
  if(provider.isCompany&&provider.headline)await expect(summary.getByText(provider.headline,{exact:true})).toBeVisible();
  if(provider.isCompany&&provider.about){
   await expect(page.getByTestId('profile-story').getByRole('heading',{name:t('About this transporter'),exact:true})).toBeVisible();
   const read=page.getByRole('button',{name:t('Read full story'),exact:true});
   if(await read.count()){
    await read.click();const about=page.getByRole('dialog');
    await expect(about.getByText(provider.about,{exact:true})).toBeVisible();
    await about.getByRole('button',{name:t('Transporter profile'),exact:true}).click();await expect(about).toHaveCount(0);
   }else await expect(page.getByTestId('profile-story').getByText(provider.about,{exact:true})).toBeVisible();
  }
  const contactLabels=[['phone','Call transporter'],['whatsapp','WhatsApp'],['email','Email transporter'],['website','Website']] as const;
  const hasContacts=Object.values(provider.contacts).some(Boolean);
  expect(await summary.getByRole('button',{name:t('Call transporter'),exact:true}).count()).toBe(provider.contacts.phone?1:0);
  if(hasContacts){
   await summary.getByRole('button',{name:t('Contact details'),exact:true}).click();const contacts=page.getByRole('dialog');await expect(contacts.getByRole('heading',{name:t('Contact details'),exact:true})).toBeVisible();
   for(const [field,label]of contactLabels)expect(await contacts.getByRole('button',{name:t(label),exact:true}).count()).toBe(provider.contacts[field]?1:0);
   await contacts.getByRole('button',{name:t('Transporter profile'),exact:true}).click();await expect(contacts).toHaveCount(0);await expect(identity).toBeVisible();
  }else{
   await expect(summary.getByRole('button',{name:t('Contact details'),exact:true})).toHaveCount(0);
   for(const [,label]of contactLabels)await expect(summary.getByRole('button',{name:t(label),exact:true})).toHaveCount(0);
  }
  await page.screenshot({path:info.outputPath(`native-transporter-${locale}-390.png`),scale:'css'});previous=catalog;
 }
});
