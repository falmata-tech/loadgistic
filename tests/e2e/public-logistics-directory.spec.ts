import {test,expect} from './browser-test';
import {auditProvider,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {trackingFixtureLoopback} from './tracking-session-fixtures';

test('transporters can explore a demo logistics profile without carrying a demo target into sign-in',async({page,request},info)=>{
  test.setTimeout(90_000);
  if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:720});
  const listing=await request.get('/api/public/logistics-directory');
  expect(listing.status()).toBe(200);
  const result=await listing.json();
  const examples=result.items.filter((item:{example:boolean})=>item.example);
  expect(examples.length).toBeGreaterThan(1);
  expect(result.items).toEqual(examples);
  const guestOverride=await request.get('/api/public/logistics-directory?hideExamples=1');
  expect(await guestOverride.json()).toEqual(result);
  const profile=examples.find((item:{city?:string;bio?:string;coverage?:string})=>item.city&&item.bio&&item.coverage);
  expect(profile).toBeTruthy();
  expect(Object.keys(profile).sort()).toEqual(['bio','city','coverage','example','handle','name','phone'].sort());

  await page.goto('/for-transporters',{waitUntil:'domcontentloaded'});
  const tabs=page.locator('[data-public-workspace] nav');
  const placement=()=>tabs.evaluate(nav=>{
    const {x,y,width}=nav.getBoundingClientRect();
    return [Math.round(x+scrollX),Math.round(y+scrollY),Math.round(width)];
  });
  const initialPlacement=await placement();
  await page.getByRole('link',{name:'Discover logistics providers',exact:true}).click();
  const search=page.getByRole('searchbox',{name:'Name, username, city, route or service'});
  await expect(search).toBeVisible();
  await expect.poll(placement).toEqual(initialPlacement);
  await search.fill('@'+profile.handle);
  await page.getByRole('button',{name:'Search',exact:true}).click();
  const card=page.getByRole('link',{name:new RegExp(profile.handle)});
  await expect(card).toHaveCount(1);
  await card.click();
  await expect(page.getByRole('heading',{name:profile.name,exact:true,level:1})).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
  await expect(page.locator('head meta[name="robots"]')).toHaveAttribute('content',/\bnoindex\b/);
  await expect(page.locator('title:not(svg title)')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"],meta[property^="og:"],meta[name^="twitter:"]')).toHaveCount(0);
  await expect(page.getByText(profile.bio,{exact:true})).toBeVisible();
  await expect(page.getByText(profile.coverage,{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  // Check server placement too, even when this run hydrated before the first tap.
  const initialHtml=await request.get('/for-transporters');
  expect(initialHtml.ok()).toBe(true);
  const [head,body]=(await initialHtml.text()).split('</head>');
  expect(body).toBeDefined();
  expect(head).toMatch(/<link [^>]*rel="canonical"/);
  const connect=page.getByRole('link',{name:'Add to Network',exact:true});
  const loginPath=new URL((await connect.getAttribute('href'))!,'https://loadgistic.com');
  expect(loginPath.pathname).toBe('/login');
  expect(loginPath.searchParams.get('from')).toBe('partner-discovery');
  expect(loginPath.searchParams.has('continue')).toBe(false);
  await expect(page.getByText('Example profile',{exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('logistics-profile.png')});
  await connect.click();
  await expect(page).toHaveURL(/\/login\?from=partner-discovery/,{timeout:20_000});
  expect((await page.getByTestId('email-code-request-form').evaluate(form=>new FormData(form as HTMLFormElement).get('continue')))||'').toBe('');
  await page.goBack();
  await page.getByRole('link',{name:'Back to results',exact:true}).click();
  await expect(search).toHaveValue('@'+profile.handle);
  await expect(page.getByRole('link',{name:/^(Hide|Show) example profiles$/})).toHaveCount(0);
});


test('logistics listings cover forwarding, brokerage and 3PL across pages without leaking contacts',async({page,request},info)=>{
  test.setTimeout(90_000);
  if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:720});
  const endpoint='/api/public/logistics-directory';
  const first=await (await request.get(endpoint)).json();
  expect(first.items).toHaveLength(12);
  expect(first.next).toBe(first.items[11].handle);
  const second=await (await request.get(endpoint,{params:{after:first.next}})).json();
  expect(second.items.length).toBeGreaterThan(0);
  const entries=[...first.items,...second.items];
  expect(new Set(entries.map(entry=>entry.handle)).size).toBe(entries.length);
  for(const entry of entries){
    expect(entry).toMatchObject({example:true,phone:null});
    expect(entry.bio&&entry.city&&entry.coverage).toBeTruthy();
    expect(Object.keys(entry).sort()).toEqual(['bio','city','coverage','example','handle','name','phone']);
  }
  for(const [q,handle] of [['brokerage','abay-grain'],['forwarders','marda-forwarding'],['3pl','tana-3pl'],['Debre Markos','abay-grain'],['Adama','biftu-forwarding'],['bagged grain','abay-grain']]){
    const matches=await (await request.get(endpoint,{params:{q}})).json();
    expect(matches.items).toEqual(expect.arrayContaining([expect.objectContaining({handle,example:true,phone:null})]));
  }
  const path='/for-transporters/logistics-providers';
  await page.goto(path);
  await expect(page.locator('main [data-example="profile"]')).toHaveCount(12);
  await page.screenshot({path:info.outputPath('logistics-first-page.png')});
  await page.getByRole('link',{name:'Next page',exact:true}).click();
  const record=second.items[0];
  await expect(page.getByRole('heading',{name:record.name,exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('logistics-next-page.png')});
  await page.getByRole('link',{name:new RegExp('@'+record.handle)}).click();
  await expect(page.getByText(record.bio,{exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Back to results',exact:true}).click();
  await expect(page).toHaveURL(url=>url.searchParams.get('after')===first.next);
  await expect(page.getByRole('heading',{name:record.name,exact:true})).toBeVisible();
  await page.getByRole('link',{name:'First page',exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname===path&&!url.searchParams.has('after'));
  await expect(page.getByRole('heading',{name:first.items[0].name,exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('a test transporter signs in from a demo, chooses a partner again and sends one connection request',async({page,request},info)=>{
  test.skip(info.project.name!=='desktop-chromium','Shared mutation path uses one disposable transporter.');
  test.setTimeout(120_000);
  const result=await (await request.get('/api/public/logistics-directory')).json();
  const provider=result.items.find((item:{example:boolean})=>item.example);
  expect(provider).toBeTruthy();
  const db=localAuditService();
  const actor=await auditProvider(db,'public-logistics-request',{managedExample:true});
  const path='/for-transporters/logistics-providers/'+provider.handle;
  const endpoint='/api/public/logistics-directory/connection?handle='+provider.handle;
  try{
    await page.goto(path);
    const signIn=await page.getByRole('link',{name:'Add to Network',exact:true}).getAttribute('href');
    expect(signIn).toContain('/login?from=partner-discovery');
    expect((await request.get(endpoint)).status()).toBe(401);
    await page.context().setExtraHTTPHeaders({'x-forwarded-for':trackingFixtureLoopback(actor.suffix)});
    await localSupportLogin(page,actor.id);
    await page.goto(signIn!);
    await expect(page).toHaveURL(url=>url.pathname==='/for-transporters/logistics-providers',{timeout:30_000});
    await page.goto(path);
    await expect(page).toHaveURL(url=>url.pathname===path,{timeout:30_000});
    const button=page.getByRole('button',{name:'Add to Network',exact:true});
    const response=page.waitForResponse(item=>item.url().endsWith(endpoint)&&item.request().method()==='POST');
    await button.click();
    expect((await response).status()).toBe(200);
    await expect(page.getByRole('link',{name:'Connection pending',exact:true})).toBeVisible();
    await page.reload();
    await expect(page.getByRole('link',{name:'Connection pending',exact:true})).toBeVisible();
    const saved=checked(await db.from('account_connections').select('status,recipient_kind').eq('requested_by',actor.id));
    expect(saved).toEqual([{status:'PENDING',recipient_kind:'BUSINESS'}]);
  }finally{
    checked(await db.from('audit_logs').delete().eq('actor_user_id',actor.id));
    checked(await db.from('account_connections').delete().eq('requested_by',actor.id));
    checked(await db.auth.admin.deleteUser(actor.id));
  }
});


test('published logistics directory language paths hydrate in the requested language',async({page},info)=>{
  test.setTimeout(90_000);
  if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:720});
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  const directory='/for-transporters/logistics-providers';
  for(const locale of ['en','am','om','so']){
    const path=(locale==='en'?'':'/browse/'+locale)+directory;
    const response=await page.goto(path,{waitUntil:'domcontentloaded'});
    expect(response?.status()).toBe(200);
    const html=await response!.text();
    expect(html).toContain('<html lang="'+locale+'"');
    await expect(page.locator('.language-picker select').first()).toBeEnabled();
    await expect(page.locator('html')).toHaveAttribute('lang',locale);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://loadgistic.com'+path);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('a transporter can filter logistics teams by service, vehicle and route, then return to the same results',async({page},info)=>{
 test.setTimeout(120_000);
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:720});
 await page.goto('/for-transporters/logistics-providers',{waitUntil:'domcontentloaded'});
 const open=page.getByRole('button',{name:'Filters',exact:true});
 const dialog=page.getByRole('dialog',{name:'Filters',exact:true});
 const target=page.getByRole('link',{name:/@chilalo-3pl/});
 await open.click();
 if(info.project.name==='mobile-chromium'){
  // The navigation should remain recognizable above a short bottom sheet.
  await expect.poll(()=>dialog.evaluate(el=>{
   const frame=el.getBoundingClientRect();
   return frame.top>120&&Math.abs(frame.bottom-innerHeight)<1&&el.scrollWidth<=el.clientWidth;
  })).toBe(true);
  // Exercise a reduced visual viewport and wait for the async suggestions.
  const city=dialog.getByRole('combobox',{name:'City',exact:true});
  await city.focus();
  await page.setViewportSize({width:320,height:380});
  await city.fill('Adama');
  const suggestion=dialog.getByRole('option').first();
  await expect(suggestion).toBeVisible();
  await expect.poll(async()=>{
   const [field,option,actions]=await Promise.all([city.boundingBox(),suggestion.boundingBox(),dialog.locator('footer').boundingBox()]);
   return !!field&&!!option&&!!actions&&field.y>0&&option.y>=field.y+field.height-1&&option.y+option.height<=actions.y+1;
  }).toBe(true);
  await suggestion.click();
  await page.setViewportSize({width:320,height:720});
  await dialog.getByRole('button',{name:'Clear city',exact:true}).click();
  await expect(city).toHaveValue('');
 }
 await dialog.getByRole('checkbox',{name:'Freight brokerage'}).click();
 await page.keyboard.press('Escape');
 await expect(open).toBeFocused();
 await open.click();
 await expect(dialog.getByRole('checkbox',{name:'Freight brokerage'})).toHaveAttribute('aria-checked','false');
 await dialog.getByRole('checkbox',{name:'Third-party logistics'}).click();
 await dialog.getByRole('button',{name:'Vehicle types needed'}).click();
 await dialog.getByRole('checkbox',{name:'Cargo van'}).click();
 await dialog.getByRole('button',{name:'Vehicle types needed'}).click();
 await dialog.getByRole('button',{name:'Route',exact:true}).click();
 async function choose(field:string,city:string){
  await dialog.getByRole('combobox',{name:field}).fill(city);
  await dialog.getByRole('option').filter({hasText:new RegExp('^'+city+',')}).first().click({timeout:20_000});
 }
 await choose('Origin','Adama');
 await choose('Destination','Asella');
 await page.screenshot({path:info.outputPath('structured-filters.png'),caret:'initial'});
 await dialog.getByRole('button',{name:'Apply filters'}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('services')==='Third-party logistics'&&url.searchParams.get('vehicles')==='Cargo van'&&!!url.searchParams.get('from')&&!!url.searchParams.get('to'));
 await expect(target).toBeVisible({timeout:20_000});
 await expect(page.getByRole('link',{name:/@abay-grain/})).toHaveCount(0);
 await page.screenshot({path:info.outputPath('structured-list.png'),caret:'initial'});
 const filtered=new URL(page.url());
 filtered.searchParams.delete('q');
 await target.click();
 await expect(page.getByText('Vehicle types needed',{exact:true})).toBeVisible({timeout:35_000});
 await expect(page.getByText('Routes served',{exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('structured-profile.png')});
 await page.getByRole('link',{name:'Back to results'}).click();
 await expect(page).toHaveURL(filtered.href,{timeout:20_000});
 await open.click();
 await choose('Origin','Asella');
 await choose('Destination','Adama');
 await dialog.getByRole('button',{name:'Apply filters'}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('from')===filtered.searchParams.get('to')&&url.searchParams.get('to')===filtered.searchParams.get('from'));
 await expect(target).toHaveCount(0);
 await page.getByRole('button',{name:'Clear filters'}).click();
 await expect(page).toHaveURL(url=>!url.searchParams.has('services')&&!url.searchParams.has('from'));
 await expect(target).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('a courier team can also handle local distribution on the same profile',async({page},info)=>{
 await page.goto('/for-transporters/logistics-providers',{waitUntil:'domcontentloaded'});
 const filters=page.getByRole('button',{name:'Filters',exact:true});
 await filters.click();
 const dialog=page.getByRole('dialog',{name:'Filters',exact:true});
 await dialog.getByRole('checkbox',{name:'Courier delivery'}).click();
 await dialog.getByRole('button',{name:'Apply filters'}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('services')==='Courier delivery');
 const team=page.getByRole('link',{name:/@kora-3pl/});
 await expect(team).toBeVisible();
 await expect(page.getByRole('link',{name:/@chilalo-3pl/})).toHaveCount(0);
 await team.click();
 await expect(page.getByText('Vehicle types needed',{exact:true})).toBeVisible({timeout:35_000});
 for(const label of ['Courier delivery','Local distribution','Third-party logistics']){
  await expect(page.locator('dd').filter({hasText:label}).first()).toBeVisible();
 }
 await page.screenshot({path:info.outputPath('courier-profile.png')});
 await page.getByRole('link',{name:'Back to results'}).click();
 await expect(team).toBeVisible();
 await expect(page).toHaveURL(url=>url.searchParams.get('services')==='Courier delivery');
});
