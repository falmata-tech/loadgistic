import {test,expect} from './browser-test';
import type {Page} from 'playwright-core';
import {localAuditService,checked} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {openCapacityFilterDialog} from './capacity-drawer-helper';

test('public courier and cargo van filters preserve the guest workspace',async({page}:{page:Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(90000);
 await page.goto('/?view=private');await expect(page.locator('.language-picker select:visible')).toBeEnabled();
 const drawer=await openCapacityFilterDialog(page),config=drawer.getByRole('group',{name:'Vehicle type',exact:true});await config.locator('summary').click();
 for(const name of ['Courier motorcycle','Courier car']){
  const option=config.getByRole('checkbox',{name,exact:true});
  await option.check();
  await expect(option).toBeChecked();
  await expect(config.locator('summary')).toContainText(name);
  await option.uncheck();
 }
 await expect(config.getByRole('checkbox',{name:'Cargo van',exact:true})).toHaveCount(1);
 await page.screenshot({path:info.outputPath('freight-filter.png')});
 await config.getByRole('checkbox',{name:'Cargo van',exact:true}).check();
 const filteredResponse=page.waitForResponse(response=>{
  const url=new URL(response.url());
  return url.pathname==='/api/public/capacity'&&url.searchParams.get('vehicleCategory')==='Cargo van'&&response.ok();
 },{timeout:45000});
 await drawer.getByRole('button',{name:'Show vehicles',exact:true}).click();
 const filtered=await (await filteredResponse).json();
 expect(filtered.items.length).toBeGreaterThan(0);
 expect(filtered.items.every((item:{cargo_configuration:string})=>item.cargo_configuration==='Cargo van')).toBe(true);
 await expect(drawer).toBeHidden();
 await expect(page.locator('.leaflet-container')).toBeVisible();
 for(const name of ['Courier motorcycle','Courier car']){
  const response=await page.request.get('/api/public/capacity',{params:{vehicleCategory:name}});
  expect(response.status()).toBe(200);
  const {items}=await response.json();
  expect(items.every((item:{cargo_configuration:string})=>item.cargo_configuration===name)).toBe(true);
 }
 const retired=await page.request.get('/api/public/capacity',{params:{vehicleCategory:'Tractor + Container Trailer'}});
 expect(retired.status()).toBe(400);
 const login=page.getByTestId('public-session-action').getByRole('link',{name:'Sign in',exact:true});
 await expect(login).toHaveAttribute('href','/login?from=shared-capacity');await login.click();
 await expect(page.getByTestId('email-code-request-form')).toBeVisible();
 await page.screenshot({path:info.outputPath('transporter-login.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('transporter registration previews courier vehicles, cargo vans and dry-van trailers',async({page}:{page:Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(90000);const service=localAuditService();
 const owner=checked(await service.from('organization_members').select('user_id').eq('membership_role','OWNER').limit(1).single());
 const logout=await localSupportLogin(page,owner.user_id);
 try{
  await page.goto('/app/fleet/new');const config=page.getByLabel('Vehicle configuration',{exact:true});
  await expect(config).toBeVisible();await expect(page.locator('.language-picker select:visible')).toBeEnabled();
  for(const label of ['Courier motorcycle','Courier car','Cargo van']){
   await config.selectOption({label});
   const preview=page.locator('.vehicle-configuration-preview img');
   await expect(preview).toHaveAttribute('src',new RegExp(label.toLowerCase().replace(' ','-')));
   await expect.poll(()=>preview.evaluate((el:HTMLImageElement)=>el.complete&&el.naturalWidth>0)).toBe(true);
   await expect(page.locator('input[name="cargoConfiguration"]')).toHaveValue(label);
   await expect(page.locator('.trailer-configuration-fields')).toHaveCount(0);
  }
  await config.selectOption({label:'Interchangeable tractor'});
  await expect(page.getByLabel('Currently attached trailer',{exact:true})).toHaveValue('Tractor + Dry Van Trailer');
  const image=page.locator('.vehicle-configuration-preview img');
  await expect(image).toHaveAttribute('src',/tractor-dry-van-trailer/);
  await expect.poll(()=>image.evaluate((el:HTMLImageElement)=>el.complete&&el.naturalWidth>0)).toBe(true);
  await image.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('dry-van-trailer.png'),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }finally{await logout();}
});
