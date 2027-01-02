import {dispatchVehicleDetails,closeCompactDispatchSheet} from './capacity-drawer-helper';
import {expect,test} from './browser-test';
import {auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles,auditIdentity,auditLogin,auditProvider,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {workspaceIntroFor} from './workspace-intro-helper';
import {createProviderVehicle} from '../../src/lib/fleet.js';
import {publishProviderCapacity} from '../../src/lib/provider-capacity.js';
import {privateCapacityViewer} from './private-capacity-viewer-helper';
import {directorySearchEntry} from './directory-filter-helper';

test('Manage partners is a standalone broker workspace with a focused decision and map return',async({page},info)=>{
 test.setTimeout(90_000);
 if(info.project.use.isMobile)await page.setViewportSize({width:320,height:740});
 await auditLogin(page,'network-broker@loadgistic.local','/app/network');
 await page.goto('/?view=private');
 const main=page.getByRole('main');
 const partnerLink=page.getByRole('navigation',{name:info.project.use.isMobile?'Mobile navigation':'Site navigation'}).getByRole('link',{name:'Manage partners',exact:true});
 await expect(main.getByRole('button',{name:'Manage partners',exact:true})).toHaveCount(0);
 await expect(page.locator('.language-picker select')).toBeEnabled();
 await partnerLink.click();
 await expect(page).toHaveURL(/\/app\/network$/,{timeout:30000});
 await expect(partnerLink).toHaveAttribute('aria-current','page');
 await expect(main.getByRole('heading',{name:'Manage partners',level:1})).toBeVisible();
 await expect(main.locator('.leaflet-container')).toHaveCount(0);
 await expect(main.getByRole('heading',{name:'Connections',exact:true})).toBeVisible();
 await expect(main.getByRole('tab',{name:'Find transporters',exact:true})).toHaveCount(0);
 const discover=main.getByRole('link',{name:'Discover Transporters',exact:true});
 await expect(discover).toHaveAttribute('href','/?view=directory');
 const shared=main.getByRole('link',{name:'Shared vehicles',exact:true}).first();
 await expect(shared).toBeVisible({timeout:20000});
 const partner=main.locator('article').filter({has:page.getByRole('link',{name:'Shared vehicles',exact:true})}).first();
 await expect(partner.locator('header')).toContainText(/@[a-z0-9_-]+ · (Solo Owner Operator|Multi Fleet Operator|Self-Managed Driver)/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath('manage-partners.png')});
 if(info.project.use.isMobile){
  const languages=page.locator('.language-picker select');
  for(const [code,label] of [['am','አጋሮችን ያስተዳድሩ'],['om','Michoota bulchi']]){
   await languages.selectOption(code);
   await expect(main.getByRole('heading',{name:label,level:1})).toBeVisible();
   const compactLink=page.locator('.public-mobile-nav a[href="/app/network"]');
   await expect(compactLink).toHaveText(label);
   expect(await compactLink.evaluate(link=>link.scrollWidth<=link.clientWidth)).toBe(true);
   await page.screenshot({path:info.outputPath(`manage-partners-${code}.png`)});
  }
  await languages.selectOption('en');
  await expect(main.getByRole('heading',{name:'Manage partners',level:1})).toBeVisible();
 }
 await expect(main.getByRole('button',{name:'Invite a transporter',exact:true})).toHaveCount(0);
 const disconnect=main.locator('article').filter({has:page.getByRole('link',{name:'Shared vehicles',exact:true})}).first().getByRole('button',{name:'Disconnect',exact:true});
 await disconnect.click();
 const confirmation=page.getByRole('dialog',{name:'Disconnect',exact:true});
 await expect(confirmation).toContainText('Disconnecting stops vehicle access shared through this connection.');
 await page.screenshot({path:info.outputPath('disconnect-partner.png')});
 await confirmation.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(disconnect).toBeFocused();
 await shared.click();
 await expect(page).toHaveURL(url=>url.searchParams.get('view')==='private'&&Boolean(url.searchParams.get('provider')));
 if(info.project.use.isMobile){
  const lanes=main.getByRole('button',{name:'Saved lanes',exact:true});
  await expect(lanes).toBeInViewport();
  const tabs=main.getByRole('navigation',{name:'Capacity views'});
  expect((await lanes.boundingBox())!.y).toBeLessThan((await tabs.boundingBox())!.y+(await tabs.boundingBox())!.height);
 }
 await main.getByRole('navigation',{name:'Back',exact:true}).getByRole('link',{name:'Manage partners',exact:true}).click();
 await expect(page).toHaveURL(url=>url.pathname==='/app/network'&&Boolean(url.searchParams.get('workspace')),{timeout:30000});
 await expect(shared).toBeVisible({timeout:20000});
 await discover.click();
 await expect(page).toHaveURL(url=>url.pathname==='/'&&url.searchParams.get('view')==='directory',{timeout:30000});
 await expect(main.getByTestId('transporter-directory')).toBeVisible({timeout:20000});
 await expect(main.getByRole('textbox',{name:'Find transport accounts',exact:true})).toHaveCount(0);
 const handle='@abel-tesfaye-transport';
 const lookup=page.waitForResponse(response=>{const url=new URL(response.url());return url.pathname==='/api/account-directory'&&url.searchParams.get('q')===handle&&Boolean(url.searchParams.get('workspaceId'));});
 await page.goto('/?'+new URLSearchParams({view:'private',partners:'find',partnerQuery:handle}));
 await expect(page).toHaveURL(url=>url.pathname==='/app/network'&&url.searchParams.get('partners')==='find');
 await expect(main.getByRole('textbox',{name:'Find transport accounts',exact:true})).toHaveValue(handle);
 expect((await lookup).status()).toBe(200);
 await expect(main.getByText(handle,{exact:true})).toBeVisible();
 await page.goto('/?view=private&partners=find');
 await expect(page).toHaveURL(url=>url.pathname==='/'&&url.searchParams.get('view')==='directory');
});

test('a member sees the accepted relationship on the partner profile and can dispatch shared vehicles',async({page})=>{
 test.setTimeout(90_000);
 await auditLogin(page,'network-broker@loadgistic.local','/app/network');
 const partner=page.locator('main article').filter({has:page.getByRole('link',{name:'Shared vehicles',exact:true})}).first();
 const profile=partner.locator('header h2 a');
 await expect(profile).toBeVisible({timeout:20000});
 const shared=new URL((await partner.getByRole('link',{name:'Shared vehicles',exact:true}).getAttribute('href'))!,page.url());
 const handle=shared.searchParams.get('provider');
 expect(handle).toBeTruthy();
 await profile.click();
 await expect(page.locator('[data-relationship="ACCEPTED"]')).toBeInViewport({timeout:20000});
 await expect(page.locator('main')).not.toContainText(/Add to Network|Connect with Transporter/);
 await expect(page.locator('.provider-site-back a')).toHaveText('Manage partners');
 await page.locator('.provider-profile-actions').getByRole('link',{name:'Shared vehicles'}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('view')==='private'&&url.searchParams.get('provider')===handle);
 await expect(page.locator('[data-partner-scope]')).toContainText('@'+handle);
});

test('guest partners use the dispatch roster and preserve a searched partner on return',async({page})=>{
 test.setTimeout(90_000);
 const writes:string[]=[];
 page.on('request',request=>{
  const path=new URL(request.url()).pathname;
  if(/^\/api\/(account-connections|account-vehicle-shares|business-workspaces)/.test(path))writes.push(path);
 });
 await page.goto('/');
 await page.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Manage partners'}).click();
 const record=page.locator('main article').first();
 const profile=record.locator('h2 a');
 await expect(profile).toBeVisible({timeout:25000});
 const handle=new URL((await profile.getAttribute('href'))!,page.url()).pathname.slice(1);
 const search=page.getByRole('searchbox');
 await search.fill(handle);
 await expect(record).toContainText(handle);
 await profile.click();
 await expect(page.locator('[data-relationship="ACCEPTED"]')).toBeInViewport({timeout:20000});
 await expect(page.locator('.language-picker select')).toBeEnabled();
 await page.locator('.provider-site-back a').click();
 await expect(search).toHaveValue(handle);
 await record.getByRole('link',{name:/shared vehicle/}).click({timeout:25000});
 await expect(page).toHaveURL(url=>url.searchParams.get('view')==='private'&&'@'+url.searchParams.get('provider')===handle);
 await expect(page.locator('[data-partner-scope]')).toContainText(handle);
 await expect(page.locator('.capacity-truck-map-marker').first()).toBeVisible({timeout:20000});
 expect(writes).toEqual([]);
});

test('guest partners use a local retry and preserve the search when the roster is unavailable',async({page})=>{
 let recover=false;
 await page.route('**/api/public/capacity/providers',route=>route.fulfill(recover?
  {status:200,json:{items:[{handle:'blue-fleet',name:'Blue Fleet',vehicleCount:1}]}}:
  {status:503,json:{error:'Unavailable'}}));
 await page.goto('/?view=partners');
 const search=page.getByRole('searchbox');
 const retry=page.getByRole('alert').getByRole('button',{name:'Retry',exact:true});
 await expect(retry).toBeVisible();
 await search.fill('blue');
 await expect(page.getByRole('navigation',{name:'Capacity views'})).toBeVisible();
 await expect(page.locator('main article')).toHaveCount(0);
 recover=true;
 await retry.click();
 await expect(search).toHaveValue('blue');
 await expect(page.getByRole('link',{name:'1 shared vehicle',exact:true})).toHaveAttribute('href','/?view=private&provider=blue-fleet');
});

test('signed-out Dispatch shows partner actions without granting private network access',async({page,request})=>{
  test.setTimeout(60_000);
  await page.goto('/');
  await page.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Dispatch workflow',exact:true}).click();
  await expect(page).toHaveURL(/\/\?view=private$/,{timeout:30_000});
  await expect(page.getByRole('heading',{level:1,name:workspaceIntroFor(page).title,exact:true})).toBeVisible();
  const entry=page.getByTestId('private-capacity-entry');
  await expect(entry.getByRole('link',{name:'Build your own network',exact:true})).toHaveCount(0);
  await expect(entry.getByRole('link',{name:'Sign in',exact:true})).toHaveCount(0);
  const examples=await (await request.get('/api/public/capacity')).json();
  const sample=examples.items.find((item:{account_is_demo?:boolean})=>item.account_is_demo);
  expect(sample).toBeTruthy();
  await page.goto('/?view=private&truck='+sample.id);
  const vehicle=page.getByTestId('capacity-vehicle-identity');
  const dispatch=vehicle.getByRole('link',{name:'Assign shipment',exact:true});
  const call=vehicle.getByRole('link',{name:/^Call (driver|transporter)$/});
  const login='/login?from=shared-capacity';
  await expect(dispatch).toHaveAttribute('href',login);
  await expect(call).toHaveAttribute('href',login);
  await expect(entry.getByRole('link',{name:/Connect with Transporter|Add to Network/})).toHaveCount(0);
  await expect(entry.locator('a[href^="tel:"]')).toHaveCount(0);
  await dispatch.click();
  await expect(page).toHaveURL(url=>url.pathname+url.search===login);
  await expect(page.getByText('Sign in to see vehicles your transport partners share with you.',{exact:true})).toBeVisible();
  await expect(page.getByText('Sign in to add transporters to your network.',{exact:true})).toHaveCount(0);
  await page.goto('/?view=private');
  await page.getByTestId('public-session-action').getByRole('link',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(/\/login\?from=shared-capacity/);
  const signup=page.getByRole('link',{name:'Sign up',exact:true});
  await expect(signup).toHaveAttribute('href','/signup?audience=BUSINESS');
  await signup.click();
  await expect(page.getByRole('radio',{name:'Plan freight with your transporters',exact:true})).toBeChecked();
  await page.goto('/app/network');
  await expect(page).toHaveURL(/\/login/,{timeout:30_000});
  for(const url of ['/api/account-directory','/api/account-connections','/api/account-capacity']){
    const response=await request.get(url);
    expect([401,403]).toContain(response.status());
    expect(response.headers()['cache-control']).toMatch(/no-store/i);
  }
  expect((await request.get('/api/shared-capacity')).status()).toBe(410);
  expect((await request.post('/api/shared-capacity/otp',{data:{email:'visitor@example.test'}})).status()).toBe(410);
});

test('signed-in Dispatch starts the tracking request for the selected shared vehicle',async({page,isMobile})=>{
  test.setTimeout(100_000);
  const broker=await auditIdentity(localAuditService(),'network-broker@loadgistic.local');
  const signOut=await localSupportLogin(page,broker.id);
  try{
    await page.goto('/?view=private');
    const marker=page.locator('.capacity-truck-map-marker').first();
    await expect(marker).toBeVisible({timeout:40_000});
    await marker.click();
    const vehicle=page.getByTestId('capacity-vehicle-identity');
    await expect(vehicle).toBeVisible();
    await expect(vehicle.getByRole('link',{name:/Connect with Transporter|Add to Network/})).toHaveCount(0);
    const start=vehicle.getByRole('link',{name:'Assign shipment',exact:true});
    // A compact icon-only call target must never squeeze a desktop label into
    // a vertical column and stretch the entire row above the route.
    await expect.poll(()=>start.evaluate(el=>el.getBoundingClientRect().height)).toBeLessThanOrEqual(64);

    await expect(start).toHaveAttribute('href',/^\/app\/business\/tracking\?/);
    const destination=new URL((await start.getAttribute('href'))!,page.url());
    const number=destination.searchParams.get('vehicle');
    expect(number).toBeTruthy();
    await expect(vehicle).toContainText(number!);
    expect(destination.searchParams.get('workspace')).toBeTruthy();
    expect(destination.searchParams.get('vehicleId')).toBeTruthy();
    if(!isMobile){
      await page.getByRole('button',{name:'Current route',exact:true}).click();
      const routeStart=page.locator('.capacity-info-card').getByRole('link',{name:'Assign shipment',exact:true});
      await expect(routeStart).toBeVisible();
      await expect(start).toHaveCount(0);
      const routeUrl=new URL((await routeStart.getAttribute('href'))!,page.url());
      expect(routeUrl.searchParams.get('route')).toBeTruthy();
      expect(routeUrl.searchParams.get('vehicle')).toBe(number);
      await page.getByRole('button',{name:'Close map signal details',exact:true}).click();
      await expect(start).toHaveAttribute('href',destination.pathname+destination.search);
    }
    await start.click();
    await expect(page.getByRole('heading',{name:'Assign shipment',exact:true})).toBeVisible({timeout:40_000});
    await expect(page.getByText('Tracking starts when the transporter accepts your request.',{exact:true})).toBeVisible();
    await expect(page.getByText('Vehicle · '+number,{exact:true})).toBeVisible();
    await page.getByRole('link',{name:'Dispatch workflow',exact:true}).click();
    await expect(page.getByTestId('capacity-vehicle-identity')).toContainText(number!,{timeout:25_000});
  }finally{
    await signOut();
  }
});

test('provider manages private connections and vehicle sharing, then browses the public directory',async({page,request})=>{
  test.setTimeout(120_000);
  const service=localAuditService(),actor=await auditProvider(service,'network-nav');
  try{
  await localSupportLogin(page,actor.id);
  await page.goto('/app/network');
  await expect(page.getByRole('heading',{name:'Manage partners',level:1})).toBeVisible();
  const views=page.getByRole('tablist',{name:'Network views'});
  await expect(views.getByRole('tab',{name:'Find transporters'})).toHaveCount(0);
  await expect(views.getByRole('tab',{name:'Vehicle sharing'})).toBeVisible();
  expect((await page.request.get('/api/account-directory')).status()).toBe(403);
  const exampleRequests:string[]=[];
  page.on('request',request=>{const path=new URL(request.url()).pathname;if(path.startsWith('/api/')&&path.includes('capacity'))exampleRequests.push(path);});
  await expect(page.locator('a[href="/?view=example"]')).toHaveCount(0);
  await page.goto('/?view=example');
  await expect(page.getByRole('heading',{name:'Dispatch workflow',exact:true})).toBeVisible();
  const preview=page.getByTestId('private-capacity-entry');
  await expect(preview).toBeVisible();
  expect(exampleRequests.every(path=>path==='/api/public/capacity')).toBe(true);
  await preview.getByRole('link',{name:'Back to your workspace'}).click();
  await expect(page).toHaveURL(/\/app\/network$/);
  await expect(views.getByRole('tab',{name:'Connections'})).toHaveAttribute('aria-selected','true');
  await views.getByRole('tab',{name:'Vehicle sharing'}).click();
  await expect(views.getByRole('tab',{name:'Vehicle sharing'})).toHaveAttribute('aria-selected','true');
  await expect(page.getByRole('link',{name:'Shared with you'})).toHaveCount(0);
  await page.goto('/?view=private');
  await expect(page).toHaveURL(url=>url.pathname==='/app/home/vehicles'&&!url.search,{timeout:30_000});
  await expect(page.getByTestId('provider-home')).toHaveAttribute('data-view','vehicles');
  await expect(page.getByRole('navigation',{name:'Home views'})).toHaveCount(0);
  await page.goto('/?view=directory');
  await expect(page).toHaveURL(url=>url.pathname==='/app/home/market'&&!url.search,{timeout:30_000});
  await expect(page.getByTestId('provider-home')).toHaveAttribute('data-view','market');
  await expect(directorySearchEntry(page.getByTestId('transporter-directory'))).toBeVisible();
  const response=await page.request.get('/api/account-capacity');
  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toMatch(/no-store/i);
  expect(Array.isArray((await response.json()).items)).toBe(true);
  expect((await request.get('/api/account-capacity')).status()).toBe(401);
  }finally{
    await page.goto('about:blank');
    checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
    checked(await service.auth.admin.deleteUser(actor.id));
  }
});

test('Discover Transporters hides partners only for the selected business network',async({page,request})=>{
  test.setTimeout(120_000);
  const handle='fikru-desta-transport';
  const listing=await request.get(`/api/public/transporter-directory?handle=${handle}`);
  expect(listing.ok()).toBe(true);
  const {items:[provider]}=await listing.json();
  expect(provider?.handle).toBe(handle);
  const discoveryPath=`/?view=directory&q=${handle}`;
  const directory=page.getByTestId('transporter-directory');
  const result=directory.getByRole('button',{name:provider.name,exact:true});

  await page.goto(discoveryPath);
  await expect(result).toBeVisible({timeout:30000});

  const service=localAuditService();
  const broker=await auditIdentity(service,'network-broker@loadgistic.local');
  const enterprise=await auditIdentity(service,'network-enterprise@loadgistic.local');
  const discoveryResponse=()=>page.waitForResponse(response=>{
    const url=new URL(response.url());
    return url.pathname==='/api/account-connections'&&url.searchParams.get('view')==='discovery';
  });
  const signOutBroker=await localSupportLogin(page,broker.id);
  try{
    const connected=discoveryResponse();
    await page.goto(discoveryPath);
    const scopeResponse=await connected;
    expect(scopeResponse.status()).toBe(200);
    expect((await scopeResponse.json()).handles).toContain(handle);
    // The search and the membership read are independent. Wait for both.
    await expect(directory.getByRole('region',{name:'Loading transporters…'})).toHaveCount(0,{timeout:30000});
    await expect(directory.getByText('No accounts match this search.')).toBeVisible();
    await expect(result).toHaveCount(0);

    const wrongScope=new URL(scopeResponse.url());
    const context=checked(await service.rpc('business_workspace_context',{actor_user_id:enterprise.id}));
    const membership=context.workspaces.find((item:{id:string})=>item.id===context.selectedWorkspaceId);
    wrongScope.searchParams.set('workspaceId',membership.id);
    wrongScope.searchParams.set('membershipRevision',String(membership.membershipRevision));
    expect((await page.request.get(wrongScope.href)).status()).toBe(403);
    const staleScope=new URL(scopeResponse.url());
    staleScope.searchParams.set('membershipRevision',String(Number(staleScope.searchParams.get('membershipRevision'))+1));
    expect((await page.request.get(staleScope.href)).status()).toBe(409);

    await page.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Dispatch workflow',exact:true}).click();
    await expect(page.getByRole('heading',{level:1,name:'Dispatch workflow',exact:true})).toBeVisible();
    await page.getByRole('link',{name:'Manage partners',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Manage partners',level:1})).toBeVisible({timeout:20_000});
    await expect(page).toHaveURL(/\/app\/network$/);
    const partner=page.locator('main article').filter({hasText:`@${handle}`});
    const shared=partner.getByRole('link',{name:'Shared vehicles'});
    await expect(shared).toBeVisible();
    await shared.click();
    await expect(page).toHaveURL(url=>url.searchParams.get('provider')===handle);
    const returnPath=page.getByRole('navigation',{name:'Back',exact:true});
    await expect(returnPath.locator('[aria-current="page"]')).toHaveText('@'+handle);
    const reset=returnPath.getByRole('link',{name:'Show all transporters',exact:true});
    const unscoped=new URL(await reset.getAttribute('href')||'',page.url());
    expect(unscoped.searchParams.get('view')).toBe('private');
    expect(unscoped.searchParams.has('provider')).toBe(false);
    expect(unscoped.searchParams.has('vehicle')).toBe(false);
    await returnPath.getByRole('link',{name:'Manage partners',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Manage partners',level:1})).toBeVisible({timeout:20_000});
    await expect(page).toHaveURL(url=>url.pathname==='/app/network');
    await expect(partner.getByRole('link',{name:'Shared vehicles'})).toBeVisible();
  }finally{
    // Stop in-flight requests from the broker page before replacing browser cookies.
    await page.goto('about:blank',{waitUntil:'commit'});
    await signOutBroker();
  }

  const signOutEnterprise=await localSupportLogin(page,enterprise.id);
  try{
    const connected=discoveryResponse();
    await page.goto(discoveryPath);
    const scopeResponse=await connected;
    expect(scopeResponse.status()).toBe(200);
    expect((await scopeResponse.json()).handles).not.toContain(handle);
    await expect(result).toBeVisible({timeout:30000});
  }finally{await signOutEnterprise();}
});

test('Manage partners verifies uncertain decisions and clears rows after access is denied',async({page},info)=>{
 test.setTimeout(90000);
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:740});
 const service=localAuditService();
 const broker=await auditIdentity(service,'network-broker@loadgistic.local');
 const signOut=await localSupportLogin(page,broker.id);
 try{
  let readStatus=200;
  let writeCount=0;
  await page.route(url=>url.pathname==='/api/account-connections'&&!url.searchParams.has('view'),async route=>{
   if(route.request().method()==='PATCH'){
    writeCount++;
    readStatus=503;
    await route.fulfill({status:503,json:{error:{message:'Connection response unavailable'}}});
   }else if(readStatus!==200){
    await route.fulfill({status:readStatus,json:{error:{message:'Could not load connections. Try again.'}}});
   }else await route.continue();
  });
  await page.goto('/app/network');
  const partner=page.locator('main article').filter({hasText:'@fikru-desta-transport'});
  const disconnect=partner.getByRole('button',{name:'Disconnect'});
  const shared=partner.getByRole('link',{name:'Shared vehicles'});
  await expect(shared).toBeVisible({timeout:20000});
  await disconnect.click();
  const confirmation=page.getByRole('dialog',{name:'Disconnect'});
  await confirmation.getByRole('button',{name:'Disconnect'}).click();
  await expect(confirmation).toHaveCount(0);
  const recovery=page.getByRole('alert').filter({hasText:'Could not load connections. Try again.'});
  await expect(recovery).toBeVisible({timeout:20000});
  await expect(disconnect).toBeDisabled();
  readStatus=200;
  await recovery.getByRole('button',{name:'Retry'}).click();
  await expect(disconnect).toBeEnabled({timeout:20000});
  expect(writeCount).toBe(1);

  readStatus=403;
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect(recovery).toBeVisible({timeout:20000});
  await expect(partner).toHaveCount(0);
  await expect(shared).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }finally{
  await page.goto('about:blank',{waitUntil:'commit'});
  await signOut();
 }
});

test('the Dispatch map key and Saved lanes can be opened and dismissed with the keyboard',async({page},info)=>{
 test.setTimeout(90_000);
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:740});
 const service=localAuditService(),broker=await auditIdentity(service,'network-broker@loadgistic.local');
 const signOut=await localSupportLogin(page,broker.id);
 try{
  await page.goto('/?view=private',{waitUntil:'domcontentloaded'});
  const savedLanes=page.getByRole('dialog',{name:'Saved lanes'}),mapKey=page.locator('.public-map-legend');
  await expect(mapKey.locator('summary')).toBeVisible({timeout:30000});
  const laneButton=page.getByRole('button',{name:'Saved lanes',exact:true});
  await expect(laneButton).toBeEnabled();
  expect((await laneButton.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await laneButton.focus();await laneButton.press('Space');
  await expect(savedLanes).toBeVisible();
  await expect(savedLanes.getByRole('status')).toHaveCount(0,{timeout:30000});
  await page.screenshot({path:info.outputPath('dispatch-saved-lanes.png')});
  await page.keyboard.press('Escape');
  await expect(savedLanes).toHaveCount(0);
  await expect(laneButton).toBeFocused();
  {
   const disclosure=mapKey;
   const summary=disclosure.locator('summary');
   await expect(summary.locator('.app-disclosure-chevron')).toBeVisible();
   expect((await summary.boundingBox())?.height).toBeGreaterThanOrEqual(44);
   if(await disclosure.getAttribute('open')!==null)await summary.click();
   await summary.focus();await summary.press('Space');
   await expect(disclosure).toHaveJSProperty('open',true);
   await expect(summary.locator('.app-disclosure-chevron')).toHaveCSS('rotate','180deg');
   await page.screenshot({path:info.outputPath('dispatch-map-key.png')});
   await summary.press('Enter');
   await expect(disclosure).toHaveJSProperty('open',false);
  }
 }finally{await page.goto('about:blank',{waitUntil:'commit'});await signOut();}
});

test('public Capacity never returns privately shared vehicles',async({request})=>{
  test.setTimeout(180_000);
  let cursor='';
  for(let pageNumber=0;pageNumber<20;pageNumber+=1){
    const response=await request.get(`/api/public/capacity${cursor?`?cursor=${encodeURIComponent(cursor)}`:''}`,{
      maxRetries:1,
      timeout:45_000,
    });
    expect(response.status()).toBe(200);
    const result=await response.json();
    expect(result.items.every((item:any)=>item.current_signal_geometry_visible!==false&&item.current_signal_visibility==='PUBLIC_MARKET')).toBe(true);
    if(!result.nextCursor)return;
    cursor=result.nextCursor;
  }
  throw Error('Public Capacity cursor did not terminate within 20 pages.');
});

test('a connected recipient sees the exclusive badge only while the transporter limits the share',async({page,browser,request},testInfo)=>{
 test.setTimeout(150_000);
 const db=localAuditService(),owner=await auditProvider(db,'exclusive-vehicle');
 const ownerContext=await browser.newContext({baseURL:'http://127.0.0.1:3100',viewport:{width:1280,height:850}});
 const ownerPage=await ownerContext.newPage();
 let vehicleId='';
 let viewer:Awaited<ReturnType<typeof privateCapacityViewer>>|undefined;
 try{
  if(testInfo.project.name.includes('mobile'))await page.setViewportSize({width:320,height:720});
  vehicleId=(await createProviderVehicle(owner,{useBasis:'OWNED',make:'Isuzu',model:'NPR',plate:'EX-'+owner.suffix,cargoConfiguration:'Medium Box Truck',trailerInterchangeable:false})).id;
  await auditAssignAndPublishSelfDrivenVehicle(db,owner,vehicleId);
  checked(await db.from('company_pages').update({published:true}).eq('provider_profile_id',owner.provider_profile_id));
  const places=checked(await db.from('place_catalog').select('id,normalized_name').in('normalized_name',['addis ababa','adama']));
  const currentRoutePlaces=['addis ababa','adama'].map(name=>({placeRef:places.find((place:{normalized_name:string})=>place.normalized_name===name).id}));
  await publishProviderCapacity(owner,{vehicleId,status:'EMPTY',acceptedLoads:'BOTH',availabilityGeometry:'ROUTE',visibility:'PRIVATE',locationSource:'DEVICE_OBSCURED',approximateLat:9.03,approximateLng:38.76,locationPrecisionKm:20,currentRoutePlaces});
  viewer=await privateCapacityViewer(page,vehicleId);
  const signalPath=`/api/business-workspaces/${viewer.workspaceId}/capacity`;
  async function read(){
   const response=await page.request.get(signalPath);
   expect(response.ok()).toBe(true);
   const {items}=await response.json();
   const vehicle=items.find((item:{vehicle_id:string})=>item.vehicle_id===vehicleId);
   expect(vehicle).toBeTruthy();
   return vehicle;
  }
  const normal=await read();
  expect(normal.exclusive_to_workspace).not.toBe(true);
  await localSupportLogin(ownerPage,owner.id);
  await ownerPage.goto('/app/network?view=vehicles&vehicle='+vehicleId);
  await ownerPage.getByRole('button',{name:'Make exclusive',exact:true}).click();
  const limit=ownerPage.getByRole('dialog',{name:'Limit sharing to this workspace?'});
  await expect(limit).toBeVisible();
  await ownerPage.screenshot({path:testInfo.outputPath('owner-exclusive-share.png')});
  await limit.getByRole('button',{name:'Make exclusive',exact:true}).click();
  await expect(ownerPage.getByText('Exclusive share',{exact:true})).toBeVisible({timeout:30_000});
  expect((await read()).exclusive_to_workspace).toBe(true);

  const dispatchRoute='/?'+new URLSearchParams({view:'private',workspace:viewer.workspaceId,truck:normal.id});
  await page.goto(dispatchRoute);
  const identity=page.getByTestId('capacity-vehicle-identity');
  await expect(identity.getByText('Capacity shared only with your team',{exact:true})).toBeVisible({timeout:30_000});
  const details=await dispatchVehicleDetails(page);
  const documents=details.getByRole('button',{name:'Documents',exact:true});
  await expect(documents).toBeVisible();
  const identityBounds=await details.boundingBox(),documentBounds=await documents.boundingBox();
  expect(documentBounds!.x+documentBounds!.width).toBeLessThanOrEqual(identityBounds!.x+identityBounds!.width+1);
  await closeCompactDispatchSheet(page);
  if(testInfo.project.name.includes('mobile')){
   const map=page.getByRole('region',{name:'Dispatch workflow',exact:true}).locator('.leaflet-container');
   const marker=await map.locator('.capacity-truck-map-marker.selected').boundingBox();
   const zoom=await map.locator('.leaflet-control-zoom').boundingBox();
   const filter=await page.getByRole('button',{name:'Vehicle filters',exact:true}).boundingBox();
   expect(marker).not.toBeNull();expect(zoom).not.toBeNull();expect(filter).not.toBeNull();
   for(const control of [zoom!,filter!]){
    expect(marker!.x+marker!.width<=control.x||marker!.x>=control.x+control.width||marker!.y+marker!.height<=control.y||marker!.y>=control.y+control.height).toBe(true);
   }
  }

  await page.screenshot({path:testInfo.outputPath('recipient-exclusive-share.png')});
  const publicPage=await request.get('/api/public/capacity');
  expect(publicPage.ok()).toBe(true);
  const publicVehicles=(await publicPage.json()).items;
  expect(publicVehicles.some((item:{vehicle_id:string;exclusive_to_workspace?:boolean})=>item.vehicle_id===vehicleId||item.exclusive_to_workspace===true)).toBe(false);

  await ownerPage.getByRole('button',{name:'Allow other shares',exact:true}).click();
  await ownerPage.getByRole('dialog',{name:'Allow sharing with other workspaces?'}).getByRole('button',{name:'Allow other shares',exact:true}).click();
  await expect(ownerPage.getByRole('button',{name:'Make exclusive',exact:true})).toBeVisible({timeout:30_000});
  expect((await read()).exclusive_to_workspace).not.toBe(true);
  await page.reload();
  await expect(identity).toBeVisible({timeout:30_000});
  await expect(identity.getByText('Capacity shared only with your team',{exact:true})).toHaveCount(0);
 }finally{
  await ownerContext.close();
  await viewer?.cleanup();
  if(vehicleId){
   const reports=checked(await db.from('capacities').select('id').eq('vehicle_id',vehicleId));
   checked(await db.from('audit_logs').delete().in('entity_id',[vehicleId,...reports.map((row:{id:string})=>row.id)]));
   checked(await db.from('capacities').delete().eq('vehicle_id',vehicleId));
   checked(await auditDeleteVehicles(db,'id',vehicleId));
  }
  checked(await db.from('audit_logs').delete().eq('actor_user_id',owner.id));
  checked(await db.auth.admin.deleteUser(owner.id));
 }
});
