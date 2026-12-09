import {expect,test} from './browser-test';
import {auditLogin} from './audit-helpers';
import type {Page} from 'playwright-core';
import {chmodSync} from 'node:fs';
async function capture(page:Page,info:{outputPath:(name:string)=>string},name:string){
 await page.evaluate(()=>window.scrollTo(0,0));await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBe(0);
 await page.screenshot({path:info.outputPath(name),fullPage:true});
}

test('admin record actions and connected details remain usable at desktop and narrow phone widths',async({page},info)=>{
 test.setTimeout(240000);await auditLogin(page,'admin@loadgistic.local');
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.name));
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:900});await page.goto('/admin');
  const overview=page.locator('.admin-overview-page');await expect(overview.getByRole('heading',{name:'Platform overview',exact:true})).toBeVisible();
  for(const label of ['People and provider accounts','Vehicles','Drivers','Tracking','Capacity','Preferred route'])await expect(overview.getByRole('link',{name:new RegExp('^'+label)})).toBeVisible();
  await capture(page,info,`admin-overview-${width}.png`);
  await page.goto('/admin/operations?view=DRIVERS');const row=page.locator('.admin-record-list article').first();await expect(row).toBeVisible();
  const actions=row.locator('[class*=rowActions]');await expect(actions.getByRole('link',{name:'Open',exact:true})).toBeVisible();
  for(const button of await actions.locator('a.button,summary.button,form > button').all()){
   if(!await button.isVisible())continue;
   const box=await button.boundingBox();if(!box)continue;expect(box.width).toBeGreaterThanOrEqual(43);expect(box.height).toBeGreaterThanOrEqual(43);expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width+1);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await capture(page,info,`admin-driver-actions-${width}.png`);
  await actions.getByRole('link',{name:'Open',exact:true}).click();await expect(page).toHaveURL(/\/admin\/operations\/drivers\//,{timeout:30000});await expect(page.locator('.admin-operation-record-card')).toBeVisible({timeout:30000});
  await page.getByRole('button',{name:'Edit permissions',exact:true}).click();
  const permissions=page.getByRole('dialog',{name:'Driver permissions',exact:true});
  await expect(permissions.getByLabel('Capacity updates')).toBeVisible();await expect(permissions.getByLabel('Tracking updates')).toBeVisible();
  await expect(permissions.getByRole('button',{name:'Save permissions',exact:true})).toBeVisible();
  await permissions.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(page.getByRole('button',{name:'Suspend Driver',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Edit permissions',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await capture(page,info,`admin-driver-detail-${width}.png`);
 }
 await page.goto('/admin/operations?view=DRIVERS');
 for(const locale of ['am','om']){
  const picker=page.locator('.public-header-language .language-picker select');await picker.selectOption(locale);await expect(picker).toHaveValue(locale);
  const actions=page.locator('.admin-record-list article').first().locator('[class*=rowActions]');await expect(actions).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  for(const button of await actions.locator('a.button,summary.button,form > button').all()){
   if(!await button.isVisible())continue;
   const box=await button.boundingBox();if(!box)continue;expect(box.height).toBeGreaterThanOrEqual(43);expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(321);
  }
  await capture(page,info,`admin-driver-actions-${locale}-320.png`);
 }
 expect(errors).toEqual([]);
});

test('admin operations sections stay visible and usable on phone widths',async({page},info)=>{
 test.setTimeout(90000);await auditLogin(page,'admin@loadgistic.local');
 for(const width of[390,320]){
  await page.setViewportSize({width,height:844});await page.goto('/admin/operations');
  const navigation=page.getByRole('navigation',{name:'Platform record type',exact:true});await expect(navigation).toBeVisible();
  for(const label of['Accounts','Vehicles','Driver Access','Tracking','Capacity','Preferred route']){
   const link=navigation.getByRole('link',{name:label,exact:true});await expect(link).toBeVisible();
   const bounds=await link.boundingBox();expect(bounds).not.toBeNull();expect(bounds!.width).toBeGreaterThanOrEqual(44);expect(bounds!.height).toBeGreaterThanOrEqual(44);expect(bounds!.x).toBeGreaterThanOrEqual(0);expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(width+1);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const screenshot=info.outputPath(`admin-sections-${width}.png`);await page.screenshot({path:screenshot,fullPage:false});chmodSync(screenshot,0o600);
  await navigation.getByRole('link',{name:'Preferred route',exact:true}).click();await expect(page).toHaveURL(/\/admin\/operations\?view=ROUTES$/);await expect(navigation.getByRole('link',{name:'Preferred route',exact:true})).toHaveClass(/active/);
 }
 for(const locale of ['am','om','so']){
  await page.context().addCookies([{name:'loadgistic_language',value:locale,url:new URL(page.url()).origin}]);
  await page.goto('/admin/operations?view=DRIVERS&q=missing-audit-placeholder');
  await expect(page.locator('html')).toHaveAttribute('lang',locale);
  const tabs=page.locator('.admin-view-tabs');
  await expect(tabs.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(page.locator('.admin-record-section .empty-state')).toBeVisible();
  expect(await tabs.locator('a').evaluateAll(links=>links.every(link=>{
   const label=link.querySelector('span');if(!label)return false;
   const bounds=link.getBoundingClientRect(),textBounds=label.getBoundingClientRect();
   return textBounds.left>=bounds.left&&textBounds.right<=bounds.right&&label.scrollWidth<=label.clientWidth;
  }))).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
});

test('admin team controls and review queues retain their bounded forms and navigation',async({page},info)=>{
 test.setTimeout(150000);await auditLogin(page,'admin@loadgistic.local');
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.name));
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:900});await page.goto('/admin/support?tab=team');await expect(page.getByRole('heading',{name:'Platform team',exact:true})).toBeVisible();
  const create=page.locator('form[action="/api/admin/support-agents"]');await page.getByRole('button',{name:'Add member',exact:true}).click();
  await expect(create.getByLabel('Name',{exact:true})).toBeVisible();await expect(create.getByLabel('Sign-in email',{exact:true})).toBeVisible();
  for(const name of ['Customers','Operations','Trust','Support','Featured'])await expect(create.getByRole('checkbox',{name,exact:true})).toBeVisible();
  await expect(create.getByRole('checkbox',{name:'Brokerage',exact:true})).toHaveCount(0);
  await expect(create.getByLabel('Max open chats')).toHaveCount(0);
  const box=await create.boundingBox();expect(box).not.toBeNull();expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(width+1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await capture(page,info,`admin-team-form-${width}.png`);
  await page.getByRole('dialog',{name:'Add member',exact:true}).getByRole('button',{name:'Cancel',exact:true}).click();
  for(const [path,title]of [['/admin/reviews?status=ALL','Review Center'],['/admin/reviews/content','Content reports'],['/admin/privacy','Account deletion requests'],['/admin/demo','Example activity']]){
   const response=await page.goto(path);expect(response?.status()).toBe(200);await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
   if(path==='/admin/demo'){
    await expect(page.getByRole('heading',{name:'Example Capacity',exact:true})).toBeVisible();
    await expect(page.getByRole('heading',{name:'Example location',exact:true})).toBeVisible();
    await expect(page.getByText(/Last successful update/).first()).toBeVisible();
    await expect(page.getByRole('link',{name:'Example operations guide',exact:true})).toBeVisible();
   }
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await capture(page,info,`admin-${title.replaceAll(' ','-').toLowerCase()}-${width}.png`);
  }
 }
 expect(errors).toEqual([]);
});

test('staff Featured and sponsor controls remain usable while platform brokerage stays retired',async({page},info)=>{
 test.setTimeout(150000);await auditLogin(page,'admin@loadgistic.local');
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.name));
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:900});await page.goto('/admin/featured');
  await expect(page.getByRole('heading',{name:'Daily Featured on TikTok LIVE',exact:true})).toBeVisible();await expect(page.locator('.featured-upcoming-days > a')).toHaveCount(7);
  await expect(page.getByRole('button',{name:'Prepare upcoming days',exact:true})).toBeVisible();
  const explanation=page.locator('.featured-operation-overview details > summary');
  await expect(explanation).toHaveClass(/app-disclosure-summary/);
  await expect(explanation.locator('svg.app-disclosure-chevron[aria-hidden="true"]')).toBeVisible();
  await explanation.press('Enter');
  await expect(page.getByText(/A new round starts after every eligible account has had a turn/)).toBeVisible();await expect(page.getByText(/Manual drafts stay private until published/)).toBeVisible();
  await explanation.click();
  await expect(page.getByText(/Manual drafts stay private until published/)).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await capture(page,info,`admin-featured-${width}.png`);
  await expect(page.getByRole('button',{name:'Schedule sponsor',exact:true})).toHaveCount(0);
  await page.getByRole('link',{name:'Sponsors',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Daily programme',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Schedule sponsor',exact:true}).click();const sponsor=page.locator('.featured-sponsor-form');
  await sponsor.getByLabel('Sponsor type',{exact:true}).selectOption('ADVERTISER');
  await expect(sponsor.getByLabel('Business name',{exact:true})).toBeVisible();await expect(sponsor.getByLabel('Short description',{exact:true})).toBeVisible();
  await expect(sponsor.getByLabel('Website (optional)',{exact:true})).toBeVisible();await expect(sponsor.getByLabel('Public phone (optional)',{exact:true})).toBeVisible();
  await expect(sponsor.getByLabel('Position',{exact:true}).locator('option')).toHaveCount(5);
  await expect(sponsor.locator('button[name=command][value=SAVE_SPONSOR]')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await capture(page,info,`admin-sponsor-${width}.png`);
  await page.goto('/admin/support/transport-requests?queue=ALL&view=ALL');
  await expect(page.getByRole('heading',{name:'Page not found',exact:true})).toBeVisible();
  await expect(page.locator('.transport-request-card')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await capture(page,info,`admin-retired-brokerage-${width}.png`);
 }
 expect(errors).toEqual([]);
});

test('administrator Overview final copy and settled phone Featured capture',async({page},info)=>{
 test.setTimeout(150000);
 await auditLogin(page,'admin@loadgistic.local');await page.setViewportSize({width:1440,height:900});await page.goto('/admin');
 const overview=page.locator('.admin-overview-page');await expect(overview.getByText('People and provider accounts',{exact:true})).toBeVisible();
 await expect(overview.getByText('Registered vehicles',{exact:true})).toBeVisible();await expect(overview.getByText('Shipments and progress updates',{exact:true})).toBeVisible();
 await capture(page,info,'admin-overview-1440-final.png');
 await page.setViewportSize({width:320,height:800});
 const support=overview.locator('.admin-support-entry');
 const description=await support.getByText('Conversations and assignments',{exact:true}).boundingBox();
 const inbox=await support.getByRole('link',{name:'Open inbox',exact:true}).boundingBox();
 expect(description).not.toBeNull();expect(inbox).not.toBeNull();
 expect(description!.y+description!.height).toBeLessThan(inbox!.y);
 await page.setViewportSize({width:1440,height:900});
 await overview.getByRole('link',{name:/^Needs attention/}).click();
 await expect(page.getByRole('heading',{name:'Needs attention',exact:true})).toBeVisible({timeout:30000});
 await capture(page,info,'admin-needs-attention-1440.png');
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await capture(page,info,'admin-needs-attention-390.png');
 await page.setViewportSize({width:320,height:900});await page.goto('/admin/featured',{waitUntil:'domcontentloaded',timeout:60000});await expect(page.getByRole('heading',{name:'Daily Featured on TikTok LIVE',exact:true})).toBeVisible({timeout:30000});
 await capture(page,info,'admin-featured-320-settled.png');
});
