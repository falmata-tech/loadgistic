import {readFileSync} from 'node:fs';
import {test,expect} from './browser-test';
import {auditLogin} from './audit-helpers';

test('signed-in phone navigation contains focus and restores its trigger in every language',async({page},info)=>{
 const phone=Boolean(info.project.use.isMobile);
 await page.setViewportSize({width:phone?320:1440,height:860});
 await auditLogin(page,'network-broker@loadgistic.local','/app/business/account');
 const trigger=page.locator('.public-mobile-nav button[aria-controls="site-more-menu"]');
 if(!phone){await expect(trigger).toBeHidden();await expect(page.getByRole('navigation',{name:'Site navigation'})).toBeVisible();return;}
 for(const locale of ['en','am','om','so']){
  const messages=locale==='en'?{}:JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
  await page.locator('.language-picker select').selectOption(locale);
  await trigger.click();
  const menu=page.getByRole('dialog',{name:messages['More navigation']||'More navigation',exact:true});
  await expect(menu).toBeVisible();
  const close=menu.getByRole('button',{name:messages['Close menu']||'Close menu',exact:true});
  const choices=menu.locator('a[href],button:enabled');
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(choices.last()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  const count=await choices.count();
  for(let step=0;step<count+1;step++){
   await page.keyboard.press('Tab');
   expect(await menu.evaluate(element=>element.contains(document.activeElement))).toBe(true);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.keyboard.press('Escape');await expect(menu).toHaveCount(0);await expect(trigger).toBeFocused();
 }
 await trigger.click();await page.locator('#site-more-menu a[href="/privacy"]').click();
 await expect(page).toHaveURL(url=>url.pathname==='/privacy');
 await expect(page.locator('#site-more-menu')).toHaveCount(0);
});
