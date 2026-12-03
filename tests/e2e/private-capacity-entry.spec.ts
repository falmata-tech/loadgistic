import {test,expect} from './browser-test';
import {directoryGroups,directoryMarkers,directoryMarkerLabel,emptyDirectoryFilters,filterDirectory,readDirectory,type DirectoryProvider} from '../../src/lib/transporter-directory';

test('discover a transporter, inspect its fleet and try the private workspace before signup',async({page,context},info)=>{
 test.setTimeout(180_000);await context.clearCookies();
 const privateReads:string[]=[],capacityReads:string[]=[],writes:string[]=[];
 page.on('request',r=>{const path=new URL(r.url()).pathname;if(/^\/api\/(business-workspaces|account-capacity|shared-capacity)/.test(path))privateReads.push(path);if(path==='/api/public/capacity')capacityReads.push(path);if(r.method()==='POST'&&(path.includes('cargo-space-photos')||path.endsWith('/capacity/photo-requests')))writes.push(path);});
 const directory=page.waitForResponse(r=>r.url().includes('/api/public/transporter-directory')&&r.ok());
 await page.goto('/',{waitUntil:'domcontentloaded'});const {items}=await (await directory).json() as {items:DirectoryProvider[]};
 const provider=items.find(p=>p.trucks.length>1&&p.trucks.some(v=>v.routes.length));expect(provider).toBeTruthy();
 const vehicle=provider!.trucks.find(v=>v.routes.length)!;
 const view=page.getByTestId('transporter-directory');await expect(view.locator('.leaflet-marker-icon').first()).toBeVisible();
 await page.screenshot({path:info.outputPath('all-transporters.png')});
 await view.getByRole('button',{name:'Filter',exact:true}).click();
 await view.getByLabel('Vehicle configuration').selectOption(vehicle.configuration);
 await view.getByRole('button',{name:/Show results/}).click();
 await view.getByRole('button',{name:'Find transporters'}).click();const search=view.getByRole('textbox',{name:'Search transporters'});await expect(search).toHaveAttribute('placeholder','Name, @handle, city or vehicle type');await search.fill(provider!.handle);
 await view.getByRole('region',{name:'Transporter details'}).getByRole('button',{name:provider!.name,exact:true}).click();
 const card=view.getByTestId('directory-provider-card');
 const lastVehicle=card.getByTestId('directory-fleet-list').getByRole('button').last();
 await lastVehicle.scrollIntoViewIfNeeded();
 const actions=card.getByRole('link',{name:'Add to your network'});
 const aboveActions=async (target:typeof lastVehicle)=>{
  const item=await target.boundingBox(),footer=await actions.boundingBox();
  return Boolean(item&&footer&&item.y+item.height<=footer.y+1);
 };
 await expect.poll(()=>aboveActions(lastVehicle)).toBe(true);
 await view.getByRole('button',{name:new RegExp(vehicle.number)}).click();
 await expect(view.getByText('Preferred route',{exact:true})).toBeVisible();
 const lastCorridor=card.getByText('The truck pin marks its preferred corridor.',{exact:true});
 await lastCorridor.scrollIntoViewIfNeeded();await expect.poll(()=>aboveActions(lastCorridor)).toBe(true);
 await expect(view.getByText(/Deliveries completed on Loadgistic/)).toBeVisible();
 const expand=card.getByRole('button',{name:'Expand details'});
 if(await expand.isVisible()){
  await expand.click();const details=page.getByRole('dialog',{name:'Transporter details'});
  await expect(details.getByText(vehicle.number,{exact:true})).toBeVisible();
  await details.getByRole('button',{name:'Collapse details'}).click();
  await expect(card.getByText(vehicle.number,{exact:true})).toBeVisible();
 }
 await expect(view.getByRole('link',{name:'Add to your network'})).toHaveAttribute('href','/signup?audience=BUSINESS');
 expect(capacityReads).toEqual([]);await page.screenshot({path:info.outputPath('directory-corridor.png')});
 await view.getByRole('link',{name:'View transporter profile'}).click();await expect(page.getByRole('heading',{name:provider!.name,exact:true})).toBeVisible({timeout:30000});
 const entry=page.getByTestId('private-capacity-entry');
 const response=await page.request.get('/api/public/capacity');const sample=(await response.json()).items.find((v:{account_is_demo:boolean})=>v.account_is_demo);expect(sample).toBeTruthy();
 for(const leg of sample.planned_legs??[]){
  expect(sample.example_itinerary).toBe(true);
  expect(Object.keys(leg).sort()).toEqual(['ends','geometry','inquiries','reserved','route_id','route_points','space_updated_at','starts'].sort());
 }
 expect(sample.current_route_id??null).toBeNull();
 await page.goto('/?view=private&truck='+sample.id,{waitUntil:'domcontentloaded'});await entry.locator('.map-info-bubble.truck').click({timeout:35000});
 await expect(page.getByText('Current trip photo',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'View example photo'}).click();const image=page.getByRole('img',{name:'Example cargo space'});
 await expect(image).toBeVisible();await expect.poll(()=>image.evaluate((el:HTMLImageElement)=>el.naturalWidth)).toBeGreaterThan(0);
 await page.getByRole('button',{name:'Try requesting a new photo'}).click();await expect(page.getByText(/Example request recorded/)).toBeVisible();
 const truckProfile=page.getByRole('link',{name:'View truck profile'});await expect(truckProfile).toBeVisible();
 await truckProfile.click();await expect(page.locator('#vehicle h2')).toHaveText('Vehicle details',{timeout:30000});await expect(page.locator('#vehicle .truck-inspection')).toBeVisible();
 await page.goto('/?view=private',{waitUntil:'domcontentloaded'});
 const signup=entry.getByRole('link',{name:'Create a business account'});await expect(signup).toBeVisible();
 await page.screenshot({path:info.outputPath('private-preview.png')});await signup.click();
 await expect(page).toHaveURL(url=>url.pathname==='/signup'&&url.searchParams.get('audience')==='BUSINESS',{timeout:30000});
 await expect(page.getByRole('radio',{name:'Plan freight with your transporters',exact:true})).toBeChecked();expect(privateReads).toEqual([]);expect(writes).toEqual([]);
});

test('a signed-out visitor can reach a listed fleet’s published contact and loses it after withdrawal',async({page})=>{
 test.setTimeout(120_000);
 const {auditFleetProvider,checked,localAuditService}=await import('./audit-helpers');
 const db=localAuditService(),owner=await auditFleetProvider(db,'directory-contact'),handle='directory-contact-'+owner.suffix;
 const phone='+12025550142';
 try{
  checked(await db.from('organizations').update({city:'Adama',city_lat:8.54,city_lng:39.27,public_visibility:'PUBLIC'}).eq('id',owner.organization_id));
  checked(await db.from('company_pages').update({published:true,directory_listed:true,contact_phone:phone,show_contact_phone:true}).eq('organization_id',owner.organization_id));
  await page.goto('/?view=directory',{waitUntil:'domcontentloaded'});
  const directory=page.getByTestId('transporter-directory');
  await directory.getByRole('button',{name:'Find transporters',exact:true}).click();
  await directory.getByRole('textbox',{name:'Search transporters'}).fill(handle);
  await directory.getByRole('region',{name:'Transporter details'}).getByRole('button',{name:'Audit fleet '+owner.suffix,exact:true}).click();
  const card=directory.getByTestId('directory-provider-card');await expect(card.getByText('Example profile',{exact:false})).toHaveCount(0);
  await card.getByRole('link',{name:'View transporter profile',exact:true}).click();
  const contact=page.locator('a[href="tel:'+phone+'"]');await expect(contact).toBeVisible({timeout:30000});
  checked(await db.from('company_pages').update({show_contact_phone:false}).eq('organization_id',owner.organization_id));
  await page.reload({waitUntil:'domcontentloaded'});await expect(page.getByText('Account documents',{exact:true}).first()).toBeVisible();await expect(contact).toHaveCount(0);
 }finally{
  checked(await db.from('audit_logs').delete().eq('actor_user_id',owner.id));
  checked(await db.auth.admin.deleteUser(owner.id));
  checked(await db.from('organizations').delete().eq('id',owner.organization_id));
 }
});

test('a shared city identifies every fleet and independent driver in its chooser',async({page},info)=>{
 test.setTimeout(120_000);
 const rows=await readDirectory('',async path=>{
  const response=await page.request.get(path);
  expect(response.ok()).toBe(true);
  return response.json();
 });
 await page.goto('/',{waitUntil:'domcontentloaded'});
 const directory=page.getByTestId('transporter-directory');
 for(const operator of ['','Fleet operator','Independent driver']){
  if(operator){
   await directory.getByRole('button',{name:/^Filter/}).click();
   await directory.getByLabel('Transporter type').selectOption(operator);
   await directory.getByRole('button',{name:/^Show results/}).click();
  }
  const matches=filterDirectory(rows,{...emptyDirectoryFilters,operator},'');
  const group=directoryGroups(directoryMarkers(matches)).find(members=>members.length>1&&(operator||members.some(m=>m.company)&&members.some(m=>!m.company)));
  expect(group,'seeded directory has colocated transporters for this filter').toBeDefined();
  const marker=directory.getByTitle(group!.map(directoryMarkerLabel).join(' / '),{exact:true});
  await marker.click({timeout:40000});
  const panel=directory.getByRole('region',{name:'Transporter details'});
  for(const member of group!){
   const row=panel.getByRole('button',{name:directoryMarkerLabel(member),exact:true});
   await expect(row).toBeVisible();
   await expect(row).toContainText(member.provider.name);
   await expect(row).toContainText(member.company?'Fleet operator':'Independent driver');
   const artwork=row.locator('[aria-hidden="true"]').first();
   await expect(artwork).toBeVisible();
   if(member.company){
    await expect(artwork.locator('svg[viewBox="0 0 48 40"]')).toHaveCount(1);
   }else{
    await expect.poll(()=>artwork.locator('img').evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0&&img.clientWidth>0)).toBe(true);
    await expect(artwork.locator('svg[viewBox="0 0 28 28"]')).toHaveCount(1);
   }
   expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  if(!operator)await page.screenshot({path:info.outputPath('shared-city-transporters.png')});
  await panel.getByRole('button',{name:'Close',exact:true}).click();
 }
});
