import {test,expect} from './browser-test';
import type {Page,Locator} from 'playwright-core';
import {readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {localAuditService,auditProvider,auditFleetProvider,auditDeleteVehicles,checked} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {chooseUsername} from './native-username-helper';
import {localMailpitNumericCode} from './mailpit-helper';
import {createProviderVehicle} from '../../src/lib/fleet.js';
import {publishProviderCapacity} from '../../src/lib/provider-capacity.js';
import {removeDriverPortrait} from '../../src/lib/driver-portrait-storage.js';
import {removeProviderProfileImage} from '../../src/lib/provider-profile.js';
import {updateOwnAccountDetails} from '../../src/lib/identity/account-details';
import {inviteFleetDriver} from '../../src/lib/fleet-driver-management';

// Actual Expo browser/Auth/Storage, with disposable local records. This is not
// installed Android evidence. Codes and access tokens never enter trace files.
test.use({trace:'off',screenshot:'off'});
const preview='http://localhost:8084';
async function login(page:Page,email:string,mode:'LOGIN'|'SIGNUP'='LOGIN'){
 const destination=mode==='SIGNUP'?'/signup':'/account';
 console.info('NATIVE_LOGIN_STAGE GOTO');await page.goto(preview+destination,{waitUntil:'domcontentloaded'});await expect(page).toHaveURL(preview+destination);await expect(page.getByLabel('Email',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Send code',exact:true})).toBeEnabled();if(mode==='SIGNUP'){await page.getByRole('radio',{name:'Manage vehicles and share capacity',exact:true}).click();await expect(page.getByRole('radio',{name:'Manage vehicles and share capacity',exact:true})).toBeChecked();}console.info('NATIVE_LOGIN_STAGE FILL_EMAIL');await page.getByLabel('Email',{exact:true}).fill(email);const since=Date.now();console.info('NATIVE_LOGIN_STAGE REQUEST_CODE');await page.getByRole('button',{name:'Send code',exact:true}).click();await expect(page.getByLabel('Sign-in code',{exact:true})).toBeVisible({timeout:30_000});console.info('NATIVE_LOGIN_STAGE LOCAL_INBOX');await page.getByLabel('Sign-in code',{exact:true}).fill(await localMailpitNumericCode(email,since,['Your Loadgistic sign-in code','Your Loadgistic signup code']));console.info('NATIVE_LOGIN_STAGE OTP_VERIFY');await page.getByRole('button',{name:'Sign in',exact:true}).last().click();
}
async function chooseFile(page:Page,button:Locator,path:string,name:string){
 const chosen=page.waitForEvent('filechooser');await button.click();await (await chosen).setFiles({name,mimeType:'image/jpeg',buffer:readFileSync(path)});await expect(page.getByText(name,{exact:true})).toBeVisible();
}
// Chromium can hand a Blob to the page without retaining a DevTools body.
// Capture the real local upstream bytes before forwarding the same response.
// Keep both the authenticated request and the comparison out of the trace.
const portraitReads=new WeakMap<Page,Map<string,{status:number,type:string,data:string}>>();
async function watchPortraits(page:Page){
 const reads=new Map<string,{status:number,type:string,data:string}>();
 portraitReads.set(page,reads);
 await page.route(preview+'/api/public/driver-portraits/*',async route=>{
  const request=route.request();
  if(request.method()!=='GET')return route.fallback();
  const upstream=await route.fetch({maxRedirects:0});
  const path=new URL(request.url()).pathname;
  reads.set(path,{status:upstream.status(),type:upstream.headers()['content-type']||'',data:Buffer.from(await upstream.body()).toString('base64')});
  await route.fulfill({response:upstream});
 });
}
async function publicPortrait(page:Page,expectedPath:string){
 const picture=page.getByRole('img',{name:'Your driver photo',exact:true});
 await expect.poll(()=>portraitReads.get(page)?.has(expectedPath),{timeout:30_000}).toBe(true);
 const {status,type,data:bytes}=portraitReads.get(page)!.get(expectedPath)!;
 expect(status).toBe(200);
 expect(type).toMatch(/^image\/jpeg\b/);
 expect(bytes.length).toBeGreaterThan(0);
 await expect.poll(()=>picture.evaluate((element,data)=>{
  const image=element instanceof HTMLImageElement?element:element.querySelector('img');
  return {decoded:!!image?.complete,width:image?.naturalWidth,height:image?.naturalHeight,
   inMemory:image?.src.startsWith('data:image/'),matches:image?.src.endsWith(','+data)};
 },bytes),{timeout:30_000}).toEqual({decoded:true,width:512,height:512,inMemory:true,matches:true});
 return expectedPath;
}
async function photoPost(page:Page,button:string,endpoint='/api/mobile/account/portrait'){
 const pending=page.waitForResponse(response=>new URL(response.url()).pathname===endpoint&&response.request().method()==='POST');await page.getByRole('button',{name:button,exact:true}).click();const response=await pending;expect(response.ok()).toBe(true);expect(await response.json()).toEqual({ok:true});
}
function inactiveActivity(page:Page){
 let active=false;const premature:string[]=[];
 const request=(request:import('playwright-core').Request)=>{const path=new URL(request.url()).pathname;if(!active&&['/api/mobile/chat-alerts','/api/mobile/notifications/handover','/api/mobile/notifications/devices','/api/mobile/shipments/location-leases'].includes(path))premature.push(path);};
 const response=(response:import('playwright-core').Response)=>{if(!['/api/mobile/auth/verify','/api/mobile/auth/refresh'].includes(new URL(response.url()).pathname)||!response.ok())return;void response.json().then(data=>{if(data.state==='ACTIVE')active=true;}).catch(()=>undefined);};
 page.on('request',request);page.on('response',response);return{premature,close:()=>{page.off('request',request);page.off('response',response);}};
}

async function selectFleetSignup(page:Page,fleetHandle:string){
 const username=page.getByLabel('Transporter profile username',{exact:true});
 await expect(username).toHaveCount(0);
 await page.getByRole('radio',{name:'Multi Fleet Operator',exact:true}).click();
 await expect(username).toBeVisible();
 await username.fill('@'+fleetHandle);
 await expect(username).toHaveValue(fleetHandle);
}

async function signupFleet(db:ReturnType<typeof localAuditService>,actorId:string,fleetHandle:string){
 const fleet=checked(await db.from('organizations').select('id').eq('handle',fleetHandle).eq('type','TRANSPORT_COMPANY').maybeSingle()) as {id:string}|null;
 if(fleet){
  const members=checked(await db.from('organization_members').select('user_id,membership_role').eq('organization_id',fleet.id));
  expect(members).toEqual([{user_id:actorId,membership_role:'OWNER'}]);
 }
 return fleet;
}

async function deleteSignupFleet(db:ReturnType<typeof localAuditService>,fleetId:string,fleetHandle:string){
 checked(await db.from('audit_logs').delete().eq('organization_id',fleetId));
 checked(await db.from('organizations').delete().eq('id',fleetId).eq('handle',fleetHandle));
}

test('Expo signup saves an explicit compound First name and private Last or father name',async({page,context},info)=>{
 test.skip(info.project.name!=='mobile-chromium','One actual native phone signup.');test.setTimeout(120_000);await context.setExtraHTTPHeaders({'x-forwarded-for':'127.0.0.241'});
 const db=localAuditService(),handle=`native-name-${randomUUID()}`,fleetHandle=`fleet-${handle}`,email=`${handle}@example.test`,activity=inactiveActivity(page);let actorId='';
 try{
  await page.setViewportSize({width:390,height:844});const verified=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/auth/verify');await login(page,email,'SIGNUP');const session=await (await verified).json();actorId=session.user.id;expect(session.state).toBe('ONBOARDING');
  await page.getByRole('checkbox',{name:/^[☐☑]? ?I agree to the Terms and content rules\.$/}).check();await expect(page.getByRole('checkbox',{name:/^[☐☑]? ?I agree to the Terms and content rules\.$/})).toBeChecked();await page.getByRole('button',{name:'Accept and continue',exact:true}).click();
  await chooseUsername(page,handle);
  await expect(page.getByLabel('First name',{exact:true})).toBeVisible({timeout:30_000});expect(activity.premature).toEqual([]);expect(await page.evaluate(()=>Boolean(sessionStorage.getItem('loadgistic.account.refresh.v1')))).toBe(true);
  await expect(page.getByLabel('Your name',{exact:true})).toHaveCount(0);
  await page.getByLabel('First name',{exact:true}).fill('Abdi Ali');
  await page.getByLabel('Last / father name',{exact:true}).fill('PrivateFather141');
  const accountName=page.getByLabel('Account name',{exact:true});
  await accountName.fill('Regional road freight');
  await expect(page.getByLabel('Handle',{exact:true})).toHaveCount(0);
  await selectFleetSignup(page,fleetHandle);
  const driving=page.getByRole('switch',{name:'I drive a vehicle',exact:true});
  await expect(driving).not.toBeChecked();
  await driving.click();
  await expect(driving).toBeChecked();
  await expect(accountName).toHaveValue('Regional road freight');
  await page.getByLabel('First name',{exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('native-company-signup-draft-390.png'),scale:'css'});
  await accountName.fill('Abdi Ali Transport');
  await page.getByLabel('Phone number',{exact:true}).fill('+12025550141');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.getByLabel('First name',{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('native-structured-signup-390.png'),scale:'css'});
  const [response]=await Promise.all([
   page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/onboarding'&&response.request().method()==='POST'),
   page.getByRole('button',{name:'Create account',exact:true}).click(),
  ]);
  expect(response.ok()).toBe(true);
  expect(response.request().postDataJSON()).toEqual({firstName:'Abdi Ali',lastName:'PrivateFather141',accountName:'Abdi Ali Transport',handle:fleetHandle,phone:'+12025550141',applicationType:'TRANSPORT_PROVIDER',transporterType:'FLEET_TRANSPORTER',drivesTruck:true});
  await expect(page.getByRole('button',{name:'Account',exact:true})).toBeVisible({timeout:30_000});
  const row=checked(await db.from('profiles').select('first_name,last_name,phone,role,drives_truck').eq('id',actorId).single());
  expect(row).toEqual({first_name:'Abdi Ali',last_name:'PrivateFather141',phone:'+12025550141',role:'TRANSPORTER',drives_truck:true});
  expect(await signupFleet(db,actorId,fleetHandle)).not.toBeNull();
  expect(activity.premature).toEqual([]);
 }finally{
  activity.close();
  if(!actorId)actorId=checked(await db.from('profiles').select('id').eq('email',email).maybeSingle())?.id||'';
  if(actorId){
   const fleet=await signupFleet(db,actorId,fleetHandle);
   if(fleet)await deleteSignupFleet(db,fleet.id,fleetHandle);
   checked(await db.from('provider_signup_intents').delete().eq('auth_user_id',actorId));
   checked(await db.from('audit_logs').delete().eq('actor_user_id',actorId));
   checked(await db.auth.admin.deleteUser(actorId));
  }
 }
});

test('Expo unread account fields stay blocked until Retry loads the saved private surname and contacts',async({page,context},info)=>{
 test.skip(info.project.name!=='mobile-chromium','One real native initial-load recovery.');test.setTimeout(120_000);await context.setExtraHTTPHeaders({'x-forwarded-for':'127.0.0.243'});
 const db=localAuditService(),actor=await auditProvider(db,'native-account-ready'),writes:string[]=[];let failInitialRead=true,failedReads=0;const errors:string[]=[];page.on('pageerror',error=>errors.push(error.name));
 try{
  await updateOwnAccountDetails({...actor,active:true},{firstName:'Aster Hana',lastName:'PrivateFatherReady',phone:'+12025550143',publicCallbackPhone:'+12025550144'});
  const before=checked(await db.from('profiles').select('first_name,last_name,phone,public_callback_phone').eq('id',actor.id).single());
  await page.route('**/api/mobile/account',route=>{if(route.request().method()==='GET'&&failInitialRead){failedReads++;return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'UNAVAILABLE',message:'This service is temporarily unavailable. Please try again.'}})});}return route.continue();});
  page.on('request',request=>{if(new URL(request.url()).pathname==='/api/mobile/account'&&request.method()==='POST')writes.push('POST');});
  await page.setViewportSize({width:390,height:844});await login(page,actor.email);await page.getByRole('button',{name:'Account',exact:true}).click();await page.getByRole('button',{name:'Account details',exact:true}).click();await expect(page.getByRole('alert').filter({hasText:'This service is temporarily unavailable.'})).toBeVisible({timeout:30_000});expect(failedReads).toBeGreaterThan(0);await expect(page.getByLabel('First name',{exact:true})).toHaveCount(0);await expect(page.getByLabel('Last / father name',{exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Save changes',exact:true})).toHaveCount(0);expect(writes).toEqual([]);expect(checked(await db.from('profiles').select('first_name,last_name,phone,public_callback_phone').eq('id',actor.id).single())).toEqual(before);
  failInitialRead=false;const recovered=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/account'&&response.request().method()==='GET');await page.getByRole('button',{name:'Try again',exact:true}).click();expect((await recovered).ok()).toBe(true);await page.getByRole('button',{name:'Edit account details',exact:true}).click();await expect(page.getByLabel('First name',{exact:true})).toHaveValue('Aster Hana');await expect(page.getByLabel('Last / father name',{exact:true})).toHaveValue('PrivateFatherReady');await expect(page.getByLabel('Phone number',{exact:true})).toHaveValue('+12025550143');await expect(page.getByLabel('Contact phone',{exact:true})).toHaveValue('+12025550144');await page.getByLabel('First name',{exact:true}).fill('Aster Hana Updated');
  const saved=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/account'&&response.request().method()==='POST');await page.getByRole('button',{name:'Save changes',exact:true}).click();const response=await saved;expect(response.ok()).toBe(true);expect(response.request().postDataJSON()).toEqual({firstName:'Aster Hana Updated',lastName:'PrivateFatherReady',phone:'+12025550143'});await expect(page.getByText('Account details saved.',{exact:true})).toBeVisible();expect(writes).toEqual(['POST']);expect(checked(await db.from('profiles').select('last_name,phone,public_callback_phone').eq('id',actor.id).single())).toEqual({last_name:'PrivateFatherReady',phone:'+12025550143',public_callback_phone:'+12025550144'});expect(errors).toEqual([]);
 }finally{
  await context.close();
  checked(await db.from('audit_logs').delete().eq('actor_user_id',actor.id));
  checked(await db.auth.admin.deleteUser(actor.id));
 }
});

test('Expo saved signup and fleet join recover by reading the session without repeating their committed commands',async({page,context},info)=>{
 test.skip(info.project.name!=='mobile-chromium','One real native signup and Join fleet recovery.');test.setTimeout(180_000);await context.setExtraHTTPHeaders({'x-forwarded-for':'127.0.0.244'});const db=localAuditService();
 for(const kind of ['signup','join'] as const){
  const nonce=randomUUID(),email=`native-transition-${kind}-${nonce}@example.test`,fleetHandle=`native-transition-fleet-${nonce}`,activity=inactiveActivity(page);let actorId='',owner:Awaited<ReturnType<typeof auditFleetProvider>>|null=null,failRefresh=false,mutations=0,codes=0;
  const mutationPath=kind==='signup'?'/api/mobile/onboarding':'/api/mobile/invitations';const count=(request:import('playwright-core').Request)=>{if(request.method()!=='POST')return;const path=new URL(request.url()).pathname;if(path===mutationPath)mutations++;if(path==='/api/mobile/auth/request')codes++;};page.on('request',count);
  try{
   if(kind==='join'){owner=await auditFleetProvider(db,'native-join-ready');await inviteFleetDriver(owner.id,{email,name:'Aster Hana',phone:'+12025550145'});}
   await page.route('**/api/mobile/auth/refresh',route=>failRefresh?route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'UNAVAILABLE',message:'This service is temporarily unavailable. Please try again.'}})}):route.continue());
   const verified=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/auth/verify');await login(page,email,kind==='signup'?'SIGNUP':'LOGIN');const session=await (await verified).json();actorId=session.user.id;expect(session.state).toBe(kind==='signup'?'ONBOARDING':'JOIN_FLEET');
   const consent=page.getByRole('checkbox',{name:/^[☐☑]? ?I agree to the Terms and content rules\.$/});await consent.check();await expect(consent).toBeChecked();await page.getByRole('button',{name:'Accept and continue',exact:true}).click();await expect(consent).toHaveCount(0);
   await chooseUsername(page,`native-transition-${actorId}`);
   if(kind==='signup'){
    await expect(page.getByLabel('First name',{exact:true})).toBeVisible({timeout:30_000});
    await selectFleetSignup(page,fleetHandle);
    await page.getByLabel('Account name',{exact:true}).fill('Aster Hana Transport');
    await expect(page.getByLabel('Handle',{exact:true})).toHaveCount(0);
    await page.getByLabel('First name',{exact:true}).fill('Aster Hana');
    await page.getByLabel('Last / father name',{exact:true}).fill('PrivateFatherTransition');
    await page.getByLabel('Phone number',{exact:true}).fill('+12025550145');
    await expect(page.getByRole('switch',{name:'I drive a vehicle',exact:true})).not.toBeChecked();
   }
   else await expect(page.getByRole('button',{name:'Join fleet',exact:true})).toBeVisible({timeout:30_000});
   failRefresh=true;
   const [saveResponse]=await Promise.all([
    page.waitForResponse(response=>new URL(response.url()).pathname===mutationPath&&response.request().method()==='POST'),
    page.getByRole('button',{name:kind==='signup'?'Create account':'Join fleet',exact:true}).click(),
   ]);
   expect(saveResponse.ok()).toBe(true);
   await expect(page.getByText(kind==='signup'?'Your account is saved. Try again to open your workspace.':'Your fleet membership is saved. Try again to open your workspace.',{exact:true})).toBeVisible({timeout:30_000});await expect(page.getByRole('button',{name:kind==='signup'?'Create account':'Join fleet',exact:true})).toHaveCount(0);expect(mutations).toBe(1);expect(codes).toBe(1);expect(activity.premature).toEqual([]);
   const role=kind==='signup'?'TRANSPORTER':'DRIVER';
   const profile=checked(await db.from('profiles').select('active,role,drives_truck').eq('id',actorId).single());
   expect(profile).toMatchObject({active:true,role});
   if(kind==='signup'){
    expect(saveResponse.request().postDataJSON()).toMatchObject({transporterType:'FLEET_TRANSPORTER',handle:fleetHandle,drivesTruck:false});
    expect(profile.drives_truck).toBe(false);
    expect(await signupFleet(db,actorId,fleetHandle)).not.toBeNull();
   }else{
    expect(checked(await db.from('organization_members').select('user_id,membership_role').eq('organization_id',owner!.organization_id).eq('user_id',actorId))).toEqual([{user_id:actorId,membership_role:'DRIVER'}]);
   }
   failRefresh=false;const refreshed=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/auth/refresh');await page.getByRole('button',{name:'Try again',exact:true}).click();const response=await refreshed;expect(response.ok()).toBe(true);const restored=await response.json();expect(restored.state).toBe('ACTIVE');expect(restored.user).toMatchObject({id:actorId,role});await expect(page.getByRole('button',{name:'Account',exact:true})).toBeVisible({timeout:30_000});expect(mutations).toBe(1);expect(codes).toBe(1);
   await page.getByRole('button',{name:'Account',exact:true}).click();await expect(page.getByRole('button',{name:'Sign out',exact:true})).toBeVisible();await page.getByRole('button',{name:'Sign out',exact:true}).click();await expect(page.getByRole('button',{name:'Send code',exact:true})).toBeVisible();
  }finally{
   activity.close();page.off('request',count);await page.unroute('**/api/mobile/auth/refresh');if(!actorId)actorId=checked(await db.from('profiles').select('id').eq('email',email).maybeSingle())?.id||'';
   const fleet=kind==='signup'&&actorId?await signupFleet(db,actorId,fleetHandle):null;
   const receipt={target:'loadgistic-local',kind,actorId,ownerId:owner?.id||null,organizationId:owner?.organization_id||fleet?.id||null};writeFileSync(info.outputPath(`native-${kind}-fixture-cleanup.json`),JSON.stringify({...receipt,status:'STARTED'})+'\n',{mode:0o600});
   if(fleet)await deleteSignupFleet(db,fleet.id,fleetHandle);
   if(owner){checked(await db.from('fleet_driver_invitations').delete().eq('organization_id',owner.organization_id));checked(await db.from('audit_logs').delete().eq('organization_id',owner.organization_id));checked(await db.from('organizations').delete().eq('id',owner.organization_id));}
   if(actorId){checked(await db.from('provider_signup_intents').delete().eq('auth_user_id',actorId));checked(await db.from('audit_logs').delete().eq('actor_user_id',actorId));checked(await db.auth.admin.deleteUser(actorId));}
   if(owner){checked(await db.from('audit_logs').delete().eq('actor_user_id',owner.id));checked(await db.auth.admin.deleteUser(owner.id));}
   writeFileSync(info.outputPath(`native-${kind}-fixture-cleanup.json`),JSON.stringify({...receipt,status:'COMPLETE'})+'\n',{mode:0o600});
  }
 }
});

test('Expo saved Driver photo with a failed preview read recovers through Refresh photo without another upload',async({page,context},info)=>{
 test.skip(info.project.name!=='mobile-chromium','One real native Storage read recovery.');test.setTimeout(120_000);await context.setExtraHTTPHeaders({'x-forwarded-for':'127.0.0.245'});const db=localAuditService(),actor=await auditProvider(db,'native-photo-ready');let failRead=false,writes=0;
 try{
  checked(await db.rpc('set_provider_driving_mode',{actor_user_id:actor.id,requested_drives_truck:true}));
  await page.route('**/api/mobile/account/portrait',route=>{if(route.request().method()==='GET'&&failRead)return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'UNAVAILABLE',message:'This service is temporarily unavailable. Please try again.'}})});return route.continue();});page.on('request',request=>{if(new URL(request.url()).pathname==='/api/mobile/account/portrait'&&request.method()==='POST')writes++;});
  await login(page,actor.email);await page.getByRole('button',{name:'Account',exact:true}).click();await page.getByRole('button',{name:'Your driver photo',exact:true}).click();await expect(page.getByRole('img',{name:'Your driver photo',exact:true})).toBeVisible();await page.getByRole('button',{name:'Change driver photo',exact:true}).click();await chooseFile(page,page.getByRole('button',{name:'Choose file',exact:true}),'public/marketing/drivers/driver-male-cargo-van-v1.jpg','Driver preview recovery.jpg');await page.getByRole('switch',{name:'I agree to show this photo to signed-in members.',exact:true}).check();failRead=true;await photoPost(page,'Save photo');await expect(page.getByText('Your photo was saved. Refresh to load the current preview.',{exact:true})).toBeVisible();await expect(page.getByRole('alert').filter({hasText:'This service is temporarily unavailable.'})).toBeVisible();await expect(page.getByRole('img',{name:'Your driver photo',exact:true})).toHaveCount(0);expect(writes).toBe(1);const stored=checked(await db.from('driver_portrait_uploads').select('id').eq('user_id',actor.id).eq('state','ACTIVE').single());
  await watchPortraits(page);failRead=false;const read=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/account/portrait'&&response.request().method()==='GET');await page.getByRole('button',{name:'Refresh photo',exact:true}).click();expect((await read).ok()).toBe(true);await publicPortrait(page,`/api/public/driver-portraits/${stored.id}`);expect(writes).toBe(1);await expect(page.getByText('Your photo was saved. Refresh to load the current preview.',{exact:true})).toHaveCount(0);expect(checked(await db.from('driver_portrait_uploads').select('id').eq('user_id',actor.id).eq('state','ACTIVE').single())).toEqual(stored);
 }finally{await page.unroute('**/api/mobile/account/portrait');await removeDriverPortrait({...actor,active:true});checked(await db.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await db.auth.admin.deleteUser(actor.id));}
});

test('Expo personal account edits and separate profile and Driver photos preserve private data through replace and remove',async({page,context,browser},info)=>{
 test.skip(info.project.name!=='mobile-chromium','One actual native phone identity and Storage workflow.');test.setTimeout(180_000);await context.setExtraHTTPHeaders({'x-forwarded-for':'127.0.0.242'});await context.grantPermissions(['geolocation']);await context.setGeolocation({latitude:9.03,longitude:38.76});
 const db=localAuditService(),actor=await auditProvider(db,'native-identity'),driver={...actor,active:true},chosenAccountName='Abdi Ali Transport';let vehicleId='';const errors:string[]=[];page.on('pageerror',error=>errors.push(error.name));
 const member=await browser.newContext({baseURL:'http://127.0.0.1:3100'});
 let memberLogout:Awaited<ReturnType<typeof localSupportLogin>>|undefined;
 await watchPortraits(page);
 try{
  memberLogout=await localSupportLogin(await member.newPage(),actor.id);
  checked(await db.rpc('set_provider_driving_mode',{actor_user_id:actor.id,requested_drives_truck:true}));
  // Give this disposable published profile its required private registration
  // region; auditProvider already supplies a valid structured base place.
  checked(await db.from('company_pages').update({published:true,base_region_code:'ADDIS_ABABA',headline:'Private historic headline141',about:'Private historic about141',contact_email:'private-history141@example.test',contact_whatsapp:'+12025550991',contact_website:'https://example.test/private-history141',show_contact_email:true,show_contact_whatsapp:true,show_contact_website:true}).eq('provider_profile_id',actor.provider_profile_id));
  vehicleId=(await createProviderVehicle(actor,{useBasis:'OWNED',make:'Regional',model:'Cargo van',plate:`ID-${actor.suffix}`,cargoConfiguration:'Cargo van',trailerInterchangeable:false})).id;
  checked(await db.rpc('update_fleet_driver_access',{actor_user_id:actor.id,command:{driver_user_id:actor.id,vehicle_id:vehicleId,can_manage_capacity:true,can_manage_tracking:true}}));
  checked(await db.rpc('set_provider_vehicle_publication',{actor_user_id:actor.id,target_vehicle_id:vehicleId,requested_state:'LIVE'}));
  await publishProviderCapacity(actor,{vehicleId,status:'EMPTY',acceptedLoads:'BOTH',availabilityGeometry:'ROUTE',visibility:'OPEN',locationSource:'DEVICE_OBSCURED',approximateLat:9.03,approximateLng:38.76,locationPrecisionKm:20,currentRoutePlaces:[{placeRef:'builtin:addis ababa'},{placeRef:'builtin:adama'}]});
  const legacy=checked(await db.from('company_pages').select('headline,about,contact_email,contact_whatsapp,contact_website').eq('provider_profile_id',actor.provider_profile_id).single());
  await page.setViewportSize({width:390,height:844});await login(page,actor.email);await page.getByRole('button',{name:'Account',exact:true}).click();await page.getByRole('button',{name:'Account details',exact:true}).click();await page.getByRole('button',{name:'Edit account details',exact:true}).click();await expect(page.getByLabel('First name',{exact:true})).toBeVisible({timeout:30_000});await expect(page.getByLabel('Last / father name',{exact:true})).toHaveValue('');await page.getByLabel('First name',{exact:true}).fill('Abdi Ali');await page.getByLabel('Last / father name',{exact:true}).fill('PrivateFather141');await page.getByLabel('Phone number',{exact:true}).fill('+12025550141');await page.getByLabel('Contact phone',{exact:true}).fill('+1202.555.0142');
  const edited=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/account'&&response.request().method()==='POST');await page.getByRole('button',{name:'Save changes',exact:true}).click();const edit=await edited;expect(edit.ok()).toBe(true);expect(edit.request().postDataJSON()).toEqual({firstName:'Abdi Ali',lastName:'PrivateFather141',phone:'+12025550141',publicCallbackPhone:'+1202.555.0142'});await expect(page.getByText('Account details saved.',{exact:true})).toBeVisible();
  await page.reload();await page.getByRole('button',{name:'Account details',exact:true}).click();await page.getByRole('button',{name:'Edit account details',exact:true}).click();await expect(page.getByLabel('First name',{exact:true})).toHaveValue('Abdi Ali',{timeout:30_000});await expect(page.getByLabel('Last / father name',{exact:true})).toHaveValue('PrivateFather141');await expect(page.getByLabel('Phone number',{exact:true})).toHaveValue('+12025550141');await expect(page.getByLabel('Contact phone',{exact:true})).toHaveValue('+1202.555.0142');
  for(const width of [390,320]){await page.setViewportSize({width,height:width===320?640:844});await page.getByLabel('First name',{exact:true}).scrollIntoViewIfNeeded();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:info.outputPath(`native-private-account-${width}.png`),scale:'css'});}await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Cancel',exact:true}).click();await page.getByRole('button',{name:'Back to account',exact:true}).click();await page.getByRole('button',{name:'Your driver photo',exact:true}).click();await page.getByRole('button',{name:'Change driver photo',exact:true}).click();const fileA='public/marketing/drivers/driver-male-cargo-van-v1.jpg',fileB='public/marketing/drivers/driver-male-cargo-van-v2.jpg';await chooseFile(page,page.getByRole('button',{name:'Choose file',exact:true}),fileA,'Driver photo.jpg');await expect(page.getByRole('button',{name:'Save photo',exact:true})).toBeDisabled();await page.getByRole('switch',{name:'I agree to show this photo to signed-in members.',exact:true}).check();await photoPost(page,'Save photo');await expect(page.getByText('Photo updated.',{exact:true})).toBeVisible();const firstPortrait=checked(await db.from('driver_portrait_uploads').select('id').eq('user_id',actor.id).eq('state','ACTIVE').single());const firstUrl=await publicPortrait(page,`/api/public/driver-portraits/${firstPortrait.id}`);
  await page.getByRole('button',{name:'Change driver photo',exact:true}).click();await chooseFile(page,page.getByRole('button',{name:'Choose file',exact:true}),fileB,'Replacement Driver photo.jpg');await page.getByRole('switch',{name:'I agree to show this photo to signed-in members.',exact:true}).check();
  const replacementRead=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/account/portrait'&&response.request().method()==='GET');await photoPost(page,'Save photo');const replacementPortrait=checked(await db.from('driver_portrait_uploads').select('id').eq('user_id',actor.id).eq('state','ACTIVE').single());expect(replacementPortrait.id).not.toBe(firstPortrait.id);const replacementPath=`/api/public/driver-portraits/${replacementPortrait.id}`,portraitRead=await replacementRead;expect(portraitRead.ok()).toBe(true);expect(await portraitRead.json()).toEqual({image:replacementPath,hasPortrait:true});await expect(page.getByText('Photo updated.',{exact:true})).toBeVisible();const replacementUrl=await publicPortrait(page,replacementPath);expect(replacementUrl).not.toBe(firstUrl);expect((await member.request.get(firstUrl)).status()).toBe(404);expect((await member.request.get(replacementUrl)).status()).toBe(200);await page.getByRole('img',{name:'Your driver photo',exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('native-driver-photo-replaced-390.png'),scale:'css'});
  const portraitBefore=checked(await db.from('driver_portrait_uploads').select('id,state').eq('user_id',actor.id).eq('state','ACTIVE').single());await page.getByRole('button',{name:'Back to account',exact:true}).click();await page.getByRole('button',{name:'Transporter profile',exact:true}).click();await expect(page.getByLabel('About your business',{exact:true})).toHaveCount(0);await expect(page.getByLabel('Business email',{exact:true})).toHaveCount(0);await expect(page.getByText('Base city or town',{exact:true})).toBeVisible();
  await page.getByRole('tab',{name:'Profile image',exact:true}).click();
  await page.getByRole('button',{name:'Change profile image',exact:true}).click();await chooseFile(page,page.getByRole('button',{name:'Choose file',exact:true}),fileA,'Separate profile photo.jpg');await photoPost(page,'Save profile image','/api/mobile/profile/image');await expect(page.getByRole('button',{name:'View profile image',exact:true})).toBeVisible();const profileFirst=checked(await db.from('company_pages').select('profile_image_path').eq('provider_profile_id',actor.provider_profile_id).single());expect(profileFirst.profile_image_path).toBeTruthy();expect(checked(await db.from('driver_portrait_uploads').select('id,state').eq('user_id',actor.id).eq('state','ACTIVE').single())).toEqual(portraitBefore);
  await page.getByRole('button',{name:'Change profile image',exact:true}).click();await chooseFile(page,page.getByRole('button',{name:'Choose file',exact:true}),fileB,'Replacement profile photo.jpg');const profileReloaded=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/profile'&&response.request().method()==='GET');await photoPost(page,'Save profile image','/api/mobile/profile/image');expect((await profileReloaded).ok()).toBe(true);const profileBefore=checked(await db.from('company_pages').select('profile_image_path').eq('provider_profile_id',actor.provider_profile_id).single());expect(Boolean(profileBefore.profile_image_path)&&profileBefore.profile_image_path!==profileFirst.profile_image_path,'Replacing a profile photo must save a different private image object').toBe(true);expect(checked(await db.from('driver_portrait_uploads').select('id,state').eq('user_id',actor.id).eq('state','ACTIVE').single())).toEqual(portraitBefore);
  await page.getByRole('button',{name:'View profile image',exact:true}).click();const ownPreview=page.getByRole('img',{name:'Submitted document',exact:true});await expect.poll(()=>ownPreview.evaluate(element=>{const image=element instanceof HTMLImageElement?element:element.querySelector('img');return Boolean(image?.complete&&image.naturalWidth>0);}),{timeout:30_000}).toBe(true);await page.screenshot({path:info.outputPath('native-separate-profile-photo-viewer-390.png'),scale:'css'});await page.getByRole('button',{name:'Close document',exact:true}).click();await expect(page.getByRole('button',{name:'Close document',exact:true})).toHaveCount(0);
  await page.getByRole('tab',{name:'Profile',exact:true}).click();
  await page.getByRole('button',{name:'Edit transporter profile',exact:true}).click();await page.getByLabel('Account name',{exact:true}).fill(chosenAccountName);
  await expect(page.getByRole('switch',{name:'List in the transporter directory',exact:true})).toHaveCount(0);
   const profileSaved=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/profile'&&response.request().method()==='POST');await page.getByRole('button',{name:'Save transporter profile',exact:true}).click();const saved=await profileSaved;expect(saved.ok()).toBe(true);expect(Object.keys(saved.request().postDataJSON()).sort()).toEqual(['accountName','basePlaceRef','baseRegionCode','coverVideoUrl','handle','published']);expect(saved.request().postDataJSON()).toMatchObject({accountName:chosenAccountName,handle:`native-identity-${actor.suffix}`,published:true});await expect(page.getByText('Your transporter profile is published.',{exact:true})).toBeVisible();expect(checked(await db.from('company_pages').select('headline,about,contact_email,contact_whatsapp,contact_website').eq('provider_profile_id',actor.provider_profile_id).single())).toEqual(legacy);
  const profilePath=`/api/mobile/public/providers/native-identity-${actor.suffix}`;
  expect((await page.request.get(profilePath)).status()).toBe(404);
  expect((await page.request.get(replacementUrl)).status()).toBe(404);
  const publicResponse=await member.request.get(profilePath);expect(publicResponse.ok()).toBe(true);const publicData=await publicResponse.json();expect(publicData.name).toBe(chosenAccountName);expect(publicData.accountName).toBe(chosenAccountName);expect(publicData.managerName).toBe('Abdi Ali');expect(publicData.isCompany).toBe(false);expect(publicData.contacts).toEqual({phone:'+1202.555.0142',whatsapp:'',email:'',website:''});expect(publicData.trucks[0]).toMatchObject({name:'Regional Cargo van',driver:'',portrait:'',phone:'',driverBadges:[],capacity:null});expect((await member.request.get(replacementUrl)).status()).toBe(200);for(const hidden of ['PrivateFather141','+12025550141','Private historic','private-history141'])expect(JSON.stringify(publicData)).not.toContain(hidden);
  const publicPage=await context.newPage();
  try{
   await publicPage.goto(`${preview}/transporter?handle=native-identity-${actor.suffix}`);
   await expect(publicPage.getByText('Sign in to view this profile.',{exact:true})).toBeVisible({timeout:30_000});
   await expect(publicPage.getByRole('button',{name:'Call transporter',exact:true})).toHaveCount(0);
   await expect(publicPage.getByText(chosenAccountName,{exact:true})).toHaveCount(0);
   const fleetMap=publicPage.getByTestId('profile-fleet-map');
   await expect(fleetMap).toHaveCount(0);
   await expect(publicPage.getByText('Available space',{exact:true})).toHaveCount(0);
   for(const hidden of ['PrivateFather141','+12025550141','Private historic','private-history141'])expect(await publicPage.content()).not.toContain(hidden);
  }finally{await publicPage.close();}
  await page.getByRole('tab',{name:'Profile image',exact:true}).click();
  await page.getByRole('button',{name:'Remove profile image',exact:true}).click();await page.getByRole('button',{name:'Keep photo',exact:true}).click();expect(checked(await db.from('company_pages').select('profile_image_path').eq('provider_profile_id',actor.provider_profile_id).single()).profile_image_path===profileBefore.profile_image_path,'Keep photo must preserve the same private image object').toBe(true);await page.getByRole('button',{name:'Remove profile image',exact:true}).click();await photoPost(page,'Remove photo','/api/mobile/profile/image');await expect(page.getByRole('button',{name:'View profile image',exact:true})).toHaveCount(0);expect(checked(await db.from('driver_portrait_uploads').select('id,state').eq('user_id',actor.id).eq('state','ACTIVE').single())).toEqual(portraitBefore);
  await page.getByRole('button',{name:'Back to account',exact:true}).click();await page.getByRole('button',{name:'Your driver photo',exact:true}).click();await page.getByRole('button',{name:'Remove photo',exact:true}).click();await page.getByRole('button',{name:'Keep photo',exact:true}).click();expect((await member.request.get(replacementUrl)).status()).toBe(200);await page.getByRole('button',{name:'Remove photo',exact:true}).click();await page.getByRole('button',{name:'Remove photo',exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('native-confirm-driver-photo-removal-390.png'),scale:'css'});await photoPost(page,'Remove photo');await expect(page.getByText('Photo removed.',{exact:true})).toBeVisible();expect((await member.request.get(replacementUrl)).status()).toBe(404);expect(checked(await db.from('driver_portrait_uploads').select('id').eq('user_id',actor.id))).toHaveLength(0);
  await page.getByRole('button',{name:'Back to account',exact:true}).click();await page.getByRole('button',{name:'Account details',exact:true}).click();await page.getByRole('button',{name:'Edit account details',exact:true}).click();await page.getByLabel('Contact phone',{exact:true}).fill('');const cleared=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/account'&&response.request().method()==='POST');await page.getByRole('button',{name:'Save changes',exact:true}).click();const clear=await cleared;expect(clear.ok()).toBe(true);expect(clear.request().postDataJSON().publicCallbackPhone).toBe('');await expect(page.getByText('Account details saved.',{exact:true})).toBeVisible();expect(checked(await db.from('profiles').select('phone').eq('id',actor.id).single()).phone).toBe('+12025550141');
  await test.step('removed photos and public callback retain the exact public identity',async()=>{
   await page.goto(`${preview}/transporter?handle=native-identity-${actor.suffix}`);
   const identity=page.getByTestId('public-summary-card').getByRole('heading',{name:chosenAccountName,exact:true});
   await expect(identity).toBeVisible({timeout:30_000});
   await expect(page.getByTestId('public-summary-card').getByText('Account manager · Abdi Ali',{exact:true})).toBeVisible();
   for(const hidden of ['PrivateFather141','+12025550141','Private historic','private-history141'])expect(await page.content()).not.toContain(hidden);
   await expect(identity).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await page.screenshot({path:info.outputPath('native-personal-profile-blank-icons-390.png'),scale:'css'});
   expect(errors).toEqual([]);
  });
 }finally{
  await memberLogout?.();await member.close();
  await removeDriverPortrait(driver);await removeProviderProfileImage(actor);
  if(vehicleId){const ids=checked(await db.from('capacities').select('id').eq('vehicle_id',vehicleId));checked(await db.from('audit_logs').delete().in('entity_id',[vehicleId,...ids.map((row:{id:string})=>row.id)]));checked(await db.from('capacities').delete().eq('vehicle_id',vehicleId));checked(await auditDeleteVehicles(db,'id',vehicleId));}
  checked(await db.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await db.auth.admin.deleteUser(actor.id));
 }
});
