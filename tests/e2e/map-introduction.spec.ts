import {publicWorkspaceIntro,capacityIntroduction} from '../../src/lib/platform-copy.js';
import {test,expect} from './browser-test';
import type {Browser,Page} from 'playwright-core';
import {readFileSync} from 'node:fs';
import {openCapacityFilterDialog} from './capacity-drawer-helper';
import {expectWorkspaceIntro} from './workspace-intro-helper';

test('introduction stays above a usable map across screen sizes and languages',async({page}:{page:Page},info:{project:{name:string};outputPath:(name:string)=>string})=>{
 test.setTimeout(150000);
 await page.goto('/?view=private');await expect(page.locator('.language-picker select:visible')).toBeEnabled();
 const mobile=info.project.name.includes('mobile');
 const sizes=mobile?[[320,640],[390,844],[760,900]]:[[761,900],[1024,768],[1280,800],[1920,1080]];
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height});await page.locator('main').evaluate(el=>el.scrollTop=0);
  await expect(page.getByRole('heading',{level:1})).toHaveCount(1);
  await expectWorkspaceIntro(page,'web');
  await expect(page.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Dispatch Vehicles'})).toHaveAttribute('aria-current','page');
  await expect(page.locator('.public-app-context')).toHaveCount(0);
  await expect(page.locator('.leaflet-container')).toBeVisible();
  const intro=await page.locator('[data-public-workspace]').boundingBox(),map=await page.locator('.public-map-shell').boundingBox();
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
  await expectWorkspaceIntro(page,'web',message=>messages[message]);
  const intro=page.locator('[data-public-workspace]');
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
  await expect(page.locator('[data-public-workspace] h1 > span')).toHaveText([publicWorkspaceIntro.title,publicWorkspaceIntro.mobile]);
  await expect(page.locator('[data-public-workspace] p')).toHaveCount(1);
  await expect(page.locator('[data-public-workspace] p')).toHaveText(publicWorkspaceIntro.description);
  await expect(page.locator('[data-workspace-guidance]')).toHaveText(publicWorkspaceIntro.mobileDescription);
  await expect(page).toHaveTitle(capacityIntroduction.title+' | Loadgistic');
  await expect(page.locator('meta[name=description]')).toHaveAttribute('content',capacityIntroduction.searchDescription);
 }finally{await context.close();}
});

test('the six guest tasks share one aligned header and preserve the active task',async({page},info)=>{
 test.setTimeout(120000);
 const compact=!!info.project.use.isMobile;
 await page.setViewportSize(compact?{width:360,height:780}:{width:1300,height:845});
 let bounds:number[]|undefined;
 for(const [route,task] of [
   ['/','Discover Transporters'],['/?view=partners','Manage partners'],['/?view=private','Dispatch Vehicles'],
   ['/for-transporters','Manage Fleet'],['/for-transporters?view=partners','Manage partners'],['/for-transporters/logistics-providers','Discover logistics providers']
 ]){
  await page.goto(route);
  const header=page.locator('[data-public-workspace]');
  await expect(page.getByRole('heading',{level:1})).toHaveCount(1);
  const signup=await expectWorkspaceIntro(page,'web');
  const nav=header.getByRole('navigation');
  const active=nav.getByRole('link',{name:task,exact:true});
  await expect(active).toHaveAttribute('aria-current','page');
  await expect(signup).toHaveAttribute('href',route.startsWith('/for-transporters')?'/signup':'/signup?audience=BUSINESS');
  await expect(active).toBeInViewport({ratio:.99});
  await expect(nav.getByRole('link')).toHaveCount(3);
  await page.evaluate(()=>document.fonts.ready);
  const box=await header.boundingBox();
  const position=[box!.x,box!.y,box!.width].map(Math.round);
  if(!bounds)bounds=position;
  expect(position,route).toEqual(bounds);
  if(compact){
    await expect(header.locator('p')).toBeHidden();
    // Keep the introduction and three task tabs within a fifth of this phone.
    expect(box!.height).toBeLessThanOrEqual(page.viewportSize()!.height/5);
  }
  else{
    await expect(header.locator('[data-workspace-summary]')).toBeHidden();
    await expect(header.locator('[data-workspace-guidance]')).toBeHidden();
    expect(box!.height).toBeGreaterThan(88);
  }
  await expect(page.locator('a[href*="/featured"]')).toHaveCount(0);
 }
});

test('signup opens the role being explored and still allows a different choice',async({page})=>{
 for(const [entry,choice,other] of [
  ['/?view=partners','Plan freight with your transporters','Manage vehicles and share capacity'],
  ['/for-transporters?view=partners','Manage vehicles and share capacity','Plan freight with your transporters'],
 ]){
  await page.goto(entry);
  await page.getByTestId('public-session-action').getByRole('link',{name:'Sign up',exact:true}).click();
  // Wait for the destination before checking its form on a cold dev server.
  const expected=entry.startsWith('/for-transporters')?'/signup':'/signup?audience=BUSINESS';
  await expect(page).toHaveURL(expected,{timeout:45000});
  await expect(page.getByRole('radio',{name:choice,exact:true})).toBeChecked();
  await expect(page.getByRole('radio',{name:other,exact:true})).toBeEnabled();
  expect(new URL(page.url()).searchParams.has('vehicle')).toBe(false);
 }
});
