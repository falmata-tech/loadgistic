import {test,expect} from './browser-test';
import type {Page} from 'playwright-core';
import {openCapacityFilterDialog,chooseTruckConfiguration} from './capacity-drawer-helper';
import {translateMessage} from '../../src/lib/i18n/core.js';
import {VEHICLE_CONFIGURATIONS} from '../../src/lib/vehicle-configurations';

test('configuration pictures support selection, keyboard navigation, apply and clear',async({page}:{page:Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(150000);
 await page.goto('/?view=private');const dialog=await openCapacityFilterDialog(page),picker=dialog.locator('.capacity-configuration-picker');
 const summary=picker.locator('summary');await expect(summary).toContainText('All vehicle types');await summary.click();
 await expect(picker.getByRole('checkbox')).toHaveCount(VEHICLE_CONFIGURATIONS.length);
 for(const config of VEHICLE_CONFIGURATIONS){
  const name=translateMessage({},config.name);
  const option=picker.locator('label').filter({has:page.getByRole('checkbox',{name,exact:true})});
  await expect(option).toBeVisible();
  await option.scrollIntoViewIfNeeded();
  await expect(option.locator('img')).toHaveAttribute('src',config.image);
 }
 await expect.poll(()=>picker.locator('.capacity-configuration-options img').evaluateAll((images:Element[])=>images.every((image:Element)=>(image as HTMLImageElement).complete&&(image as HTMLImageElement).naturalWidth>0))).toBe(true);
 await summary.scrollIntoViewIfNeeded();const pickerBox=await picker.boundingBox(),summaryBox=await summary.boundingBox();expect(summaryBox!.width).toBeGreaterThan(pickerBox!.width*.95);await page.screenshot({path:info.outputPath('configuration-pictures.png'),scale:'css'});
 await chooseTruckConfiguration(dialog,'Cargo van');await expect(summary).toContainText('Cargo van');await expect(summary.locator('img')).toHaveAttribute('src',/cargo-van/);
 await expect(picker.locator('details')).toHaveAttribute('open','');const selected=picker.getByRole('checkbox',{name:'Tractor + Dry Van Trailer',exact:true});await selected.focus();await page.keyboard.press('Space');await expect(selected).toBeChecked();await expect(picker.getByRole('checkbox',{name:'Cargo van',exact:true})).toBeChecked();await expect(summary).toContainText('2 vehicle types');
 await chooseTruckConfiguration(dialog,'Mini Box Truck');await expect(summary).toContainText('Mini box vehicle');
 await dialog.getByRole('button',{name:'Show vehicles',exact:true}).click();await expect(page).toHaveURL((url:URL)=>url.searchParams.get('vehicleCategory')==='Mini Box Truck',{timeout:30000});
 const response=await page.request.get('/api/public/capacity?vehicleCategory=Mini%20Box%20Truck');expect(response.ok()).toBe(true);const data=await response.json();expect(data.items.length).toBeGreaterThan(0);expect(data.items.every((item:{cargo_configuration:string})=>item.cargo_configuration==='Mini Box Truck')).toBe(true);
 await openCapacityFilterDialog(page);await expect(picker.locator('summary')).toContainText('Mini box vehicle');await chooseTruckConfiguration(dialog,'All vehicle types');await dialog.getByRole('button',{name:'Show vehicles',exact:true}).click();await expect(page).toHaveURL((url:URL)=>!url.searchParams.get('vehicleCategory'),{timeout:30000});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
