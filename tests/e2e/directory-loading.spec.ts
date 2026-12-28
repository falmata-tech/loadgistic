import {expect,test,type Locator,type Page,type TestInfo} from './browser-test';
import {auditIdentity,checked,localAuditService} from './audit-helpers';
import {localMailpitNumericCode} from './mailpit-helper';
import {localSupportLogin} from './provider-support-helper';

const directoryPath='/api/public/transporter-directory';
const openPhoneResults=(directory:Locator)=>directory.getByRole('button',{name:'Results',exact:true}).click();
const returnToPhoneMap=(directory:Locator)=>directory.getByRole('button',{name:'Back to map',exact:true}).click();

// Count the actual pages delivered to this guest, including follow-up cursors.
// The text box looks up rows in the list. Filters preview the entire map.
function observeDirectory(page:Page){
 const pages:import('playwright-core').Response[]=[];
 page.on('response',response=>{
  if(response.ok()&&new URL(response.url()).pathname===directoryPath&&response.headers()['content-type']?.includes('application/json'))pages.push(response);
 });
 return async()=>{
  const providers=new Map<string,string>();
  for(const response of pages){
   const {items}=await response.json();
   for(const item of items)providers.set(item.handle,item.operatingModel||(item.company?'FLEET_TRANSPORTER':''));
  }
  expect(providers.size).toBeGreaterThan(1);
  return [...providers.values()];
 };
}

test('signed-in Discover restores its map position and committed work after a Dispatch visit',async({page},info)=>{
 test.setTimeout(120_000);
 const service=localAuditService(),owner=await auditIdentity(service,'network-enterprise@loadgistic.local');
 const signOut=await localSupportLogin(page,owner.id);
 const narrow=info.project.name==='mobile-chromium';
 if(narrow)await page.setViewportSize({width:320,height:740});
 const tileZoom=()=>page.getByTestId('transporter-directory').locator('.leaflet-tile').last().evaluate(tile=>Number(new URL((tile as HTMLImageElement).src).pathname.split('/').at(-3)));
 try{
  await page.goto('/?view=directory&q=blueline',{waitUntil:'domcontentloaded'});
  const directory=page.getByTestId('transporter-directory'),tools=page.getByRole('navigation',{name:'Capacity views'});
  const search=directory.getByRole('textbox',{name:'Search transporters',exact:true});
  const provider=directory.getByRole('button',{name:'BlueLine Transport PLC',exact:true});
  await expect(provider).toBeVisible({timeout:30000});
  await search.fill('transport');
  if(narrow)await returnToPhoneMap(directory);
  await directory.getByRole('button',{name:'Filters',exact:true}).click();
  const filters=directory.getByTestId('directory-filters');
  await filters.getByRole('combobox',{name:'Transporter type',exact:true}).selectOption('Multi Fleet Operator');
  await filters.getByRole('button',{name:/^Show results/}).click();
  if(narrow)await openPhoneResults(directory);
  await expect(provider).toBeVisible();
  if(narrow)await returnToPhoneMap(directory);
  const initial=await tileZoom();
  await directory.getByRole('button',{name:'Zoom in',exact:true}).click();
  await expect.poll(tileZoom).toBe(initial+1);
  await page.screenshot({path:info.outputPath('discover-before-dispatch.png')});
  await tools.getByRole('link',{name:'Dispatch Vehicles',exact:true}).click();
  await expect(tools.getByRole('link',{name:'Dispatch Vehicles',exact:true})).toHaveAttribute('aria-current','page',{timeout:30000});
  await page.goBack();
  await expect(tools.getByRole('link',{name:'Discover Transporters',exact:true})).toHaveAttribute('aria-current','page',{timeout:30000});
  const appliedFilters=directory.getByRole('button',{name:'Filters (1)',exact:true});
  await expect(appliedFilters).toBeVisible();
  await expect.poll(tileZoom).toBe(initial+1);
  if(narrow){
   const filterBox=await appliedFilters.boundingBox(),zoomBox=await directory.getByRole('button',{name:'Zoom in',exact:true}).boundingBox();
   expect(zoomBox!.y).toBeGreaterThanOrEqual(filterBox!.y+filterBox!.height);
  }
  await page.screenshot({path:info.outputPath('discover-after-dispatch.png')});
  if(narrow)await openPhoneResults(directory);
  await expect(search).toHaveValue('transport');
  await expect(provider).toBeVisible({timeout:30000});
 }finally{await page.goto('about:blank',{waitUntil:'commit'});await signOut();}
});

test('signed-in Expo Discover Back returns to the vehicle and its searched fleet',async({page},info)=>{
 test.skip(process.env.LOADGISTIC_E2E_DIRECTORY_EXPO!=='1'||info.project.name!=='mobile-chromium','Expo requires a local phone-sized preview.');
 test.setTimeout(90_000);
 const service=localAuditService(),owner=await auditIdentity(service,'network-enterprise@loadgistic.local');
 const email=checked(await service.auth.admin.getUserById(owner.id)).user.email;
 const preview='http://localhost:8084';
 await page.setViewportSize({width:320,height:740});
 await page.goto(preview+'/account');
 await page.getByRole('textbox',{name:'Email',exact:true}).fill(email);
 const sentAfter=Date.now();
 await page.getByRole('button',{name:'Send code',exact:true}).click();
 await page.getByRole('textbox',{name:'Sign-in code',exact:true}).fill(await localMailpitNumericCode(email,sentAfter,['Your Loadgistic sign-in code','Your Loadgistic signup code']));
 await page.getByRole('button',{name:'Sign in',exact:true}).last().click();
 await expect.poll(()=>page.evaluate(()=>Boolean(sessionStorage.getItem('loadgistic.account.refresh.v1')))).toBe(true);
 await page.goto(preview+'/?view=directory');
 const directory=page.getByTestId('transporter-directory');
 await openPhoneResults(directory);
 const search=directory.getByRole('textbox',{name:'Search transporters',exact:true});
 await search.fill('blueline');
 const provider=directory.getByRole('button',{name:'BlueLine Transport PLC',exact:true});
 await provider.click({timeout:30000});
 const card=page.getByTestId('directory-provider-card');
 await card.getByRole('button',{name:'Expand details',exact:true}).click();
 const fleet=card.getByTestId('directory-fleet-list');
 await fleet.getByRole('button').first().click();
 const vehicle=await card.getByRole('heading').first().textContent();
 await page.screenshot({path:info.outputPath('discover-before-profile.png')});
 await card.getByRole('button',{name:'Expand details',exact:true}).click();
 await card.getByRole('link',{name:'View transporter profile',exact:true}).click();
 await expect(page.getByTestId('profile-fleet-map')).toBeVisible();
 await page.getByRole('button',{name:'Back · Discover Transporters',exact:true}).click();
 await expect(card.getByRole('heading').first()).toHaveText(vehicle!);
 await expect(directory.getByRole('progressbar',{name:'Loading map'})).toHaveCount(0,{timeout:30000});
 await page.screenshot({path:info.outputPath('discover-after-profile.png')});
 await card.getByRole('button',{name:'Fleet vehicles',exact:true}).click();
 await expect(card.getByRole('heading',{name:'BlueLine Transport PLC',exact:true})).toBeVisible();
 await card.getByRole('button',{name:'Find transporters',exact:true}).click();
 await expect(search).toHaveValue('blueline');
});

async function checkDirectoryReadRecovery(page:Page,info:TestInfo,runtime:'web'|'expo'){
  const roster=observeDirectory(page);
  let releaseFailure=()=>{},releaseRetry=()=>{},attempts=0,retrying=false;
  const failure=new Promise<void>(resolve=>{releaseFailure=resolve;});
  const retry=new Promise<void>(resolve=>{releaseRetry=resolve;});
  await page.route(url=>url.pathname===directoryPath,async route=>{
   attempts++;
   if(!retrying){await failure;await route.fulfill({status:503,json:{error:'Synthetic directory outage'}});return;}
   await retry;
   await route.continue();
  });
  try{
   await page.goto(runtime==='web'?'/?view=directory':'http://localhost:8084/',{waitUntil:'domcontentloaded'});
   const directory=page.getByTestId('transporter-directory');
   const bar=runtime==='web'?directory.locator('.map-loading-indicator'):directory.getByRole('progressbar',{name:'Loading map'});
   await expect.poll(()=>attempts,{timeout:30000}).toBeGreaterThan(0);
   await expect(bar).toBeVisible();
   await directory.getByRole('button',{name:'Filters',exact:true}).click();
   const pendingFilters=page.getByTestId('directory-filters');
   await expect(pendingFilters.getByRole('button',{name:'Show results',exact:true})).toBeVisible();
   await expect(pendingFilters.getByRole('button',{name:'Show results (0)',exact:true})).toHaveCount(0);
   await page.screenshot({path:info.outputPath('directory-filter-loading.png')});
   await pendingFilters.getByRole('button',{name:'Close',exact:true}).click();
   if(runtime==='web'){
    await expect(bar).toHaveText('Loading map');
    await expect(bar.locator('.loading-progress-track')).toHaveCSS('height','3px');
    await expect(bar).toHaveCSS('pointer-events','none');
    const phone=(page.viewportSize()?.width??1440)<=760;
    if(phone)await openPhoneResults(directory);
    const pendingResults=directory.getByRole('region',{name:'Loading transporters…'});
    await expect(pendingResults).toBeVisible();
    await expect(pendingResults).toHaveAttribute('aria-busy','true');
    await expect(pendingResults.locator('.skeleton-item')).toHaveCount(3);
    await expect(directory.getByRole('textbox',{name:'Search transporters'})).toBeVisible();
    await page.screenshot({path:info.outputPath('directory-results-placeholder.png')});
    if(phone)await returnToPhoneMap(directory);
   }
   await page.screenshot({path:info.outputPath('directory-loading.png')});
   releaseFailure();
   await expect(directory.getByText('Could not load transporters.').filter({visible:true}).first()).toBeVisible();
   await expect(bar).toHaveCount(0);
   await directory.getByRole('button',{name:'Filters',exact:true}).click();
   await expect(page.getByTestId('directory-filters').getByRole('button',{name:'Show results',exact:true})).toBeVisible();
   await page.getByTestId('directory-filters').getByRole('button',{name:'Close',exact:true}).click();
   const initialAttempts=attempts;
   retrying=true;
   await directory.getByRole('button',{name:'Retry',exact:true}).click();
   await expect.poll(()=>attempts,{timeout:30000}).toBeGreaterThan(initialAttempts);
   await expect(bar).toBeVisible();
   const successful=page.waitForResponse(response=>new URL(response.url()).pathname===directoryPath
    &&response.ok()&&response.headers()['content-type']?.includes('application/json'));
   releaseRetry();
   const {items}=await (await successful).json();
   expect(items.length).toBeGreaterThan(0);
   await expect(bar).toHaveCount(0,{timeout:30000});
   await expect(directory.getByText('Could not load transporters.',{exact:true})).toHaveCount(0);
   const search=directory.getByRole('textbox',{name:'Search transporters',exact:true});
   if(!await search.isVisible())await openPhoneResults(directory);
   await expect(search).toBeVisible();
   const provider=items.find((item:{handle:string})=>item.handle==='blueline-transport')??items[0];
   await expect(directory.getByRole('button',{name:provider.name,exact:true}).first()).toBeVisible();
   await search.fill(provider.handle);
   await expect(directory.getByRole('button',{name:provider.name,exact:true}).first()).toBeVisible();
   if(runtime==='web')await expect(directory.locator('button[aria-description^="@"]')).toHaveCount(1);
   if((page.viewportSize()?.width??1440)<=760)await returnToPhoneMap(directory);
   await directory.getByRole('button',{name:'Filters',exact:true}).click();
   await expect(page.getByTestId('directory-filters').getByRole('button',{name:`Show results (${(await roster()).length})`,exact:true})).toBeVisible();
   await page.screenshot({path:info.outputPath('directory-filter-recovered-query-count.png')});
   await page.getByTestId('directory-filters').getByRole('button',{name:'Close',exact:true}).click();
   await page.screenshot({path:info.outputPath('directory-recovered.png')});
  }finally{releaseFailure();releaseRetry();}
}

test('Discover shows the map loading bar and recovers after a failed read on web',async({page},info)=>{
 test.setTimeout(90_000);
 await checkDirectoryReadRecovery(page,info,'web');
});

test('Discover shows the map loading bar and recovers after a failed read on expo',async({page},info)=>{
 test.skip(process.env.LOADGISTIC_E2E_DIRECTORY_EXPO!=='1','Expo requires a running local preview on port 8084.');
 test.setTimeout(90_000);
 await checkDirectoryReadRecovery(page,info,'expo');
});

async function checkDirectoryFilterDraft(page:Page,info:TestInfo,runtime:'web'|'expo'){
  const roster=observeDirectory(page);
  const narrow=info.project.name==='mobile-chromium';
  if(narrow)await page.setViewportSize({width:320,height:740});
  await page.goto(runtime==='web'?'/?view=directory&q=blueline':'http://localhost:8084/?view=directory&q=blueline',{waitUntil:'domcontentloaded'});
  const directory=page.getByTestId('transporter-directory');
  const provider=directory.getByRole('button',{name:'BlueLine Transport PLC',exact:true});
  await expect(provider).toBeVisible({timeout:30000});
  const models=await roster();
  const search=directory.getByRole('textbox',{name:'Search transporters'});
  if(narrow){
   await returnToPhoneMap(directory);
   await expect(directory.getByRole('button',{name:'Results',exact:true})).toBeFocused();
  }
  const trigger=directory.getByRole('button',{name:'Filters',exact:true});
  const map=directory.locator('.leaflet-container');
  const mapBefore=runtime==='web'?await map.boundingBox():null;
  const backgroundControl=await (narrow?trigger:search).elementHandle();
  await trigger.focus();
  await trigger.press('Enter');
  const panel=(runtime==='web'?directory:page).getByTestId('directory-filters');
  const close=panel.getByRole('button',{name:'Close',exact:true});
  await expect(close).toBeFocused();
  expect(await backgroundControl?.evaluate(control=>{
   control.focus();return control.isConnected&&control.getBoundingClientRect().height>0&&document.activeElement!==control;
  })).toBe(true);
  if(runtime==='web'){
   await expect(page.getByRole('dialog',{name:'Filters',exact:true})).toBeVisible();
   expect(await panel.evaluate(element=>element.matches(':modal'))).toBe(true);
   expect(await map.boundingBox()).toEqual(mapBefore);
   await panel.evaluate(async element=>{await Promise.all(element.getAnimations().map(animation=>animation.finished));});
   const viewport=page.viewportSize()!,bounds=(await panel.boundingBox())!;
   expect(Math.abs(bounds.x+bounds.width/2-viewport.width/2)).toBeLessThanOrEqual(2);
   if(narrow){
    expect(Math.abs(bounds.y+bounds.height-viewport.height)).toBeLessThanOrEqual(2);
    expect(Math.abs(bounds.width-viewport.width)).toBeLessThanOrEqual(2);
    expect(bounds.height).toBeLessThanOrEqual(viewport.height*.73+1);
   }else{
    expect(Math.abs(bounds.y+bounds.height/2-viewport.height/2)).toBeLessThanOrEqual(2);
    expect(bounds.x).toBeGreaterThan(0);
   }
   expect(bounds.y).toBeGreaterThan(0);
   const from=panel.getByRole('combobox',{name:'From',exact:true}),to=panel.getByRole('combobox',{name:'To',exact:true});
   await expect(from).toBeVisible();await expect(to).toBeVisible();
   const [origin,destination]=await Promise.all([from.boundingBox(),to.boundingBox()]);
   expect(destination!.x).toBeGreaterThan(origin!.x+origin!.width);
   expect(Math.abs(destination!.y-origin!.y)).toBeLessThanOrEqual(2);
   await page.screenshot({path:info.outputPath('directory-filter-dialog.png'),scale:'css'});
   await panel.getByRole('combobox',{name:'Transporter type',exact:true}).selectOption('Multi Fleet Operator');
   const fleets=models.filter(type=>type==='FLEET_TRANSPORTER').length;
   expect(fleets).toBeGreaterThan(1);
   await expect(panel.getByRole('button',{name:`Show results (${fleets})`,exact:true})).toBeVisible();
   if(narrow){
    await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
    await page.mouse.wheel(0,480);
    await expect(panel.getByRole('combobox',{name:'Deliveries completed on Loadgistic',exact:true})).toBeInViewport();
   }
  }else{
   await expect(page.getByRole('dialog').filter({has:panel})).toBeVisible();
   await panel.getByRole('button',{name:'Transporter type · Any',exact:true}).click();
   await panel.getByRole('button',{name:'Multi Fleet Operator',exact:true}).click();
  }
  const apply=panel.getByRole('button',{name:/^Show results/});
  await expect(apply).toBeInViewport();
  expect((await apply.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(trigger).toBeFocused();
  if(narrow)await openPhoneResults(directory);
  await expect(search).toHaveValue('blueline');
  await expect(provider).toBeVisible();
  if(runtime==='web'){
   if(narrow)await returnToPhoneMap(directory);
   await trigger.click();
   const field=panel.getByRole('combobox',{name:'Transporter type',exact:true});
   await expect(field).toHaveValue('');
   await field.selectOption('Self-Managed Driver');
   const drivers=models.filter(type=>type==='SELF_MANAGED_DRIVER').length;
   expect(drivers).toBeGreaterThan(0);
   await expect(panel.getByRole('button',{name:`Show results (${drivers})`,exact:true})).toBeVisible();
   const bounds=(await panel.boundingBox())!;
   await page.mouse.click(bounds.x+bounds.width/2,bounds.y/2);
   await expect(panel).toHaveCount(0);
   await expect(trigger).toBeFocused();
   if(narrow)await openPhoneResults(directory);
   await expect(search).toHaveValue('blueline');
   await expect(provider).toBeVisible();
  }
  if(narrow)await returnToPhoneMap(directory);
  const zoom=directory.getByRole('button',{name:'Zoom in',exact:true});
  await expect(zoom).toBeVisible();
  expect((await zoom.boundingBox())?.width).toBeGreaterThanOrEqual(44);
  if(narrow)await openPhoneResults(directory);
  await search.fill('No Matching Local Test Transporter');
  await directory.getByRole('button',{name:'Clear search',exact:true}).click();
  await expect(search).toHaveValue('');
  await expect(provider).toBeVisible();
  await page.screenshot({path:info.outputPath('directory-search-recovered.png'),animations:'disabled'});
}

test('Discover cancels filter drafts, restores focus and clears an unmatched search on web',async({page},info)=>{
 await checkDirectoryFilterDraft(page,info,'web');
});

test('Discover cancels filter drafts, restores focus and clears an unmatched search on expo',async({page},info)=>{
 test.skip(process.env.LOADGISTIC_E2E_DIRECTORY_EXPO!=='1','Expo requires a running local preview on port 8084.');
 test.setTimeout(90_000);
 await checkDirectoryFilterDraft(page,info,'expo');
});

test('Discover keeps a selected transporter on a transient refresh failure and clears it on denial',async({page},info)=>{
 let status=200;
 await page.route(url=>url.pathname===directoryPath,route=>status===200?route.continue():route.fulfill({status,json:{error:'Synthetic directory refresh outcome'}}));
 await page.goto('/?view=directory&q=blueline',{waitUntil:'domcontentloaded'});
 const directory=page.getByTestId('transporter-directory');
 await directory.getByRole('button',{name:'BlueLine Transport PLC',exact:true}).click();
 const card=directory.getByTestId('directory-provider-card');
 await expect(card.getByRole('heading',{name:'BlueLine Transport PLC'})).toBeVisible();
 const refresh=async(next:number)=>{
  status=next;
  const requested=page.waitForResponse(response=>new URL(response.url()).pathname===directoryPath&&response.status()===next);
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await requested;
 };
 await refresh(503);
 await expect(directory.getByText('Showing previous results.',{exact:true})).toBeVisible();
 await expect(card.getByRole('heading',{name:'BlueLine Transport PLC'})).toBeVisible();
 await page.screenshot({path:info.outputPath('directory-selection-with-refresh-error.png')});
 await refresh(403);
 await expect(card).toHaveCount(0);
 await expect(directory.getByText('Showing previous results.',{exact:true})).toHaveCount(0);
});
