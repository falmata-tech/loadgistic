import {test,expect as baseExpect} from './browser-test';
const expect=baseExpect.configure({timeout:20000});

test('a partner and a shared vehicle own their previews without a separate tour or private writes',async({page})=>{
 test.setTimeout(145000);
 const writes:string[]=[];
 page.on('request',req=>{
  const path=new URL(req.url()).pathname;
  if(req.method()!=='GET'&&/^\/api\/(tracking|business-workspaces|vehicle-agreements|provider-shipments|fleet-shifts)/.test(path))writes.push(path);
 });
 const response=await page.request.get('/api/public/capacity?exampleLocations=1&exampleGroup=express');
 expect(response.ok()).toBe(true);
 const sample=(await response.json()).items.find((item:{account_is_demo:boolean;cargo_configuration:string})=>
   item.account_is_demo&&item.cargo_configuration==='Cargo van');
 expect(sample).toBeTruthy();
 await page.goto('/?view=partners',{waitUntil:'domcontentloaded'});
 await expect(page.getByRole('button',{name:'Try a workflow'})).toHaveCount(0);
 const partner=page.getByRole('article').filter({hasText:'@'+sample.provider_handle});
 const reserve=partner.getByRole('button',{name:'Dedicated vehicles'});
 if(!await reserve.isVisible())await page.getByPlaceholder('Search',{exact:true}).fill(sample.provider_handle);
 await reserve.click();
 const offer=page.getByRole('dialog',{name:'Dedicated vehicles'});
 await expect(offer.getByText(sample.provider_name,{exact:true})).toBeVisible();
 await expect(offer.getByRole('combobox')).toBeVisible();
 await offer.getByRole('radio',{name:'30 days'}).check();
 await expect(offer.getByRole('link',{name:'Sign in to send request'})).toHaveAttribute('href',/^\/login/);
 await offer.getByRole('button',{name:'Close'}).click();
 await expect(reserve).toBeFocused();
 for(const [group,prompt] of [['express','parcel size'],['depot','handover'],['freight','remaining space']]){
  await page.goto('/?view=private&exampleGroup='+group+'&truck='+encodeURIComponent(sample.id),{waitUntil:'domcontentloaded'});
  const card=page.getByTestId('capacity-vehicle-identity');
  const assign=card.getByRole('button',{name:'Assign shipment',exact:true});
  await expect(assign).toBeVisible({timeout:35000});
  await assign.click();
  const draft=page.getByRole('dialog',{name:'Assign shipment'});
  await expect(draft.getByText(sample.provider_name,{exact:false})).toBeVisible();
  const reading=draft.locator('[data-dispatch-status]');
  if(group==='freight')await expect(reading).toHaveCount(0);
  else{
   await expect(reading).toBeVisible();
   await expect(reading).toHaveText(group==='express'?/^Pickup slots/:/depot|Ready to load/i);
  }
  if(group==='express'){
   await draft.getByRole('button',{name:'Market entrance'}).click();
   await expect(draft.getByRole('button',{name:'Market entrance'})).toHaveAttribute('aria-pressed','true');
   await draft.getByRole('button',{name:'Pin delivery stop'}).click();
   await expect(draft.locator('.leaflet-container')).toBeVisible();
   await draft.getByRole('button',{name:'Customer reception'}).click();
   await expect(draft.locator('.leaflet-container')).toHaveCount(0);
  }
  if(group==='depot'){
   await draft.getByRole('button',{name:'Consolidation point'}).click();
   await expect(draft.getByText('Handover',{exact:true})).toBeVisible();
   await expect(draft.getByRole('button',{name:'Consolidation point'})).toHaveAttribute('aria-pressed','true');
  }
  if(group!=='freight')await draft.getByRole('button',{name:/Vehicle use/}).click();
  await expect(draft.getByRole('radio',{name:'Confirm with transporter'})).toBeChecked();
  await draft.getByRole('radio',{name:'Shared space'}).check();
  await expect(draft.getByText(new RegExp(prompt))).toBeVisible();
  expect(await draft.evaluate(d=>d.scrollWidth-d.clientWidth)).toBeLessThanOrEqual(1);
  await draft.getByRole('button',{name:'Close'}).click();
  await expect(assign).toBeFocused();
  await assign.click();
  if(group!=='freight')await draft.getByRole('button',{name:/Vehicle use/}).click();
  await expect(draft.getByRole('radio',{name:'Confirm with transporter'})).toBeChecked();
  const send=draft.getByRole('link',{name:'Sign in to send request'});
  await expect(send).toHaveAttribute('href','/login?from=shared-capacity');
  if(group==='freight'){await send.click();await expect(page).toHaveURL(/\/login\?from=shared-capacity/);}
  else await page.keyboard.press('Escape');
 }
 expect(writes).toEqual([]);
});

test('Dispatch groups change the map and list and keep conflicting filters recoverable',async({page})=>{
 test.setTimeout(120000);
 const trigger=page.getByRole('button',{name:/^Dispatch groups/});
 async function select(label:string,group:string){
  await trigger.click();
  const picker=page.getByRole('dialog',{name:'Dispatch groups'});
  await expect(picker.getByText('Check pickup slots and pin the delivery stop.')).toBeVisible();
  await picker.getByRole('button',{name:new RegExp('^'+label)}).click();
  await expect(picker).toHaveCount(0);
  await expect(trigger).toHaveAttribute('data-group',group);
  await expect(trigger).toBeEnabled();
  await expect(page).toHaveURL(url=>url.searchParams.get('exampleGroup')===(group||null));
 }
 await page.goto('/?view=private&vehicleCategory=Pickup+truck',{waitUntil:'domcontentloaded'});
 await select('Express parcels','express');
 const filterCount=page.locator('.capacity-map-controls .capacity-filter-trigger span');
 await expect(filterCount).toBeVisible();
 await expect(filterCount).toHaveText('1');
 await expect.poll(async()=>page.evaluate(()=>{
  const status=document.querySelector('.public-feed-overlay.empty')?.getBoundingClientRect();
  const controls=document.querySelector('.capacity-map-controls')?.getBoundingClientRect();
  return Boolean(status&&controls&&status.top>=controls.bottom);
 })).toBe(true);
 await page.getByRole('link',{name:'Clear filters'}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('exampleGroup')==='express'&&!url.searchParams.has('vehicleCategory'));
 await expect(filterCount).toHaveCount(0);
 await expect(trigger).toBeEnabled();
 await page.getByRole('button',{name:'Vehicle filters',exact:true}).click();
 const filters=page.getByRole('dialog',{name:'Vehicle filters'});
 const types=filters.locator('.capacity-configuration-picker');
 await types.locator('summary').click();
 await expect(types.getByRole('checkbox')).toHaveCount(3);
 await types.getByRole('checkbox',{name:'Courier motorcycle',exact:true}).check();
 await filters.getByRole('button',{name:'Show vehicles'}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('exampleGroup')==='express'&&url.searchParams.get('vehicleCategory')==='Courier motorcycle');
 await expect(page.locator('.capacity-truck-map-marker').first()).toBeVisible();
 await page.locator('.capacity-drawer-handle button[aria-controls="capacity-filter-drawer"]').click();
 const choices=page.locator('#capacity-filter-drawer [data-dispatch-choice]');
 await expect(choices.first()).toBeVisible();
 const reports=page.getByRole('group',{name:'Dispatch updates'});
 await expect(reports).toBeVisible();
 const firstState=reports.getByRole('button').nth(1);
 await firstState.click();
 await expect(firstState).toHaveAttribute('aria-pressed','true');
 await expect(choices.first()).toBeVisible();
 await expect(choices.locator('img:not([src*="courier-motorcycle"])')).toHaveCount(0);
 await choices.first().click();
 await expect(page.locator('.capacity-truck-map-marker.selected').first()).toBeVisible();
 await select('Depot transfers','depot');
 await expect(page.locator('.capacity-truck-map-marker.selected')).toHaveCount(0);
 await page.getByRole('link',{name:'Clear filters'}).click();
 await expect(page.locator('.leaflet-marker-icon').first()).toBeVisible();
 await expect(trigger).toHaveAttribute('data-group','depot');
 await select('Direct freight','freight');
 await select('All vehicles','');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});
