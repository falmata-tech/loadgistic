import {test,expect} from './browser-test';
import {auditProvider,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {trackingFixtureLoopback} from './tracking-session-fixtures';

test('transporters can find an example logistics provider and take its identity into sign-in',async({page,request},info)=>{
  test.setTimeout(90_000);
  if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:720});
  const listing=await request.get('/api/public/logistics-directory');
  expect(listing.ok()).toBe(true);
  const result=await listing.json();
  const examples=result.items.filter((item:{example:boolean})=>item.example);
  expect(examples.length).toBeGreaterThan(1);
  const profile=examples.find((item:{city?:string;bio?:string;coverage?:string})=>item.city&&item.bio&&item.coverage);
  expect(profile).toBeTruthy();
  expect(Object.keys(profile).sort()).toEqual(['bio','city','coverage','example','handle','name','phone'].sort());

  await page.goto('/for-transporters');
  await page.getByRole('link',{name:'Find logistics providers',exact:true}).click();
  const search=page.getByRole('searchbox',{name:'Name, username or business phone'});
  await search.fill('@'+profile.handle);
  await page.getByRole('button',{name:'Search',exact:true}).click();
  const card=page.getByRole('link',{name:new RegExp(profile.handle)});
  await expect(card).toHaveCount(1);
  await card.click();
  await expect(page.getByRole('heading',{name:profile.name,exact:true,level:1})).toBeVisible();
  await expect(page.getByText(profile.bio,{exact:true})).toBeVisible();
  await expect(page.getByText(profile.coverage,{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const connect=page.getByRole('link',{name:'Add to Network',exact:true});
  const loginPath=new URL((await connect.getAttribute('href'))!,'https://loadgistic.com');
  expect(loginPath.pathname).toBe('/login');
  expect(loginPath.searchParams.get('from')).toBe('partner-discovery');
  expect(new URL(loginPath.searchParams.get('continue')!,'https://loadgistic.com').searchParams.get('partnerQuery')).toBe('@'+profile.handle);
  await connect.click();
  await expect(page).toHaveURL(/\/login\?from=partner-discovery/,{timeout:20_000});
  await expect(page.getByTestId('email-code-request-form').locator('input[name=continue]')).toHaveValue(loginPath.searchParams.get('continue')!);
  await page.goBack();
  await page.getByRole('link',{name:'Back to results',exact:true}).click();
  await expect(search).toHaveValue('@'+profile.handle);
  await page.getByRole('link',{name:'Hide example profiles'}).click();
  await expect(page.getByRole('heading',{name:'No logistics providers found'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Show example profiles'})).toBeVisible();
});


test('a transporter resumes the public profile after sign-in and sends one connection request',async({page,request},info)=>{
  test.skip(info.project.name!=='desktop-chromium','Shared mutation path uses one disposable transporter.');
  test.setTimeout(120_000);
  const result=await (await request.get('/api/public/logistics-directory')).json();
  const provider=result.items.find((item:{example:boolean})=>item.example);
  expect(provider).toBeTruthy();
  const db=localAuditService();
  const actor=await auditProvider(db,'public-logistics-request');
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
