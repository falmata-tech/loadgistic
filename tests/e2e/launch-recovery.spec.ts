import {randomUUID} from 'node:crypto';
import {registeredTrackingOwner,cleanupTrackingOwnerFixtures} from './tracking-session-fixtures';
import {chooseDate} from './date-picker-helper';
import {test,expect} from './browser-test';
import type {Page} from 'playwright-core';
import {localAuditService,auditIdentity,checked} from './audit-helpers';
import {localMailpitNumericCode} from './mailpit-helper';
import {networkPartnerSignupHref,networkPartnersIntent} from '../../src/lib/network-return-intent.js';
import {localSupportLogin} from './provider-support-helper';

test('signed-out Shared capacity reaches account signup and retired email access stays closed',async({page}:{page:Page})=>{
 await page.goto('/shared-capacity');
 await expect(page).toHaveURL(/\/login\?from=shared-capacity/);
 await expect(page.getByRole('link',{name:'Sign up',exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Sign up',exact:true}).click();
 await expect(page).toHaveURL(url=>url.pathname==='/signup'&&url.searchParams.get('audience')==='BUSINESS');
 await expect(page.getByRole('radio',{name:/Plan freight with your transporters/})).toBeVisible();
 await expect(page.getByRole('radio',{name:/Plan freight with your transporters/})).toBeChecked();
 await page.getByRole('radio',{name:/Manage vehicles and share capacity/}).check();
 await page.getByLabel('Email',{exact:true}).fill('held@example.test');
 await expect(page.getByLabel('Email',{exact:true})).toHaveValue('held@example.test');
 expect((await page.request.post('/api/shared-capacity/otp',{data:{email:'held@example.test'}})).status()).toBe(410);
});

test('a forged verified signup URL does not reveal account continuation',async({page}:{page:Page})=>{
 await page.goto('/signup?verified=1');
 await expect(page.getByRole('heading',{name:'Create an account',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Continue as Transport Provider',exact:true})).toHaveCount(0);
 await expect(page.getByRole('link',{name:'Continue as Shipper / broker',exact:true})).toHaveCount(0);
 await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
});

test('a verified business signup keeps the selected transporter through the email code screens',async({page}:{page:Page})=>{
 test.setTimeout(90000);
 const service=localAuditService(),email=`discover-signup-${randomUUID()}@example.test`;
 const {user}=checked(await service.auth.admin.createUser({email,email_confirm:false}));
 const handle='local-carrier',target=networkPartnersIntent('private','find','@'+handle);
 try{
  await page.goto(networkPartnerSignupHref(handle));
  await page.getByRole('link',{name:'Sign in',exact:true}).last().click();
  await expect(page).toHaveURL(url=>url.pathname==='/login'&&url.searchParams.get('continue')===target);
  await page.getByRole('link',{name:'Sign up',exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/signup'&&url.searchParams.get('continue')===target);
  await expect(page.getByRole('radio',{name:'Plan freight with your transporters'})).toBeChecked();
  await page.getByLabel('Email',{exact:true}).fill(email);
  const since=Date.now();
  await page.getByRole('button',{name:'Email me a code',exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/signup'&&url.searchParams.get('step')==='code'&&url.searchParams.get('continue')===target);
  const code=await localMailpitNumericCode(email,since,['Your Loadgistic sign-in code','Your Loadgistic signup code']);
  await page.getByLabel('Six-digit code',{exact:true}).fill(code);
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/workspaces'&&url.searchParams.get('start')==='business'&&url.searchParams.get('continue')===target,{timeout:30000});
  expect(checked(await service.auth.admin.getUserById(user.id)).user.email_confirmed_at).toBeTruthy();
  expect(checked(await service.from('account_connections').select('id').eq('requested_by',user.id))).toHaveLength(0);
 }finally{checked(await service.auth.admin.deleteUser(user.id));}
});

test('uncertain Tracking creation preserves the draft and prevents another save',async({page}:{page:Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(90000);const service=localAuditService(),ownerEmail=`held-${randomUUID()}@example.test`;await registeredTrackingOwner(service,ownerEmail);
 const provider=await auditIdentity(service,'transporter@loadgistic.local');
 const logout=await localSupportLogin(page,provider.id);
 let calls=0,release=()=>{};const held=new Promise<void>(r=>{release=r});
 try{
  await page.goto('/app/provider-shipments/new');await expect(page.locator('.language-picker select:visible')).toBeEnabled();
  await page.getByLabel('Vehicle',{exact:true}).selectOption({index:1});await page.getByLabel('Cargo summary').fill('Retain this cargo draft');
  for(const [label,query] of [['Origin','Adama'],['Passing through city (optional)','Sebeta'],['Destination','Addis Ababa']]){await page.getByRole('combobox',{name:label,exact:true}).fill(query);await page.getByRole('option',{name:new RegExp(query)}).first().click();}
  await chooseDate(page,'Expected delivery',new Date(Date.now()+2*86400000).toISOString().slice(0,10));await page.getByLabel('Shipper or broker account email').fill(ownerEmail);
  // Let date-field validation settle before replacing browser timers. Otherwise
  // the fake clock can freeze the prior required-date validity and prevent submit.
  await expect.poll(()=>page.locator('form.form-card').evaluate(form=>form.matches(':valid')),{timeout:15000}).toBe(true);
  await page.route('**/api/provider-shipments',async route=>{calls++;await held;await route.abort().catch(()=>{});});await page.clock.install();
  await page.getByRole('button',{name:'Start Tracking',exact:true}).click();await expect.poll(()=>calls).toBe(1);await page.clock.runFor(16000);
  await expect(page.locator('.flash.error[role=alert]')).toContainText('could not confirm whether Tracking was created');await expect(page.getByRole('button',{name:'Start Tracking',exact:true})).toBeDisabled();
  await expect(page.getByLabel('Cargo summary')).toHaveValue('Retain this cargo draft');await expect(page.getByRole('link',{name:'Check my Tracking list'})).toHaveAttribute('href','/app/provider-shipments');expect(calls).toBe(1);
  await page.screenshot({path:info.outputPath('uncertain-tracking.png'),fullPage:true});
 }finally{release();if(!page.isClosed())await page.unrouteAll({behavior:'wait'});await logout();}
});

test.afterEach(async()=>{await cleanupTrackingOwnerFixtures();});
