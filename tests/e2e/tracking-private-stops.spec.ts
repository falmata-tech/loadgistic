import {randomUUID} from 'node:crypto';
import {test,expect} from './browser-test';
import {localSupportLogin} from './provider-support-helper';
import {localAuditService,checked} from './audit-helpers';
import {localDatabase,cleanupBroker} from './tracking-local-database';
import {registeredTrackingOwner,cleanupTrackingOwnerFixtures} from './tracking-session-fixtures';
import {approveLocalBusinessDocuments} from './business-verification-helper';
import {chooseDate} from './date-picker-helper';

let cleanup:(()=>Promise<void>)|undefined;
test.afterEach(async()=>{const fn=cleanup;cleanup=undefined;await fn?.();});

test('two private stops in one city retain their details after a saved point is removed',async({page},info)=>{
 test.setTimeout(180000);
 const client=localAuditService(),nonce=randomUUID().slice(0,8),handle='tracking-link-'+nonce;
 localDatabase();
 // CI exercises the real Leaflet gestures independently from the tile service.
 // Visual review runs use the configured basemap.
 if(process.env.LOADGISTIC_STOP_REVIEW!=='1'){
  await page.route('https://tile.openstreetmap.org/**',route=>route.fulfill({
   contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#eef3f1"/></svg>'
  }));
 }
 // Next compiles local handlers lazily. Keep this outside the timed city autocomplete.
 await page.request.get('/api/places?q=Addis',{timeout:45000});
 await page.request.get('/api/tracking/stops',{timeout:45000});
 let ownerId='',workspaceId='',sessionId='';
 let logout:(()=>Promise<unknown>)|undefined;
 cleanup=async()=>{
  try{await logout?.();}finally{
   if(workspaceId)cleanupBroker(workspaceId,ownerId,handle,sessionId,'','');
   await cleanupTrackingOwnerFixtures();
  }
 };
 const owner=await registeredTrackingOwner(client,handle+'@example.test');
 expect(owner.created).toBe(true);
 ownerId=owner.id;
 workspaceId=checked(await client.rpc('business_workspace_create',{actor_user_id:ownerId,command:{name:'Tracking link '+nonce,handle,kind:'BROKER'}})).id;
 checked(await client.from('profiles').update({first_name:'Dispatch manager'}).eq('id',ownerId));
 await approveLocalBusinessDocuments(client,ownerId,workspaceId);
 logout=await localSupportLogin(page,ownerId);
 const snap=async(name:string)=>{
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThan(2);
  if(process.env.LOADGISTIC_STOP_REVIEW==='1'){
   await page.waitForTimeout(450);
   console.log('Screen',name);
   await page.screenshot({path:info.outputPath(name+'.png'),scale:'css'});
  }
 };
 const create=page.getByRole('button',{name:'Create Tracking session',exact:true});
 await page.goto('/app/business/tracking',{waitUntil:'domcontentloaded'});
 await create.click();
 const dialog=page.locator('dialog[open]').last();
 const use=dialog.getByRole('button',{name:'Use this stop'});
 const stop=(which:string)=>page.getByRole('button',{name:'Stop details · '+which+' city',exact:true});
 const selectCity=async(which:string)=>{
  await page.getByRole('combobox',{name:which+' city',exact:true}).fill('Addis');
  await page.getByRole('option',{name:/Addis Ababa, Ethiopia/i}).first().click();
 };
 await snap('create');
 for(const which of ['Pickup','Delivery']){
  const pickup=which==='Pickup';
  await selectCity(which);
  await stop(which).click();
  await dialog.getByRole('button',{name:'Drop a pin'}).click();
  const map=dialog.locator('.leaflet-container');
  await expect(map).toBeVisible({timeout:30000});
  await expect(map.locator('.leaflet-tile-loaded').first()).toBeVisible();
  await map.scrollIntoViewIfNeeded();
  const box=(await map.boundingBox())!;
  const position={x:Math.round(box.width*(pickup?0.35:0.66)),y:Math.round(box.height*0.45)};
  await map.click({position});
  const dot=map.locator('.leaflet-overlay-pane path').first();
  await expect(dot).toBeVisible();
  // Measure relative to the map because the sheet can scroll to the next field.
  const delta=await dot.evaluate((el,point)=>{
   const bounds=el.getBoundingClientRect(),origin=el.closest('.leaflet-container')!.getBoundingClientRect();
   return Math.hypot(bounds.x+bounds.width/2-origin.x-point.x,bounds.y+bounds.height/2-origin.y-point.y);
  },position);
  expect(delta).toBeLessThan(3);
  if(pickup)await snap('pin');
  await dialog.getByLabel('Stop name',{exact:true}).fill(pickup?'North depot':'Assembly workshop');
  if(pickup){
   await dialog.getByLabel('Save this stop').check();
   await dialog.getByLabel('Stop type').selectOption('CONSOLIDATION');
   await dialog.getByLabel('Driver instructions (optional)').fill('Enter through the blue gate');
   await snap('map');
   await dialog.getByRole('button',{name:'Time window (EAT)'}).click();
   for(const [i,hour] of [8,10].entries()){
    await dialog.getByRole('combobox',{name:'Hour'}).nth(i).selectOption({index:hour});
   }
   await snap('times');
  }
  await use.click();
  await expect(dialog).toHaveCount(0);
  if(pickup){
   // On a cached open the map can mount while the dialog is still hidden.
   await page.getByRole('button',{name:/North depot/}).click();
   await expect(dot).toBeVisible();
   await expect.poll(()=>dot.evaluate(el=>{
    const mark=el.getBoundingClientRect(),box=el.closest('.leaflet-container')!.getBoundingClientRect();
    return Math.hypot(mark.x+mark.width/2-box.x-box.width/2,mark.y+mark.height/2-box.y-box.height/2);
   })).toBeLessThan(3);
   await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
   await expect(dialog).toHaveCount(0);
  }
 }
 await page.getByLabel('Your shipment reference (optional)').fill('PILOT-'+nonce);
 await page.getByLabel('Cargo',{exact:true}).fill('Synthetic broker load '+nonce);
 await chooseDate(page,'Expected pickup',new Date(Date.now()+86400000).toISOString().slice(0,10));
 await chooseDate(page,'Expected delivery',new Date(Date.now()+2*86400000).toISOString().slice(0,10));
 await snap('filled');
 const request=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/tracking/sessions'&&r.request().method()==='POST');
 await create.click();
 const res=await request;
 expect(res.status()).toBe(201);
 const data=(await res.json()).data;
 sessionId=data.id;
 expect(data.route[0]).toEqual(data.route[1]);
 expect(JSON.stringify(data)).not.toMatch(/North depot|blue gate|Assembly workshop/);
 const overview=page.getByTestId('tracking-map-workspace');
 await expect(overview.locator('[data-route-stop]')).toHaveCount(2,{timeout:15000});
 await overview.scrollIntoViewIfNeeded();
 await expect(overview.locator('.tracking-city-marker')).toHaveText('1 · 2');
 await expect(overview.locator('.tracking-planned-route')).toHaveCount(0);
 await expect(overview).not.toContainText('North depot');
 await snap('city-route');
 const details=page.getByRole('button',{name:'Shipment details',exact:true});
 const openDetails=async()=>{
  const response=page.waitForResponse(reply=>{
   const url=new URL(reply.url());
   return url.pathname==='/api/tracking/stops'&&url.searchParams.get('sessionId')===sessionId
    &&url.searchParams.get('workspaceId')===workspaceId;
  });
  await details.click();
  expect((await response).status()).toBe(200);
 };
 await openDetails();
 await expect(dialog.getByText('Enter through the blue gate')).toBeVisible();
 await expect(dialog.getByText('Assembly workshop')).toBeVisible();
 await snap('details');
 await dialog.getByRole('button',{name:'View on map'}).first().click();
 await expect(dialog.locator('.leaflet-container')).toBeVisible();
 await snap('read-map');
 await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Back',exact:true}).click();
 await page.reload({waitUntil:'domcontentloaded'});
 await create.click();
 await stop('Pickup').click();
 await dialog.getByRole('button',{name:'Saved stops'}).click();
 const select=dialog.getByRole('combobox',{name:'Saved stops'});
 await select.selectOption({index:1});
 await snap('saved');
 await use.click();
 await page.getByRole('button',{name:/North depot/}).click();
 await dialog.getByRole('button',{name:'Remove saved stop?'}).click();
 const removed=page.waitForResponse(reply=>new URL(reply.url()).pathname==='/api/tracking/stops'&&reply.request().method()==='DELETE');
 await dialog.getByRole('button',{name:'Remove',exact:true}).click();
 expect((await removed).status()).toBe(200);
 await expect(dialog.getByText('Saved stops will appear here.')).toBeVisible();
 await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await page.getByRole('button',{name:new RegExp('PILOT-'+nonce)}).click();
 await openDetails();
 await expect(dialog.getByText('North depot')).toBeVisible();
});
