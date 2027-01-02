import {openDirectoryVehicle,closeDirectoryVehicleSheet,directorySearchEntry,exercisePublicDirectoryFilters,expandPhoneDirectoryDetails} from './directory-filter-helper';
import {dispatchVehicleDetails,openDispatchSignals,openCapacityFilterDialog} from './capacity-drawer-helper';
import type {Locator} from 'playwright-core';
import {test,expect} from './browser-test';
import {directoryClusterStyle} from '../../src/lib/directory-marker-art';
import {directoryProviderKind,directoryGroups,directoryMarkers,directoryMarkerLabel,emptyDirectoryFilters,filterDirectory,readDirectory,type DirectoryProvider} from '../../src/lib/transporter-directory';
import {networkLoginHref,networkProviderIntent,networkVehicleIntent} from '../../src/lib/network-return-intent.js';
import {managePartnersHref} from '../../src/lib/partner-workspace.js';

function directoryPin(directory:Locator,name:string,exact=true){
 return directory.locator('.leaflet-marker-pane').getByRole('button',{name,exact});
}

test('discover a transporter, inspect its fleet and try the private workspace before signup',async({page,context},info)=>{
 test.setTimeout(180_000);await context.clearCookies();
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:700});
 const privateReads:string[]=[],capacityReads:string[]=[],writes:string[]=[];
 page.on('request',r=>{const path=new URL(r.url()).pathname;if(/^\/api\/(business-workspaces|account-capacity|shared-capacity)/.test(path))privateReads.push(path);if(path==='/api/public/capacity')capacityReads.push(path);if(r.method()==='POST'&&(path.includes('cargo-space-photos')||path.endsWith('/capacity/photo-requests')))writes.push(path);});
 const directory=page.waitForResponse(r=>r.url().includes('/api/public/transporter-directory')&&r.ok());
 await page.goto('/',{waitUntil:'domcontentloaded'});const {items}=await (await directory).json() as {items:DirectoryProvider[]};
 const provider=items.find(p=>p.trucks.length>1&&p.trucks.some(v=>v.routes.length));expect(provider).toBeTruthy();
 const vehicle=provider!.trucks.find(v=>v.routes.length)!;
 const view=page.getByTestId('transporter-directory');await expect(view.locator('.leaflet-marker-icon').first()).toBeVisible({timeout:30000});
 const map=view.locator('.leaflet-container'),results=view.getByRole('region',{name:'Find transporters',exact:true});
 const isPhone=info.project.name==='mobile-chromium';
 const isAlongsideMap=async(panel:Locator)=>{
  const [mapBox,panelBox]=await Promise.all([map.boundingBox(),panel.boundingBox()]);
  if(!mapBox||!panelBox)return false;
  return Math.abs(panelBox.x-mapBox.x-mapBox.width)<=1&&Math.abs(panelBox.y-mapBox.y)<=1
   &&Math.abs(panelBox.height-mapBox.height)<=1&&panelBox.width>=303&&panelBox.width<=401
   &&mapBox.width>panelBox.width*1.65;
 };
 if(isPhone)await expect(results).toBeHidden();
 else{
  await expect.poll(()=>isAlongsideMap(results)).toBe(true);
  const [mapBox,listBox,toolbarStart,searchBox]=await Promise.all([
   map.boundingBox(),results.boundingBox(),view.getByRole('button',{name:'Filters',exact:true}).boundingBox(),
   results.getByRole('textbox',{name:'Search transporters',exact:true}).boundingBox()
  ]);
  expect(Math.abs((toolbarStart!.x-mapBox!.x)-(searchBox!.x-listBox!.x))).toBeLessThanOrEqual(1);
 }
 await expect(page.getByRole('link',{name:'Discover Transporters',exact:true})).toHaveAttribute('aria-current','page');
 await page.screenshot({path:info.outputPath('all-transporters.png')});
 await view.getByRole('button',{name:'Filters',exact:true}).click();
 await view.locator('summary').filter({hasText:'Vehicle types offered'}).click();
 await view.getByRole('group',{name:'Vehicle types offered',exact:true}).getByRole('checkbox',{name:vehicle.configuration,exact:true}).check();
 await view.getByRole('button',{name:/Show results/}).click();
 await directorySearchEntry(view).click();const search=view.getByRole('textbox',{name:'Search transporters'});await expect(search).toHaveAttribute('placeholder','Name, @username, city or vehicle type');await search.fill(provider!.handle);
 await results.getByRole('button',{name:provider!.name,exact:true}).click();
 const card=view.getByTestId('directory-provider-card');
 if(isPhone)await expect.poll(async()=>{
  const [mapBox,cardBox]=await Promise.all([map.boundingBox(),card.boundingBox()]);
  return Boolean(mapBox&&cardBox&&cardBox.y>=mapBox.y+mapBox.height-1&&cardBox.height<mapBox.height);
 }).toBe(true);
 else await expect.poll(()=>isAlongsideMap(card)).toBe(true);
 const facts=card.getByTestId('directory-provider-facts');
 const fleet=card.getByTestId('directory-fleet-list');
 const trail=card.getByRole('navigation',{name:'Transporter search'});
 if(isPhone)await expect(fleet).toBeHidden();
 await expandPhoneDirectoryDetails(card);
 await expect(trail.getByRole('button',{name:'Find transporters',exact:true})).toBeInViewport();
 if(provider!.city)await expect(facts.getByText(`Based in ${provider!.city}`,{exact:true})).toBeInViewport();
 const [factsBounds,fleetBounds]=await Promise.all([facts.boundingBox(),fleet.boundingBox()]);
 expect(factsBounds!.y+factsBounds!.height).toBeLessThanOrEqual(fleetBounds!.y);
 const lastVehicle=fleet.getByRole('button').last();
 await lastVehicle.scrollIntoViewIfNeeded();
 const addProvider=card.getByRole('link',{name:'Add to Network',exact:true});
 const providerLogin=networkLoginHref(networkProviderIntent(provider!.example?null:provider!.handle));
 await expect(addProvider).toHaveAttribute('href',providerLogin);
 if(!isPhone){
  const [profileAction,networkAction]=await Promise.all([
   card.getByRole('link',{name:'View transporter profile',exact:true}).boundingBox(),addProvider.boundingBox()
  ]);
  expect(Math.abs(profileAction!.width-networkAction!.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(profileAction!.height-networkAction!.height)).toBeLessThanOrEqual(1);
 }
 const aboveActions=async (target:Locator,action:Locator)=>{
  const item=await target.boundingBox(),footer=await action.boundingBox();
  return Boolean(item&&footer&&item.y+item.height<=footer.y+1);
 };
 await expect.poll(()=>aboveActions(lastVehicle,addProvider)).toBe(true);
 await fleet.getByRole('button',{name:new RegExp(vehicle.number)}).click();
 await expect(trail.getByRole('button',{name:provider!.name,exact:true})).toBeInViewport();
 const connectVehicle=card.getByRole('link',{name:'Connect with Transporter',exact:true});
 const vehicleLogin=providerLogin;
 await expect(connectVehicle).toHaveAttribute('href',vehicleLogin);
 await expect(addProvider).toHaveCount(0);
 await expect(connectVehicle).toHaveCount(1);
 await expect(card.getByText(vehicle.number,{exact:true})).toBeInViewport();
 if(isPhone){
  const [mapBox,cardBox]=await Promise.all([map.boundingBox(),card.boundingBox()]);
  expect(cardBox!.height).toBeLessThan(mapBox!.height/2);
  await expect(card.getByTestId('directory-connect-notice')).toHaveCount(0);
 }else await expect.poll(()=>isAlongsideMap(card)).toBe(true);
 const selectedPin=directoryPin(map,`Close · ${provider!.name} · @${provider!.handle} · ${vehicle.name} · ${vehicle.number}`);
 await expect(selectedPin).toBeVisible();
 await expect.poll(async()=>selectedPin.evaluate(marker=>{
  const number=marker.querySelector<HTMLElement>('[class*="pinNumber"]');
  const close=marker.querySelector<HTMLElement>('[class*="markerClose"]');
  return Boolean(number&&close&&number.scrollWidth<=number.clientWidth&&number.getBoundingClientRect().bottom<=close.getBoundingClientRect().top);
 })).toBe(true);
 await page.screenshot({path:info.outputPath('directory-selected-vehicle.png')});
 const vehicleDetails=await openDirectoryVehicle(card);
 await expect(vehicleDetails.getByRole('heading',{name:/^Preferred routes?$/})).toBeInViewport();
 await expect(vehicleDetails.getByText(vehicle.number,{exact:true})).toBeInViewport();
 await expect(vehicleDetails.getByTestId('directory-signal-preferred')).toHaveAttribute('aria-expanded','true');
 await expect(vehicleDetails.getByTestId('directory-connect-notice')).toHaveCount(0);
 const lastCorridor=vehicleDetails.locator('.signal-route-stops li').last();
 await lastCorridor.scrollIntoViewIfNeeded({timeout:10000});
 await expect(lastCorridor).toBeInViewport();
 await expect(facts).toHaveCount(0);
 await closeDirectoryVehicleSheet(card);
 await expect(card.getByText(vehicle.number,{exact:true})).toBeVisible();
 await expect(connectVehicle).toBeInViewport();
 if(provider!.example){
  await expect(card.locator('a[href^="tel:"], a[href^="https://wa.me/"]')).toHaveCount(0);
  expect(await (await page.request.get('/api/public/transporter-directory/contact?handle='+provider!.handle)).json()).toEqual({phone:null,whatsapp:null});
 }
 expect(capacityReads).toEqual([]);await page.screenshot({path:info.outputPath('directory-corridor.png')});
 const viewProfile=(await openDirectoryVehicle(card)).getByRole('link',{name:'View transporter profile'});
 await expect(viewProfile).toHaveAttribute('href','/@'+provider!.handle+'#fleet');
 await viewProfile.click();await expect(page.getByRole('heading',{name:provider!.name,exact:true})).toBeVisible({timeout:30000});
 if(provider!.example)await expect(page.locator('.provider-site-hero').getByRole('link',{name:'Contact transporter',exact:true})).toHaveCount(0);
 const profileCard=page.getByTestId('transporter-directory').getByTestId('directory-provider-card');
 await expect(profileCard).toBeVisible({timeout:30000});
 await expandPhoneDirectoryDetails(profileCard);
 await expect(profileCard.getByTestId('directory-fleet-list')).toBeVisible({timeout:30000});
 await expect(profileCard.getByRole('link',{name:'Add to Network',exact:true})).toHaveCount(0);
 await expect(page.locator('.provider-site-hero').getByRole('link',{name:'Add to Network',exact:true})).toHaveAttribute('href',providerLogin);
 await profileCard.getByTestId('directory-fleet-list').getByRole('button',{name:new RegExp(vehicle.number)}).click();
 await expect(profileCard.getByRole('link',{name:'Connect with Transporter',exact:true})).toHaveAttribute('href',vehicleLogin);
 await expect(profileCard.getByRole('link',{name:'Vehicle capacity profile',exact:true})).toHaveCount(0);
 await page.locator('.provider-site-back').getByRole('link',{name:'Discover Transporters',exact:true}).click();
 await expect(view.getByTestId('directory-provider-card').getByText(vehicle.number,{exact:true})).toBeVisible({timeout:30000});
 await page.screenshot({path:info.outputPath('directory-profile-return.png'),scale:'css'});
 const entry=page.getByTestId('private-capacity-entry');
 const response=await page.request.get('/api/public/capacity');const sample=(await response.json()).items.find((v:{account_is_demo:boolean})=>v.account_is_demo);expect(sample).toBeTruthy();
 for(const leg of sample.planned_legs??[]){
  expect(sample.example_itinerary).toBe(true);
  expect(Object.keys(leg).sort()).toEqual(['ends','geometry','inquiries','reserved','route_id','route_points','space_updated_at','starts'].sort());
 }
 expect(sample.current_route_id??null).toBeNull();
 await page.goto('/?view=private&truck='+sample.id,{waitUntil:'domcontentloaded'});
 await (await openDispatchSignals(page)).getByRole('button',{name:'Current route',exact:true}).click({timeout:35000});
 const tripPhoto=entry.getByRole('region',{name:'Current trip photo',exact:true});
 await expect(tripPhoto).toBeVisible();
 await tripPhoto.getByRole('button',{name:'View photo'}).click();const image=tripPhoto.getByRole('img',{name:'Cargo space'});
 await expect(image).toBeVisible();await expect.poll(()=>image.evaluate((el:HTMLImageElement)=>el.naturalWidth)).toBeGreaterThan(0);
 await expect(tripPhoto.getByRole('link',{name:'Request a new photo'})).toHaveAttribute('href','/login?from=shared-capacity');
 await page.getByRole('button',{name:'Close map signal details'}).click();
 const truckProfile=(await dispatchVehicleDetails(page)).getByRole('link',{name:'Transporter profile'});await expect(truckProfile).toBeVisible();
 await expect(truckProfile).toHaveAttribute('href','/@'+sample.provider_handle+'?from=dispatch');
 await truckProfile.click();
 await expect(page.getByRole('heading',{name:sample.provider_name,exact:true})).toBeVisible({timeout:30000});
 await expect(page.locator('.provider-profile-heading [data-relationship="ACCEPTED"]')).toBeVisible();
 await expect(page.locator('#vehicle')).toHaveCount(0);
 await page.goto('/?view=private',{waitUntil:'domcontentloaded'});
 await expect(entry.getByRole('link',{name:'Build your own network'})).toHaveCount(0);
 await expect(page.getByRole('link',{name:'Dispatch workflow',exact:true})).toHaveAttribute('aria-current','page');
 await expect(entry.getByText('See how your private network can work.',{exact:false})).toHaveCount(0);
 const signIn=page.getByTestId('public-session-action').getByRole('link',{name:'Sign in',exact:true});
 await expect(signIn).toBeInViewport();
 await expect(page.getByRole('combobox',{name:'Language',exact:true})).toBeEnabled({timeout:30000});
 await page.screenshot({path:info.outputPath('private-preview.png')});await signIn.click();
 await expect(page).toHaveURL(/\/login\?from=shared-capacity/, {timeout:30000});
 await page.getByRole('link',{name:'Sign up',exact:true}).click();
 await expect(page).toHaveURL(url=>url.pathname==='/signup'&&url.searchParams.get('audience')==='BUSINESS',{timeout:30000});
 await expect(page.getByRole('radio',{name:'Plan freight with your transporters',exact:true})).toBeChecked();expect(privateReads).toEqual([]);expect(writes).toEqual([]);
});

test('only a member discovers a real listed fleet and loses its published contact after withdrawal',async({page},info)=>{
 test.setTimeout(120_000);
 const {auditFleetProvider,checked,localAuditService}=await import('./audit-helpers');
 const db=localAuditService(),owner=await auditFleetProvider(db,'directory-contact'),handle='directory-contact-'+owner.suffix;
 const phone='+12025550142',whatsapp='+12025550143';
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:700});
 try{
  checked(await db.from('organizations').update({city:'Adama',city_lat:8.54,city_lng:39.27,public_visibility:'PUBLIC'}).eq('id',owner.organization_id));
  checked(await db.from('company_pages').update({published:true,directory_listed:true,contact_phone:phone,show_contact_phone:true,contact_whatsapp:whatsapp,show_contact_whatsapp:true}).eq('organization_id',owner.organization_id));
  const direct='/api/public/transporter-directory/contact?handle='+handle;
  const details='/api/mobile/public/providers/'+handle;
  const guest=await page.request.get(details+'?signedIn=true&viewerId='+owner.id);
  expect(guest.status()).toBe(404);
  expect(guest.headers()['cache-control']).toContain('no-store');
  expect((await page.request.get('/api/public/providers/'+handle+'/image')).status()).toBe(404);
  expect((await page.request.get(details,{headers:{Authorization:'Bearer invalid'}})).status()).toBe(401);
  for(const path of ['/@'+handle,'/providers/'+handle,'/companies/'+handle]){
   const html=await (await page.request.get(path,{headers:{'user-agent':'Twitterbot'}})).text();
   for(const marker of [phone,whatsapp,'Audit fleet '+owner.suffix,'property="og:','name="twitter:','rel="canonical"'])expect(html).not.toContain(marker);
   expect(html).toMatch(/name="robots" content="[^"]*noindex/);
  }

  const scoped='/api/public/transporter-directory?handle='+handle;
  expect(await (await page.request.get(direct)).json()).toEqual({phone:null,whatsapp:null});
  expect((await (await page.request.get(scoped+'&signedIn=true')).json()).items).toEqual([]);
  await page.goto('/@'+handle,{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('heading',{name:'Sign in to view this profile.',exact:true})).toBeVisible();
  const signIn=page.getByRole('main').getByRole('link',{name:'Sign in',exact:true});
  await expect(signIn).toHaveAttribute('href',networkLoginHref('/@'+handle));
  await page.screenshot({path:info.outputPath('guest-profile-prompt.png'),scale:'css'});
  await signIn.click();
  await expect(page.getByText('Sign in to view this profile.',{exact:true})).toBeVisible();
  const {auditLogin}=await import('./audit-helpers');
  await auditLogin(page,'network-broker@loadgistic.local','/app/business/account');
  await page.goto(networkLoginHref('/@'+handle));
  await expect(page).toHaveURL(url=>url.pathname==='/@'+handle);
  expect((await (await page.request.get(scoped)).json()).items[0].handle).toBe(handle);
  const member=await page.request.get(details+'?view=map');
  expect(member.status()).toBe(200);
  expect(member.headers()['cache-control']).toContain('no-store');
  expect(member.headers().vary.toLowerCase()).toContain('authorization');
  expect(await member.json()).toMatchObject({handle,contacts:{phone,whatsapp},exampleAccount:false});
  expect((await page.request.get(details,{headers:{Authorization:'Bearer invalid'}})).status()).toBe(401);

  await page.goto('/?view=directory',{waitUntil:'domcontentloaded'});
  const directory=page.getByTestId('transporter-directory');
  await directorySearchEntry(directory).click();
  await directory.getByRole('textbox',{name:'Search transporters'}).fill(handle);
  await directory.getByRole('region',{name:'Find transporters',exact:true}).getByRole('button',{name:'Audit fleet '+owner.suffix,exact:true}).click();
  const card=directory.getByTestId('directory-provider-card');await expect(card.getByText('Example profile',{exact:false})).toHaveCount(0);
  await expandPhoneDirectoryDetails(card);
  const dial=card.getByRole('link',{name:'Call transporter '+phone,exact:true});
  await expect(dial).toBeVisible();await expect(dial).toHaveAttribute('href','tel:'+phone);await expect(dial).toContainText(phone);
  await expect(card.getByRole('link',{name:'WhatsApp '+whatsapp,exact:true})).toHaveAttribute('href','https://wa.me/'+whatsapp.slice(1));
  expect(await dial.boundingBox()).not.toBeNull();
  await dial.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('member-published-contact.png'),scale:'css'});
  expect(await (await page.request.get(direct)).json()).toEqual({phone,whatsapp});
  checked(await db.from('company_pages').update({show_contact_phone:false,show_contact_whatsapp:false}).eq('organization_id',owner.organization_id));
  const revalidated=page.waitForResponse(response=>new URL(response.url()).pathname+new URL(response.url()).search===direct);
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  expect(await (await revalidated).json()).toEqual({phone:null,whatsapp:null});
  await expect(dial).toHaveCount(0);
  expect(await (await page.request.get(direct)).json()).toEqual({phone:null,whatsapp:null});
  checked(await db.from('company_pages').update({show_contact_phone:true}).eq('organization_id',owner.organization_id));
  await card.getByRole('link',{name:'View transporter profile',exact:true}).click();
  const contact=page.locator('a[href="tel:'+phone+'"]');await expect(contact).toBeVisible({timeout:30000});
  await expect(page.getByText('Directory profile',{exact:true})).toBeVisible();
  // Managed demo workspaces can browse a member listing but cannot partner
  // with a real fleet. The fresh directory-contact fixture is not a demo.
  await expect(page.getByRole('link',{name:'Add to Network',exact:true})).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content',/noindex/);
  await page.screenshot({path:info.outputPath('member-directory-profile.png'),scale:'css'});
  checked(await db.from('company_pages').update({show_contact_phone:false}).eq('organization_id',owner.organization_id));

  await page.reload({waitUntil:'domcontentloaded'});await expect(page.getByRole('button',{name:'Account documents',exact:true})).toBeVisible();await expect(contact).toHaveCount(0);
 }finally{
  checked(await db.from('audit_logs').delete().eq('actor_user_id',owner.id));
  checked(await db.auth.admin.deleteUser(owner.id));
  checked(await db.from('organizations').delete().eq('id',owner.organization_id));
 }
});

async function directoryZoom(directory:Locator){
 return directory.locator('.leaflet-proxy').evaluate((element:HTMLElement)=>Math.round(Math.log2(new DOMMatrix(element.style.transform).a))+1);
}
// Each activation advances only one zoom step. Observe the real Leaflet camera,
// including the final settled frame, before asking for its more detailed pin.
async function focusCity(directory:Locator,pin:Locator,keyboard=false,allowChooser=false){
 await expect(directory.locator('.leaflet-zoom-anim')).toHaveCount(0);
 let zoom=await directoryZoom(directory);
 for(let i=0;i<7&&zoom<13&&await pin.locator('b').count();i++){
  const before=zoom;
  const label=await pin.getAttribute('aria-label');
  if(keyboard&&i===0){await pin.focus();await pin.press('Enter');}else await pin.click();
  if(allowChooser){
   const choices=directory.getByRole('region',{name:'Transporter details'});
   const peek=directory.locator('[data-testid=directory-cluster-preview],[data-cluster-list]');
   await expect.poll(async()=>await choices.isVisible()||await peek.isVisible()||await directoryZoom(directory)>before).toBe(true);
   if(await choices.isVisible()||await peek.isVisible())return label;
  }
  await expect.poll(()=>directoryZoom(directory)).toBeGreaterThan(before);
  expect(await directoryZoom(directory)).toBeLessThanOrEqual(Math.min(13,before+2));
  await expect(directory.locator('.leaflet-zoom-anim')).toHaveCount(0);
  await expect(directory.getByRole('region',{name:'Transporter details'})).toHaveCount(0);
  zoom=await directoryZoom(directory);
 }
 return null;
}

async function openDirectoryGroupList(directory:Locator){
 const choices=directory.getByRole('region',{name:'Transporter details'});
 const peek=directory.locator('[data-testid=directory-cluster-preview],[data-cluster-list]');
 await expect.poll(async()=>await choices.isVisible()||await peek.isVisible()).toBe(true);
 if(await peek.isVisible())await directory.getByRole('button',{name:'View list',exact:true}).click();
 return choices;
}

async function closeDirectoryGroupList(directory:Locator,choices:Locator,phone:boolean){
 await choices.getByRole('button',{name:phone?'Back to map':'Close',exact:true}).click();
 if(phone){
  const peek=directory.locator('[data-testid=directory-cluster-preview],[data-cluster-list]');
  await expect(peek).toBeVisible();
  if(await peek.getAttribute('data-cluster-list')!==null)await peek.press('Escape');
  else await peek.getByRole('button',{name:'Close',exact:true}).click();
 }
 await expect(choices).toHaveCount(0);
}

test('a shared city identifies fleet operators and independent drivers on separate pins',async({page},info)=>{
 test.setTimeout(120_000);
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:700});
 const rows=await readDirectory('',async path=>{
  const response=await page.request.get(path);
  expect(response.ok()).toBe(true);
  return response.json();
 });
 await page.goto('/',{waitUntil:'domcontentloaded'});
 const directory=page.getByTestId('transporter-directory');
 await expect(directory.locator('.leaflet-marker-icon').first()).toBeVisible({timeout:45000});
 for(const operator of ['','Multi Fleet Operator','Self-Managed Driver']){
  if(operator){
   await directory.getByRole('button',{name:/^Filters/}).click();
   await directory.getByLabel('Transporter type').selectOption(operator);
   await directory.getByRole('button',{name:/^Show results/}).click();
  }
  const matches=filterDirectory(rows,{...emptyDirectoryFilters,operator},'');
  const groups=directoryGroups(directoryMarkers(matches));
  const group=groups.find(members=>members.length>1&&(operator||groups.some(g=>g[0].company!==members[0].company&&g[0].point.join(',')===members[0].point.join(','))));
  expect(group,'seeded directory has colocated transporters for this filter').toBeDefined();
  // Nearby city groups can share a short pin at overview zoom. Every actual
  // member of the original city stays together and is individually selectable.
  const marker=directoryPin(directory,directoryMarkerLabel(group![0]),false);
  if(!operator){
   const other=groups.find(g=>g[0].company!==group![0].company&&g[0].point.join(',')===group![0].point.join(','))!;
   const counterpart=directoryPin(directory,directoryMarkerLabel(other[0]),false);
   await expect(counterpart).toBeVisible();
   const one=await marker.boundingBox(),two=await counterpart.boundingBox();
   expect(one&&two&&(one.x+one.width<=two.x||two.x+two.width<=one.x||one.y+one.height<=two.y||two.y+two.height<=one.y)).toBe(true);
  }
  await expect(marker).toHaveCount(1);
  const overview=await directoryZoom(directory);
  const opened=await focusCity(directory,marker,!operator,true);
  const names=(opened??await marker.getAttribute('aria-label'))!.replace(/^.*? — /,'').split(' / ');
  const displayed=directoryMarkers(matches).filter(m=>names.includes(directoryMarkerLabel(m)));
  expect(displayed.length).toBe(names.length);
  expect(displayed.every(m=>m.company===group![0].company)).toBe(true);
  if(!opened&&!group![0].company){
   await expect(marker.locator('img')).toHaveCount(0);
   await expect(marker.locator('b')).toHaveText(String(names.length));
  }
  if(!opened)await marker.click({timeout:40000});
  const panel=await openDirectoryGroupList(directory);
  for(const member of displayed){
   const row=panel.getByRole('button',{name:directoryMarkerLabel(member),exact:true});
   await expect(row).toBeVisible();
   await expect(row).toContainText('@'+member.provider.handle);
   if(member.truck)await expect(row).toContainText(member.truck.number);
   await expect(row).toContainText(member.provider.name);
   await expect(row).toContainText(directoryProviderKind(member.provider));
   const artwork=row.locator('[class*="rowArt"]');
   await expect(artwork).toBeVisible();
   await expect(artwork.locator('img')).toHaveCount(0);
   await expect(artwork.locator(`svg[viewBox="${member.company?'0 0 48 40':'0 0 28 28'}"]`)).toHaveCount(1);
   expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await page.screenshot({path:info.outputPath(operator==='Multi Fleet Operator'?'shared-city-fleets.png':operator?'shared-city-drivers.png':'shared-city-transporters.png'),scale:'css'});
  const chosen=displayed[0];
  await panel.getByRole('button',{name:directoryMarkerLabel(chosen),exact:true}).click();
  await expect(directory.getByTestId('directory-provider-card')).toBeVisible();
  await page.goBack();
  await expect(panel.getByRole('button',{name:directoryMarkerLabel(chosen),exact:true})).toBeVisible();
  await closeDirectoryGroupList(directory,panel,info.project.name==='mobile-chromium');
  if(await directoryZoom(directory)>overview){
   await page.goBack();await expect.poll(()=>directoryZoom(directory)).toBe(overview);
  }
 }
});

test('one or several transporters of each type keep their own selectable city pin',async({page},info)=>{
 test.setTimeout(150_000);
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:700});
 // A read-only projection with coincident public city points exercises exact
 // operator counts independent of where this week's example corridors fall.
 const city:[number,number]=[38.7,9];
 const provider=(company:boolean,index:number):DirectoryProvider=>({
  company,city:'Directory test city',base:city,name:(company?'Fleet ':'Driver ')+index,
  handle:(company?'fleet-':'driver-')+index,history:{deliveries:0,brokers:0},
  trucks:[{id:(company?'fleet-':'solo-')+index,name:index===1?'Box truck':'Cargo van',number:'LG-VEH-'+(company?'F':'D')+index,configuration:index===1?'Mini Box Truck':'Small Cargo Van',ownership:false,licence:false,permission:false,routes:[]}]
 });
 const fleets=[provider(true,1),provider(true,2)],owners=[provider(false,1),provider(false,2)];
 let projected:DirectoryProvider[]=[];
 await page.route('**/api/public/transporter-directory*',r=>r.fulfill({json:{items:projected,next:null}}));
 for(const [nf,nd] of [[1,1],[2,1],[1,2],[2,2]]){
  projected=[...fleets.slice(0,nf),...owners.slice(0,nd)].map(p=>({...p,base:city,trucks:p.trucks.map(truck=>({...truck,routes:[]}))}));
  await page.goto('/',{waitUntil:'domcontentloaded'});
  const directory=page.getByTestId('transporter-directory'),markers=directory.locator('.leaflet-marker-icon');
  await expect(markers).toHaveCount(2,{timeout:45000});
  if(nf===nd){
   // Tile servers are external. Wait for the map camera to settle before the
   // optional screenshot; directory discovery works offline from the base tiles.
   await expect(directory.locator('.leaflet-zoom-anim')).toHaveCount(0);
   await page.waitForTimeout(500);
   await page.screenshot({path:info.outputPath(nf===2?'separate-city-pins.png':'separate-singleton-pins.png'),scale:'css'});
  }
  for(const group of directoryGroups(directoryMarkers(projected))){
   const pin=directoryPin(directory,directoryMarkerLabel(group[0]),false);
   const count=pin.locator('b');
   const roleColor=directoryClusterStyle(group[0].company).fill;
   const cssColor='rgb('+[1,3,5].map(i=>parseInt(roleColor.slice(i,i+2),16)).join(', ')+')';
   const face=pin.locator(group.length>1?'[class*="clusterFace"]':'[class*="artMain"]');
   await expect(face).toHaveCSS(group.length>1?'background-color':'border-top-color',cssColor);
   if(group.length>1){
    await expect(count).toHaveText(String(group.length));
    if(group[0].company)await expect(pin.locator('small')).toHaveText('Fleets');
    else await expect(pin.locator('small svg')).toHaveCount(1);
   }else await expect(count).toHaveCount(0);
   await expect(pin.locator('img')).toHaveCount(0);
   if(group.length===1)await expect(face.locator(`svg[viewBox="${group[0].company?'0 0 48 40':'0 0 28 28'}"]`)).toHaveCount(1);
   const originalZoom=await directoryZoom(directory);
   await pin.click();
   const card=directory.getByTestId('directory-provider-card');
   if(group.length>1){
    const choices=await openDirectoryGroupList(directory);
    await expect(choices).toBeVisible();
    expect(await directoryZoom(directory)).toBeGreaterThanOrEqual(originalZoom);
    await expect(choices.locator('strong').first()).toHaveText(group[0].company?'Multi Fleet Operators':'Transporters');
    for(const m of group)await expect(choices.getByRole('button',{name:directoryMarkerLabel(m),exact:true})).toBeVisible();
    const firstMarker=directoryPin(directory,directoryMarkerLabel(group[0]));
    if(info.project.name!=='mobile-chromium'){
      for(const m of group)await expect(directoryPin(directory,directoryMarkerLabel(m)).locator('[data-directory-member]')).toBeVisible();
      await firstMarker.click();
    }else await choices.getByRole('button',{name:directoryMarkerLabel(group[0]),exact:true}).click();
    await expect(card).toBeVisible();await card.getByRole('button',{name:'Back to results',exact:true}).click();
    await expect(choices.getByRole('button',{name:directoryMarkerLabel(group[0]),exact:true})).toBeVisible();
    await closeDirectoryGroupList(directory,choices,info.project.name==='mobile-chromium');
   }else{await expect(card).toBeVisible();await card.getByRole('button',{name:'Find transporters',exact:true}).click();}
   await expect(markers).toHaveCount(2,{timeout:45000});
  }
 }
});

test('zooming a directory count separates nearby published points and preserves the overview on Back',async({page},info)=>{
 test.setTimeout(90_000);await page.emulateMedia({reducedMotion:'reduce'});
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:700});
 const owners:DirectoryProvider[]=Array.from({length:9},(_,i)=>({
  name:'Driver '+i,handle:'test-zoom-driver-'+i,city:'Test city',base:[38+i*.025,9],company:false,history:{deliveries:0,brokers:0},
  trucks:[{id:'truck-'+i,name:'Vehicle '+i,number:'LG-VEH-Z'+i,configuration:'Mini Box Truck',ownership:false,licence:false,permission:false,routes:[]}]
 }));
 const farther:DirectoryProvider={...owners[0],name:'Regional fleet',handle:'test-zoom-fleet',company:true,base:[43,11],trucks:[]};
 await page.route('**/api/public/transporter-directory*',r=>r.fulfill({json:{items:[...owners,farther],next:null}}));
 await page.goto('/',{waitUntil:'domcontentloaded'});
 const directory=page.getByTestId('transporter-directory');
 const cluster=directory.locator('.leaflet-marker-icon[aria-label*=" / "]').first();
 await expect(cluster).toBeVisible({timeout:45_000});
 const [member]=(await cluster.getAttribute('aria-label'))!.split(' — ').at(-1)!.split(' / ');
 const pin=directoryPin(directory,member,false),overview=await directoryZoom(directory);
 await focusCity(directory,pin,true);
 await expect(pin.locator('b')).toHaveCount(0);
 const focused=await directoryZoom(directory);expect(focused).toBeGreaterThan(overview);
 await pin.click();await expect(directory.getByTestId('directory-provider-card')).toBeVisible();
 await page.goBack();
 await expect.poll(()=>directoryZoom(directory)).toBe(focused);
 await page.goBack();await expect.poll(()=>directoryZoom(directory)).toBe(overview);
 await expect(cluster).toBeVisible();
});

test('a fleet garage stays on the map and returns from a vehicle to its fleet',async({page},info)=>{
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:700});
 const fleet:DirectoryProvider={
  name:'Depot Freight',handle:'depot-freight',company:true,city:'Depot',base:[38,9],history:{brokers:0,deliveries:0},
  trucks:[{id:'box-vehicle',name:'Box vehicle',number:'LG-VEH-F1',configuration:'Mini Box Truck',ownership:false,licence:false,permission:false,
   routes:[[{label:'Depot',point:[38,9]},{label:'East',point:[41,9]}]]}]
 };
 await page.route('**/api/public/transporter-directory*',r=>r.fulfill({json:{items:[fleet],next:null}}));
 await page.goto('/',{waitUntil:'domcontentloaded'});
 const directory=page.getByTestId('transporter-directory');
 const garage=directoryPin(directory,'Depot Freight · @depot-freight');
 const vehicle=directoryPin(directory,'Depot Freight · @depot-freight · Box vehicle · LG-VEH-F1');
 const routes=directory.locator('.leaflet-overlay-pane path');
 const add=directory.getByRole('link',{name:'Add to Network',exact:true});
 const connectVehicle=directory.getByRole('link',{name:'Connect with Transporter',exact:true});
 const selectedGarage=directoryPin(directory,'Close · Depot Freight · @depot-freight');
 const selectedVehicle=directoryPin(directory,'Close · Depot Freight · @depot-freight · Box vehicle · LG-VEH-F1');
 const garageWidth=await garage.evaluate(el=>el.clientWidth);
 await garage.click();
 await expect(selectedGarage).toBeVisible();
 expect(await selectedGarage.evaluate(el=>el.clientWidth)).toBeGreaterThan(garageWidth);
 await expect(vehicle).toBeVisible();
 expect(await vehicle.evaluate(el=>el.clientWidth)).toBeLessThan(garageWidth);
 await expect(routes).toHaveCount(0);
 await expect(add).toHaveAttribute('href',networkLoginHref(networkProviderIntent(fleet.handle)));
 await expect(connectVehicle).toHaveCount(0);
 await vehicle.click();
 await expect(selectedVehicle).toBeVisible();
 const card=directory.getByTestId('directory-provider-card');
 await expect((await openDirectoryVehicle(card)).getByRole('heading',{name:'Preferred route',exact:true})).toBeVisible();
 await closeDirectoryVehicleSheet(card);
 await expect(connectVehicle).toHaveCount(1);
 await expect(connectVehicle).toHaveAttribute('href',networkLoginHref(networkProviderIntent(fleet.handle)));
 await expect(connectVehicle).toHaveAccessibleDescription('Capacity, routes and reported locations are shared privately with selected partners.');
 await expect(add).toHaveCount(0);
 await expect(routes).toHaveCount(1);
 const collapse=card.getByRole('button',{name:'Collapse details',exact:true});
 if(await collapse.isVisible())await collapse.click();
 await garage.click();
 await expandPhoneDirectoryDetails(card);
 await expect(directory.getByTestId('directory-fleet-list')).toBeVisible();
 await expect(add).toHaveCount(1);
 await expect(connectVehicle).toHaveCount(0);
 await expect(vehicle).toBeVisible();
 await expect(routes).toHaveCount(0);
 if(await collapse.isVisible())await collapse.click();
 await selectedGarage.click();
 await expect(directory.getByTestId('directory-provider-card')).toHaveCount(0);
});

test('a guest connects to the independent transporter from a vehicle without targeting private dispatch',async({page},info)=>{
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:700});
 const provider:DirectoryProvider={
  name:'Abel Freight',handle:'abel-freight',company:false,city:'Adama, Ethiopia',base:[39.27,8.54],history:{brokers:1,deliveries:3},
  trucks:[{id:'abel-vehicle',name:'Isuzu NQR',number:'LG-VEH-A101',configuration:'Mini Box Truck',ownership:true,licence:true,permission:false,
   routes:[[{label:'Adama, Ethiopia',point:[39.27,8.54]},{label:'Awash, Ethiopia',point:[40.17,8.98]}]],
   areas:[[{label:'Mojo, Ethiopia',point:[39.13,8.59]},{label:'Adama, Ethiopia',point:[39.27,8.54]},{label:'Welenchiti, Ethiopia',point:[39.44,8.67]}]]}]
 };
 const privateReads:string[]=[];
 page.on('request',req=>{
  const path=new URL(req.url()).pathname;
  if(/^\/api\/(business-workspaces|account-capacity|shared-capacity)/.test(path)||path==='/api/public/capacity')privateReads.push(path);
 });
 await page.route(url=>url.pathname==='/api/public/transporter-directory',r=>r.fulfill({json:{items:[provider],next:null}}));
 await page.goto('/?view=directory&q=abel-freight',{waitUntil:'domcontentloaded'});
 const directory=page.getByTestId('transporter-directory');
 await directory.getByRole('button',{name:provider.name,exact:true}).click();
 const card=directory.getByTestId('directory-provider-card');
 const add=card.getByRole('link',{name:'Add to Network',exact:true});
 const connectVehicle=card.getByRole('link',{name:'Connect with Transporter',exact:true});
 await expect(add).toHaveAttribute('href',networkLoginHref(networkProviderIntent(provider.handle)));
 await expect(directoryPin(directory,'Close · Abel Freight · @abel-freight')).toBeVisible();
 // A narrow map can reserve the anchor for the driver and use the roster for a vehicle near the zoom controls.
 await expandPhoneDirectoryDetails(card);
 const vehicle=info.project.name==='mobile-chromium'
  ?card.getByTestId('directory-fleet-list').getByRole('button',{name:/^Isuzu NQR LG-VEH-A101/})
  :directoryPin(directory,'Abel Freight · @abel-freight · Isuzu NQR · LG-VEH-A101');
 await expect(vehicle).toBeVisible();
 await expect.poll(()=>vehicle.locator('img').evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0&&img.clientWidth>0)).toBe(true);
 await expect(vehicle.locator('[class*="driverBadge"] svg[viewBox="0 0 24 24"]')).toHaveCount(1);
 await vehicle.click();
 await expect(card.getByText('Isuzu NQR',{exact:true})).toBeVisible();

 await expect(directory.locator('.leaflet-overlay-pane path')).toHaveCount(2);
 await expect(connectVehicle).toHaveCount(1);
 await expect(add).toHaveCount(0);
 await expect(connectVehicle).toHaveAccessibleDescription('Capacity, routes and reported locations are shared privately with selected partners.');
 const details=await openDirectoryVehicle(card);
 await expect(details.getByRole('heading',{name:'Preferred route',exact:true})).toBeVisible();
 await expect(details.getByRole('heading',{name:'Preferred area',exact:true})).toBeVisible();
 const notice=details.getByTestId('directory-connect-notice');
 const preferred=details.getByTestId('directory-signal-preferred');
 const signals=details.getByTestId('directory-signals');
 await expect(preferred).toHaveAttribute('aria-expanded','true');
 await expect(notice).toHaveCount(0);
 for(const name of ['Current Location','Current route','Planned route']){
  const row=signals.getByRole('button',{name,exact:true});
  await row.click();
  await expect(row).toHaveAttribute('aria-expanded','true');
  await expect(preferred).toHaveAttribute('aria-expanded','false');
  await expect(signals.getByRole('region')).toHaveCount(1);
  await expect(notice).toHaveText('Connect first. The transporter chooses which vehicles to share.');
  await expect(signals.getByRole('link',{name:'Connect with Transporter'})).toHaveAttribute('href',networkLoginHref(networkProviderIntent(provider.handle)));
  await expect(directory.locator('.leaflet-overlay-pane path')).toHaveCount(2);
 }
 await preferred.click();
 await expect(notice).toHaveCount(0);
 expect(privateReads).toEqual([]);
 await closeDirectoryVehicleSheet(card);
 await connectVehicle.scrollIntoViewIfNeeded();
 await expect(connectVehicle).toBeInViewport();
 await page.screenshot({path:info.outputPath('vehicle-connect.png'),scale:'css'});
 const destination=networkProviderIntent(provider.handle);
 await connectVehicle.click();
 await expect(page).toHaveURL(url=>url.pathname==='/login'&&url.searchParams.get('continue')===destination);
 await expect(page.getByRole('heading',{name:'Sign in',exact:true})).toBeVisible();
 await expect(page.getByTestId('email-code-request-form').locator('[name="continue"]')).toHaveValue(destination);
 await page.goBack();
 await expect(card.getByText('Isuzu NQR',{exact:true})).toBeVisible();
 await expect(connectVehicle).toHaveCount(1);
 await expect(card.getByTestId('directory-provider-facts')).toHaveCount(0);
 await card.getByRole('navigation',{name:'Transporter search'}).getByRole('button',{name:provider.name,exact:true}).click();
 await expect(card.getByRole('heading',{name:provider.name,exact:true})).toBeVisible();
 await expandPhoneDirectoryDetails(card);
 await expect(card.getByTestId('directory-provider-facts').getByText('Based in Adama, Ethiopia')).toBeInViewport();
 expect(privateReads).toEqual([]);
});

test('a signed-in business connects to the discovered transporter through its partner list',async({page,request})=>{
 test.setTimeout(60_000);
 const {auditIdentity,localAuditService}=await import('./audit-helpers');
 const {localSupportLogin}=await import('./provider-support-helper');
 const handle='fikru-desta-transport';
 const response=await request.get('/api/public/transporter-directory?handle='+handle);
 expect(response.ok()).toBe(true);
 const {items:[provider]}=await response.json() as {items:DirectoryProvider[]};
 expect(provider?.trucks.length).toBeGreaterThan(0);
 // The test LSP is a managed example. Start with a simulated real subject.
 let example=false;
 await page.route(url=>url.pathname==='/api/public/transporter-directory',r=>r.fulfill({json:{items:[{...provider,example}],next:null}}));
 const service=localAuditService(),enterprise=await auditIdentity(service,'network-enterprise@loadgistic.local');
 const signOut=await localSupportLogin(page,enterprise.id);
 try{
  const discoveryScope=page.waitForResponse(r=>new URL(r.url()).searchParams.get('view')==='discovery'&&r.ok());
  await page.goto('/?view=directory&q='+handle,{waitUntil:'domcontentloaded'});
  const scopeUrl=new URL((await discoveryScope).url());
  const workspaceId=scopeUrl.searchParams.get('workspaceId')!;
  const directory=page.getByTestId('transporter-directory');
  await directory.getByRole('button',{name:provider.name,exact:true}).click();
  const exampleCard=directory.getByTestId('directory-provider-card');
  await expect(exampleCard.getByRole('link',{name:'Add to Network',exact:true})).toHaveCount(0);
  await expandPhoneDirectoryDetails(exampleCard);
  await exampleCard.getByTestId('directory-fleet-list').getByRole('button').first().click();
  await openDirectoryVehicle(exampleCard);
  await exampleCard.getByRole('button',{name:'Current Location',exact:true}).click();
  await expect(exampleCard.getByTestId('directory-connect-notice')).toHaveText('The transporter chooses which vehicles to share.');
  await expect(exampleCard.getByRole('link',{name:'Add to Network',exact:true})).toHaveCount(0);
  await expect(exampleCard.getByRole('link',{name:/Dispatch Vehicle|Connect with Transporter|Start Tracking|Assign shipment/})).toHaveCount(0);
  example=true;
  await page.goto('/?view=directory&q=@'+handle,{waitUntil:'domcontentloaded'});
  const card=directory.getByTestId('directory-provider-card');
  const result=directory.getByRole('button',{name:provider.name,exact:true});
  await result.click();
  const network=card.getByRole('link',{name:'Add to Network',exact:true});
  await expect(network).toHaveAttribute('href',networkProviderIntent(handle,workspaceId));
  await network.click();
  const partnerWorkspace=managePartnersHref('find','@'+handle,workspaceId);
  await expect(page).toHaveURL(url=>url.pathname+url.search===partnerWorkspace);
  await expect(page.getByRole('heading',{name:'Manage partners',exact:true})).toBeVisible();
  await expect(page.getByRole('tab',{name:'Find transporters',exact:true})).toHaveAttribute('aria-selected','true');
  await expect(page.getByRole('textbox',{name:'Find transport accounts',exact:true})).toHaveValue('@'+handle);
  await expect(page.getByRole('dialog',{name:'Manage partners'})).toHaveCount(0);
  await page.goto('/@'+handle,{waitUntil:'domcontentloaded'});
  const embedded=page.getByTestId('directory-provider-card');
  const embeddedFleet=embedded.getByTestId('directory-fleet-list');
  await expect(embedded).toBeVisible();
  await expect(embedded.getByRole('link',{name:'Add to Network',exact:true})).toHaveCount(0);
  const publishedVehicle=provider.trucks[0].number;
  await expandPhoneDirectoryDetails(embedded);
  await embeddedFleet.getByRole('button',{name:new RegExp(publishedVehicle)}).click();
  await expect((await openDirectoryVehicle(embedded)).getByRole('heading',{name:/^Preferred routes?$/})).toBeVisible();
  await closeDirectoryVehicleSheet(embedded);
  // Sharing a marketplace scope does not establish a partnership.
  await expect(embedded.getByRole('link',{name:'Connect with Transporter',exact:true})).toHaveAttribute('href',networkProviderIntent(handle,workspaceId));
  await expect(embedded.getByRole('link',{name:/Start Tracking|Assign shipment|Dispatch Vehicle|Shared vehicles|Vehicle capacity profile/})).toHaveCount(0);
  await page.goto('/?view=directory&q=@'+handle,{waitUntil:'domcontentloaded'});
  await result.click();
  await expandPhoneDirectoryDetails(card);
  await card.getByTestId('directory-fleet-list').getByRole('button').first().click();
  const connect=card.getByRole('link',{name:'Connect with Transporter',exact:true});
  await expect(connect).toHaveAttribute('href',networkProviderIntent(handle,workspaceId));
  await expect(card.getByRole('link',{name:/Dispatch Vehicle|Start Tracking|Assign shipment/})).toHaveCount(0);
  await connect.click();
  await expect(page).toHaveURL(url=>url.pathname+url.search===partnerWorkspace);
  await expect(page.getByRole('textbox',{name:'Find transport accounts',exact:true})).toHaveValue('@'+handle);
  await page.goto(networkVehicleIntent(handle,publishedVehicle,null),{waitUntil:'domcontentloaded'});
  await expect(page.getByText('This workspace cannot open this vehicle. Choose a workspace where the transporter has shared its capacity.',{exact:true})).toBeVisible();
  await expect(page.getByTestId('capacity-map-workspace')).toHaveCount(0);
 }finally{await signOut();}
});

test('an explicit directory link shows public service filters and the private tab opens capacity filters',async({page})=>{
 test.setTimeout(90000);
 const endpoint='/api/public/transporter-directory';
 for(const query of ['handle=x','after=x','handle='+('a'.repeat(65)),'after='+('a'.repeat(65)),'handle=ab&handle=cd','after=ab&after=cd']){
  const rejected=await page.request.get(endpoint+'?'+query);expect(rejected.status()).toBe(400);
  expect(await rejected.json()).toEqual({error:'Invalid transporter handle.'});
 }
 const regular=await page.request.get(endpoint),mixed=await page.request.get(endpoint+'?status=FULL&locationSource=GPS&photoPresent=true');
 expect(regular.ok()&&mixed.ok()).toBe(true);expect(await mixed.json()).toEqual(await regular.json());
 const capacityRequests:string[]=[];
 page.on('request',request=>{
  const path=new URL(request.url()).pathname;
  if(path==='/api/public/capacity'||path.endsWith('/saved-lanes')||/^\/api\/business-workspaces\/[^/]+\/capacity/.test(path))capacityRequests.push(path);
 });
 await page.goto('/?view=directory&status=PARTIAL&locationSource=GPS&origin=stale-capacity-trip');
 await exercisePublicDirectoryFilters(page);
 expect(capacityRequests).toEqual([]);
 await page.getByRole('link',{name:'Dispatch workflow',exact:true}).click();
 await expect(page).toHaveURL(url=>url.searchParams.toString()==='view=private',{timeout:30000});
 const dialog=await openCapacityFilterDialog(page);
 await expect(dialog.getByText('Vehicle availability',{exact:true})).toBeVisible();
 await expect(dialog.getByRole('combobox',{name:'Transporter type',exact:true})).toHaveCount(0);
 await expect(page.getByTestId('directory-filters')).toHaveCount(0);
 await dialog.getByRole('button',{name:'Close filters',exact:true}).click();
 await page.getByRole('link',{name:'Discover Transporters',exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/'&&url.search==='',{timeout:30000});
 await expect(page.getByTestId('transporter-directory').getByRole('button',{name:'Filters',exact:true})).toBeVisible({timeout:30000});
});

test('provider facts and service coverage narrow the public map to matching accounts',async({page},info)=>{
 test.setTimeout(120000);
 const rows=await readDirectory('',async path=>{
  const response=await page.request.get(path);expect(response.ok()).toBe(true);return response.json();
 });
 const provider=rows.find(p=>p.company&&p.trucks.length>1&&p.providerDocuments?.includes('BUSINESS_LICENSE')&&p.trucks.some(v=>v.routes.length));
 expect(provider,'seeded published fleet with reviewed account documents and public service coverage').toBeDefined();
 const route=provider!.trucks.flatMap(v=>v.routes).find(r=>r.length>1&&r[0].label!==r.at(-1)!.label)!;
 // Reverse its published order. These are the transporter's service areas in either direction.
 const from=route.at(-1)!.label,to=route[0].label;
 const inCoverage=rows.filter(p=>p.company&&p.providerDocuments?.includes('BUSINESS_LICENSE')&&[...(p.serviceRoutes||[]),...p.trucks.flatMap(v=>v.routes)].some(r=>r.some(s=>s.label===from)&&r.some(s=>s.label===to)));
 await page.goto('/?view=directory');
 const directory=page.getByTestId('transporter-directory');
 await expect(directory.locator('.leaflet-marker-icon').first()).toBeVisible({timeout:30000});
 await directory.getByRole('button',{name:'Filters',exact:true}).click();
 const panel=directory.getByTestId('directory-filters');
 const listed=provider!.trucks.length;
 const band=listed<=5?{label:'2–5',min:2,max:5}:listed<=20?{label:'6–20',min:6,max:20}:{label:'21+',min:21,max:Infinity};
 await panel.getByRole('combobox',{name:'Listed fleet size',exact:true}).selectOption(band.label);
 const fleetsInBand=rows.filter(p=>p.trucks.length>=band.min&&p.trucks.length<=band.max);
 await expect(panel.getByRole('button',{name:'Show results ('+fleetsInBand.length+')',exact:true})).toBeVisible();
 await panel.getByRole('button',{name:'Clear filters',exact:true}).click();
 await panel.getByRole('combobox',{name:'Connected logistics teams',exact:true}).selectOption('1+');
 const connected=rows.filter(p=>p.history.brokers>=1);
 await expect(panel.getByRole('button',{name:'Show results ('+connected.length+')',exact:true})).toBeVisible();
 await panel.getByRole('combobox',{name:'Deliveries completed on Loadgistic',exact:true}).selectOption('1+');
 await expect(panel.getByRole('button',{name:'Show results ('+connected.filter(p=>p.history.deliveries>=1).length+')',exact:true})).toBeVisible();
 await panel.getByRole('button',{name:'Clear filters',exact:true}).click();
 await panel.getByRole('combobox',{name:'Transporter type',exact:true}).selectOption('Multi Fleet Operator');
 await panel.locator('summary').filter({hasText:'Reviewed transporter documents'}).click();
 await panel.getByRole('checkbox',{name:'Business license',exact:true}).check();
 await panel.getByRole('combobox',{name:'From',exact:true}).selectOption(from);
 await panel.getByRole('combobox',{name:'To',exact:true}).selectOption(to);
 await expect(panel.getByRole('button',{name:'Show results ('+inCoverage.length+')',exact:true})).toBeVisible();
 await panel.screenshot({path:info.outputPath('public-provider-filters.png')});
 await panel.getByRole('button',{name:/^Show results/}).click();
 await directorySearchEntry(directory).click();
 await directory.getByRole('button',{name:provider!.name,exact:true}).click();
 const card=directory.getByTestId('directory-provider-card');
 await expandPhoneDirectoryDetails(card);
 await expect(card.getByText('Business license',{exact:true})).toBeVisible();
 await expect(card.getByText('Connected logistics teams',{exact:true})).toBeVisible();
});

test('Discover equipment choices match either type and reviewed documents require every selection',async({page},info)=>{
 test.setTimeout(90_000);
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:740});
 const rows=await readDirectory('',async path=>{
  const response=await page.request.get(path);expect(response.ok()).toBe(true);return response.json();
 });
 const configurations=[...new Set(rows.flatMap(provider=>provider.trucks.map(truck=>truck.configuration).filter(Boolean)))];
 const serves=(provider:DirectoryProvider,type:string)=>provider.trucks.some(truck=>truck.configuration===type);
 const [firstType,secondType]=configurations.flatMap((first,index)=>configurations.slice(index+1).map(second=>[first,second]))
  .find(([first,second])=>rows.some(provider=>serves(provider,first)&&!serves(provider,second))&&rows.some(provider=>serves(provider,second)&&!serves(provider,first)))??[];
 expect(firstType&&secondType,'seeded providers that serve distinct vehicle types').toBeTruthy();
 const documents=[['IDENTITY','National ID'],['DRIVER_IDENTITY','Driving licence'],['BUSINESS_LICENSE','Business license'],['BUSINESS_ADDRESS','Business address']] as const;
 const has=(provider:DirectoryProvider,kind:string)=>provider.providerDocuments?.includes(kind)===true;
 const [firstProof,secondProof]=documents.flatMap((first,index)=>documents.slice(index+1).map(second=>[first,second]))
  .find(([first,second])=>rows.some(provider=>has(provider,first[0])&&has(provider,second[0]))&&rows.some(provider=>has(provider,first[0])!==has(provider,second[0])))??[];
 expect(firstProof&&secondProof,'seeded providers with both reviewed documents and providers with only one').toBeTruthy();

 await page.goto('/?view=directory');
 const directory=page.getByTestId('transporter-directory'),panel=directory.getByTestId('directory-filters');
 await expect(directory.locator('.leaflet-marker-icon').first()).toBeVisible({timeout:30000});
 const open=()=>directory.getByRole('button',{name:/^Filters(?: \(\d+\))?$/}).click();
 const show=(count:number)=>panel.getByRole('button',{name:`Show results (${count})`,exact:true});
 const toggleFacet=(name:string)=>panel.locator('summary').filter({hasText:name}).click();
 const checkbox=(name:string)=>panel.getByRole('checkbox',{name,exact:true});
 const equipmentFacet='Vehicle types offered',documentsFacet='Reviewed transporter documents';
 await open();
 await toggleFacet(equipmentFacet);
 expect((await checkbox(firstType).locator('..').boundingBox())?.height).toBeGreaterThanOrEqual(44);
 await checkbox(firstType).check();
 await expect(show(rows.filter(provider=>serves(provider,firstType)).length)).toBeVisible();
 await checkbox(secondType).focus();
 await page.keyboard.press('Space');
 await expect(checkbox(secondType)).toBeChecked();
 await expect(show(rows.filter(provider=>serves(provider,firstType)||serves(provider,secondType)).length)).toBeInViewport();
 await page.screenshot({path:info.outputPath('discover-equipment-multiple.png')});
 await page.keyboard.press('Escape');
 await expect(directory.getByRole('button',{name:'Filters',exact:true})).toBeFocused();
 await open();
 await toggleFacet(equipmentFacet);
 for(const type of [firstType,secondType])await expect(checkbox(type)).not.toBeChecked();
 await toggleFacet(equipmentFacet);
 await toggleFacet(documentsFacet);
 await checkbox(firstProof![1]).check();
 await expect(show(rows.filter(provider=>has(provider,firstProof![0])).length)).toBeVisible();
 await checkbox(secondProof![1]).check();
 const common=rows.filter(provider=>has(provider,firstProof![0])&&has(provider,secondProof![0]));
 await expect(show(common.length)).toBeInViewport();
 await page.screenshot({path:info.outputPath('discover-documents-multiple.png')});
 await show(common.length).click();
 await expect(directory.getByRole('button',{name:'Filters (1)',exact:true})).toBeFocused();
 if(!await directory.getByRole('textbox',{name:'Search transporters',exact:true}).isVisible()){
  await directorySearchEntry(directory).click();
 }
 await directory.getByRole('button',{name:common[0].name,exact:true}).first().click();
 const selected=directory.getByTestId('directory-provider-card');
 await expect(selected.getByRole('heading',{name:common[0].name,exact:true})).toBeVisible();
 await selected.getByRole('navigation',{name:'Transporter search',exact:true}).getByRole('button',{name:'Find transporters',exact:true}).click();
 await expect(selected).toHaveCount(0);
 await expect(directory.getByRole('textbox',{name:'Search transporters',exact:true})).toBeVisible();
 if(info.project.name==='mobile-chromium')await directory.getByRole('button',{name:'Back to map',exact:true}).click();
 await open();
 await toggleFacet(documentsFacet);
 for(const proof of [firstProof!,secondProof!])await expect(checkbox(proof[1])).toBeChecked();
 await panel.getByRole('button',{name:'Clear filters',exact:true}).click();
 for(const proof of [firstProof!,secondProof!])await expect(checkbox(proof[1])).not.toBeChecked();
 await show(rows.length).click();
 await expect(directory.getByRole('button',{name:'Filters',exact:true})).toBeVisible();
});

test('Discover filters a real published preferred area using two of its places',async({page},info)=>{
 test.setTimeout(90000);
 const handle='abebe-owner-operator';
 const response=await page.request.get('/api/public/transporter-directory?handle='+handle);
 expect(response.ok()).toBe(true);
 const {items:[provider]}=await response.json() as {items:DirectoryProvider[]};
 const area=provider?.trucks.find(vehicle=>vehicle.areas?.length)?.areas?.[0];
 expect(area?.length).toBeGreaterThanOrEqual(3);
 const [from,to]=area!.map(stop=>stop.label);
 await page.goto('/?view=directory');
 const directory=page.getByTestId('transporter-directory');
 await expect(directory.locator('.leaflet-marker-icon').first()).toBeVisible({timeout:30000});
 await directory.getByRole('button',{name:'Filters',exact:true}).click();
 const panel=directory.getByTestId('directory-filters');
 const origin=panel.getByRole('combobox',{name:'From',exact:true}),destination=panel.getByRole('combobox',{name:'To',exact:true});
 await expect(origin.locator('option').filter({hasText:'Dire Dawa'}).first()).toBeAttached();
 await origin.selectOption(from);
 await expect(destination.locator('option').filter({hasText:'Dire Dawa'})).toHaveCount(0);
 await destination.selectOption(to);
 await panel.getByRole('button',{name:/^Show results \([1-9]/}).click();
 await directorySearchEntry(directory).click();
 await directory.getByRole('textbox',{name:'Search transporters'}).fill(handle);
 await directory.getByRole('button',{name:provider.name,exact:true}).click();
 const card=directory.getByTestId('directory-provider-card');
 await expandPhoneDirectoryDetails(card);
 await expect(card.getByRole('heading',{name:'Preferred area',exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('directory-preferred-area-filter.png'),scale:'css'});
});
