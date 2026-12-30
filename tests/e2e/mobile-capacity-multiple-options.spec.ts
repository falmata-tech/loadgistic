import {test,expect} from './browser-test';
import type {Page} from 'playwright-core';
import {VEHICLE_CONFIGURATIONS} from '../../src/lib/vehicle-configurations';
import {calendarDay,todayDate} from '../../src/lib/date-calendar';
import {capacityJourneyTime} from '../../src/lib/capacity-journey.js';
import {publicWorkspaceIntro} from '../../src/lib/platform-copy.js';
import {directoryResultsButton} from './directory-filter-helper';
import sharp from 'sharp';
import {writeFileSync} from 'node:fs';

const csv='Cargo van,Mini Box Truck';
const expoPreview='http://localhost:8084';
const selectedConfigurationLabels=['Cargo van','Mini Box Truck'];
async function configs(page:Page,info?:{outputPath:(name:string)=>string}){
 await page.getByRole('button',{name:'All vehicle types',exact:true}).click();
 await expect.poll(()=>page.locator('[role="checkbox"] img[src*="/vehicle-configurations/"]').evaluateAll((images,count)=>images.length===count&&images.every(image=>image instanceof HTMLImageElement&&image.complete&&image.naturalWidth>0),VEHICLE_CONFIGURATIONS.length),{timeout:30_000}).toBe(true);
 for(const name of selectedConfigurationLabels){const option=page.getByRole('checkbox',{name,exact:true});await option.check();await expect(option).toBeChecked();}
 if(info){
  for(const width of [390,320]){
   await page.setViewportSize({width,height:width===320?640:844});
   for(const name of selectedConfigurationLabels){
    const option=page.getByRole('checkbox',{name,exact:true});await option.scrollIntoViewIfNeeded();await expect(option).toBeChecked();
    const box=await option.boundingBox();expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(width);
    await page.screenshot({path:info.outputPath(`native-multiple-configuration-gallery-${width}-${name==='Cargo van'?'cargo':'box'}.png`),scale:'css'});
   }
  }
  await page.setViewportSize({width:390,height:844});
 }
 await expect(page.getByRole('button',{name:'Close',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Close',exact:true}).click();await expect(page.getByRole('button',{name:'2 vehicle types',exact:true})).toBeVisible();
 await expect(page.getByTestId('selected-vehicle-type-names')).toHaveText(selectedConfigurationLabels.join(' · '));
}
async function checkControls(page:Page){
 for(const label of ['Close filters','Reset vehicle filters','Show vehicles']){
  const button=page.getByRole('button',{name:label,exact:true});await button.click({trial:true});
  const box=await button.boundingBox(),viewport=page.viewportSize()!;expect(box!.height).toBeGreaterThanOrEqual(44);expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.y).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(viewport.width);expect(box!.y+box!.height).toBeLessThanOrEqual(viewport.height);
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(await page.getByRole('button',{name:'Show vehicles',exact:true}).evaluate(element=>getComputedStyle(element).backgroundColor)).toBe('rgb(21, 94, 239)');
}

async function mapPainted(page:Page){
 await expect(page.getByRole('progressbar',{name:'Loading vehicle availability',exact:true})).toHaveCount(0,{timeout:30_000});
 await expect.poll(async()=>{
  const box=await page.locator('.maplibregl-canvas').first().boundingBox();if(!box||box.width<100||box.height<100)return false;
  const stats=await sharp(await page.screenshot({clip:{x:box.x+box.width*.2,y:box.y+box.height*.25,width:box.width*.6,height:box.height*.5}})).stats();
  return stats.channels.slice(0,3).some(channel=>channel.mean<248&&channel.stdev>4);
 },{timeout:30_000,message:'The map must paint before a review capture.'}).toBe(true);
}

test('Expo cargo van selection loads its photo and matching public vehicles',async({page},info)=>{
 test.setTimeout(90_000);
 await page.goto(expoPreview+'/?view=private');
 await page.getByRole('button',{name:'Vehicle filters',exact:true}).click();
 await page.getByRole('button',{name:'All vehicle types',exact:true}).click();
 const car=page.getByRole('checkbox',{name:'Cargo van',exact:true});
 await car.check();
 await expect(car).toBeChecked();
 const photo=car.locator('img[src*="/vehicle-configurations/cargo-van.jpg"]');
 await expect.poll(()=>photo.evaluate(image=>image instanceof HTMLImageElement&&image.complete&&image.naturalWidth>0)).toBe(true);
 await car.scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath('expo-cargo-van-selected.png'),scale:'css'});
 await page.getByRole('button',{name:'Close',exact:true}).click();
 const filtered=page.waitForResponse(response=>{
  const url=new URL(response.url());
  return url.pathname==='/api/public/capacity'&&url.searchParams.get('vehicleCategory')==='Cargo van';
 });
 await page.getByRole('button',{name:'Show vehicles',exact:true}).click();
 const response=await filtered;
 expect(response.ok()).toBe(true);
 const {items}=await response.json();
 expect(items.length).toBeGreaterThan(0);
 expect(items.every((item:{cargo_configuration:string})=>item.cargo_configuration==='Cargo van')).toBe(true);
 await mapPainted(page);
 await page.screenshot({path:info.outputPath('expo-cargo-van-results.png'),scale:'css'});
});

test('Expo multi-option controls keep drafts and submit canonical groups plus document filters on narrow phones',async({page},info)=>{
 test.setTimeout(120_000);const requests:URL[]=[];
 page.on('request',request=>{const url=new URL(request.url());if(url.pathname==='/api/public/capacity')requests.push(url);});
 await page.setViewportSize({width:390,height:844});await page.goto(expoPreview+'/?view=private&q=Preserved%20people%20draft');
 await expect(page.getByRole('button',{name:'Vehicle filters',exact:true})).toBeVisible({timeout:45_000});await expect(page.getByRole('progressbar',{name:'Loading vehicle availability',exact:true})).toHaveCount(0,{timeout:30_000});
 await page.getByRole('button',{name:'Vehicle filters',exact:true}).click();await configs(page,info);
 await page.getByRole('button',{name:'Routes and preferred areas',exact:true}).click();
 await expect(page.getByRole('radio',{name:'Route',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Vehicle location',exact:true}).click();await page.getByRole('button',{name:'More filters',exact:true}).click();
 for(const label of ['Full truck','Shared space','Manually entered','Manual capacity location'])await expect(page.getByRole('checkbox',{name:label,exact:true})).toHaveCount(0);
 for(const label of ['Empty vehicle','Partly loaded','GPS device','Driver’s phone','Multiple pickups','Multiple drop-offs','Within 12 hours','More than 12 hours ago']){await page.getByRole('checkbox',{name:label,exact:true}).check();await expect(page.getByRole('checkbox',{name:label,exact:true})).toBeChecked();}
 await page.getByRole('checkbox',{name:'Business License',exact:true}).check();
 const expected={vehicleCategory:csv,status:'EMPTY,PARTIAL',locationSource:'GPS,MOBILE',stopOption:'MULTI_DROP,MULTI_PICK',freshness:'FRESH,UPDATE_NEEDED',ownerDocs:'BUSINESS_LICENSE'};
 expect(requests.every(url=>!Object.keys(expected).some(key=>url.searchParams.get(key)))).toBe(true);
 for(const width of [390,320]){
  await page.setViewportSize({width,height:width===320?640:844});await checkControls(page);
  await page.screenshot({path:info.outputPath(`native-multiple-filter-draft-${width}.png`),scale:'css'});
  await page.getByRole('button',{name:'Vehicle',exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath(`native-multiple-filter-top-${width}.png`),scale:'css'});
  const summary=page.getByRole('button',{name:'2 vehicle types',exact:true});await summary.scrollIntoViewIfNeeded();
  await expect(page.getByTestId('selected-vehicle-type-names')).toHaveText(selectedConfigurationLabels.join(' · '));
  await page.screenshot({path:info.outputPath(`native-multiple-configurations-selected-${width}.png`),scale:'css'});
 }
 const applied=page.waitForResponse(response=>{const url=new URL(response.url());return url.pathname==='/api/public/capacity'&&!url.searchParams.has('loadType')&&Object.entries(expected).every(([key,value])=>url.searchParams.get(key)===value&&url.searchParams.getAll(key).length===1);});
 await page.getByRole('button',{name:'Show vehicles',exact:true}).click();expect((await applied).ok()).toBe(true);
 await expect(page.getByRole('progressbar',{name:'Loading vehicle availability',exact:true})).toHaveCount(0,{timeout:30_000});
 await page.getByRole('button',{name:'Search transporters',exact:true}).click();await expect(page.getByRole('textbox',{name:'Search transporters',exact:true})).toHaveValue('Preserved people draft');await page.getByRole('button',{name:'Back to map',exact:true}).click();
 await page.getByRole('button',{name:/Vehicle filters/}).click();await page.getByRole('button',{name:'Reset vehicle filters',exact:true}).click();
 const reset=page.waitForResponse(response=>{const url=new URL(response.url());return url.pathname==='/api/public/capacity'&&!url.searchParams.has('loadType')&&!Object.keys(expected).some(key=>url.searchParams.get(key));});
 await page.getByRole('button',{name:'Show vehicles',exact:true}).click();expect((await reset).ok()).toBe(true);
 await expect(page.locator('.maplibregl-canvas').first()).toBeVisible();
});

test('Expo route and nearby filters use the same ranges and defaults as web',async({page,context},info)=>{
 test.setTimeout(120_000);await context.grantPermissions(['geolocation'],{origin:expoPreview});await context.setGeolocation({latitude:9.03,longitude:38.74});
 const requests:URL[]=[];page.on('request',request=>{const url=new URL(request.url());if(url.pathname==='/api/public/capacity')requests.push(url);});
 await page.setViewportSize({width:390,height:844});await page.goto(expoPreview+'/?view=private');
 await expect(page.getByRole('button',{name:'Vehicle filters',exact:true})).toBeVisible({timeout:45_000});await mapPainted(page);
 await page.getByRole('button',{name:'Vehicle filters',exact:true}).click();
 await page.getByRole('button',{name:'Vehicle location',exact:true}).click();
 await page.getByRole('button',{name:'Use my approximate area',exact:true}).click();
 await expect(page.getByRole('button',{name:'Update my approximate area',exact:true})).toBeVisible();
 const nearbyRadius=page.getByRole('radio',{name:'20 km',exact:true});await expect(nearbyRadius).toBeChecked();
 const chooseCity=async(city:string,label:'Origin'|'Destination')=>{
  const pickerLabel=page.getByText(label,{exact:true}).first(),picker=pickerLabel.locator('..');
  await picker.getByRole('button',{name:'Choose a city',exact:true}).click();
  const placeDialog=page.getByRole('dialog').filter({hasText:label}).last();
  await placeDialog.getByLabel('Search cities',{exact:true}).fill(city);
  const result=placeDialog.getByRole('button',{name:new RegExp(city,'i')}).first();await expect(result).toBeVisible({timeout:20_000});await result.click();
  await expect(picker.getByRole('button',{name:new RegExp(city,'i')})).toBeVisible();
 };
 await page.getByRole('button',{name:'Routes and preferred areas',exact:true}).click();
 await expect(page.getByRole('radio',{name:'Route',exact:true})).toHaveCount(0);
 await chooseCity('Addis Ababa','Origin');await chooseCity('Adama','Destination');
 const range=(label:string)=>page.getByText(label,{exact:true}).locator('..');
 await expect(range('Origin range').getByRole('radio',{name:'50 km',exact:true})).toBeChecked();
 await expect(range('Destination range').getByRole('radio',{name:'50 km',exact:true})).toBeChecked();
 await expect(range('Distance from my area').getByRole('radio',{name:'20 km',exact:true})).toBeChecked();
 await range('Origin range').getByRole('radio',{name:'25 km',exact:true}).click();
 await range('Destination range').getByRole('radio',{name:'100 km',exact:true}).click();
 await range('Origin range').scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('native-capacity-route-ranges.png'),scale:'css'});
 const applied=page.waitForResponse(response=>{const url=new URL(response.url());return url.pathname==='/api/public/capacity'&&url.searchParams.has('originPlaceRef')&&url.searchParams.has('destinationPlaceRef')&&url.searchParams.get('originRadiusKm')==='25'&&url.searchParams.get('destinationRadiusKm')==='100'&&url.searchParams.get('nearRadiusKm')==='20';});
 await page.getByRole('button',{name:'Show vehicles',exact:true}).click();expect((await applied).ok()).toBe(true);
 await expect.poll(()=>requests.some(url=>url.searchParams.get('originRadiusKm')==='25'&&url.searchParams.get('destinationRadiusKm')==='100'&&url.searchParams.get('nearRadiusKm')==='20')).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('Expo private Capacity requires an account instead of an email code',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto(expoPreview+'/capacity?view=private');
 await expect(page.getByLabel('Email verification code')).toHaveCount(0);
 const denied=await page.request.get('/api/mobile/visitor/capacity/signals');
 expect(denied.status()).toBe(410);
 expect(await denied.json()).toMatchObject({error:{code:'ACCOUNT_REQUIRED'}});
});

test('Expo filter layouts preserve the map and fit full journey controls at 320 pixels',async({page},info)=>{
 test.setTimeout(120_000);
 await page.setViewportSize({width:320,height:640});
 await page.goto(expoPreview+'/?view=directory');
 const directory=page.getByTestId('transporter-directory');
 await expect(directory.locator('[data-marker-id]').first()).toBeVisible({timeout:45_000});
 await directoryResultsButton(directory).click();
 const search=directory.getByRole('textbox',{name:'Search transporters',exact:true});
 await search.fill('blueline');
 await expect(directory.getByRole('button',{name:'BlueLine Transport PLC',exact:true})).toBeVisible();
 await directory.getByRole('button',{name:'Back to map',exact:true}).click();
 const directoryMap=directory.locator('.maplibregl-canvas'),originalMapBox=await directoryMap.boundingBox();
 const originalDirectoryCanvas=await directoryMap.elementHandle();
 await directory.getByRole('button',{name:'Filters',exact:true}).click();
 const directoryPanel=page.getByTestId('directory-filters');
 await expect(directoryPanel.getByRole('heading',{name:'Filters',exact:true})).toBeVisible();
 // Native measureInWindow resolves after the sheet mounts. The original map
 // must stay fixed while the sheet reserves its toolbar and map context.
 await expect.poll(async()=>{
  const box=await directoryPanel.boundingBox();
  return box&&originalMapBox?box.y-originalMapBox.y:0;
 }).toBeGreaterThanOrEqual(28);
 const mapBox=await directoryMap.boundingBox();
 await page.screenshot({path:info.outputPath('discover-filters-map-context-320.png'),scale:'css',animations:'disabled'});
 expect(mapBox).toEqual(originalMapBox);
 expect(await originalDirectoryCanvas!.evaluate(canvas=>canvas.isConnected&&canvas.getBoundingClientRect().height>0)).toBe(true);
 await expect(page.getByTestId('directory-filter-backdrop')).toHaveCSS('background-color','rgba(11, 29, 58, 0.12)');
 await expect(directoryPanel.getByRole('button',{name:/^Show results/})).toBeInViewport();
 await directoryPanel.getByRole('button',{name:'Close',exact:true}).click();
 await expect(directory.getByRole('button',{name:'Filters',exact:true})).toBeFocused();
 await directoryResultsButton(directory).click();
 await expect(search).toHaveValue('blueline');

 await page.goto(expoPreview+'/?view=private');
 const dispatch=page.getByTestId('capacity-map-workspace');
 const dispatchCanvas=dispatch.locator('.maplibregl-canvas');
 await expect(dispatchCanvas).toBeVisible({timeout:45_000});await mapPainted(page);
 const originalDispatchMap=await dispatchCanvas.boundingBox(),originalDispatchCanvas=await dispatchCanvas.elementHandle();
 await expect(page.getByText(publicWorkspaceIntro.description,{exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Vehicle filters',exact:true}).click();
 const panel=page.getByTestId('dispatch-filter-dialog');
 await expect(panel.getByRole('heading',{name:'Vehicle filters',exact:true})).toBeVisible();
 // Modal's fade must finish before judging map context or pointer stacking.
 await expect.poll(()=>panel.evaluate(element=>{
  for(let current:Element|null=element;current;current=current.parentElement){
   if(Number(getComputedStyle(current).opacity)!==1)return false;
   if(current.getAnimations().some(animation=>animation.playState==='running'||animation.pending))return false;
  }
  return true;
 })).toBe(true);
 const panelBox=await panel.boundingBox(),dispatchMap=await dispatchCanvas.boundingBox();
 await expect(page.getByText(publicWorkspaceIntro.description,{exact:true})).toHaveCount(0);
 expect(await originalDispatchCanvas!.evaluate(element=>element.isConnected)).toBe(true);
 const geometry=await panel.evaluate(element=>{
  const ancestors=[];
  for(let current:Element|null=element;current;current=current.parentElement){
   const style=getComputedStyle(current),box=current.getBoundingClientRect();
   ancestors.push({tag:current.tagName,role:current.getAttribute('role'),testId:current.getAttribute('data-testid'),
    x:box.x,y:box.y,width:box.width,height:box.height,opacity:style.opacity,zIndex:style.zIndex,position:style.position});
  }
  return {ancestors};
 });
 const pointer=[];
 for(const [name,target] of [['heading',panel.getByRole('heading',{name:'Vehicle filters',exact:true})],['submit',panel.getByRole('button',{name:'Show vehicles',exact:true})]] as const){
  const box=await target.boundingBox();expect(box).not.toBeNull();
  const owned=await panel.evaluate((element,point)=>element.contains(document.elementFromPoint(point.x,point.y)),{x:box!.x+box!.width/2,y:box!.y+box!.height/2});
  pointer.push({name,box,owned});
 }
 writeFileSync(info.outputPath('dispatch-filter-geometry.json'),JSON.stringify({viewport:page.viewportSize(),originalMap:originalDispatchMap,map:dispatchMap,panel:panelBox,...geometry,pointer},null,2));
 await page.screenshot({path:info.outputPath('dispatch-filters-settled-before-geometry-320.png'),scale:'css',animations:'disabled'});
 expect(panelBox!.y-dispatchMap!.y).toBeGreaterThanOrEqual(28);
 await expect(page.getByTestId('dispatch-filter-backdrop')).toHaveCSS('background-color','rgba(11, 29, 58, 0.12)');
 await checkControls(page);
 await page.screenshot({path:info.outputPath('dispatch-filters-map-context-320.png'),scale:'css'});
 await panel.getByRole('button',{name:'Close filters',exact:true}).click();
 await expect(panel).toHaveCount(0);
 await expect(page.getByText(publicWorkspaceIntro.description,{exact:true})).toHaveCount(0);
 expect(await originalDispatchCanvas!.evaluate(element=>element.isConnected)).toBe(true);
 await expect.poll(()=>dispatchCanvas.boundingBox()).toEqual(originalDispatchMap);
 // Live clusters can occupy the canvas centre. Verify the dismissed modal
 // releases an actual patch of map without clicking through a vehicle pin.
 const exposedMapPoint=await dispatchCanvas.evaluate(canvas=>{
  const {x,y,width,height}=canvas.getBoundingClientRect();
  for(const fy of [.5,.65,.35,.75])for(const fx of [.5,.25,.75,.1,.9]){
   const left=Math.round(width*fx),top=Math.round(height*fy);
   if(document.elementFromPoint(x+left,y+top)===canvas)return {x:left,y:top};
  }
  return null;
 });
 expect(exposedMapPoint).not.toBeNull();
 await dispatchCanvas.click({trial:true,position:exposedMapPoint!});
 await page.getByRole('button',{name:'Vehicle filters',exact:true}).click();
 await expect(panel.getByRole('heading',{name:'Vehicle filters',exact:true})).toBeVisible();
 await panel.getByRole('button',{name:'Routes and preferred areas',exact:true}).click();
 const zone='Africa/Addis_Ababa',day=todayDate(new Date(),zone);
 const {label:dateLabel,ethiopian}=calendarDay(day,'en',{timeZone:zone});
 const calendarLabel=ethiopian?`${dateLabel}, Ethiopian calendar: ${ethiopian.label}`:dateLabel;
 for(const [bound,clockLabel,hour,minute,period] of [['Depart after','Departure (EAT)','9','10','AM'],['Arrive by','Arrival (EAT)','4','40','PM']] as const){
  await panel.getByRole('button',{name:bound+': Choose date',exact:true}).click();
  const calendar=page.getByTestId('journey-calendar');
  if(period==='AM')await calendar.getByRole('button',{name:'Month',exact:true}).click();
  const dayButton=calendar.getByRole('button',{name:calendarLabel,exact:true});
  await expect(dayButton).toBeVisible();
  if(period==='AM'){
   const cell=await dayButton.boundingBox();expect(cell!.width).toBeGreaterThanOrEqual(43.95);expect(cell!.height).toBeGreaterThanOrEqual(44);
   await page.screenshot({path:info.outputPath('dispatch-journey-calendar-320.png'),scale:'css',animations:'disabled'});
  }
  await dayButton.click();
  await expect(panel.getByRole('button',{name:bound+': '+dateLabel,exact:true})).toBeVisible();
  await panel.getByRole('button',{name:clockLabel+': Choose time',exact:true}).click();
  const clock=page.getByTestId('journey-clock');
  for(const [label,value] of [['Hour',hour],['Minute',minute]]){
   const input=clock.getByRole('textbox',{name:label,exact:true});
   await input.click();await expect(input).toBeFocused();
   await input.press('ControlOrMeta+a');await input.pressSequentially(value);
   await expect(input).toHaveValue(value);
  }
  await clock.getByRole('radio',{name:period,exact:true}).click();
  for(const action of [period,'Apply']){
   const target=clock.getByRole(action===period?'radio':'button',{name:action,exact:true});
   const targetBox=await target.boundingBox();expect(targetBox!.width).toBeGreaterThanOrEqual(44);expect(targetBox!.height).toBeGreaterThanOrEqual(44);
   await expect(target).toBeInViewport();
  }
  if(period==='PM')await page.screenshot({path:info.outputPath('dispatch-journey-clock-320.png'),scale:'css',animations:'disabled'});
  const apply=clock.getByRole('button',{name:'Apply',exact:true});
  await expect(apply).toBeEnabled();await apply.click();
  await expect(panel.getByRole('button',{name:clockLabel+`: ${hour}:${minute} ${period}`,exact:true})).toBeVisible();
 }
 await checkControls(page);
 await page.screenshot({path:info.outputPath('dispatch-journey-bounds-320.png'),scale:'css'});
 const applied=page.waitForResponse(response=>{
  const url=new URL(response.url());
  return url.pathname==='/api/public/capacity'&&url.searchParams.get('departAfter')===capacityJourneyTime(day+'T09:10')&&url.searchParams.get('arriveBy')===capacityJourneyTime(day+'T16:40');
 });
 await panel.getByRole('button',{name:'Show vehicles',exact:true}).click();
 expect((await applied).ok()).toBe(true);
 await expect(panel).toHaveCount(0);
 await expect(page.getByText(publicWorkspaceIntro.description,{exact:true})).toHaveCount(0);
});
