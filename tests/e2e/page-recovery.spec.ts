import {test,expect} from './browser-test';

test('missing pages keep localized recovery actions reachable on desktop and phone',async({page},info)=>{
 const phone=Boolean(info.project.use.isMobile);
 await page.setViewportSize({width:phone?320:1440,height:860});
 const response=await page.goto('/missing-loadgistic-page-check',{waitUntil:'domcontentloaded'});
 expect(response?.status()).toBe(404);
 for(const [locale,title] of [['en','Page not found'],['am','ገጹ አልተገኘም'],['om','Fuulli hin argamne'],['so','Bogga lama helin']]){
  const picker=page.locator('.language-picker select');
  await expect(picker).toBeEnabled();await picker.selectOption(locale);
  await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
  await expect(page.locator('main a[href="/login"]')).toBeInViewport();
  await expect(page.locator('main a[href="/help"]')).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await page.locator('.language-picker select').selectOption('en');
 await page.locator('main a[href="/login"]').click();
 await expect(page).toHaveURL(url=>url.pathname==='/login');
 await expect(page.getByTestId('email-code-request-form')).toBeVisible();
});
