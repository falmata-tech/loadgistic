import {test,expect} from './browser-test';
import type {Route} from 'playwright-core';
import {auditLogin} from './audit-helpers';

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
