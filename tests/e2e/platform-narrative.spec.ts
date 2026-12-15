import {test,expect} from './browser-test';
import {readFileSync} from 'node:fs';
import type {Page} from 'playwright-core';
import {capacityIntroduction,platformAbout} from '../../src/lib/platform-copy.js';
import {nativeMessages} from '../../apps/mobile/src/localization/messages';
import {gpsMessages} from '../../src/lib/i18n/gps-messages';
import {trackingSharingMessages} from '../../src/lib/i18n/tracking-sharing-messages';
import {businessWorkspaceMessages} from '../../src/lib/i18n/business-workspace-messages';

test.use({trace:'off'});

const audienceHeadings:Record<string,string>=Object.fromEntries(platformAbout.audiences.map(audience=>[audience.id,audience.heading]));
const audienceSection=(id:string)=>platformAbout.sections[id==='shipping'?0:1];

test('the network-led Market and About audiences fit and work in four languages',async({page},info)=>{
  test.setTimeout(120000);
  const footer=page.locator('body>.site-copyright');
  for(const locale of ['en','am','om','so']){
    const catalog=locale==='en'?{}:JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
    const translated=(message:string)=>catalog[message]||message;
    await page.goto('/');
    const picker=page.locator('.language-picker select:visible');
    await expect(picker).toBeEnabled();await picker.selectOption(locale);
    await expect(page.locator('.market-introduction h1')).toHaveText(translated(capacityIntroduction.title));
    await expect(page.locator('.market-introduction p')).toHaveCount(1);
    await expect(page.locator('.market-introduction p')).toHaveText(translated(capacityIntroduction.webDescription));
    const choices=page.locator('.capacity-view-choice');
    await expect(choices.getByRole('link',{name:translated('Discover Transporters'),exact:true})).toHaveAttribute('aria-current','page');
    await expect(page.locator('.leaflet-container')).toBeVisible();
    if(info.project.name==='mobile-chromium')await expect(footer).toBeHidden();
    else await expect(footer).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath(`market-${locale}.png`)});
    await choices.getByRole('link',{name:translated('Dispatch Vehicles'),exact:true}).click();
    await expect(page.getByTestId('private-capacity-entry')).toBeVisible();
    await expect(page.locator('.market-introduction h1')).toHaveText(translated(capacityIntroduction.privatePreviewTitle));
    await expect(page.locator('.market-introduction p')).toHaveText(translated(capacityIntroduction.privatePreviewDescription));
    await page.getByTestId('public-session-action').locator('a[href="/login?from=shared-capacity"]').click();
    await expect(page).toHaveURL(/\/login\?from=shared-capacity/,{timeout:30_000});
    await expect(page.getByRole('heading',{name:translated('Sign in'),exact:true})).toBeVisible({timeout:30_000});
    await expect(page.getByText(translated('Sign in to see vehicles your transport partners share with you.'),{exact:true})).toBeVisible();
    await expect(page.getByRole('link',{name:translated('Sign up'),exact:true})).toHaveAttribute('href','/signup?audience=BUSINESS');
    await page.goto('/about');
    await expect(page.locator('main h1')).toHaveText(translated(platformAbout.title));
    await expect(page.getByText(translated(platformAbout.body),{exact:true})).toBeVisible();
    await expect(page.locator('main [data-pwa-install-link],main [data-android-testing-link]')).toHaveCount(0);
    await expect(page.getByRole('tablist',{name:translated('About Loadgistic')}).getByRole('tab')).toHaveCount(2);
    for(const audience of platformAbout.audiences){
      const section=audienceSection(audience.id);
      const tab=page.getByRole('tab',{name:translated(section.label),exact:true});
      await tab.click();
      expect(await tab.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
      await expect(tab).toHaveAttribute('aria-selected','true');
      await expect(tab).toHaveAttribute('aria-controls','about-panel-'+section.id);
      const panel=page.getByRole('tabpanel',{name:translated(section.label),exact:true});
      await expect(panel).toHaveAttribute('id','about-panel-'+section.id);
      if(section.id==='transporters'){
        const choice=panel.getByRole('button',{name:translated(audience.label),exact:true});
        await choice.click();
        await expect(choice).toHaveAttribute('aria-pressed','true');
      }
      await expect(panel.getByRole('heading',{level:2})).toHaveText(translated(audienceHeadings[audience.id]));
      await expect(panel.locator('li h3')).toHaveText(audience.facts.map(([title])=>translated(title)));
      await expect(panel.locator('li p')).toHaveText(audience.facts.map(([,body])=>translated(body)));
      await expect(panel.getByRole('link',{name:translated(audience.action),exact:true})).toHaveAttribute('href',audience.href);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.screenshot({path:info.outputPath(`about-${locale}-${audience.id}.png`),fullPage:true});
    }
    await page.getByRole('tab',{name:translated(platformAbout.audiences[0].label),exact:true}).click();
    await expect(page.getByRole('link',{name:translated('Account and data deletion'),exact:true})).toHaveAttribute('href','/delete-account');
    await expect(footer).toBeVisible();
    await expect(footer).toContainText(translated('Jigjiga, Somali Region, Ethiopia'));
    await expect(footer).toContainText(`© ${new Date().getFullYear()} MarketVision Technology`);
    await expect(footer.getByRole('link',{name:'MarketVision Technology'})).toHaveAttribute('href','https://marketvisiontech.com/');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath(`about-${locale}.png`)});
    await footer.getByRole('link',{name:'MarketVision Technology'}).scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath(`about-footer-${locale}.png`)});
    await page.getByRole('link',{name:translated(platformAbout.audiences[0].action),exact:true}).click();
    await expect(page.getByRole('radio',{name:translated('Plan freight with your transporters'),exact:true})).toBeChecked();
  }
});

test('About audience tabs work by keyboard and keep policy destinations',async({page}:{page:Page})=>{
  await page.goto('/about');
  const tabs=page.getByRole('tablist',{name:'About Loadgistic'});
  const first=tabs.getByRole('tab',{name:platformAbout.audiences[0].label,exact:true});
  await first.focus();await page.keyboard.press('ArrowRight');
  const transporterTab=tabs.getByRole('tab',{name:'Transporters',exact:true});
  await expect(transporterTab).toBeFocused();
  await expect(page.getByRole('tabpanel').getByRole('heading',{level:2})).toHaveText(audienceHeadings.individual);
  await page.keyboard.press('End');
  await expect(transporterTab).toHaveAttribute('aria-selected','true');
  const fleet=page.getByRole('button',{name:'Multi Fleet Operator',exact:true});
  await fleet.focus();await page.keyboard.press('Space');
  await expect(fleet).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('tabpanel').getByRole('heading',{level:2})).toHaveText(audienceHeadings.company);
  await expect(page.getByRole('link',{name:'Account and data deletion',exact:true})).toHaveAttribute('href','/delete-account');
  await expect(page.getByRole('link',{name:'Terms',exact:true}).last()).toHaveAttribute('href','/terms');
  await page.getByRole('tabpanel').getByRole('link',{name:platformAbout.audiences.find(audience=>audience.id==='company')!.action,exact:true}).click();
  await expect(page.getByRole('radio',{name:'Manage vehicles and share capacity',exact:true})).toBeChecked();
  await page.goBack();
  await expect(transporterTab).toHaveAttribute('aria-selected','true');
  await expect(fleet).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('tabpanel').getByRole('heading',{level:2})).toHaveText(audienceHeadings.company);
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
    expect(frame.width).toBeGreaterThan(0);expect(frame.height).toBeGreaterThan(0);expect(frame.width/frame.height).toBeGreaterThanOrEqual(1.4);expect(frame.width/frame.height).toBeLessThanOrEqual(1.6);expect(frame.painted).toBe(true);
    await page.evaluate(()=>document.fonts.ready.then(()=>true));await artwork.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath(`native-about-hero-${locale}-320.png`)});
    await expect(page.getByRole('link',{name:translated(catalog,'Get it on Google Play'),exact:true})).toHaveCount(0);
    await expect(page.getByRole('link',{name:translated(catalog,'Install to desktop'),exact:true})).toHaveCount(0);
    for(const audience of platformAbout.audiences){
      const section=audienceSection(audience.id);
      const tab=page.getByRole('button',{name:translated(catalog,section.label),exact:true});
      await tab.click();
      expect(await tab.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
      if(section.id==='transporters')await page.getByRole('button',{name:translated(catalog,audience.label),exact:true}).click();
      await expect(page.getByRole('heading',{name:translated(catalog,audienceHeadings[audience.id]),exact:true})).toBeVisible();
      for(const [title,body] of audience.facts){
        await expect(page.getByText(translated(catalog,title),{exact:true})).toBeVisible();
        await expect(page.getByText(translated(catalog,body),{exact:true})).toBeVisible();
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.screenshot({path:info.outputPath(`native-about-${locale}-${audience.id}.png`)});
      const action=page.getByRole('link',{name:translated(catalog,audience.action),exact:true});
      const heading=page.getByRole('heading',{name:translated(catalog,audienceHeadings[audience.id]),exact:true}),summary=page.getByText(translated(catalog,audience.summary),{exact:true}),firstFact=page.getByText(translated(catalog,audience.facts[0][0]),{exact:true});
      await expect(summary).toBeVisible();const actionElement=await action.elementHandle(),factElement=await firstFact.elementHandle();
      expect(await heading.evaluate((element,next)=>Boolean(next&&(element.compareDocumentPosition(next)&Node.DOCUMENT_POSITION_FOLLOWING)),actionElement)).toBe(true);
      expect(await summary.evaluate((element,next)=>Boolean(next&&(element.compareDocumentPosition(next)&Node.DOCUMENT_POSITION_FOLLOWING)),actionElement)).toBe(true);
      expect(await action.evaluate((element,next)=>Boolean(next&&(element.compareDocumentPosition(next)&Node.DOCUMENT_POSITION_FOLLOWING)),factElement)).toBe(true);
      await actionElement?.dispose();await factElement?.dispose();await heading.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath(`native-about-selected-${locale}-${audience.id}-320.png`)});
      await expect(action).toHaveAttribute('href',audience.id==='shipping'?'/signup?setup=business':'/signup');
      await expect(action).toHaveCSS('background-color','rgb(21, 94, 239)');
      await expect(action.getByText(translated(catalog,audience.action),{exact:true})).toHaveCSS('color','rgb(255, 255, 255)');
      expect(await action.evaluate(element=>element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
      await action.scrollIntoViewIfNeeded();
      await expect(action).toBeInViewport();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.screenshot({path:info.outputPath(`native-about-action-${locale}-${audience.id}.png`)});
    }
    await page.getByRole('button',{name:translated(catalog,platformAbout.audiences[0].label),exact:true}).click();
    await expect(page.getByRole('link',{name:translated(catalog,'App review access'),exact:true})).toHaveCount(0);
    await expect(page.getByText(translated(catalog,'Jigjiga, Somali Region, Ethiopia'),{exact:true})).toBeVisible();
    const company=page.getByRole('link',{name:'MarketVision Technology',exact:true});
    const copyright=page.getByText(`© ${new Date().getFullYear()}`,{exact:true});
    await expect(company).toBeVisible();
    await expect(copyright).toBeVisible();
    await page.screenshot({path:info.outputPath(`native-about-${locale}.png`)});
    await company.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath(`native-about-footer-${locale}.png`)});
    await page.getByRole('link',{name:translated(catalog,platformAbout.audiences[0].action),exact:true}).click();
    await expect(page.getByRole('radio',{name:translated(catalog,'Plan freight with your transporters'),exact:true})).toBeChecked();
    await page.goto('http://localhost:8084/');
    await expect(page.getByRole('heading',{name:translated(catalog,capacityIntroduction.title),exact:true})).toHaveCount(0);
    await expect(page.getByRole('tab',{name:translated(catalog,'Discover Transporters'),exact:true})).toHaveAttribute('aria-selected','true');
    await expect(company).toHaveCount(0);
    await page.getByRole('tab',{name:translated(catalog,'Dispatch Vehicles'),exact:true}).click();
    await expect(page.getByRole('tab',{name:translated(catalog,'Dispatch Vehicles'),exact:true})).toHaveAttribute('aria-selected','true');
    await expect(page.getByTestId('capacity-map-workspace')).toBeVisible();
    await expect(company).toHaveCount(0);
    await expect(copyright).toHaveCount(0);
    await expect(page.getByText(translated(catalog,'Jigjiga, Somali Region, Ethiopia'),{exact:true})).toHaveCount(0);
    await expect(page.getByRole('heading',{name:translated(catalog,capacityIntroduction.privatePreviewTitle),exact:true})).toBeInViewport();
    await expect(page.getByText(translated(catalog,capacityIntroduction.privatePreviewDescription),{exact:true})).toBeInViewport();
    await expect(page.getByRole('link',{name:translated(catalog,'Build your own network'),exact:true})).toHaveCount(0);
    await expect(page.getByRole('button',{name:translated(catalog,'Sign in'),exact:true})).toBeInViewport();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath(`native-network-${locale}.png`)});
    await page.goto('http://localhost:8084/about');
    previous=catalog;
  }
});
