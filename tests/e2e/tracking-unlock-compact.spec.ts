import {readFileSync} from 'node:fs';
import {test,expect} from './browser-test';

test('a guest can recover from an incomplete or unavailable tracking link',async({page},info)=>{
 test.setTimeout(70_000);
 if(info.project.use.isMobile)await page.setViewportSize({width:320,height:740});
 await page.goto('/track/incomplete');
 await expect(page.getByRole('heading',{name:'This tracking link is incomplete'})).toBeVisible();
 await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
 const manualEntry=page.getByRole('main').getByRole('link',{name:'Track a shipment',exact:true});
 await expect(manualEntry).toBeInViewport();
 await page.screenshot({path:info.outputPath('track-link-recovery.png'),scale:'css'});
 await manualEntry.click();
 await expect(page).toHaveURL(/\/track$/);
 await expect(page.getByLabel('Tracking ID',{exact:true})).toBeEditable();
 await expect(page.getByLabel('Tracking code',{exact:true})).toBeEditable();

 await page.goto('/track/'+'B'.repeat(43));
 const codeEntry=page.getByLabel('Tracking code',{exact:true});
 await codeEntry.fill('0000-0000');
 const denied=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/tracking/access'&&response.request().method()==='POST');
 await page.getByRole('button',{name:'Open tracking',exact:true}).click();
 expect((await denied).status()).toBe(401);
 await expect(page.locator('.tracking-unlock-panel').getByRole('alert')).toHaveText('This Tracking link or code is unavailable. Check both and try again.');
 await expect(page.getByText('If you still can’t open the shipment, ask the sender for a new link and code.',{exact:true})).toBeVisible();
 await expect(page.getByTestId('tracking-map-workspace')).toHaveCount(0);
 await expect(codeEntry).toHaveValue('0000-0000');
 await page.screenshot({path:info.outputPath('track-link-denied.png'),scale:'css'});
});

test('phone Tracking entry keeps both next actions entirely visible in every language',async({page},info)=>{
 test.setTimeout(65_000);
 await page.setViewportSize({width:1280,height:900});
 await page.goto('/track');
 const panel=page.locator('.tracking-unlock-panel');
 await expect(panel.getByRole('button',{name:'Open tracking',exact:true})).toBeEnabled();
 await expect(page.locator('.tracking-unlock-shell')).toHaveCSS('padding-block','16px 88px');
 await page.screenshot({path:info.outputPath('track-unlock-desktop.png'),scale:'css'});
 await page.setViewportSize({width:320,height:740});
 for(const locale of ['en','am','om','so']){
  const catalog:Record<string,string>=locale==='en'?{}:JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
  const local=(message:string)=>catalog[message]||message;
  await page.locator('.language-picker select').selectOption(locale);
  const action=panel.getByRole('button',{name:local('Open tracking'),exact:true});
  const account=panel.getByRole('link',{name:local('Sign in to view your shipments'),exact:true});
  await expect(action).toBeEnabled();
  await expect(account).toHaveAttribute('href','/login?from=tracking');
  await expect.poll(()=>panel.evaluate(form=>{
   const bounds=form.getBoundingClientRect();
   const footer=document.querySelector('.public-mobile-nav')?.getBoundingClientRect();
   const visible=(selector:string)=>{
    const control=form.querySelector(selector);
    const child=control?.getBoundingClientRect();
    const target=child&&document.elementFromPoint(child.x+child.width/2,child.y+child.height/2);
    return Boolean(child&&footer&&child.height>=44&&child.top>=bounds.top&&child.bottom<=Math.min(bounds.bottom,footer.top)+1&&control?.contains(target||null));
   };
   return {unlock:visible('button[type="submit"],button.auth-primary-action'),account:visible('a.tracking-account-link'),overflow:document.documentElement.scrollWidth>innerWidth+1};
  })).toEqual({unlock:true,account:true,overflow:false});
  await page.screenshot({path:info.outputPath(`track-unlock-320px-${locale}.png`),scale:'css'});
 }
});
