import {test,expect} from './browser-test';
import {readFileSync} from 'node:fs';
import type {Page} from 'playwright-core';
import {publicWorkspaceIntro,platformAbout} from '../../src/lib/platform-copy.js';
import {nativeMessages} from '../../apps/mobile/src/localization/messages';
import {gpsMessages} from '../../src/lib/i18n/gps-messages';
import {trackingSharingMessages} from '../../src/lib/i18n/tracking-sharing-messages';
import {businessWorkspaceMessages} from '../../src/lib/i18n/business-workspace-messages';

import {auditLogin} from './audit-helpers';
import {expectWorkspaceIntro} from './workspace-intro-helper';

test.use({trace:'off'});


test('the network-led Market and About audiences fit and work in four languages',async({page},info)=>{
  test.setTimeout(120000);
  const footer=page.locator('body>.site-copyright');
  for(const locale of ['en','am','om','so']){
    const catalog=locale==='en'?{}:JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
    const translated=(message:string)=>catalog[message]||message;
    await page.goto('/');
    const picker=page.locator('.language-picker select:visible');
    await expect(picker).toBeEnabled();await picker.selectOption(locale);
    const lead=page.locator('[data-public-workspace]');
    await expectWorkspaceIntro(page,'web',translated);
    await expect(lead.locator('p')).toHaveText(translated(publicWorkspaceIntro.description));
    await expect(lead.getByRole('navigation')).toBeInViewport({ratio:.99});
    if(info.project.use.isMobile){
      expect((await lead.boundingBox())!.height).toBeLessThanOrEqual(page.viewportSize()!.height/5);
    }
    const choices=lead.getByRole('navigation');
    await expect(choices.getByRole('link',{name:translated('Discover Transporters'),exact:true})).toHaveAttribute('aria-current','page');
    await expect(page.locator('.leaflet-container')).toBeVisible();
    if(info.project.name==='mobile-chromium')await expect(footer).toBeHidden();
    else await expect(footer).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath(`market-${locale}.png`)});
    await choices.getByRole('link',{name:translated('Dispatch workflow'),exact:true}).click();
    await expect(page.getByTestId('private-capacity-entry')).toBeVisible();
    await expectWorkspaceIntro(page,'web',translated);
    await page.getByTestId('public-session-action').locator('a[href="/login?from=shared-capacity"]').click();
    await expect(page).toHaveURL(/\/login\?from=shared-capacity/,{timeout:30_000});
    await expect(page.getByRole('heading',{name:translated('Sign in'),exact:true})).toBeVisible({timeout:30_000});
    await expect(page.getByText(translated('Sign in to see vehicles your transport partners share with you.'),{exact:true})).toBeVisible();
    await expect(page.getByRole('link',{name:translated('Sign up'),exact:true})).toHaveAttribute('href','/signup?audience=BUSINESS');
    await page.goto('/about');
    await expect(page.locator('main h1')).toHaveText(translated(platformAbout.title));
    await expect(page.getByText(translated(platformAbout.body),{exact:true})).toBeVisible();
    await expect(page.locator('main [data-pwa-install-link],main [data-android-testing-link]')).toHaveCount(0);
    await expect(page.locator('main [role=tablist],main details')).toHaveCount(0);
    for(const section of platformAbout.sections){
      const panel=page.getByRole('region',{name:translated(section.label),exact:true});
      await expect(panel.getByRole('heading',{level:2})).toHaveText(translated(section.label));
      await expect(panel.locator('p')).toHaveText(translated(section.summary));
      await expect(panel.getByRole('link',{name:translated(section.action),exact:true})).toHaveAttribute('href',section.href);
    }
    await expect(page.getByRole('link',{name:translated('Account and data deletion'),exact:true})).toHaveAttribute('href','/delete-account');
    await expect(footer).toBeVisible();
    await expect(footer).toContainText(translated('Jigjiga, Somali Region, Ethiopia'));
    await expect(footer).toContainText(`© ${new Date().getFullYear()} MarketVision Technology`);
    await expect(footer.getByRole('link',{name:'MarketVision Technology'})).toHaveAttribute('href','https://marketvisiontech.com/');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath(`about-${locale}.png`)});
    await footer.getByRole('link',{name:'MarketVision Technology'}).scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath(`about-footer-${locale}.png`)});
    await page.getByRole('link',{name:translated(platformAbout.sections[0].action),exact:true}).click();
    await expect(page.getByRole('radio',{name:translated('Plan freight with your transporters'),exact:true})).toBeChecked();
  }
});

test('both signup choices are keyboard accessible and the policy links remain available',async({page}:{page:Page})=>{
  await page.goto('/about');
  const first=page.getByRole('link',{name:platformAbout.sections[0].action,exact:true});
  const second=page.getByRole('link',{name:platformAbout.sections[1].action,exact:true});
  await first.focus();
  await page.keyboard.press('Tab');
  await expect(second).toBeFocused();
  await expect(page.getByRole('link',{name:'Account and data deletion',exact:true})).toHaveAttribute('href','/delete-account');
  await expect(page.getByRole('link',{name:'Terms',exact:true}).last()).toHaveAttribute('href','/terms');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('radio',{name:'Manage vehicles and share capacity',exact:true})).toBeChecked();
  await page.goBack();
  await expect(second).toBeVisible();
});

test('a fleet member returns to the working fleet and About omits signup',async({page})=>{
  await auditLogin(page,'transporter@loadgistic.local','/app/home/vehicles');
  await page.goto('/for-transporters');
  await expect(page).toHaveURL(/\/app\/home\/vehicles/);
  await expect(page.locator('[data-public-workspace]')).toHaveCount(0);
  await page.goto('/about');
  await expect(page.locator('main h2')).toHaveCount(2);
  await expect(page.locator('main a[href^="/signup"]')).toHaveCount(0);
});

test('native About stays audience-led in four supported languages and preserves reviewer login',async({page},info)=>{
  test.setTimeout(180000);
  await page.setViewportSize({width:320,height:660});
  const names:Record<string,string>={en:'English',am:'አማርኛ',om:'Afaan Oromo',so:'Soomaali'};
  let previous:Record<string,string>={};
  const translated=(catalog:Record<string,string>,message:string)=>catalog[message]||message;
  await page.goto('http://localhost:8084/account');
  await page.getByRole('link',{name:'Review access',exact:true}).click();
  await expect(page).toHaveURL(/\/review-access$/);
  await expect(page.getByLabel('Review account email',{exact:true})).toBeVisible();
  await expect(page.getByLabel('Review account password',{exact:true})).toBeVisible();
  await page.goto('http://localhost:8084/about');
  for(const locale of ['en','am','om','so'] as const){
    const catalog=locale==='en'?{}:{...JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8')),...nativeMessages[locale],...gpsMessages[locale],...trackingSharingMessages[locale],...businessWorkspaceMessages[locale]};
    await page.getByRole('button',{name:translated(previous,'Language'),exact:true}).click();
    await page.getByRole('radio',{name:names[locale],exact:true}).click();
    await page.getByRole('dialog').getByRole('button').click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect.poll(()=>page.evaluate(()=>document.getAnimations().filter(animation=>(animation.pending||animation.playState==='running')&&animation.effect?.getComputedTiming().iterations!==Infinity).length),{message:'The language drawer must finish closing before visual qualification.'}).toBe(0);
    await expect(page.getByRole('heading',{name:translated(catalog,platformAbout.title),exact:true})).toBeVisible();
    await expect(page.getByText(translated(catalog,platformAbout.body),{exact:true})).toBeVisible();
    const artwork=page.getByRole('img',{name:translated(catalog,platformAbout.visualAlt),exact:true});
    await expect.poll(()=>artwork.evaluate(element=>{const image=element as HTMLImageElement;return image.complete&&image.naturalWidth>0&&image.currentSrc.includes('transport-partnerships-v2');}),{timeout:30000,message:'The actual bundled About image must decode before visual qualification.'}).toBe(true);
    const frame=await artwork.evaluate(element=>{const parent=element.parentElement!,box=parent.getBoundingClientRect();return {width:box.width,height:box.height,painted:[...parent.children].some(child=>getComputedStyle(child).backgroundImage!=='none')};});
    expect(frame.width).toBeGreaterThan(0);expect(frame.height).toBeGreaterThan(0);expect(frame.width/frame.height).toBeGreaterThanOrEqual(2.4);expect(frame.width/frame.height).toBeLessThanOrEqual(2.6);expect(frame.painted).toBe(true);
    await page.evaluate(()=>document.fonts.ready.then(()=>true));await artwork.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath(`native-about-hero-${locale}-320.png`)});
    await expect(page.getByRole('link',{name:translated(catalog,'Get it on Google Play'),exact:true})).toHaveCount(0);
    await expect(page.getByRole('link',{name:translated(catalog,'Install to desktop'),exact:true})).toHaveCount(0);
    for(const audience of platformAbout.sections){
      const heading=page.getByRole('heading',{name:translated(catalog,audience.label),exact:true});
      const summary=page.getByText(translated(catalog,audience.summary),{exact:true});
      const action=page.getByRole('link',{name:translated(catalog,audience.action),exact:true});
      await expect(heading).toBeVisible();
      await expect(summary).toBeVisible();
      expect((await summary.boundingBox())!.y).toBeGreaterThan((await heading.boundingBox())!.y);
      expect((await action.boundingBox())!.y).toBeGreaterThan((await summary.boundingBox())!.y);
      await expect(action).toHaveAttribute('href',audience.id==='logistics'?'/signup?setup=business':'/signup');
      await expect(action).toHaveCSS('background-color','rgb(21, 94, 239)');
      await expect(action.getByText(translated(catalog,audience.action),{exact:true})).toHaveCSS('color','rgb(255, 255, 255)');
      expect(await action.evaluate(element=>element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
      await action.scrollIntoViewIfNeeded();
      await expect(action).toBeInViewport();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.screenshot({path:info.outputPath(`native-about-action-${locale}-${audience.id}.png`)});
    }
    await expect(page.getByRole('link',{name:translated(catalog,'App review access'),exact:true})).toHaveCount(0);
    await expect(page.getByText(translated(catalog,'Jigjiga, Somali Region, Ethiopia'),{exact:true})).toBeVisible();
    const company=page.getByRole('link',{name:'MarketVision Technology',exact:true});
    const copyright=page.getByText(`© ${new Date().getFullYear()}`,{exact:true});
    await expect(company).toBeVisible();
    await expect(copyright).toBeVisible();
    await page.screenshot({path:info.outputPath(`native-about-${locale}.png`)});
    await company.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath(`native-about-footer-${locale}.png`)});
    await page.getByRole('link',{name:translated(catalog,platformAbout.sections[0].action),exact:true}).click();
    await expect(page.getByRole('radio',{name:translated(catalog,'Plan freight with your transporters'),exact:true})).toBeChecked();
    await page.goto('http://localhost:8084/');
    await expectWorkspaceIntro(page,'expo',message=>translated(catalog,message));
    await expect(page.getByText(translated(catalog,publicWorkspaceIntro.description),{exact:true})).toHaveCount(0);
    await expect(page.getByRole('tablist').filter({has:page.getByRole('tab',{name:translated(catalog,'Dispatch workflow'),exact:true})})).toBeInViewport();
    await expect(page.getByRole('tab',{name:translated(catalog,'Discover Transporters'),exact:true})).toHaveAttribute('aria-selected','true');
    await expect(company).toHaveCount(0);
    await page.getByRole('tab',{name:translated(catalog,'Dispatch workflow'),exact:true}).click();
    await expect(page.getByRole('tab',{name:translated(catalog,'Dispatch workflow'),exact:true})).toHaveAttribute('aria-selected','true');
    await expect(page.getByTestId('capacity-map-workspace')).toBeVisible();
    await expect(company).toHaveCount(0);
    await expect(copyright).toHaveCount(0);
    await expect(page.getByText(translated(catalog,'Jigjiga, Somali Region, Ethiopia'),{exact:true})).toHaveCount(0);
    await expectWorkspaceIntro(page,'expo',message=>translated(catalog,message));
    await expect(page.getByText(translated(catalog,publicWorkspaceIntro.description),{exact:true})).toHaveCount(0);
    await expect(page.getByRole('tablist').filter({has:page.getByRole('tab',{name:translated(catalog,'Dispatch workflow'),exact:true})})).toBeInViewport();
    await expect(page.getByRole('link',{name:translated(catalog,'Build your own network'),exact:true})).toHaveCount(0);
    await expect(page.getByRole('button',{name:translated(catalog,'Sign in'),exact:true})).toBeInViewport();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath(`native-network-${locale}.png`)});
    await page.goto('http://localhost:8084/about');
    previous=catalog;
  }
});
