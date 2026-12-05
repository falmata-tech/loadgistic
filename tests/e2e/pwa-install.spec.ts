import {test,expect} from './browser-test';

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
 const play=(phone?page.locator('main'):rail).getByRole('link',{name:'Get it on Google Play',exact:true});
 await expect(play).toBeVisible();
 await expect(play).toHaveAttribute('href','https://play.google.com/apps/testing/com.loadgistic.app');
 if(phone)await expect(page.locator('main [data-pwa-install-link]')).toBeHidden();
 // Establish the worker before leaving the first document. An in-flight
 // navigation can miss the initial claim even when registration completes.
 await waitForOfflineController();
 if(!phone){
  const install=rail.getByRole('link',{name:'Install to desktop',exact:true});
  await expect(install).toHaveAttribute('href','/install');
  const about=await rail.getByRole('link',{name:'About',exact:true}).boundingBox();
  const entry=await install.boundingBox();
  expect(entry!.y).toBeGreaterThan(about!.y);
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
 const android=page.getByRole('region',{name:'Android app'});
 await expect(android.getByRole('link',{name:'Join Android closed testing'})).toHaveAttribute('href','https://play.google.com/apps/testing/com.loadgistic.app');
 await expect(android.getByRole('link',{name:'Open Google Play listing'})).toHaveAttribute('href','https://play.google.com/store/apps/details?id=com.loadgistic.app');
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
