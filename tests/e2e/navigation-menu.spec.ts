import {readFileSync} from 'node:fs';
import type {Locator} from 'playwright-core';
import {test,expect} from './browser-test';
import {auditLogin} from './audit-helpers';

async function expectCompactSidebar(rail: Locator) {
 const gaps = await rail.evaluate((nav: Element) => {
  const groups = Array.from(nav.querySelectorAll('[data-nav-group]'), group => group.getBoundingClientRect());
  return groups.map((group, index) =>
   (groups[index+1]?.top ?? nav.getBoundingClientRect().bottom) - group.bottom);
 });
 expect(gaps.length).toBeGreaterThanOrEqual(3);
 // The divider and padding belong to each group. A taller viewport should
 // never stretch the gaps or leave a blank panel below the final group.
 for (const gap of gaps) expect(gap).toBeLessThanOrEqual(14);
}

test('signed-in phone navigation contains focus and restores its trigger in every language',async({page},info)=>{
 const phone=Boolean(info.project.use.isMobile);
 await page.setViewportSize({width:phone?320:1440,height:860});
 await auditLogin(page,'network-broker@loadgistic.local','/app/business/account');
 const trigger=page.locator('.public-mobile-nav button[aria-controls="site-more-menu"]');
 if(!phone){
  await expect(trigger).toBeHidden();
  const rail=page.getByRole('navigation',{name:'Site navigation'});
  await expect(rail).toBeVisible();
  await expectCompactSidebar(rail);
  await page.setViewportSize({width:1280,height:650});
  await expect(rail.locator('[data-nav-group="account"] a[href="/app/support"]')).toBeVisible();
  await expect(rail.locator('[data-android-testing-link]')).toBeInViewport({ratio:1});
  expect(await rail.evaluate(node=>node.scrollHeight-node.clientHeight)).toBeLessThanOrEqual(1);
  return;
 }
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

test('tablet navigation keeps resources and downloads accessible without covering the page on resize',async({page})=>{
 await page.setViewportSize({width:900,height:710});
 await page.goto('/about');
 const rail=page.getByRole('navigation',{name:'Site navigation',exact:true});
 const more=rail.getByRole('button',{name:'More',exact:true});
 await expect(rail.locator('[data-nav-group="work"] a').first()).toBeVisible();
 await expect(rail.locator('a[href="/privacy"]')).toBeHidden();
 await more.click();
 const menu=page.getByRole('dialog',{name:'More navigation',exact:true});
 await expect(menu.locator('[data-nav-group="resources"] a')).toHaveText(['About','Privacy','Terms']);
 await expect(menu.locator('[data-nav-group="downloads"] [data-android-testing-link]')).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(more).toBeFocused();
 await more.click();
 await expect(menu).toBeVisible();
 await page.setViewportSize({width:1440,height:850});
 await expect(menu).toHaveCount(0);
 await expect(rail.locator('a[href="/privacy"]')).toBeVisible();
 await expect(rail.locator('a[href="/terms"]')).toBeVisible();
 await expectCompactSidebar(rail);
});
