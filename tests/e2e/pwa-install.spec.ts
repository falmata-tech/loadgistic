import {test,expect} from './browser-test';
import {workspaceIntroFor} from './workspace-intro-helper';
import {androidTestingPath} from '../../src/lib/android-testing.js';

test.use({serviceWorkers:'allow'});

test('desktop install, Google Play and the private offline fallback respect the viewport',async({page,context},info)=>{
 test.setTimeout(120000);
 const phone=info.project.name.includes('mobile');
 const waitForOfflineController=()=>page.waitForFunction(()=>{
  const controller=navigator.serviceWorker?.controller;
  return controller?.state==='activated'&&new URL(controller.scriptURL).pathname==='/sw.js';
 },undefined,{timeout:20_000});
 await page.goto('/about');
 const rail=page.getByRole('navigation',{name:'Site navigation'});
 const mobile=page.getByRole('navigation',{name:'Mobile navigation'}),menu=page.getByRole('dialog',{name:'More navigation',exact:true});
 if(phone)await mobile.getByRole('button',{name:'More',exact:true}).click();
 const play=(phone?menu:rail).getByRole('link',{name:'Get it on Google Play',exact:true});
 await expect(play).toBeVisible();
 await expect(play).toHaveAttribute('href',androidTestingPath);
 await expect(page.locator('main [data-pwa-install-link],main [data-android-testing-link]')).toHaveCount(0);
 if(phone){await menu.getByRole('button',{name:'Close menu',exact:true}).click();await expect(mobile.getByRole('button',{name:'More',exact:true})).toBeFocused();}
 // Establish the worker before leaving the first document. An in-flight
 // navigation can miss the initial claim even when registration completes.
 await waitForOfflineController();
 if(!phone){
  const install=rail.getByRole('link',{name:'Install to desktop',exact:true});
  await expect(install).toHaveAttribute('href','/install');
  const about=await rail.getByRole('link',{name:'About',exact:true}).boundingBox();
  const entry=await install.boundingBox();
  const android=await play.boundingBox();
  const privacy=await rail.locator('a[href="/privacy"]').boundingBox();
  const terms=await rail.locator('a[href="/terms"]').boundingBox();
  expect(privacy!.y).toBeGreaterThan(about!.y);
  expect(terms!.y).toBeGreaterThan(privacy!.y);
  expect(entry!.y).toBeGreaterThan(terms!.y);
  expect(android!.y).toBeGreaterThan(entry!.y);
  expect(Math.abs(entry!.height-android!.height)).toBeLessThanOrEqual(2);
  expect(Math.abs(entry!.width-android!.width)).toBeLessThanOrEqual(2);
  await rail.screenshot({path:info.outputPath('desktop-install-rail.png'),scale:'css'});
  await page.evaluate(()=>{
  const event=Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{
   prompt:async()=>{document.documentElement.dataset.testPwaPrompt='shown';return {outcome:'dismissed'};}
  });
  window.dispatchEvent(event);
 });
 await install.click();
 await expect(page.locator('html')).toHaveAttribute('data-test-pwa-prompt','shown');
 await expect(page).toHaveURL(/\/about$/);
 // Chrome can announce installability after the synthetic prompt, which
 // would make the next click open its prompt instead of the fallback route.
 await page.evaluate(()=>{
  delete (window as Window&{loadgisticInstallPrompt?:Event}).loadgisticInstallPrompt;
  window.addEventListener('beforeinstallprompt',event=>event.stopImmediatePropagation(),{capture:true});
 });
 await install.click();
 await expect(page).toHaveURL(/\/install$/,{timeout:25000});
 await expect(page.getByRole('heading',{name:'Install Loadgistic',exact:true})).toBeVisible();
  await expect(page.getByText('Open your browser menu and choose Install app or Add to Home screen.',{exact:true})).toBeVisible();
 }else await page.goto('/install');
 await expect(page.locator('main').getByRole('link',{name:'Get it on Google Play',exact:true})).toHaveAttribute('href',androidTestingPath);
 await waitForOfflineController();
 expect(await page.evaluate(async()=>{
  const urls=(await Promise.all((await caches.keys()).map(async key=>(await (await caches.open(key)).keys()).map(request=>new URL(request.url).pathname)))).flat();
  return urls.includes('/pwa-offline.html')&&urls.every(url=>!/^\/(api|app|track|_next)(\/|$)/.test(url));
 })).toBe(true);
 await context.setOffline(true);
 try{
  await page.goto('/app/fleet',{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('heading',{name:'You’re offline',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Try again',exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('offline-fallback.png')});
 }finally{await context.setOffline(false);}
 await page.getByRole('button',{name:'Try again',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Sign in',exact:true})).toBeVisible({timeout:25000});
});

test('Android testing uses the public install shell and requests access by Gmail',async({page},info)=>{
 const phone=info.project.name.includes('mobile');
 if(phone)await page.setViewportSize({width:320,height:740});
 await page.goto('/about');
 const rail=page.getByRole('navigation',{name:'Site navigation'});
 const mobile=page.getByRole('navigation',{name:'Mobile navigation'}),more=mobile.getByRole('button',{name:'More',exact:true}),menu=page.getByRole('dialog',{name:'More navigation',exact:true});
 await expect(page.locator('main [data-pwa-install-link],main [data-android-testing-link]')).toHaveCount(0);
 if(phone){
  await expect(mobile.getByRole('link')).toHaveText(['Logistics Teams','Transporters']);
  await expect(more).toBeInViewport();await more.click();
  await expect(menu.getByRole('link',{name:'Get it on Google Play',exact:true})).toHaveAttribute('href',androidTestingPath);
  await page.keyboard.press('Escape');await expect(menu).toHaveCount(0);await expect(more).toBeFocused();await more.click();
 }
 const entry=(phone?menu:rail).getByRole('link',{name:'Get it on Google Play',exact:true});
 const desktopEntry=rail.getByRole('link',{name:'Install to desktop',exact:true});
 await entry.click();
 await expect(page).toHaveURL(url=>url.pathname+url.search===androidTestingPath);
 if(!phone){
  await expect(entry).toHaveAttribute('aria-current','page');
  await expect(desktopEntry).not.toHaveAttribute('aria-current','page');
 }
 const testing=page.getByRole('region',{name:'Join the Loadgistic Android beta',exact:true});
 await expect(testing.getByRole('heading',{level:1,name:'Join the Loadgistic Android beta',exact:true})).toBeVisible();
 await expect(testing.getByText('We’re inviting up to 100 testers to try Loadgistic on Android. Help us refine vehicle updates, dispatch and shipment tracking before public release.',{exact:true})).toBeVisible();
 const browser=testing.getByRole('link',{name:'Continue in browser',exact:true});
 const browserAvailable=async()=>{await expect(testing.getByText('Use Loadgistic in your browser to manage vehicles, share available space, plan dispatch and track shipments.',{exact:true})).toBeVisible();await expect(browser).toBeVisible();await expect(browser).toHaveAttribute('href','/');};
 await browserAvailable();
 await expect(page).toHaveTitle(/Join the Loadgistic Android beta/);
 await expect(page.getByRole('heading',{name:'Install Loadgistic',exact:true})).toHaveCount(0);
 await expect(testing.locator('a[href*="play.google.com"]')).toHaveCount(0);
 const email=testing.getByRole('textbox',{name:'Gmail address',exact:true});
 const submit=testing.getByRole('button',{name:'Request a beta invitation',exact:true});
 await expect(email).toHaveAttribute('autocomplete','email');
 await expect(email).toHaveAttribute('type','email');
 await expect(submit).toBeInViewport();
 expect((await submit.boundingBox())!.height).toBeGreaterThanOrEqual(44);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath('android-testing-request.png'),scale:'css'});

 let requests=0;
 await page.route('**/api/android-testing/request',route=>{
  requests++;
  return route.fulfill({status:303,headers:{location:androidTestingPath+'&status=received'},body:''});
 });
 for(const rejected of ['closed.test@example.test','closed-test@gmail.com']){
  await email.fill(rejected);
  expect(await email.evaluate((input:HTMLInputElement)=>input.validity.patternMismatch)).toBe(true);
  await submit.click();
  await expect(page).toHaveURL(url=>url.pathname+url.search===androidTestingPath);
 }
 expect(requests).toBe(0);
 const address='closed.test+browser@GMAIL.COM';
 await email.fill(address);
 const posted=page.waitForRequest(request=>new URL(request.url()).pathname==='/api/android-testing/request');
 await submit.click();
 const request=await posted;
 expect(request.method()).toBe('POST');
 expect(new URLSearchParams(request.postData()!)).toEqual(new URLSearchParams({email:address}));
 await expect(testing.getByRole('status')).toHaveText('Thanks for applying. If you’re selected, we’ll email you a Google Play invitation.');
 await expect(submit).toHaveCount(0);
 expect(requests).toBe(1);
 await browserAvailable();
 await page.screenshot({path:info.outputPath('android-testing-received.png'),scale:'css'});

 await browser.click();
 await expect(page).toHaveURL(url=>url.pathname==='/'&&!url.search);
 await expect(page.getByRole('heading',{name:workspaceIntroFor(page).title,exact:true})).toBeVisible();
 for(const [code,message] of [
  ['invalid','Enter a valid Gmail address.'],
  ['busy','Please wait a little before trying again.'],
  ['unavailable','Testing requests are unavailable right now. Please try again later.']
 ]){
  await page.goto(androidTestingPath+'&status='+code);
  await expect(testing.getByRole('alert')).toHaveText(message);
  await expect(submit).toBeVisible();
  await browserAvailable();
 }
 await testing.getByRole('link',{name:'Install from your browser',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Install Loadgistic',exact:true})).toBeVisible();
 if(!phone){
  await expect(desktopEntry).toHaveAttribute('aria-current','page');
  await expect(entry).not.toHaveAttribute('aria-current','page');
 }
});
