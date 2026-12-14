import {expect as baseExpect,test} from './browser-test';
import {writeFileSync} from 'node:fs';
import {auditLogin,auditProvider,checked,localAuditService} from './audit-helpers';
import {localMailpitNumericCode} from './mailpit-helper';
import {localSupportLogin} from './provider-support-helper';

const expect=baseExpect.configure({timeout:30000});
test.use({trace:'off',screenshot:'off',video:'off'});

function writeOwned(path:string,actor:{id:string;email:string;provider_profile_id:string},cleaned=false){
 writeFileSync(path,JSON.stringify({actor,cleaned},null,2)+'\n',{mode:0o600});
}

test('private first-use practice hides across sessions without creating operational records',async({page,browser},info)=>{
 test.setTimeout(240_000);
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:844});
 const path='/api/mobile/account/practice';
 const signedOut=await page.request.get(path);
 expect(signedOut.status()).toBe(401);
 expect(signedOut.headers()['cache-control']).toBe('private, no-store');
 await page.goto('/app/practice');
 await expect(page).toHaveURL(/\/login\?/);
 await expect(page.getByTestId('practice-records')).toHaveCount(0);
 const service=localAuditService();
 const actor=await auditProvider(service,'practice-journey');
 const owned=info.outputPath('practice-owned.private.json');writeOwned(owned,actor);
 try{
  await localSupportLogin(page,actor.id);
  await page.goto('/app/home/vehicles',{waitUntil:'commit',timeout:120000});
  const entry=page.getByRole('link',{name:'Practice workspace',exact:true});
  await entry.click();
  await expect(page.getByRole('heading',{name:'Practice workspace',exact:true})).toBeVisible();
  const record=page.getByTestId('practice-records');
  await expect(record.getByText('Isuzu F-Series',{exact:true})).toBeVisible();
  await expect(record.getByText('35%',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('practice-visible.png'),style:'nextjs-portal{display:none!important}'});

  const hide=page.getByRole('button',{name:'Hide practice examples',exact:true});
  await page.route(`**${path}`,route=>route.request().method()==='POST'?route.fulfill({status:503,json:{error:{message:'Temporarily unavailable'}}}):route.continue());
  await hide.click();
  await expect(page.getByRole('alert').filter({hasText:'Your practice preference could not be saved. Try again.'})).toBeVisible();
  await expect(record).toBeVisible();
  expect(await (await page.request.get(path)).json()).toEqual({hidden:false});
  await page.unroute(`**${path}`);
  const saved=page.waitForResponse(r=>new URL(r.url()).pathname===path&&r.request().method()==='POST');
  await hide.click();
  expect(await (await saved).json()).toEqual({hidden:true});
  await expect(record).toHaveCount(0);
  await expect(page.getByTestId('practice-setting').getByRole('status')).toContainText('Your practice examples are hidden.');

  const context=await browser.newContext({baseURL:new URL(page.url()).origin});
  try{
   const second=await context.newPage();
   await auditLogin(second,actor.email,'/app/practice');
   await expect(second.getByTestId('practice-records')).toHaveCount(0);
   await expect(second.getByRole('button',{name:'Show practice examples',exact:true})).toBeVisible();
  }finally{await context.close();}

  await page.getByRole('link',{name:'Back to workspace',exact:true}).click();
  await expect(page.getByRole('heading',{name:/No vehicle/})).toBeVisible();
  await expect(entry).toHaveCount(0);
  await page.goto('/app/more');
  await entry.click();
  let restoreWrites=0;
  await page.route(`**${path}`,async route=>{
   if(route.request().method()!=='POST'){await route.continue();return;}
   restoreWrites++;
   expect((await route.fetch()).status()).toBe(200);
   await route.abort('timedout');
  });
  await page.getByRole('button',{name:'Show practice examples',exact:true}).click();
  await expect(record.getByText('Isuzu F-Series',{exact:true})).toBeVisible();
  expect(restoreWrites).toBe(1);
  await page.unroute(`**${path}`);
  const preference=await page.request.get(path);expect(await preference.json()).toEqual({hidden:false});
  expect(checked(await service.from('vehicles').select('id').eq('provider_profile_id',actor.provider_profile_id))).toHaveLength(0);
  expect(checked(await service.from('provider_shipments').select('id').eq('provider_profile_id',actor.provider_profile_id))).toHaveLength(0);
  const spoofed=await page.request.post(path,{headers:{Origin:new URL(page.url()).origin},data:{hidden:true,actorId:'00000000-0000-0000-0000-000000000000'}});
  expect(spoofed.status()).toBe(400);
  expect(await (await page.request.get(path)).json()).toEqual({hidden:false});
 }finally{
  const state=checked(await service.auth.admin.getUserById(actor.id)).user;
  expect(state.email).toBe(actor.email);
  checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
  checked(await service.auth.admin.deleteUser(actor.id));
  expect(checked(await service.from('profiles').select('id').eq('id',actor.id))).toHaveLength(0);
  writeOwned(owned,actor,true);
 }
});

test('Expo practice honors the same account preference and can restore it for web',async({page,browser},info)=>{
 test.skip(info.project.name!=='mobile-chromium','One Expo phone-width run');
 test.setTimeout(180_000);
 const service=localAuditService(),actor=await auditProvider(service,'practice-expo');
 const owned=info.outputPath('practice-owned.private.json');writeOwned(owned,actor);
 const native=await browser.newContext({baseURL:'http://localhost:8084',viewport:{width:320,height:844},isMobile:true,hasTouch:true});
 const preference='/api/mobile/account/practice';
 try{
  await auditLogin(page,actor.email,'/app/practice');
  await page.getByRole('button',{name:'Hide practice examples',exact:true}).click();
  await expect(page.getByTestId('practice-records')).toHaveCount(0);
  const mobile=await native.newPage();
  await mobile.goto('/account',{timeout:90000});
  await expect(mobile.getByLabel('Email',{exact:true})).toBeVisible({timeout:60000});
  await mobile.getByLabel('Email',{exact:true}).fill(actor.email);
  const since=Date.now();
  await mobile.getByRole('button',{name:'Send code',exact:true}).click();
  await expect(mobile.getByLabel('Sign-in code',{exact:true})).toBeVisible();
  await mobile.getByLabel('Sign-in code',{exact:true}).fill(await localMailpitNumericCode(actor.email,since,['Your Loadgistic signup code','Your Loadgistic sign-in code']));
  const verified=mobile.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/auth/verify'&&response.request().method()==='POST');
  await mobile.getByRole('button',{name:'Sign in',exact:true}).last().click();
  expect((await verified).status()).toBe(200);
  await expect(mobile.getByTestId(/^provider-home-(capacity|vehicles)$/).filter({visible:true})).toBeVisible();
  await mobile.goto('/practice');
  await expect(mobile.getByText('Your practice examples are hidden.',{exact:true})).toBeVisible();
  await expect(mobile.getByText('Isuzu F-Series',{exact:true})).toHaveCount(0);
  await mobile.getByRole('button',{name:'Show practice examples',exact:true}).click();
  await expect(mobile.getByText('Isuzu F-Series',{exact:true})).toBeVisible();
  await expect(mobile.getByText('35%',{exact:true})).toBeVisible();
  await mobile.screenshot({path:info.outputPath('expo-practice-320.png')});
  expect(await (await page.request.get(preference)).json()).toEqual({hidden:false});
 }finally{
  await native.close();
  const state=checked(await service.auth.admin.getUserById(actor.id)).user;
  expect(state.email).toBe(actor.email);
  checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
  checked(await service.auth.admin.deleteUser(actor.id));
  expect(checked(await service.from('profiles').select('id').eq('id',actor.id))).toHaveLength(0);
  writeOwned(owned,actor,true);
 }
});
