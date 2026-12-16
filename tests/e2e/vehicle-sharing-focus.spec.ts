import {test,expect} from './browser-test';
import type {Route} from 'playwright-core';
import {writeFileSync} from 'node:fs';
import {auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles,auditLogin,auditProvider,checked,localAuditService} from './audit-helpers';
import {privateCapacityViewer} from './private-capacity-viewer-helper';
import {localSupportLogin} from './provider-support-helper';
import {createProviderVehicle} from '../../src/lib/fleet.js';
import {publishProviderCapacity} from '../../src/lib/provider-capacity.js';

test('fleet vehicle sharing opens one vehicle and restores the filtered picker',async({page},info)=>{
 test.setTimeout(90_000);
 await page.setViewportSize({width:320,height:740});
 const path='/app/network?view=vehicles';
 await auditLogin(page,'owner-01@providers.loadgistic.test',path);
 const origin=new URL(page.url()).origin;
 const input=page.getByRole('textbox',{name:'Find a vehicle',exact:true});
 const result=page.getByRole('button',{name:/LG-VEH-F0102/});
 const access=page.getByRole('heading',{name:'Who can see this vehicle'});
 const vehicles=page.locator('button[data-vehicle-sharing]');
 const scripts=(url:URL)=>url.origin===origin&&url.pathname.startsWith('/_next/static/')&&url.pathname.endsWith('.js');
 let releaseScripts=()=>{},heldScripts=0;
 const gate=new Promise<void>(resolve=>{releaseScripts=resolve;});
 const hold=async(route:Route)=>{heldScripts++;await gate;await route.fallback();};
 await page.goto('about:blank');
 await page.route(scripts,hold);
 try{
  await page.goto(path,{waitUntil:'commit'});
  await expect(input).toBeVisible();
  await expect(result).toBeVisible();
  await expect.poll(()=>heldScripts).toBeGreaterThan(0);
  await expect(input).toBeDisabled();
  await expect(result).toBeDisabled();
  await expect(access).toBeHidden();
 }finally{
  releaseScripts();
 }
 await expect(input).toBeEnabled();
 await page.unroute(scripts,hold);
 await input.fill('LG-VEH-F0102');
 await expect(vehicles).toHaveCount(1);
 await expect(result).toBeEnabled();
 await result.click();
 await expect(input).toBeHidden();
 await expect(access).toBeVisible();
 await expect(page.getByText('Corridor Freight Brokerage',{exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('sharing-record-320.png')});
 await page.getByRole('button',{name:'Back to vehicles'}).click();
 await expect(input).toHaveValue('LG-VEH-F0102');
 await expect(result).toBeFocused();
 await expect(access).toBeHidden();
});

test('a transporter can end exclusive sharing while a vehicle is paused',async({page,browser,baseURL},info)=>{
 test.setTimeout(120_000);
 const db=localAuditService(),owner=await auditProvider(db,'pause-share');
 const context=await browser.newContext({baseURL,viewport:info.project.name.includes('mobile')?{width:320,height:720}:{width:1280,height:850}});
 let vehicleId='';
 let viewer:Awaited<ReturnType<typeof privateCapacityViewer>>|undefined;
 const journal=()=>writeFileSync(info.outputPath('fixture.json'),JSON.stringify({owner:owner.id,vehicleId,viewer:viewer?.actorId,workspace:viewer?.workspaceId}),{mode:0o600});
 let testFailed=false;
 try{
  journal();
  vehicleId=(await createProviderVehicle(owner,{useBasis:'OWNED',make:'Isuzu',model:'NPR',plate:'PS-'+owner.suffix,cargoConfiguration:'Medium Box Truck',trailerInterchangeable:false})).id;
  journal();
  await auditAssignAndPublishSelfDrivenVehicle(db,owner,vehicleId);
  checked(await db.from('company_pages').update({published:true}).eq('provider_profile_id',owner.provider_profile_id));
  const places=checked(await db.from('place_catalog').select('id,normalized_name').in('normalized_name',['addis ababa','adama']));
  const currentRoutePlaces=['addis ababa','adama'].map(name=>({placeRef:places.find((place:{normalized_name:string})=>place.normalized_name===name).id}));
  await publishProviderCapacity(owner,{vehicleId,status:'EMPTY',acceptedLoads:'BOTH',availabilityGeometry:'ROUTE',visibility:'PRIVATE',locationSource:'DEVICE_OBSCURED',approximateLat:9.03,approximateLng:38.76,locationPrecisionKm:20,currentRoutePlaces});
  viewer=await privateCapacityViewer(page,vehicleId);
  journal();
  const saved=()=>db.from('account_capacity_grants').select('connection_id,revision,exclusive,revoked_at').eq('vehicle_id',vehicleId).eq('recipient_id',viewer!.workspaceId).single();
  const ownerPage=await context.newPage();
  await localSupportLogin(ownerPage,owner.id);
  const path='/app/network?view=vehicles&vehicle='+vehicleId;
  await ownerPage.goto(path);
  await ownerPage.getByRole('button',{name:'Share with connection',exact:true}).click();
  const share=ownerPage.getByRole('dialog',{name:'Share vehicle',exact:true});
  await expect(share.getByText('All current connections already have this vehicle.')).toBeVisible();
  await expect(share.getByRole('combobox')).toHaveCount(0);
  await ownerPage.screenshot({path:info.outputPath('owner-no-unshared-connections.png')});
  const grant=checked(await saved());
  checked(await db.rpc('grant_account_capacity_access',{actor_user_id:owner.id,target_connection_id:grant.connection_id,target_vehicle_id:vehicleId,requested_exclusive:true,expected_revision:grant.revision}));
  checked(await db.rpc('set_provider_vehicle_publication',{actor_user_id:owner.id,target_vehicle_id:vehicleId,requested_state:'DRAFT'}));
  await ownerPage.goto(path);
  await expect(ownerPage.getByText('Exclusive share paused',{exact:true})).toBeVisible();
  await expect(ownerPage.getByRole('button',{name:'Share with connection',exact:true})).toHaveCount(0);
  await ownerPage.getByRole('button',{name:'Allow other shares',exact:true}).click();
  const clear=ownerPage.getByRole('dialog',{name:'Allow sharing with other workspaces?'});
  await expect(clear.getByText('Sharing is paused until this vehicle is live and its required documents are verified.')).toBeVisible();
  await ownerPage.screenshot({path:info.outputPath('owner-clear-paused-exclusivity.png')});
  const cleared=ownerPage.waitForResponse(response=>new URL(response.url()).pathname==='/api/account-vehicle-shares'&&response.request().method()==='POST');
  await clear.getByRole('button',{name:'Allow other shares',exact:true}).click();
  expect((await cleared).ok()).toBe(true);
  await expect(ownerPage.getByText('Sharing updated.',{exact:true})).toBeVisible({timeout:30_000});
  expect(checked(await saved())).toMatchObject({exclusive:false,revoked_at:null});
  const response=await page.request.get(`/api/business-workspaces/${viewer.workspaceId}/capacity`);
  expect(response.ok()).toBe(true);
  expect((await response.json()).items.some((item:{vehicle_id:string})=>item.vehicle_id===vehicleId)).toBe(false);
 }catch(error){
  testFailed=true;
  throw error;
 }finally{
  const cleanupErrors:unknown[]=[];
  async function cleanup(action:()=>Promise<unknown>){try{await action();}catch(error){cleanupErrors.push(error);}}
  await cleanup(()=>context.close());
  await cleanup(async()=>viewer?.cleanup());
  await cleanup(async()=>{
   if(vehicleId){
    const reports=checked(await db.from('capacities').select('id').eq('vehicle_id',vehicleId));
    checked(await db.from('audit_logs').delete().in('entity_id',[vehicleId,...reports.map((row:{id:string})=>row.id)]));
    checked(await db.from('capacities').delete().eq('vehicle_id',vehicleId));
    checked(await auditDeleteVehicles(db,'id',vehicleId));
   }
   checked(await db.from('audit_logs').delete().eq('actor_user_id',owner.id));
   checked(await db.auth.admin.deleteUser(owner.id));
  });
  if(cleanupErrors.length){
   await info.attach('Fixture cleanup failures',{body:cleanupErrors.map(String).join('\n'),contentType:'text/plain'});
   if(!testFailed)throw new AggregateError(cleanupErrors,'Could not clean local sharing fixtures');
  }
 }
});
