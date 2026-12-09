import {test,expect} from './browser-test';
import {readFileSync} from 'node:fs';
import type {Page} from 'playwright-core';
import {capacityIntroduction,platformAbout} from '../../src/lib/platform-copy.js';

test.use({trace:'off'});

const audienceHeadings:Record<string,string>={shipping:'Keep your transport network working together',individual:'Share your availability. Build trusted connections.',company:'Run your fleet and coordinate with customers'};
const audienceSignup:Record<string,string>={shipping:'/signup?audience=BUSINESS',individual:'/signup?audience=PROVIDER',company:'/signup?audience=PROVIDER'};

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
    for(const audience of platformAbout.audiences){
      const tab=page.getByRole('tab',{name:translated(audience.label),exact:true});
      await tab.click();
      expect(await tab.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
      await expect(tab).toHaveAttribute('aria-selected','true');
      await expect(tab).toHaveAttribute('aria-controls','about-panel-'+audience.id);
      const panel=page.getByRole('tabpanel',{name:translated(audience.label),exact:true});
      await expect(panel).toHaveAttribute('id','about-panel-'+audience.id);
      await expect(panel.getByRole('heading',{level:2})).toHaveText(translated(audienceHeadings[audience.id]));
      await expect(panel.locator('li h3')).toHaveText(audience.facts.map(([title])=>translated(title)));
      await expect(panel.locator('li p')).toHaveText(audience.facts.map(([,body])=>translated(body)));
      await expect(panel.getByRole('link',{name:translated(audience.action),exact:true})).toHaveAttribute('href',audienceSignup[audience.id]);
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
  await expect(tabs.getByRole('tab',{name:'Independent drivers',exact:true})).toBeFocused();
  await expect(page.getByRole('tabpanel').getByRole('heading',{level:2})).toHaveText(audienceHeadings.individual);
  await page.keyboard.press('End');
  await expect(tabs.getByRole('tab',{name:'Fleet operators',exact:true})).toHaveAttribute('aria-selected','true');
  await expect(page.getByRole('tabpanel').getByRole('heading',{level:2})).toHaveText(audienceHeadings.company);
  await expect(page.getByRole('link',{name:'Account and data deletion',exact:true})).toHaveAttribute('href','/delete-account');
  await expect(page.getByRole('link',{name:'Terms',exact:true}).last()).toHaveAttribute('href','/terms');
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
  for(const locale of ['en','am','om','so']){
    const catalog=locale==='en'?{}:JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
    await page.getByRole('button',{name:translated(previous,'Language'),exact:true}).click();
    await page.getByRole('radio',{name:names[locale],exact:true}).click();
    await page.getByRole('dialog').getByRole('button').click();
    await expect(page.getByRole('heading',{name:translated(catalog,platformAbout.title),exact:true})).toBeVisible();
    await expect(page.getByText(translated(catalog,platformAbout.body),{exact:true})).toBeVisible();
    await expect(page.getByRole('link',{name:translated(catalog,'Get it on Google Play'),exact:true})).toHaveCount(0);
    await expect(page.getByRole('link',{name:translated(catalog,'Install to desktop'),exact:true})).toHaveCount(0);
    for(const audience of platformAbout.audiences){
      const tab=page.getByRole('button',{name:translated(catalog,audience.label),exact:true});
      await tab.click();
      expect(await tab.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
      await expect(page.getByRole('heading',{name:translated(catalog,audienceHeadings[audience.id]),exact:true})).toBeVisible();
      for(const [title,body] of audience.facts){
        await expect(page.getByText(translated(catalog,title),{exact:true})).toBeVisible();
        await expect(page.getByText(translated(catalog,body),{exact:true})).toBeVisible();
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.screenshot({path:info.outputPath(`native-about-${locale}-${audience.id}.png`)});
      const action=page.getByRole('link',{name:translated(catalog,audience.action),exact:true});
      await expect(action).toHaveAttribute('href',audience.id==='shipping'?'/signup?setup=business':'/signup');
      await expect(action).toHaveCSS('background-color','rgb(21, 94, 239)');
      await expect(action.getByText(translated(catalog,audience.action),{exact:true})).toHaveCSS('color','rgb(255, 255, 255)');
      expect(await action.evaluate(element=>element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
      await action.scrollIntoViewIfNeeded();
      await expect(action).toBeInViewport();
      await expect(page.getByText(translated(catalog,audience.facts.at(-1)![1]),{exact:true})).toBeInViewport();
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
