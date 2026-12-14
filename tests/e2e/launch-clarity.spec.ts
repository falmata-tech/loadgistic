import {capacityIntroduction} from '../../src/lib/platform-copy.js';
import {test,expect} from './browser-test';
import type {Page} from 'playwright-core';
import {readFileSync} from 'node:fs';
import {closeCapacityFilters} from './capacity-drawer-helper';

test('public entry stays clear of retired transport chat and GPS needs an explicit action',async({page}:{page:Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(60000);
 await page.addInitScript(()=>{(window as Window&{geoCalls?:number}).geoCalls=0;Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(_success:unknown,fail:(e:object)=>void)=>{const w=window as Window&{geoCalls?:number};w.geoCalls=(w.geoCalls||0)+1;fail({code:1,PERMISSION_DENIED:1});}}});});
 await page.goto('/',{waitUntil:'domcontentloaded'});await expect(page.locator('.leaflet-container')).toBeVisible();
 await expect(page.getByRole('heading',{name:capacityIntroduction.title,exact:true})).toBeVisible();const accountEntry=page.getByTestId('public-session-action').getByRole('link',{name:'Sign in',exact:true});await expect(accountEntry).toBeVisible();await expect(accountEntry).toHaveAttribute('href','/login');
 expect(await page.evaluate(()=>(window as Window&{geoCalls?:number}).geoCalls)).toBe(0);
 await expect(page.locator('.public-assistance-dock,.transport-request-form')).toHaveCount(0);
 await page.getByRole('link',{name:'Dispatch Vehicles',exact:true}).click();
 await closeCapacityFilters(page);
 await page.getByRole('button',{name:'Use my location',exact:true}).click();
 await expect(page.getByTestId('visitor-location-state')).toContainText('Location permission is blocked');expect(await page.evaluate(()=>(window as Window&{geoCalls?:number}).geoCalls)).toBe(1);
 await page.reload({waitUntil:'domcontentloaded'});await expect(page.locator('.leaflet-container')).toBeVisible();expect(await page.evaluate(()=>(window as Window&{geoCalls?:number}).geoCalls)).toBe(0);
 await page.screenshot({path:info.outputPath('entry.png')});
});

test('priority language explains public capacity and Tracking without retired transport intake',async({page}:{page:Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(120000);
 const driverSignInHint='Added as a driver by a transporter on Loadgistic? Use the email they registered for you.';
 for(const locale of ['am','om']){
  const messages=JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
  await page.goto('/',{waitUntil:'domcontentloaded'});const picker=page.locator('.public-header-language select');await expect(picker).toHaveCount(1);await expect(picker).toBeEnabled({timeout:15000});await picker.selectOption(locale);
  await expect(page.locator('html')).toHaveAttribute('lang',locale);await expect(page.locator('.market-introduction h1')).toHaveText(messages[capacityIntroduction.title]);
  await expect(page.locator('.public-assistance-dock,.transport-request-form')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:info.outputPath(`${locale}-public-capacity.png`)});
  await page.goto('/track',{waitUntil:'domcontentloaded'});await expect(page.getByRole('link',{name:messages['Sign in to view your shipments'],exact:true})).toBeVisible();await page.goto('/track/'+'b'.repeat(43));await expect(page.getByLabel(messages['Tracking link'],{exact:true})).toHaveCount(0);await expect(page.getByLabel(messages['Tracking code'],{exact:true})).toBeVisible();await expect(page.getByText(messages['The link and code open this shipment only.'],{exact:true})).toBeVisible();await expect(page.getByLabel(messages['Email'],{exact:true})).toHaveCount(0);
  await page.goto('/login',{waitUntil:'domcontentloaded'});
  expect(messages[driverSignInHint]).toBeTruthy();
  await expect(page.locator('.auth-driver-hint')).toHaveText(messages[driverSignInHint]);
 }
});

test('stalled Tracking unlock retains the entered code for the same link',async({page}:{page:Page})=>{
 const link='/track/'+'a'.repeat(43);
 await page.goto(link,{waitUntil:'domcontentloaded'});await expect(page.locator('.public-header-language select')).toHaveCount(1);await expect(page.locator('.public-header-language select')).toBeEnabled();await expect(page.locator('.tracking-entry-map .leaflet-container')).toBeVisible();await page.clock.install();
 let calls=0;await page.route('**/api/tracking/access',async route=>{calls++;await new Promise<void>(resolve=>setTimeout(resolve,20000));await route.abort().catch(()=>{});});
 const code='ABCD-EF23';
 await page.getByLabel('Tracking code',{exact:true}).fill(code);const map=await page.locator('.tracking-entry-map .leaflet-container').elementHandle();expect(map).not.toBeNull();
 await page.getByRole('button',{name:'Open tracking',exact:true}).click();
 await expect.poll(()=>calls).toBe(1);await page.clock.runFor(16000);await expect(page.locator('.form-error[role=alert]')).toContainText('Check both and try again.');await expect(page.getByRole('button',{name:'Open tracking',exact:true})).toBeEnabled();await expect(page).toHaveURL(new RegExp(link+'$'));await expect(page.getByLabel('Tracking code',{exact:true})).toHaveValue(code);expect(await map!.evaluate(element=>element.isConnected)).toBe(true);expect(calls).toBe(1);await page.unrouteAll({behavior:'ignoreErrors'});
});
