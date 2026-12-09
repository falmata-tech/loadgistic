import {randomUUID} from 'node:crypto';
import type {BrowserContext} from 'playwright-core';
import {test,expect} from './browser-test';
import {auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles,auditProvider,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {nativeTrackingAccountLogin} from './native-tracking-fixtures';
import {createProviderVehicle} from '../../src/lib/fleet.js';

test('a provider can page to an older shipment and find it by reference on web and Expo',async({page,browser},info)=>{
 test.setTimeout(150000);
 const service=localAuditService(),provider=await auditProvider(service,'tracking-history');
 let vehicleId='';
 let mobileContext:BrowserContext|undefined;
 const shipments:{id:string;code:string}[]=[];
 try{
  vehicleId=(await createProviderVehicle(provider,{useBasis:'OWNED',make:'Synthetic',model:'History',plate:`HIST-${provider.suffix}`,cargoConfiguration:'Mini Box Truck',trailerInterchangeable:false})).id;
  await auditAssignAndPublishSelfDrivenVehicle(service,provider,vehicleId);
  const places=checked(await service.from('place_catalog').select('id').in('normalized_name',['addis ababa','adama']).order('id').limit(2));
  for(let number=0;number<21;number++){
   const id=randomUUID(),code=`LGX-${id.slice(0,8).toUpperCase()}`;
   shipments.push({id,code});
   checked(await service.rpc('start_tracking_without_partner',{actor_user_id:provider.id,command:{id,code,vehicle_id:vehicleId,
    origin_place_ref:places[0].id,destination_place_ref:places[1].id,cargo_summary:`Synthetic provider history ${provider.suffix}`,
    expected_delivery_date:new Date(Date.now()+2*86400000).toISOString().slice(0,10),tracking_mode:'STATUS_ONLY'}}));
  }
  const oldest=shipments[0];
  await localSupportLogin(page,provider.id);
  await page.goto('/app/provider-shipments');
  await expect(page.locator('.provider-shipment-list .tracking-row')).toHaveCount(20);
  await expect(page.getByText(oldest.code,{exact:true})).toHaveCount(0);
  await page.getByRole('link',{name:'Next page',exact:true}).click();
  await expect(page.getByText('Page 2 of 2',{exact:true})).toBeVisible();
  await expect(page.getByText(oldest.code,{exact:true})).toBeVisible();
  await page.getByLabel('Search by your shipment reference').fill(oldest.code.toLowerCase());
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/app/provider-shipments'&&url.searchParams.get('reference')===oldest.code.toLowerCase());
  await expect(page.getByLabel('Search by your shipment reference')).toHaveValue(oldest.code);
  await expect(page.locator('.provider-shipment-list .tracking-row')).toHaveCount(1);
  await page.locator('.provider-shipment-list .tracking-row').click();
  await expect(page).toHaveURL(url=>url.pathname===`/app/provider-shipments/${oldest.id}`&&url.searchParams.get('reference')===oldest.code,{timeout:15000});
  await page.locator('main').getByRole('link',{name:'Tracking',exact:true}).click();
  await expect(page.getByLabel('Search by your shipment reference')).toHaveValue(oldest.code);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('provider-shipment-reference.png')});

  if(process.env.LOADGISTIC_E2E_PROVIDER_HISTORY_EXPO==='1'){
   mobileContext=await browser.newContext({baseURL:'http://localhost:8084',viewport:{width:390,height:844},isMobile:true,hasTouch:true,extraHTTPHeaders:{'x-forwarded-for':'127.0.0.249'}});
   const app=await mobileContext.newPage();
   await nativeTrackingAccountLogin(app,provider.email);
   await app.goto('/shipments');
   await app.getByRole('button',{name:'Next page',exact:true}).click();
   await expect(app.getByText('Page 2 of 2',{exact:true})).toBeVisible();
   await expect(app.getByText(new RegExp(oldest.code))).toBeVisible();
   await app.getByLabel('Search by your shipment reference').fill(oldest.code.toLowerCase());
   const response=app.waitForResponse(result=>new URL(result.url()).pathname==='/api/mobile/shipments'&&new URL(result.url()).searchParams.get('reference')===oldest.code);
   await app.getByRole('button',{name:'Search',exact:true}).click();
   expect(await (await response).json()).toMatchObject({page:1,pageCount:1,shipments:[{id:oldest.id,code:oldest.code}]});
   await expect(app.getByText(new RegExp(oldest.code))).toBeVisible();
   await app.screenshot({path:info.outputPath('expo-provider-shipment-reference.png')});
  }
 }finally{
  await mobileContext?.close();
  for(const item of shipments){
   checked(await service.from('audit_logs').delete().eq('entity_id',item.id).eq('actor_user_id',provider.id));
   checked(await service.from('provider_shipments').delete().eq('id',item.id).eq('created_by',provider.id).eq('code',item.code));
  }
  if(vehicleId)checked(await auditDeleteVehicles(service,'id',vehicleId));
  checked(await service.from('audit_logs').delete().eq('actor_user_id',provider.id));
  checked(await service.auth.admin.deleteUser(provider.id));
 }
});
