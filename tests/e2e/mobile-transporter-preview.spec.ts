import {expectSettledSheet} from './capacity-drawer-helper';
import {test,expect} from './browser-test';
import {publicWorkspaceIntro} from '../../src/lib/platform-copy.js';
import {auditProvider,checked,localAuditService} from './audit-helpers';
import {localMailpitNumericCode} from './mailpit-helper';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const preview='http://localhost:8084';
test.use({trace:'off',screenshot:'off'});

test('Expo visitors explore transporter roles and search public logistics profiles',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');
 test.setTimeout(90_000);
 const privateCalls:string[]=[];
 page.on('request',request=>{
  const path=new URL(request.url()).pathname;
  if(/\/api\/(?:(?:public\/logistics-directory\/)?connection|mobile\/(?:network|fleet|capacity)|capacity\/cargo-space-photos|account-connections|account-vehicle-shares)/.test(path))privateCalls.push(path);
 });
 await page.setViewportSize({width:320,height:730});
 await page.goto(preview);
 await page.getByRole('tab',{name:'Transporters',exact:true}).click();
 const map=page.getByTestId('fleet-dispatch-map');
 await expect(map.locator('.maplibregl-canvas')).toBeVisible({timeout:30_000});
 await expect(page.getByRole('heading',{name:publicWorkspaceIntro.mobile,exact:true})).toBeInViewport();
 await expect(page.getByLabel(publicWorkspaceIntro.description,{exact:true})).toHaveCount(0);
 await expect(page.getByText(publicWorkspaceIntro.description,{exact:true})).toHaveCount(0);
 await map.getByRole('button',{name:'List',exact:true}).click();
 await page.getByRole('button',{name:/Hino 500.*VEH-018/}).click();
 await expect(map.getByText(/Abdi Yusuf/)).toBeVisible();
 await expect(map.getByText('Available space: 25%',{exact:true})).toBeVisible();
 const button=(name:string)=>page.getByRole('button',{name,exact:true});
 const closeSheet=()=>button('Close').last().click();
 await map.getByRole('button',{name:'Manage vehicle',exact:true}).click();
 await expect(button('Edit vehicle')).toBeVisible();
 await expect(button('Manage partners')).toHaveCount(0);
 await expect(button('Invite a logistics team')).toHaveCount(0);
 await closeSheet();
 await map.getByRole('button',{name:'Capacity signals',exact:true}).click();
 await button('Vehicle sharing').click();
 await expect(page.getByText('Exclusive share',{exact:true})).toBeVisible();
 await expect(button('Invite a logistics team')).toHaveCount(0);
 await button('Back').click();
 await button('Manage vehicle capacity').click();
 const fleetSpace=page.getByLabel('Available space',{exact:true});
 await expect(fleetSpace).toHaveValue('25');
 await fleetSpace.fill('105');
 await expect(button('Sign in to publish')).toBeDisabled();
 await fleetSpace.fill('55');
 await expect(button('Sign in to publish')).toBeEnabled();
 await button('Dispatch updates').click();
 const pickupSlots=page.getByLabel('Pickup slots',{exact:true});
 await pickupSlots.fill('51');
 await expect(button('Sign in to publish')).toBeDisabled();
 await pickupSlots.fill('0');
 await page.getByRole('radio',{name:'Waiting at depot',exact:true}).click();
 await expect(button('Sign in to publish')).toBeEnabled();
 await expect(button('Sign in to publish')).toBeInViewport({ratio:0.99});
 await page.screenshot({path:info.outputPath('fleet-updates-320.png'),scale:'css'});
 await button('Back').click();
 await button('Manage vehicle capacity').click();
 await expect(fleetSpace).toHaveValue('25');
 await button('Dispatch updates').click();
 await expect(pickupSlots).toHaveValue('');
 await expect(page.getByRole('radio',{name:'Not reported',exact:true})).toHaveAttribute('aria-checked','true');
 await closeSheet();
 await expect(page.getByRole('tab',{name:/^(Drivers|GPS devices|Vehicles)$/})).toHaveCount(0);
 await map.getByRole('button',{name:'Manage vehicle',exact:true}).click();
 await button('Abdi Yusuf').click();
 await expect(button('Edit assignment and access')).toBeVisible();
 await button('Back').click();
 await expect(button('Edit vehicle')).toBeVisible();
 await closeSheet();
 await map.getByRole('button',{name:'Close',exact:true}).click();
 await map.getByRole('button',{name:'Multi Fleet Operator',exact:true}).click();
 await page.getByRole('radio',{name:'Self-Managed Driver',exact:true}).click();
 const driver=page.getByTestId('driver-home-preview');
 await expect(map).toHaveCount(0);
 await expect(driver.locator('.maplibregl-canvas')).toBeVisible();
 await expect(page.getByRole('heading',{name:publicWorkspaceIntro.mobile,exact:true})).toBeInViewport();
 await expect(driver.getByText('Example vehicle',{exact:true})).toBeVisible();
 const vehicleMarker=driver.locator('[data-marker-id="tracking-reported-truck"]');
 await expect(vehicleMarker.getByTestId('driver-space-badge')).toHaveText('60%');
 await expect(driver.getByText('Available space: 60%',{exact:true})).toHaveCount(0);
 const locationMarker=vehicleMarker.getByRole('button',{name:/Vehicle location.*Available space: 60%/});
 await expect(locationMarker).toBeInViewport({ratio:1});
 await locationMarker.press('Enter');
 await expect(button('Edit location source')).toBeVisible();
 await closeSheet();
 await expect(button('Manage vehicle')).toHaveCount(0);
 // All six signals float inside the map in a single row on a narrow phone.
 const toolbar=driver.getByTestId('driver-signal-toolbar');
 await expect(toolbar).toBeInViewport({ratio:1});
 const driverMap=await driver.locator('.maplibregl-canvas').first().boundingBox(),bar=await toolbar.boundingBox();
 expect(driverMap?.height).toBeGreaterThanOrEqual(200);
 expect(bar!.height).toBeLessThanOrEqual(60);
 expect(bar!.y).toBeGreaterThan(driverMap!.y);
 expect(bar!.y+bar!.height).toBeLessThanOrEqual(driverMap!.y+72);
 expect(bar!.width).toBeLessThan(driverMap!.width);
 expect(Math.abs(bar!.x+bar!.width/2-driverMap!.x-driverMap!.width/2)).toBeLessThanOrEqual(1);
 for(const name of ['Current capacity','Location','Preferred area','Planned route','Current trip photo','Who can see it?']){
  const control=toolbar.getByRole('button',{name,exact:true});
  await expect(control).toBeInViewport({ratio:1});
  await control.click({trial:true});
  const bounds=await control.boundingBox();
  expect(bounds!.height).toBeGreaterThanOrEqual(44);
  expect(bounds!.width).toBeGreaterThanOrEqual(44);
  expect(Math.abs(bounds!.y+bounds!.height/2-bar!.y-bar!.height/2)).toBeLessThanOrEqual(1);
 }
 await page.screenshot({path:info.outputPath('driver-expo.png'),scale:'css'});
 await button('Location').click();
 await expect(button('Edit location source')).toBeVisible();
 await expect(page.getByText('Within 10 km',{exact:true})).toBeVisible();
 await expect(page.getByText(/Addis Ababa · Driver’s phone/)).toBeVisible();
 await closeSheet();
 await button('Preferred area').click();
 await expect(button('Edit preferred area')).toBeVisible();
 await closeSheet();
 await button('Current trip photo').click();
 await expect(page.getByText('No photo yet',{exact:true})).toBeVisible();
 await expect(button('Take photo')).toBeVisible();
 await closeSheet();
 await button('Who can see it?').click();
 await expect(page.getByText('Can see capacity',{exact:true})).toHaveCount(2);
 await expect(button('Manage vehicle sharing')).toBeVisible();
 await closeSheet();
 await button('Planned route').click();
 await expect(page.getByText('Estimated space available: 60%',{exact:true})).toBeVisible();
 await expect(button('Take photo')).toHaveCount(0);
 await closeSheet();
 await button('Current capacity').click();
 await button('Edit current capacity').click();
 await page.getByRole('radio',{name:'Off Duty',exact:true}).click();
 await expect(page.getByLabel('Available space',{exact:true})).toHaveCount(0);
 await page.getByRole('radio',{name:'Partial',exact:true}).click();
 await page.getByLabel('Available space',{exact:true}).fill('103');
 await expect(button('Sign in to publish')).toBeDisabled();
 await page.getByLabel('Available space',{exact:true}).fill('35');
 await expect(button('Sign in to publish')).toBeEnabled();
 await button('Dispatch updates').click();
 await pickupSlots.fill('4');
 await page.getByRole('radio',{name:'Ready to load',exact:true}).click();
 await page.getByRole('radio',{name:'Full',exact:true}).click();
 await expect(button('Dispatch updates')).toHaveCount(0);
 await page.getByRole('radio',{name:'Partial',exact:true}).click();
 await button('Dispatch updates').click();
 await expect(pickupSlots).toHaveValue('');
 await expect(page.getByRole('radio',{name:'Not reported',exact:true})).toHaveAttribute('aria-checked','true');
 await closeSheet();
 await expect(vehicleMarker.getByTestId('driver-space-badge')).toHaveText('60%');
 await page.screenshot({path:info.outputPath('expo-transporter-preview-320.png'),scale:'css'});
 await page.getByRole('tab',{name:'Discover logistics providers',exact:true}).click();
 const search=page.getByRole('textbox',{name:'Name, username, city, route or service',exact:true});
 await expect(search).toHaveAttribute('placeholder','Name, city or service');
 await search.fill('@example-network-broker');
 const example=page.getByRole('link',{name:/@example-network-broker/});
 await expect(example).toBeVisible({timeout:25_000});
 await expect(page.getByRole('switch',{name:'Show example listings',exact:true})).toHaveCount(0);
 await example.click();
 await expect(page).toHaveURL(url=>url.pathname==='/logistics-provider'&&url.searchParams.get('handle')==='example-network-broker');
 await expect(page.getByText('@example-network-broker',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Call logistics provider',exact:true})).toHaveCount(0);
 await page.screenshot({path:info.outputPath('expo-logistics-public-profile-320.png'),scale:'css'});
 await page.getByRole('button',{name:'Back',exact:true}).click();
 await expect(search).toHaveValue('@example-network-broker');
 await example.click();
 await page.getByRole('button',{name:'Add to Network',exact:true}).click();
 await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
 expect(new URL(page.url()).searchParams.get('from')).toBe('partner-discovery');
 expect(new URL(page.url()).searchParams.has('continue')).toBe(false);
 expect(privateCalls).toEqual([]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test('Expo partners show the same vehicle access by role and require a real sign-in to change it',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');
 test.setTimeout(70_000);
 await page.setViewportSize({width:320,height:674});
 const privateCalls:string[]=[];
 page.on('request',request=>{
  const path=new URL(request.url()).pathname;
  if(/^\/api\/(?:mobile\/(?:network|fleet|capacity)|account-vehicle-shares|account-connections)/.test(path))privateCalls.push(path);
 });
 const button=(name:string|RegExp)=>page.getByRole('button',{name,exact:typeof name==='string'});
 const tab=(name:string)=>page.getByRole('tab',{name,exact:true});
 await page.goto(preview+'/for-transporters?view=partners');
 await expect(tab('Manage partners')).toHaveAttribute('aria-selected','true',{timeout:25000});
 await expect(page.getByText(publicWorkspaceIntro.mobileDescription,{exact:true}).filter({visible:true})).toBeVisible();
 await expect(button('Sign up')).toBeInViewport({ratio:1});
 await button(/^Riftline Logistics · 2 shared vehicles/).click();
 for(const status of ['Exclusive share','Can see capacity','Not shared'])await expect(page.getByText(status,{exact:true})).toBeVisible();
 await expect(button('Manage vehicle sharing')).toBeInViewport({ratio:1});
 await expectSettledSheet(button('Manage vehicle sharing'));
 await page.screenshot({path:info.outputPath('expo-preview-vehicle-sharing.png'),scale:'css'});
 await button('Close').last().click();
 await button('Multi Fleet Operator').click();
 await page.getByRole('radio',{name:'Solo Owner Operator',exact:true}).click();
 await expect(button(/^Riftline Logistics · 1 shared vehicle/)).toBeVisible();
 await tab('Manage Fleet').click();
 await expect(button('Solo Owner Operator')).toBeVisible();
 await tab('Manage partners').click();
 await button(/^Riftline Logistics · 1 shared vehicle/).click();
 await expect(page.getByText('Exclusive share',{exact:true})).toBeVisible();
 await expect(page.getByText(/VEH-0(14|18|21)/)).toHaveCount(0);
 await button('Manage vehicle sharing').click();
 await expect(page).toHaveURL(preview+'/account');
 expect(privateCalls).toEqual([]);
});

test('Expo signup starts with the audience of the selected workspace and can be changed',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');
 test.setTimeout(75_000);
 await page.setViewportSize({width:320,height:674});
 for(const [path,label,other] of [
  ['/','Plan freight with your transporters','Manage vehicles and share capacity'],
  ['/for-transporters','Manage vehicles and share capacity','Plan freight with your transporters'],
  ['/?view=private','Plan freight with your transporters','Manage vehicles and share capacity'],
 ]){
  await page.goto(preview+path);
  await expect(page.getByTestId('public-workspace-header').getByText('Sign up',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Sign up',exact:true}).click({timeout:25000});
  const choice=(name:string)=>page.getByRole('radio',{name,exact:true});
  await expect(choice(label)).toBeChecked();
  await expect(page.getByRole('button',{name:'Sign up',exact:true})).toHaveCount(0);
  const signin=page.getByRole('link',{name:'Sign in',exact:true});
  await expect(signin).toHaveAttribute('href',path.includes('private')?'/account?from=capacity':'/account');
  await choice(other).click();
  await expect(choice(other)).toBeChecked();
  await expect(choice(label)).not.toBeChecked();
  if(path.includes('private')){
   await page.setViewportSize({width:820,height:960});
   const email=page.getByLabel('Email',{exact:true});
   expect((await email.boundingBox())!.width).toBeLessThanOrEqual(480);
   await page.screenshot({path:info.outputPath('expo-signup-tablet.png'),scale:'css'});
   await signin.click();
   await expect(page).toHaveURL(preview+'/account?from=capacity');
   await expect(page.getByRole('button',{name:'Sign in',exact:true})).toHaveCount(0);
   await page.getByRole('button',{name:'Send code',exact:true}).click();
   await expect(page.getByText('Enter a valid email address.',{exact:true})).toBeVisible();
   await page.screenshot({path:info.outputPath('expo-signin-tablet.png'),scale:'css'});
  }
 }
});

test('Expo manager opens the selected vehicle’s sharing, returns to the map and checks a partner',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');
 test.setTimeout(120_000);
 const {expoFixtureLogin}=await import('./expo-fixture-login');
 const fixture=JSON.parse(readFileSync('resources/fixtures/managed-market.json','utf8'));
 const fleet=(fixture.tables||fixture).users.find((user:{name:string})=>user.name==='Sheger Freight Network Owner');
 await expoFixtureLogin(page,fleet.email);
 await page.setViewportSize({width:320,height:674});
 const writes:string[]=[];
 page.on('request',request=>{
  const path=new URL(request.url()).pathname;
  if(/^\/api\/(?:account-vehicle-shares|account-connections)/.test(path)&&request.method()==='POST')writes.push(path);
 });
 await page.goto(preview+'/for-transporters');
 const map=page.getByTestId('fleet-dispatch-map').filter({visible:true}).last();
 const retry=page.getByRole('button',{name:'Try again',exact:true}).first();
 await expect(map.or(retry)).toBeVisible({timeout:35000});
 if(await retry.isVisible())await retry.click();
 await expect(map).toBeVisible({timeout:35000});
 await map.getByRole('button',{name:'List',exact:true}).click();
 const choice=page.getByRole('button',{name:/LG-VEH-/}).last();
 const id=(await choice.getAttribute('aria-label'))!.match(/LG-VEH-[A-Za-z0-9-]+/)![0];
 await choice.click();
 await map.getByRole('button',{name:'Capacity signals',exact:true}).click();
 const share=page.getByRole('button',{name:'Who can see it?',exact:true});
 await expect(share).toBeVisible();
 await expectSettledSheet(share);
 await page.screenshot({path:info.outputPath('expo-manager-signals.png'),scale:'css'});
 await share.click();
 await expect(page.getByRole('heading',{name:new RegExp(id)})).toBeVisible({timeout:35000});
 await page.getByRole('button',{name:'Back',exact:true}).last().click();
 await expect(map.getByText(new RegExp(id)).first()).toBeVisible();
 await page.getByRole('tab',{name:'Manage partners',exact:true}).click();
 const shareVehicles=page.getByRole('button',{name:'Share vehicles',exact:true}).first();
 await expect(shareVehicles).toBeVisible({timeout:35000});
 await shareVehicles.click();
 await expect(page.getByText(/^(Can see capacity|Exclusive share|Exclusive share paused|Not shared) · /).first()).toBeVisible({timeout:30000});
 await expect(page.getByRole('textbox',{name:'Find a vehicle'})).toBeVisible();
 await page.screenshot({path:info.outputPath('expo-partner-access.png'),scale:'css'});
 expect(writes).toEqual([]);
});

test('Expo owner operator inspects their trip and publishing stops at sign-in',async({page})=>{
 const privateCalls:string[]=[];
 page.on('request',request=>{
  const path=new URL(request.url()).pathname;
  if(/^\/api\/(?:mobile\/(?:network|fleet|capacity)|capacity|account-vehicle-shares)/.test(path))privateCalls.push(path);
 });
 const button=(name:string)=>page.getByRole('button',{name,exact:true});
 const radio=(name:string)=>page.getByRole('radio',{name,exact:true});
 await page.goto(preview+'/for-transporters');
 await button('Multi Fleet Operator').click();
 await radio('Solo Owner Operator').click();
 await expect(page.getByTestId('driver-home-preview').locator('.maplibregl-canvas')).toBeVisible();
 await expect(button('Preferred route')).toBeVisible();
 await expect(button('Preferred area')).toHaveCount(0);
 await button('Current trip photo').click();
 await expect(page.getByLabel('Cargo space',{exact:true})).toBeVisible();
 await button('Close').last().click();
 await button('Current capacity').click();
 await expect(page.getByText(/Dawit Alemu/)).toBeVisible();
 await button('Edit current capacity').click();
 await radio('Empty').click();
 await expect(page.getByText('Available space: 100%',{exact:true})).toBeVisible();
 await radio('Full').click();
 await expect(page.getByText('Available space: 0%',{exact:true})).toBeVisible();
 await radio('Partial').click();
 await page.getByLabel('Available space',{exact:true}).fill('48');
 await button('Sign in to publish').click();
 await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
 expect(privateCalls).toEqual([]);
});

test('Expo matches logistics teams by service, vehicle and route on a narrow phone',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');
 test.setTimeout(100_000);
 await page.setViewportSize({width:320,height:740});
 const snap=async(name:string)=>{
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath(name+'.png'),scale:'css',caret:'initial'});
 };
 await page.goto(preview+'/for-transporters?view=directory',{waitUntil:'domcontentloaded'});
 const button=(name:string)=>page.getByRole('button',{name,exact:true});
 const link=page.getByRole('link',{name:/@chilalo-3pl/});
 await expect(link).toBeVisible({timeout:25_000});
 await snap('expo-directory');
 await button('Filters').click();
 const sheet=page.getByTestId('logistics-choices');
 await sheet.getByRole('checkbox',{name:'Third-party logistics'}).click();
 await expect(sheet.getByRole('checkbox',{name:'Third-party logistics'})).toBeChecked();
 await sheet.getByRole('button',{name:'Vehicle types needed'}).click();
 await sheet.getByRole('checkbox',{name:'Cargo van'}).click();
 await expect(sheet.getByRole('checkbox',{name:'Cargo van'})).toBeChecked();
 await sheet.getByRole('button',{name:'Vehicle types needed'}).click();
 await expect.poll(async()=>Math.round((await sheet.boundingBox())!.y)).toBeGreaterThanOrEqual(118);
 await snap('expo-criteria');
 await button('Route').last().click();
 for(const city of ['Adama','Asella']){
  await button('Choose a city').first().click();
  const prompt=page.getByRole('textbox',{name:'Search cities'});
  await expect(prompt).toHaveCount(1);await prompt.fill(city);
  const result=page.getByRole('button',{name:new RegExp('^'+city+'[, ]')}).first();
  // A cold local places endpoint can offer a retry while the route compiles.
  const retry=page.getByRole('dialog').filter({has:prompt}).getByRole('button',{name:'Retry',exact:true}).first();
  await expect(result.or(retry)).toBeVisible({timeout:25000});
  if(await retry.isVisible())await retry.click();
  await result.click({timeout:25000});
  await expect(prompt).toHaveCount(0);
 }
 for(const action of ['Adama, Ethiopia','Asella, Ethiopia','Apply filters'])await expect(button(action)).toBeInViewport({ratio:0.98});
 await snap('expo-direction');
 // Keep both exits visible after a rotation and preserve the staged route.
 await page.setViewportSize({width:640,height:320});
 for(const action of ['Close','Apply filters'])await expect(sheet.getByRole('button',{name:action,exact:true})).toBeInViewport({ratio:.99});
 await snap('expo-landscape');
 await page.setViewportSize({width:320,height:740});
 await expect(button('Asella, Ethiopia')).toBeInViewport({ratio:.98});
 await button('Apply filters').click();
 await expect(link).toBeVisible({timeout:25_000});
 await expect(page.getByRole('link',{name:/@abay-grain/})).toHaveCount(0);
 await snap('expo-results');
 await expect(button('Filters')).toBeVisible();
 await link.click();
 await expect(page.getByText('Routes served',{exact:true})).toBeVisible({timeout:25_000});
 await expect(button('Add to Network')).toBeInViewport({ratio:0.99});
 await snap('expo-detail');
 await button('Back').click();
 await expect(button('Clear filters')).toBeVisible();
 await button('Filters').click();
 await button('Clear route').click();
 await expect(sheet.getByRole('checkbox',{name:'Third-party logistics'})).toBeChecked();
 await expect(button('Choose a city')).toHaveCount(2);
 await sheet.getByRole('button',{name:'Close',exact:true}).click();
 await expect(sheet).toHaveCount(0);
 await expect(link).toBeVisible();
 await button('Clear filters').click();
 await expect(page.getByRole('link',{name:/@abay-grain/})).toBeVisible();
});

test('signed-out Expo profile links offer a safe sign-in handoff without previewing private records',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');
 test.setTimeout(75_000);
 await page.setViewportSize({width:320,height:640});
 for(const path of ['transporter','logistics-provider']){
  const handle='unlisted-private-record';
  await page.goto(`${preview}/${path}?handle=${handle}`);
  await expect(page.getByText('Sign in to view this profile.',{exact:true})).toBeVisible({timeout:25_000});
  await expect(page.getByText(new RegExp(handle))).toHaveCount(0);
  await expect(page.getByTestId('profile-fleet-map')).toHaveCount(0);
  await page.screenshot({path:info.outputPath(`expo-sign-in-${path}.png`),scale:'css'});
  const action=path==='transporter'?page.getByRole('link',{name:'Sign in',exact:true}):page.getByRole('button',{name:'Sign in',exact:true});
  await action.last().click();
  await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
  const destination=new URL(page.url()).searchParams;
  expect(destination.get('continue')).toContain(handle);
  expect(destination.get('from')).toBe(path==='transporter'?'app-link':'partner-discovery');
 }
});

test.describe('signed-in Expo logistics connections',()=>{
 test('the demo sign-in discards the example target and a member selects their own connection',async({page},info)=>{
  test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');
  test.setTimeout(120_000);
  const service=localAuditService(),handle='example-network-broker';
  const actor=await auditProvider(service,'native-logistics-connection',{managedExample:true});
  if(!/^[0-9a-f-]{36}$/.test(actor.id))throw Error('INVALID_AUDIT_ACTOR');
  try{
   await page.goto(`${preview}/logistics-provider?${new URLSearchParams({handle})}`);
   await page.getByRole('button',{name:'Add to Network',exact:true}).click();
   await page.getByLabel('Email',{exact:true}).fill(actor.email);
   const since=Date.now();
   await page.getByRole('button',{name:'Send code',exact:true}).click();
   await page.getByLabel('Sign-in code',{exact:true}).fill(await localMailpitNumericCode(actor.email,since,['Your Loadgistic sign-in code','Your Loadgistic signup code']));
   await page.getByRole('button',{name:'Sign in',exact:true}).last().click();
   // A demo handoff opens fresh discovery. Manage partners is for saved connections.
   await expect(page).toHaveURL(`${preview}/for-transporters?view=directory`,{timeout:30_000});
   expect(checked(await service.from('account_connections').select('status').eq('requested_by',actor.id))).toEqual([]);
   const search=page.getByRole('textbox',{name:'Name, username, city, route, service or business phone',exact:true});
   await expect(search).toHaveValue('');
   await search.fill('@'+handle);
   await page.getByRole('link',{name:/@example-network-broker/}).click();
   await expect(page).toHaveURL(url=>url.pathname==='/logistics-partner'&&url.searchParams.get('handle')===handle);
   const request=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/public/logistics-directory/connection'&&response.request().method()==='POST');
   await page.getByRole('button',{name:'Add to Network',exact:true}).click();
   expect((await request).status()).toBe(200);
   await expect(page.getByText('Connection pending',{exact:true})).toBeVisible();
   const relation=checked(await service.rpc('logistics_directory_connection',{actor_user_id:actor.id,target_handle:handle,request_connection:false}));
   expect(relation).toEqual({status:'PENDING',canRequest:false});
   const restored=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/auth/refresh',{timeout:25_000});
   await page.reload();
   expect((await restored).status()).toBe(200);
   await expect(page.getByText('Connection pending',{exact:true})).toBeVisible({timeout:25_000});
   await page.getByRole('tab',{name:'Manage partners',exact:true}).click();
   await page.getByRole('tab',{name:'Discover logistics providers',exact:true}).click();
   const knownAccounts=page.waitForResponse(response=>{
    const url=new URL(response.url());
    return url.pathname==='/api/business-directory'&&url.searchParams.get('includeExample')==='1';
   });
   await page.getByRole('button',{name:'Find a known account',exact:true}).click();
   await expect(page.getByRole('textbox',{name:'Find businesses',exact:true})).toBeVisible();
   const directory=await knownAccounts;
   expect(directory.ok()).toBeTruthy();
   const {items}=await directory.json() as {items:{example?:boolean}[]};
   await expect(page.getByText('Example profile',{exact:true}).filter({visible:true})).toHaveCount(items.filter(item=>item.example).length);
   await page.screenshot({path:info.outputPath('expo-member-partners.png'),scale:'css'});
  }finally{
   await page.goto('about:blank').catch(()=>{});
   checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
   // Service roles cannot delete relationships. Remove only this local synthetic actor's request.
   execFileSync('docker',['exec','supabase_db_loadgistic-local','psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',`DELETE FROM public.account_connections WHERE requested_by='${actor.id}'::uuid AND recipient_kind='BUSINESS' AND recipient_id=(SELECT id FROM public.business_workspaces WHERE handle='example-network-broker')`],{timeout:20_000,stdio:'pipe'});
   checked(await service.auth.admin.deleteUser(actor.id));
  }
 });
});

for(const member of [false,true]){
 test('Oromo fleet tabs keep words together on narrow phones for '+(member?'members':'guests'),async({page},info)=>{
  test.setTimeout(90_000);
  // Exercise narrow desktop windows as well as phones, with and without touch input.
  await page.setViewportSize({width:320,height:680});
  if(member){
    const {expoFixtureLogin}=await import('./expo-fixture-login');
    await expoFixtureLogin(page,'transporter@loadgistic.local');
  }
  await page.addInitScript(()=>{
    if(location.hostname==='localhost')sessionStorage.setItem('loadgistic.language.v1','om');
  });
  await page.goto(preview+'/for-transporters');
  await expect(page.getByTestId('fleet-dispatch-map').filter({visible:true}).last()).toBeVisible({timeout:35000});
  await page.evaluate(()=>document.fonts.ready);
  // The signed-in fleet has resource tabs. Guests explore a vehicle on
  // the map and switch between fleet management and partner discovery.
  const words=member?['Konkolaachistoota','Meeshaalee','Konkolaattota']:['Konkolaattota','Michoota','Barbaadi'];
  for(const word of words){
    const tabs=member?page.getByRole('tab',{name:new RegExp('^'+word+'( |$)')}):page.getByRole('tab').filter({hasText:word});
    await expect(tabs.first()).toBeVisible();
    // Wrapping halfway through a word can look fine to overflow checks.
    const lineCounts=await tabs.evaluateAll((nodes,word)=>nodes.map(node=>{
      const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
      for(let text=walker.nextNode();text;text=walker.nextNode()){
        const start=text.textContent!.indexOf(word);
        if(start<0)continue;
        const range=document.createRange();
        range.setStart(text,start);
        range.setEnd(text,start+word.length);
        return range.getClientRects().length;
      }
      return 0;
    }),word);
    for(const lines of lineCounts)expect(lines,word).toBe(1);
  }
  if(!member){
    const marker=page.getByRole('button',{name:/Isuzu FSR.*VEH-014/}).filter({visible:true}).last();
    await expect(marker).toBeVisible({timeout:20000});
    await expect.poll(()=>marker.evaluate(node=>Array.from(node.querySelectorAll('img')).some(img=>img.complete&&img.naturalWidth>0)),{timeout:20000}).toBe(true);
  }
  await page.screenshot({path:info.outputPath('fleet-tabs-om.png'),scale:'css'});
 });
}
