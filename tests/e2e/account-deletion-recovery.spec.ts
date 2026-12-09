import {readFileSync} from 'node:fs';
import {test,expect} from './browser-test';

test('deletion verification recovers from an expired receipt and translates errors',async({page},info)=>{
 test.setTimeout(90_000);
 if(info.project.use.isMobile)await page.setViewportSize({width:320,height:740});
 const receiptKey='loadgistic.deletion.receipt.v1';
 const email='deletion-recheck@example.test';
 const commands:string[]=[];
 const browserErrors:string[]=[];
 page.on('pageerror',error=>browserErrors.push(error.message));
 let expired=false;
 await page.route(url=>url.pathname==='/api/account/deletion',async route=>{
  const {step}=route.request().postDataJSON();commands.push(step);
  if(step==='STATUS'){
   await route.fulfill(expired?{status:401,json:{error:{code:'RECEIPT_EXPIRED',message:'Verify your email again to check the request.'}}}:{status:200,json:{request:null}});
   return;
  }
  await route.fulfill({status:400,json:{error:{code:'INVALID_INPUT',message:'Check your email and deletion confirmation.'}}});
 });
 await page.goto('/privacy');
 const policy=page.locator('main .public-information-grid > section').first();
 await expect(policy.getByRole('heading')).toBeVisible();
 expect(await policy.evaluate(card=>{
  const heading=card.querySelector('h2')?.getBoundingClientRect(),body=card.querySelector('p')?.getBoundingClientRect();
  return Boolean(heading&&body&&heading.bottom<=body.top&&heading.left===body.left);
 })).toBe(true);
 await page.getByRole('main').getByRole('link',{name:'Delete account and data',exact:true}).click();
 await expect(page).toHaveURL(/\/delete-account$/);
 const feedback=page.getByRole('main').getByRole('alert');
 for(const locale of ['en','am','om','so']){
  expired=locale==='am'||locale==='so';
  const catalog:Record<string,string>=locale==='en'?{}:JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
  const local=(english:string)=>catalog[english]||english;
  await page.locator('.language-picker select').selectOption(locale);
  await expect(page.getByRole('heading',{name:local('Delete account and data'),exact:true})).toBeVisible();
  const verification=page.getByRole('button',{name:local('Verify email to request deletion'),exact:true});
  await expect(verification).toBeInViewport();
  if(locale==='en'){
   const details=page.getByText('What happens after I request deletion?',{exact:true});
   await details.click();
   await expect(page.getByText('We review requests within 30 days.',{exact:false})).toBeVisible();
   await details.click();
  }
  const accountEmail=page.getByRole('textbox',{name:local('Account email'),exact:true});
  await accountEmail.fill(email);
  await verification.click();
  await expect(feedback).toHaveText(local('Check your email and deletion confirmation.'));
  await expect(accountEmail).toHaveValue(email);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath(`deletion-feedback-${locale}.png`)});
  await page.evaluate(key=>sessionStorage.setItem(key,JSON.stringify({receipt:'synthetic-stale-receipt',request:{status:'REQUESTED',reviewDueAt:'2026-12-20T00:00:00.000Z',retentionReason:null}})),receiptKey);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:local('Check request status'),exact:true}).click();
  await expect(feedback).toHaveText(local('Verify your email again to check the request.'));
  await expect(accountEmail).toBeEnabled();
  await expect(page.getByRole('textbox',{name:local('Email verification code'),exact:true})).toHaveCount(0);
  expect(await page.evaluate(key=>sessionStorage.getItem(key),receiptKey)).toBeNull();
 }
 expect(commands).toEqual(['REQUEST','STATUS','REQUEST','STATUS','REQUEST','STATUS','REQUEST','STATUS']);
 expect(browserErrors).toEqual([]);
});
