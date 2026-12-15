import {capacityIntroduction} from '../../src/lib/platform-copy.js';
import {test,expect} from './browser-test';
import type {Browser,Page} from 'playwright-core';
import {readFileSync} from 'node:fs';
import {openCapacityFilterDialog} from './capacity-drawer-helper';
const heading=capacityIntroduction.title;
const previewHeading=capacityIntroduction.privatePreviewTitle;

test('introduction stays above a usable map across screen sizes and languages',async({page}:{page:Page},info:{project:{name:string};outputPath:(name:string)=>string})=>{
 test.setTimeout(150000);
 await page.goto('/?view=private');await expect(page.locator('.language-picker select:visible')).toBeEnabled();
 const mobile=info.project.name.includes('mobile');
 const sizes=mobile?[[320,640],[390,844],[760,900]]:[[761,900],[1024,768],[1280,800],[1920,1080]];
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height});await page.locator('main').evaluate(el=>el.scrollTop=0);
  const introHeading=page.getByRole('heading',{level:1,name:previewHeading,exact:true});
  await expect(introHeading).toHaveCount(1);
  await expect(page.locator('.market-introduction p')).toHaveText(capacityIntroduction.privatePreviewDescription);
  await expect(introHeading).toBeVisible();
  await expect(page.locator('.market-introduction p')).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Dispatch Vehicles'})).toHaveAttribute('aria-current','page');
  await expect(page.locator('.public-app-context')).toHaveCount(0);
  await expect(page.locator('.leaflet-container')).toBeVisible();
  const intro=await page.locator('.market-introduction').boundingBox(),map=await page.locator('.public-map-shell').boundingBox();
  expect(intro).not.toBeNull();expect(map!.y).toBeGreaterThanOrEqual(intro!.y+intro!.height);
  await expect(page.getByRole('link',{name:'Build your own network',exact:true})).toHaveCount(0);
  await expect(page.getByTestId('public-session-action').getByRole('link',{name:'Sign in',exact:true})).toHaveAttribute('href','/login?from=shared-capacity');
  expect(map!.height).toBeGreaterThanOrEqual(Math.min(width<=760?320:360,height*.37));
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath(`introduction-${width}.png`)});
  await page.locator('main').evaluate(el=>el.scrollTop=el.scrollHeight);
  const trigger=page.locator('.capacity-map-controls .capacity-filter-trigger');
  await expect(trigger).toBeInViewport();
  const dialog=await openCapacityFilterDialog(page);
  await expect(dialog).toHaveAccessibleName('Vehicle filters');
  if(width===390||width===1280){
   await openCapacityFilterDialog(page,'availability');
   await expect(dialog.getByRole('group',{name:'Shipment route',exact:true})).toBeVisible();
   await expect(dialog.getByText('Times use UTC+3.',{exact:true})).toBeVisible();
  }
  await dialog.getByRole('button',{name:'Close filters'}).click();await expect(dialog).toBeHidden();
  await expect(page.locator('.leaflet-control-zoom-in')).toBeInViewport();
  await page.screenshot({path:info.outputPath(`map-controls-${width}.png`)});
 }
 await page.setViewportSize(mobile?{width:390,height:844}:{width:1280,height:800});
 for(const locale of ['am','om','so']){
  const messages=JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
  await page.locator('main').evaluate(el=>el.scrollTop=0);
  await page.locator('.language-picker select:visible').selectOption(locale);
  await expect(page.locator('.market-introduction h1')).toHaveText(messages[previewHeading]);
  await expect(page.locator('.market-introduction p')).toHaveText(messages[capacityIntroduction.privatePreviewDescription]);
  const intro=page.locator('.market-introduction');
  expect(await intro.evaluate(el=>el.scrollHeight<=el.clientHeight)).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath(`introduction-${locale}.png`)});
 }
});

test('server response contains the introduction and search metadata before JavaScript runs',async({browser}:{browser:Browser})=>{
 const context=await browser.newContext({javaScriptEnabled:false});
 try{
  const page=await context.newPage();await page.goto('/');
  // Next's streamed route is hidden until its reveal script runs; content must
  // already exist as real HTML. Visibility is checked in the browser workflow.
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.market-introduction h1')).toHaveText(heading);
  await expect(page.locator('.market-introduction p')).toHaveCount(1);
  await expect(page.locator('.market-introduction p')).toHaveText(capacityIntroduction.webDescription);
  await expect(page).toHaveTitle(capacityIntroduction.title+' | Loadgistic');
  await expect(page.locator('meta[name=description]')).toHaveAttribute('content',capacityIntroduction.searchDescription);
 }finally{await context.close();}
});
