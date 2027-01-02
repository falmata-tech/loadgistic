import {directoryResultsButton,exercisePublicDirectoryFilters,expandPhoneDirectoryDetails} from './directory-filter-helper';
import {test,expect} from './browser-test';
import {publicWorkspaceIntro} from '../../src/lib/platform-copy.js';
const preview=process.env.EXPO_WEB_BASE_URL||'http://localhost:8084';
test('Expo discovery and private example map keep business signup reachable at phone sizes',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium');test.setTimeout(120_000);
 const discovery='&'+new URLSearchParams({continue:'/?view=private&partners=find'});
 const connectLogin='/account?from=capacity'+discovery,connectSignup='/signup?from=capacity&setup=business'+discovery;
 const duplicateKeys:string[]=[];
 page.on('console',event=>{if(event.text().includes('Encountered two children with the same key'))duplicateKeys.push(event.text());});
 const privateReads:string[]=[];page.on('request',r=>{const path=new URL(r.url()).pathname;if(/^\/api\/(?:business-workspaces\/[^/]+\/capacity|mobile\/(?:visitor\/capacity|account-capacity))/.test(path))privateReads.push(path);});
 for(const width of [390,320]){
  await page.setViewportSize({width,height:width===320?640:844});await page.goto(preview+'/');
  const directory=page.getByTestId('transporter-directory');await expect(directory.locator('[data-marker-id]').first()).toBeVisible({timeout:60000});
  await exercisePublicDirectoryFilters(page,true);
  const filters=page.getByTestId('directory-filters');
  await directory.getByRole('button',{name:'Filters (1)',exact:true}).click();await expect(filters.getByRole('heading',{name:'Filters'})).toBeVisible();
  await filters.getByRole('button',{name:'Clear filters',exact:true}).click();
  await filters.getByRole('button',{name:/^Show results \(/}).click();await directoryResultsButton(directory).click();
  await directory.getByRole('textbox',{name:'Search transporters'}).fill('abebe-owner-operator');await directory.getByRole('button',{name:'Abebe',exact:true}).click();
  await expect(directory.getByRole('link',{name:'View transporter profile'})).toHaveAttribute('href',/transporter\?handle=/);
  const add=directory.getByRole('link',{name:'Add to Network',exact:true});
  await expect(add).toHaveCount(1);
  await expect(add).toHaveAttribute('href',connectLogin);
  const card=page.getByTestId('directory-provider-card');
  await expect(add).toBeInViewport({ratio:1});
  await expandPhoneDirectoryDetails(card);
  await expect(card.getByText('Build your network to see the vehicle updates your partners share.',{exact:true})).toBeVisible();
  await card.getByTestId('directory-fleet-list').getByRole('button').first().click();
  const connect=directory.getByRole('link',{name:'Connect with Transporter',exact:true});
  const checkRestoredConnection=async()=>{
   const retry=directory.getByRole('button',{name:'Retry',exact:true});
   await expect(connect.or(retry)).toBeVisible({timeout:35000});
   if(await retry.isVisible())await retry.click();
   await expect(connect).toBeVisible({timeout:35000});
  };
  await expect(connect).toHaveAttribute('href',connectLogin);
  await expect(add).toHaveCount(0);
  await page.screenshot({path:info.outputPath('expo-discovery-'+width+'.png')});
  const notice=card.getByTestId('directory-connect-notice');
  await expect(directory.getByRole('button',{name:'Current Location',exact:true})).toHaveCount(0);
  await expect(directory.getByRole('button',{name:'Planned route',exact:true})).toHaveCount(0);
  await expect(notice).toBeHidden();
  const expand=directory.getByRole('button',{name:'Expand details',exact:true});
  await expect(expand).toBeInViewport({ratio:1});
  if(width===320){
   await expect(connect).toBeInViewport({ratio:1});
  }
  await expand.click();
  const signals=card.getByTestId('directory-signals');
  const preferred=signals.getByTestId('directory-signal-preferred');
  await expect(preferred).toHaveAttribute('aria-expanded','true');
  await expect(notice).toHaveCount(0);
  const collapse=card.getByRole('button',{name:'Collapse details',exact:true});
  await expect(collapse).toBeInViewport({ratio:1});
  for(const label of ['Current Location','Current route','Planned route']){
   const row=signals.getByRole('button',{name:label,exact:true});
   await expect(row).toBeInViewport({ratio:1});
   await row.click();
   await expect(row).toHaveAttribute('aria-expanded','true');
   await expect(preferred).toHaveAttribute('aria-expanded','false');
   await expect(notice).toHaveText('Connect first. The transporter chooses which vehicles to share.');
   await expect(notice).toBeInViewport({ratio:1});
   const inline=signals.getByRole('link',{name:'Connect with Transporter',exact:true});
   await expect(inline).toHaveAttribute('href',connectLogin);
   await expect(inline).toBeInViewport({ratio:1});
   await expect(card.getByRole('link',{name:'Connect with Transporter',exact:true})).toHaveCount(1);
  }
  if(width===320){
   await page.screenshot({path:info.outputPath('expo-discovery-expanded-320.png')});
  }
  if(width===390){
   const headings=await card.getByRole('heading').allTextContents();
   await signals.getByRole('link',{name:'Connect with Transporter',exact:true}).click();
   await expect(page).toHaveURL(preview+connectLogin);
   await expect(page.getByText('Sign in to add transporters to your network.',{exact:true})).toBeVisible();
   await expect(page.getByRole('link',{name:'Sign up',exact:true})).toHaveAttribute('href',connectSignup);
   await page.goBack();
   await checkRestoredConnection();
   await expect(directory.getByTestId('directory-provider-card').getByRole('heading')).toHaveText(headings);
   await directory.getByRole('link',{name:'View transporter profile',exact:true}).click();
   await expect(page.getByRole('link',{name:'Add to Network',exact:true})).toHaveAttribute('href',connectLogin,{timeout:30000});
   await page.goBack();
   await checkRestoredConnection();
  }else{
   await preferred.click();
   await expect(notice).toHaveCount(0);
   await collapse.click();
   await expect(expand).toBeInViewport({ratio:1});
   await expect(connect).toBeInViewport({ratio:1});
   await connect.click({trial:true});
  }
  const providerBreadcrumb=card.getByRole('button',{name:'Abebe',exact:true});
  await expect(providerBreadcrumb).toBeVisible();
  await providerBreadcrumb.click();
  await expect(card.getByRole('heading',{name:'Abebe',exact:true})).toBeVisible();
  await card.getByRole('button',{name:'Find transporters',exact:true}).click();
  await expect(directory.getByRole('textbox',{name:'Search transporters'})).toHaveValue('abebe-owner-operator');
  const previewFeed=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/public/capacity'&&response.ok());
  await page.getByRole('tab',{name:'Dispatch workflow',exact:true}).click();await expect(page.getByRole('tab',{name:'Dispatch workflow'})).toHaveAttribute('aria-selected','true');
  await expect(page.getByTestId('capacity-map-workspace')).toBeVisible();
  await expect(page.getByRole('heading',{name:publicWorkspaceIntro.mobile,exact:true})).toBeInViewport();
  await expect(page.getByLabel(publicWorkspaceIntro.description,{exact:true})).toHaveCount(0);
  await expect(page.getByText(publicWorkspaceIntro.description,{exact:true})).toHaveCount(0);
  await expect(page.getByText('Example vehicles',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('link',{name:'Build your own network',exact:true})).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.screenshot({path:info.outputPath('expo-private-'+width+'.png')});
  const {items}=await (await previewFeed).json() as {items:{id:string;account_is_demo?:boolean}[]};
  const selected=items.find(item=>item.account_is_demo===true);
  expect(selected,'seeded sample Dispatch vehicle').toBeDefined();
  await page.goto(preview+'/?view=private&truck='+selected!.id);
  const header=page.getByTestId('capacity-vehicle-header');
  const dispatchLogin='/account?from=capacity';
  const start=header.getByRole('button',{name:'Assign shipment',exact:true});
  const call=header.getByRole('link',{name:/^Call (driver|transporter)$/});
  await expect(start).toBeVisible({timeout:30000});
  await expect(call).toHaveAttribute('href',dispatchLogin);
  await expect(header.getByRole('link',{name:/Connect with Transporter|Add to Network/})).toHaveCount(0);
  await expect(header.getByText('Example vehicle',{exact:true})).toBeVisible();
  await expect(start).toBeInViewport({ratio:1});
  await expect(call).toBeInViewport({ratio:1});
  await expect(page.getByTestId('capacity-phone-signals')).toHaveCount(0);
  await expect(header.getByRole('button',{name:'Capacity signals'})).toBeInViewport({ratio:1});
  const marker=page.getByTestId('capacity-map-workspace').locator('[data-marker-id^="truck:"] [role="button"]');
  await expect(marker).toBeVisible();
  await expect.poll(async()=>{
   const [vehicle,toolbar,attribution]=await Promise.all([marker.boundingBox(),page.getByTestId('capacity-map-toolbar').boundingBox(),page.locator('.maplibregl-ctrl-attrib').boundingBox()]);
   return !!(vehicle&&toolbar&&attribution&&vehicle.y>=toolbar.y+toolbar.height&&vehicle.y+vehicle.height<=attribution.y);
  },{message:'The vehicle percentage must clear both map controls and attribution.'}).toBe(true);
  await page.screenshot({path:info.outputPath('expo-sample-dispatch-'+width+'.png'),scale:'css'});
  await header.getByRole('button',{name:/^Vehicle details/}).click();
  await expect(page.getByRole('link',{name:'Transporter profile',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Close map signal details'}).click();
  await header.getByRole('button',{name:'Capacity signals'}).click();
  await expect(page.getByTestId('capacity-phone-signals')).toBeInViewport({ratio:1});
  await page.screenshot({path:info.outputPath('expo-dispatch-signals-'+width+'.png'),scale:'css'});
  await page.getByRole('button',{name:'Close map signal details'}).click();
  await start.click();
  const choice=page.getByRole('radio',{name:'Shared space',exact:true});
  await choice.click();
  await expect(choice).toHaveAttribute('aria-checked','true');
  await expect(page.getByText('Check remaining space and delivery order.',{exact:true})).toBeVisible();
  const submit=page.getByRole('button',{name:'Sign in to send request',exact:true});
  await expect(submit).toBeVisible();
  await page.screenshot({path:info.outputPath('expo-assignment-'+width+'.png'),scale:'css'});
  await page.getByRole('button',{name:'Close',exact:true}).last().click();
  if(width===390){
   await start.click();
   await expect(page.getByRole('radio',{name:'Confirm with transporter',exact:true})).toHaveAttribute('aria-checked','true');
   await submit.click();
  }else await call.click();
  await expect(page).toHaveURL(preview+dispatchLogin);
  await expect(page.getByText('Sign in to see vehicles your transport partners share with you.',{exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('expo-sign-in-dispatch-'+width+'.png')});
  const signup=page.getByRole('link',{name:'Sign up',exact:true});await expect(signup).toHaveAttribute('href','/signup?from=capacity&setup=business');await signup.click();
  const signupHeading=page.getByRole('heading',{name:'Create an account',exact:true});
  await expect(signupHeading).toBeVisible();
  const signupForm=signupHeading.locator('..');
  await expect(signupForm.getByText('Choose your account type, then verify your email.',{exact:true})).toBeVisible();
  await expect(signupForm.getByText('Sign in to add transporters to your network.',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('radio',{name:'Plan freight with your transporters',exact:true})).toHaveAttribute('aria-checked','true');
 }
 expect(duplicateKeys).toEqual([]);
 expect(privateReads).toEqual([]);
});

test('Expo connects only to transporters in the workspace scope without dispatching a vehicle',async({page,request},info)=>{
 test.setTimeout(90_000);
 const {expoFixtureLogin}=await import('./expo-fixture-login');
 const handle='fikru-desta-transport';
 const reply=await request.get('/api/public/transporter-directory?handle='+handle);
 expect(reply.ok()).toBe(true);
 const {items:[provider]}=await reply.json();
 expect(provider.trucks.length).toBeGreaterThan(0);
 const requests:string[]=[];
 // The local enterprise is managed demo data. First return a different-scope
 // provider, then the actual same-scope Fikru to check both action states.
 expect(provider.example).toBe(true);
 let example=false,connected=false,pending=false;
 await page.setViewportSize({width:390,height:844});
 await page.route(url=>url.pathname==='/api/public/transporter-directory',route=>route.fulfill({json:{items:[{...provider,example}],next:null}}));
 await page.route(url=>url.pathname==='/api/account-connections',route=>{
  if(route.request().method()==='GET'){
   if(connected&&new URL(route.request().url()).searchParams.get('view')==='discovery')return route.fulfill({json:{handles:[handle]}});
   if(pending&&new URL(route.request().url()).searchParams.get('view')==='discovery')return route.fulfill({json:{handles:[],pendingHandles:[handle]}});
   return route.continue();
  }
  requests.push('connection');
  return route.abort();
 });
 page.on('request',request=>{
  if(/^\/api\/(tracking\/requests|business-workspaces\/[^/]+\/capacity)/.test(new URL(request.url()).pathname))requests.push('dispatch');
 });
 await expoFixtureLogin(page,'network-enterprise@loadgistic.local');
 const directory=page.getByTestId('transporter-directory');
 const card=page.getByTestId('directory-provider-card');
 const connect=card.getByRole('link',{name:'Connect with Transporter',exact:true});
 const add=card.getByRole('link',{name:'Add to Network',exact:true});
 const inspect=async()=>{
  const scoped=page.waitForResponse(response=>{
   const url=new URL(response.url());
   return url.pathname==='/api/account-connections'&&url.searchParams.get('view')==='discovery'&&response.ok();
  });
  await page.goto(preview+'/?view=directory&q='+handle);
  const id=new URL((await scoped).url()).searchParams.get('workspaceId');
  expect(id).toBeTruthy();
  await directory.getByRole('button',{name:provider.name,exact:true}).click();
  await expect(card.getByRole('heading',{name:provider.name,exact:true})).toBeVisible();
  const href='/network?partners=find&workspace='+id+'&partnerQuery=%40'+handle;
  if(!example)await expect(add).toHaveCount(0);
  else await expect(add).toHaveAttribute('href',href);
  await expandPhoneDirectoryDetails(card);
  await card.getByTestId('directory-fleet-list').getByRole('button').first().click();
  await expect(card.getByRole('heading',{name:provider.name,exact:true})).toHaveCount(0);
  await expect(card.getByRole('link',{name:/Dispatch Vehicle|Start Tracking|Assign shipment|Vehicle capacity profile/})).toHaveCount(0);
  return href;
 };
 await inspect();
 await expect(connect).toHaveCount(0);
 await expandPhoneDirectoryDetails(card);
 await card.getByTestId('directory-signal-current').click();
 await expect(card.getByTestId('directory-connect-notice')).toHaveText('The transporter chooses which vehicles to share.');
 await expect(connect).toHaveCount(0);
 example=true;
 const href=await inspect();
 await expect(connect).toHaveAttribute('href',href);
 await page.screenshot({path:info.outputPath('expo-workspace-connect.png'),scale:'css'});
 await expandPhoneDirectoryDetails(card);
 await card.getByTestId('directory-signal-planned').click();
 await expect(card.getByTestId('directory-signals').getByRole('link',{name:'Connect with Transporter'})).toHaveAttribute('href',href);
 const result=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/account-directory');
 await connect.click();
 await expect(page).toHaveURL(preview+href);
 const response=await result;
 expect(response.ok()).toBe(true);
 expect(new URL(response.url()).searchParams.get('q')).toBe('@'+handle);
 await expect(page.getByRole('textbox',{name:'Find transport accounts',exact:true})).toHaveValue('@'+handle);
 await expect(page.getByRole('button',{name:'Request connection',exact:true})).toBeEnabled();
 await page.screenshot({path:info.outputPath('expo-workspace-request-review.png'),scale:'css'});
 // Profile entry must use its own membership read, even when navigated to directly.
 const profilePath='/api/mobile/public/providers/'+handle;
 const details=page.getByRole('link',{name:'Add to Network',exact:true});
 const workspace=new URL(href,preview).searchParams.get('workspace');
 const relationshipRead=()=>page.waitForResponse(response=>{
  const url=new URL(response.url());
  return url.pathname==='/api/account-connections'&&url.searchParams.get('view')==='discovery'&&
   url.searchParams.get('workspaceId')===workspace&&Boolean(response.request().headers().authorization)&&response.ok();
 });
 // Change the relationship while the same vehicle stays selected. Foregrounding
 // the open app must refresh permissions without restarting it or signing in again.
 const resumeProfile=async()=>{
  const relationship=relationshipRead();
  await page.evaluate(()=>{
   for(const value of ['hidden','visible']){
    Object.defineProperty(document,'visibilityState',{configurable:true,value});
    document.dispatchEvent(new Event('visibilitychange'));
   }
   delete (document as {visibilityState?:string}).visibilityState;
  });
  await relationship;
  await expect(card.getByRole('heading',{name:provider.trucks[0].name,exact:true})).toBeVisible();
 };
 const profile=page.waitForResponse(response=>new URL(response.url()).pathname===profilePath&&Boolean(response.request().headers().authorization));
 const relationship=relationshipRead();
 await page.goto(preview+'/transporter?handle='+handle);
 expect((await profile).status()).toBe(200);
 await relationship;
 await expect(card).toBeVisible();
 await expandPhoneDirectoryDetails(card);
 await card.getByTestId('directory-fleet-list').getByRole('button').first().click();
 await expect(card.getByRole('heading',{name:provider.trucks[0].name,exact:true})).toBeVisible();
 await expect(details).toHaveAttribute('href',href);
 await expect(connect).toHaveAttribute('href',href);
 pending=true;
 await resumeProfile();
 await expect(details).toHaveCount(0);
 await expect(connect).toHaveCount(0);
 await expect(card.getByText('Connection pending',{exact:true})).toBeVisible();
 await expect(card.getByRole('link',{name:'Manage partners'})).toHaveAttribute('href','/network?partners=connections&workspace='+workspace);
 pending=false;
 connected=true;
 await resumeProfile();
 await expect(details).toHaveCount(0);
 await expect(connect).toHaveCount(0);
 await expandPhoneDirectoryDetails(card);
 await card.getByTestId('directory-signal-location').click();
 await expect(card.getByRole('link',{name:'Shared vehicles'})).toHaveAttribute('href','/?view=private&provider='+handle+'&workspace='+workspace);
 await page.screenshot({path:info.outputPath('expo-workspace-connected-profile.png'),scale:'css'});
 expect(requests).toEqual([]);
});

test('Expo visitor can explore a dedicated vehicle proposal without carrying demo details through sign-in',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium');
 test.setTimeout(75_000);
 const mutations:string[]=[];
 page.on('request',request=>{
  const path=new URL(request.url()).pathname;
  if(path.startsWith('/api/')&&!['GET','HEAD','OPTIONS'].includes(request.method()))mutations.push(path);
 });
 await page.setViewportSize({width:320,height:660});
 await page.goto(preview+'/?view=partners');
 const dedicated=page.getByRole('button',{name:/^Dedicated vehicles · /}).first();
 await expect(dedicated).toBeVisible({timeout:35000});
 const loaded=page.waitForResponse(response=>{
  const url=new URL(response.url());
  return url.pathname==='/api/public/capacity'&&Boolean(url.searchParams.get('provider'))&&response.ok();
 });
 await dedicated.click();
 await loaded;
 const day=(label:string)=>page.getByRole('radio',{name:label,exact:true});
 await expect(day('7 days')).toHaveAttribute('aria-checked','true');
 await day('30 days').click();
 await expect(day('30 days')).toHaveAttribute('aria-checked','true');
 await page.screenshot({path:info.outputPath('expo-guest-proposal.png'),scale:'css'});
 await page.getByRole('button',{name:'Close',exact:true}).last().click();
 await dedicated.click();
 await expect(day('7 days')).toHaveAttribute('aria-checked','true');
 await day('1 day').click();
 await page.getByRole('button',{name:'Sign in to send request',exact:true}).click();
 const params=new URLSearchParams({from:'capacity',continue:'/?view=private&partners=connections'});
 await expect(page).toHaveURL(preview+'/account?'+params.toString());
 expect(mutations).toEqual([]);
});

test('Expo operations keep group, readiness and available space through list, map, assignment and Back',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium');test.setTimeout(90_000);
 const writes:string[]=[];
 page.on('request',request=>{
  const path=new URL(request.url()).pathname;
  if(path.startsWith('/api/')&&!['GET','HEAD','OPTIONS'].includes(request.method()))writes.push(path);
 });
 await page.setViewportSize({width:390,height:844});
 await page.goto(preview+'/?view=private');
 const button=(name:string)=>page.getByRole('button',{name,exact:true});
 for(const [group,filter,reading] of [
  ['Express parcels',/^Taking pickups/,/^Pickup slots: \d+$/],
  ['Depot transfers',/^Waiting/,/^Waiting at depot$/],
 ] as const){
  await button('Dispatch groups').click({timeout:45000});
  await page.getByRole('radio',{name:group,exact:true}).click();
  await button('Search vehicles').click();
  const chip=page.getByRole('button',{name:filter}).first();
  await expect(chip).toBeVisible({timeout:30000});
  await chip.click();
  const row=page.getByTestId('dispatch-vehicle-row').first();
  const reported=row.getByText(reading);
  await expect(reported).toBeVisible();
  const label=await reported.innerText();
  const percent=await row.getByText(/^\d+%$/).innerText();
  await row.click();
  await expect(page.getByTestId('capacity-vehicle-header').getByText(label,{exact:true})).toBeVisible();
  await button('Assign shipment').click();
  await expect(page.getByText('Available space: '+percent,{exact:true}).last()).toBeVisible();
  await expect(page.getByText(label,{exact:true}).last()).toBeVisible();
  const express=group==='Express parcels';
  const stop=page.getByRole('radio',{name:express?'Market entrance':'Consolidation point',exact:true});
  await stop.click();
  await expect(stop).toHaveAttribute('aria-checked','true');
  await expect(page.getByRole('radio',{name:express?'Consolidation point':'Market entrance',exact:true})).toHaveCount(0);
  if(!express)await expect(page.getByText(/^Pickup depot · /)).toBeVisible();
  await page.screenshot({path:info.outputPath(group.replace(' ','-')+'-assignment.png'),scale:'css'});
  await button('Close').last().click();
  await button('Back to results').click();
  await expect(chip).toHaveAttribute('aria-pressed','true');
  await button('Back to map').click();
 }
 expect(writes).toEqual([]);
});
