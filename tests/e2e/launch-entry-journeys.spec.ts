import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {test,expect} from './browser-test';
import {auditIdentity,checked,localAuditService} from './audit-helpers';
import {localMailpitNumericCode} from './mailpit-helper';
import {localDatabase} from './tracking-local-database';
import {localSupportLogin} from './provider-support-helper';
import {trackingFixtureLoopback} from './tracking-session-fixtures';
import {directoryResultsButton,expandPhoneDirectoryDetails} from './directory-filter-helper';
import {expectSettledSheet} from './capacity-drawer-helper';
test.beforeEach(async({context})=>{await context.setExtraHTTPHeaders({'x-forwarded-for':trackingFixtureLoopback(randomUUID().slice(0,8))});});
import {networkLoginHref,networkProviderIntent} from '../../src/lib/network-return-intent.js';

async function view(page:any,info:any,name:string){
 await expect(page.locator('.public-header').filter({visible:true})).toHaveCount(1);
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
 await page.screenshot({path:info.outputPath(name+'.png'),animations:'disabled'});
}
async function cleanupBusiness(db:any,id:string,email:string,handle:string,onPhase?:(phase:string)=>void){
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)||!/^entry-[a-f0-9]{8}$/.test(handle)||email!==handle+'@example.test')throw Error('EXACT_ENTRY_ACTOR_REQUIRED');
 const actor=checked(await db.auth.admin.getUserById(id)).user;
 if(actor.email!==email||actor.app_metadata?.fixture_source!=='loadgistic'||actor.app_metadata?.fixture_key!=='r3-entry-'+handle)throw Error('EXACT_ENTRY_ACTOR_REQUIRED');
 const sql=`begin;set local lock_timeout='5s';set local statement_timeout='15s';do $scope$ declare ws uuid;ref record;n bigint;begin
 if not exists(select 1 from auth.users where id='${id}' and email='${email}' and raw_app_meta_data->>'fixture_source'='loadgistic' and raw_app_meta_data->>'fixture_key'='r3-entry-${handle}') then raise exception 'EXACT_ENTRY_ACTOR_REQUIRED';end if;
 if exists(select 1 from public.provider_profiles where user_id='${id}') or exists(select 1 from public.organization_members where user_id='${id}') then raise exception 'ENTRY_PROVIDER_SCOPE_CHANGED';end if;
 if exists(select 1 from public.business_workspace_members m join public.business_workspaces w on w.id=m.workspace_id where m.user_id='${id}' and (m.role<>'OWNER' or w.handle<>'${handle}'))then raise exception 'ENTRY_WORKSPACE_SCOPE_CHANGED';end if;
 if (select count(*) from public.business_workspace_members where user_id='${id}')>1 then raise exception 'ENTRY_WORKSPACE_SCOPE_CHANGED';end if;
 if exists(select 1 from public.account_connections where requested_by='${id}' or decided_by='${id}' or requester_id='${id}' or recipient_id='${id}')
  or exists(select 1 from public.account_capacity_grants where granted_by='${id}' or revoked_by='${id}' or recipient_id='${id}')
  or exists(select 1 from public.verification_requests where submitted_by='${id}' or reviewed_by='${id}') then raise exception 'ENTRY_EXTERNAL_SCOPE_CHANGED';end if;
 -- Reject unexpected restrictive references; never sweep or delete another task's records.
 for ref in select c.conrelid::regclass relation,a.attname column_name from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1]
  where c.contype='f' and c.confrelid='public.profiles'::regclass and c.confdeltype in('a','r') and cardinality(c.conkey)=1
   and not(c.conrelid='public.audit_logs'::regclass and a.attname='actor_user_id')
   and not(c.conrelid='public.business_workspace_members'::regclass and a.attname='user_id') loop
  execute format('select count(*) from %s where %I=$1',ref.relation,ref.column_name) into n using '${id}'::uuid;
  if n<>0 then raise exception 'ENTRY_UNEXPECTED_PROFILE_REFERENCE';end if;
 end loop;
 for ws in select w.id from public.business_workspaces w join public.business_workspace_members m on m.workspace_id=w.id where m.user_id='${id}' and m.role='OWNER' and w.handle='${handle}' loop
 if exists(select 1 from public.business_workspace_members where workspace_id=ws and user_id<>'${id}')
  or exists(select 1 from public.business_workspace_selections where workspace_id=ws and actor_user_id<>'${id}')
  or exists(select 1 from public.business_workspace_audit where workspace_id=ws and actor_user_id<>'${id}')
  or exists(select 1 from public.account_connections where requester_id=ws or recipient_id=ws)
  or exists(select 1 from public.account_capacity_grants where recipient_id=ws)
  or exists(select 1 from public.verification_requests where subject_id=ws)
  or exists(select 1 from public.business_workspace_invitations where workspace_id=ws) then raise exception 'ENTRY_FIXTURE_REFERENCES_CHANGED';end if;
 for ref in select c.conrelid::regclass relation,a.attname column_name from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1]
  where c.contype='f' and c.confrelid='public.business_workspaces'::regclass and cardinality(c.conkey)=1
   and c.conrelid not in('public.business_workspace_members'::regclass,'public.business_workspace_audit'::regclass,'public.business_workspace_selections'::regclass)
   and not(c.conrelid='loadgistic_identity.logistics_provider_registrations'::regclass and a.attname='workspace_id' and c.confdeltype='c') loop
  execute format('select count(*) from %s where %I=$1',ref.relation,ref.column_name) into n using ws;
  if n<>0 then raise exception 'ENTRY_UNEXPECTED_WORKSPACE_REFERENCE';end if;
 end loop;
 delete from public.business_workspace_selections where workspace_id=ws and actor_user_id='${id}';
 delete from public.business_workspace_audit where workspace_id=ws and actor_user_id='${id}';
 delete from public.business_workspace_members where workspace_id=ws and user_id='${id}';
 delete from public.business_workspaces where id=ws and handle='${handle}';
 if exists(select 1 from loadgistic_identity.logistics_provider_registrations where workspace_id=ws) then raise exception 'ENTRY_LOGISTICS_REGISTRATION_REMAINS';end if;
 end loop;
 delete from public.provider_signup_intents where auth_user_id='${id}';delete from public.audit_logs where actor_user_id='${id}';end $scope$;commit;`;
 execFileSync('docker',['exec',localDatabase(),'psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',sql],{timeout:20000,stdio:'pipe'});
 onPhase?.('DB_COMMITTED');
 checked(await db.auth.admin.deleteUser(id));
 onPhase?.('AUTH_DELETED');
 const missing=await db.auth.admin.getUserById(id);expect(missing.data.user).toBeNull();expect(missing.error?.status).toBe(404);
 const counts=JSON.parse(execFileSync('docker',['exec',localDatabase(),'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',`begin read only;select jsonb_build_object('profiles',(select count(*) from public.profiles where id='${id}'),'memberships',(select count(*) from public.business_workspace_members where user_id='${id}'),'workspaces',(select count(*) from public.business_workspaces where handle='${handle}'),'signupIntents',(select count(*) from public.provider_signup_intents where auth_user_id='${id}'));rollback;`],{timeout:10000,encoding:'utf8',stdio:'pipe'}));
 expect(counts).toEqual({profiles:0,memberships:0,workspaces:0,signupIntents:0});
 return {authActors:0,...counts};
}

// Give this fixture its own teardown budget even when the browser times out.
const cleanupEntry=new WeakMap<object,()=>Promise<void>>();
test.afterEach(async({},info)=>{await cleanupEntry.get(info)?.();});

test('Discovery vehicle and provider entry reaches verified first business setup without losing its task',async({page},info)=>{
 // This complete OTP→consent→business→catalog→activation journey includes multiple
 // cold server routes; endpoint assertions retain their existing deadlines.
 test.setTimeout(90000);
 const width=info.project.name.includes('mobile')?320:1440;
 const db=localAuditService(),suffix=randomUUID().slice(0,8),handle='entry-'+suffix,email=handle+'@example.test';
 const startedAt=Date.now(),owned:any={state:'AUTH_CREATE_PENDING',email,handle,fixtureKey:'r3-entry-'+handle,requestedAt:new Date(startedAt).toISOString()};
 const journal=(state:string)=>{owned.state=state;writeFileSync(info.outputPath('owned-entry-fixture.private.json'),JSON.stringify(owned,null,2)+'\n',{mode:0o600});};
 journal('AUTH_CREATE_PENDING');
 const actor=checked(await db.auth.admin.createUser({email,email_confirm:false,app_metadata:{fixture_source:'loadgistic',fixture_key:owned.fixtureKey,is_demo:true}})).user;
 owned.actorId=actor.id;owned.createdAt=actor.created_at;journal('AUTH_CREATED');
 const receipt:any={width,stages:[]};let primaryFailure:unknown;
 cleanupEntry.set(info,async()=>{
  journal('CLEANUP_STARTED');
  await page.goto('about:blank',{timeout:5000}).catch(()=>{receipt.teardownPageUnavailable=true;});
  try{receipt.cleanup=await cleanupBusiness(db,actor.id,email,handle,phase=>journal('CLEANUP_'+phase));receipt.cleaned=true;journal('CLEANUP_COMPLETE');}
  catch(cleanupError){receipt.cleanupFailed=true;journal('CLEANUP_FAILED');if(primaryFailure)throw new AggregateError([primaryFailure,cleanupError],'ENTRY_PRIMARY_AND_CLEANUP_FAILED');throw cleanupError;}
  finally{writeFileSync(info.outputPath('entry-outcome.json'),JSON.stringify(receipt,null,2));}
 });
 const stage=(name:string)=>{receipt.stages.push(name);receipt.timings={...receipt.timings,[name]:Date.now()-startedAt};writeFileSync(info.outputPath('entry-outcome.json'),JSON.stringify(receipt,null,2));};
 try{
  await page.setViewportSize({width,height:width===320?800:960});
  const response=await page.request.get('/api/public/transporter-directory?handle=sheger-freight-network-01');expect(response.ok()).toBe(true);const directory=(await response.json()).items;
  const provider=directory.find((row:any)=>row.handle==='sheger-freight-network-01');expect(provider?.trucks.length).toBeGreaterThan(0);
  await page.goto('/?view=directory',{waitUntil:'load'});
  const discovery=page.getByTestId('transporter-directory');
  if(width===320)await directoryResultsButton(discovery).click();
  await page.getByRole('textbox',{name:'Search transporters',exact:true}).fill(provider.handle);
  await page.getByRole('region',{name:'Find transporters',exact:true}).getByRole('button',{name:provider.name,exact:true}).click();
  const card=page.getByTestId('directory-provider-card');await expect(card.getByRole('heading',{name:provider.name,exact:true})).toBeVisible();
  const add=card.getByRole('link',{name:'Add to Network',exact:true});const providerTarget=new URL((await add.getAttribute('href'))!,'http://127.0.0.1:3100').searchParams.get('continue')||'';
  await expandPhoneDirectoryDetails(card);
  await card.getByTestId('directory-fleet-list').getByRole('button').first().click();
  await expect(card.getByRole('link',{name:'Connect with Transporter',exact:true})).toBeVisible();await view(page,info,'discovery-vehicle-'+width);
  await card.getByRole('link',{name:'Connect with Transporter',exact:true}).click();await expect(page.getByRole('heading',{name:'Sign in',exact:true})).toBeVisible();stage('vehicle-cta-safe-sign-in');
  await page.goBack({waitUntil:'load'});
  await card.getByRole('navigation',{name:'Transporter search'}).getByRole('button',{name:provider.name,exact:true}).click();
  await expect(card.getByRole('button',{name:'Find transporters',exact:true})).toBeVisible();
  await page.goto(networkLoginHref(providerTarget),{waitUntil:'load'});
  await page.getByRole('link',{name:'Sign up',exact:true}).click();await expect(page.getByRole('radio',{name:'Plan freight with your transporters',exact:true})).toBeChecked();
  await expect(page.getByLabel('Business username',{exact:true})).toHaveCount(0);await page.getByLabel('Email',{exact:true}).fill(email);const since=Date.now();
  await page.getByRole('button',{name:'Email me a code',exact:true}).click();await expect(page.getByLabel('Six-digit code',{exact:true})).toBeVisible();
  const code=await localMailpitNumericCode(email,since,['Your Loadgistic signup code','Your Loadgistic sign-in code']);
  await page.getByLabel('Six-digit code',{exact:true}).fill(code==='000000'?'111111':'000000');await page.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(page.locator('.alert.error')).toBeVisible();await expect(page.getByLabel('Six-digit code',{exact:true})).toBeVisible();await view(page,info,'wrong-code-'+width);stage('wrong-code-keeps-safe-retry');
  await expect(page).toHaveURL(url=>url.pathname==='/signup'&&url.searchParams.get('audience')==='BUSINESS'&&url.searchParams.get('continue')===providerTarget);
  await expect(page.locator('form[action="/api/applications/email-otp/verify"] input[name="audience"]')).toHaveValue('BUSINESS');
  await page.getByLabel('Six-digit code',{exact:true}).fill(code);await page.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/workspaces'&&url.searchParams.get('continue')===providerTarget,{timeout:30000});stage('verified-business-workspace-choice');
  await page.getByLabel('I agree to the Terms and content rules.',{exact:true}).check();await page.getByRole('button',{name:'Accept and continue',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Create a logistics workspace',exact:true})).toBeVisible();
  await expect(page.locator('input[name="handle"]')).toHaveCount(1);await expect(page.getByLabel('Personal username',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Cancel',exact:true}).click();await expect(page.getByRole('heading',{name:'How will you use Loadgistic?',exact:true})).toBeVisible();
  await page.getByRole('button',{name:/Logistics team/}).click();
  await page.getByLabel('Business name',{exact:true}).fill('Pilot entry '+suffix);await page.getByLabel('Business username',{exact:true}).fill(handle);
  const office=page.getByRole('combobox',{name:'Office city',exact:true});await office.fill('Adama');const cityOption=page.getByRole('option',{name:/Adama/}).first(),cityRetry=page.getByRole('button',{name:'Try again',exact:true});await expect(cityOption.or(cityRetry)).toBeVisible();if(await cityRetry.isVisible())await cityRetry.click();await cityOption.click();const selectedCityRef=await page.locator('input[name="cityPlaceRef"]').inputValue();expect(selectedCityRef).not.toBe('');
  await view(page,info,'business-first-setup-'+width);const created=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/business-workspaces'&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Create workspace',exact:true}).click();expect((await created).status()).toBe(201);stage('business-create-acknowledged');
  await expect(page).toHaveURL(url=>url.pathname==='/'&&url.searchParams.get('view')==='directory',{timeout:30000});
  const restoredSearch=discovery.getByRole('textbox',{name:'Search transporters',exact:true});
  // The roster opens by default on desktop. Before hydration neither
  // control is visible, so instantaneous visibility cannot identify a phone.
  if(width===320)await directoryResultsButton(discovery).click({timeout:30_000});
  await expect(restoredSearch).toBeVisible({timeout:30_000});stage('saved-workspace-resumes-provider-discovery');
  const context=await page.request.get('/api/business-workspaces');expect(context.ok()).toBe(true);const state=await context.json();receipt.savedContext={actorMatches:state.actorId===actor.id,workspaceCount:state.workspaces?.length};writeFileSync(info.outputPath('entry-outcome.json'),JSON.stringify(receipt,null,2));expect(state.actorId).toBe(actor.id);expect(state.workspaces).toHaveLength(1);const workspace=state.workspaces[0];
  expect(workspace).toMatchObject({handle,kind:'BROKER',membershipRole:'OWNER',cityPlaceRef:selectedCityRef});owned.workspaceId=workspace.id;journal('WORKSPACE_CREATED');
  await page.goto('/?view=private',{waitUntil:'load'});await expect(page.getByRole('heading',{name:'Activate your dispatch network',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Submit document',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Submit document',exact:true}).click();
  const docs=page.getByRole('dialog',{name:'Business documents',exact:true});
  await expect(docs.getByLabel('Document name',{exact:true})).toHaveValue('Business owner National ID');
  await expect(docs.getByLabel('Choose file',{exact:true})).toBeVisible();
  await expect(docs.getByText('Pilot entry '+suffix,{exact:true})).toBeVisible();
  await expect(docs.getByText('@'+handle,{exact:true})).toBeVisible();
  const close=docs.getByRole('button',{name:'Close',exact:true});
  // The phone sheet translates into view. Measure the actual stationary hit box.
  await expectSettledSheet(close);
  const closeBox=await close.boundingBox();
  expect(closeBox!.width).toBeGreaterThanOrEqual(44);
  expect(closeBox!.height).toBeGreaterThanOrEqual(44);
  expect(await docs.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
  await view(page,info,'first-licence-'+width);
  await close.click();
  expect(checked(await db.from('verification_requests').select('id').eq('submitted_by',actor.id))).toHaveLength(0);stage('empty-network-activation-and-cancel-no-write');
 }catch(error){primaryFailure=error;receipt.failureType=error instanceof Error?error.name:'Unknown';writeFileSync(info.outputPath('entry-outcome.json'),JSON.stringify(receipt,null,2));await page.screenshot({path:info.outputPath('failure-before-cleanup.png')}).catch(()=>{});throw error;}

});

test('beta request delivers to local inbox and translated signed-out recovery stays usable',async({page},info)=>{
 const width=info.project.name.includes('mobile')?320:1440;await page.setViewportSize({width,height:width===320?800:960});localAuditService();
 if(process.env.LOADGISTIC_LOCAL_MAILPIT_URL!=='http://127.0.0.1:55324')throw Error('LOCAL_MAILPIT_DELIVERY_REQUIRED');
 const address='loadgisticr3'+randomUUID().slice(0,8)+'@gmail.com',since=Date.now();
 await page.goto('/install?view=android-testing',{waitUntil:'load'});const region=page.getByRole('region',{name:'Join the Loadgistic Android beta',exact:true});
 await expect(region.getByRole('button',{name:'Request a beta invitation',exact:true})).toBeVisible();await region.getByLabel('Gmail address',{exact:true}).fill('wrong@example.test');await region.getByRole('button',{name:'Request a beta invitation',exact:true}).click();expect(await region.getByLabel('Gmail address',{exact:true}).evaluate((input:HTMLInputElement)=>input.validity.patternMismatch)).toBe(true);
 await region.getByLabel('Gmail address',{exact:true}).fill(address);await region.getByRole('button',{name:'Request a beta invitation',exact:true}).click();await expect(region.getByRole('status')).toContainText('Thanks for applying.');await view(page,info,'beta-saved-'+width);
 let messageId='';await expect.poll(async()=>{const response=await fetch('http://127.0.0.1:55324/api/v1/messages');const inbox=await response.json();for(const message of inbox.messages||[]){if(new Date(message.Created).getTime()<since-2000)continue;const detail=await (await fetch('http://127.0.0.1:55324/api/v1/message/'+message.ID)).json();if(String(detail.Text||detail.HTML).includes(address)){messageId=message.ID;return true;}}return false;}).toBe(true);
 const locale='om',catalog=JSON.parse(readFileSync('src/lib/i18n/messages/'+locale+'.json','utf8'));await page.context().addCookies([{name:'loadgistic_language',value:locale,url:'http://127.0.0.1:3100'}]);
 await page.goto('/signup?verified=1&step=code',{waitUntil:'load'});await expect(page.getByRole('heading',{name:catalog['Create an account'],exact:true})).toBeVisible();await expect(page.getByLabel(catalog.Email,{exact:true})).toBeVisible();await expect(page.getByLabel(catalog['Six-digit code'],{exact:true})).toHaveCount(0);await view(page,info,'expired-entry-om-'+width);
 await page.goto('/install?view=android-testing&status=unavailable',{waitUntil:'load'});await expect(page.locator('main').getByRole('alert')).toContainText(catalog['Testing requests are unavailable right now. Please try again later.']);await view(page,info,'beta-retry-om-'+width);
 writeFileSync(info.outputPath('beta-outcome.json'),JSON.stringify({width,mailpitMessageId:messageId,delivered:true,forgedCodeDidNotBypass:true,locale}));
});

test('provider sign-in entry cannot become a business or see a private vehicle through a continuation',async({page},info)=>{
 const width=info.project.name.includes('mobile')?320:1440;await page.setViewportSize({width,height:width===320?800:960});const db=localAuditService(),actor=await auditIdentity(db,'transporter@loadgistic.local');const logout=await localSupportLogin(page,actor.id);
 try{await page.goto(networkLoginHref(networkProviderIntent('abel-tesfaye-transport')),{waitUntil:'load'});await expect(page).toHaveURL(url=>url.pathname==='/app/network'&&url.searchParams.get('q')==='@abel-tesfaye-transport');await expect(page.getByRole('heading',{name:'Manage partners',exact:true})).toBeVisible();await view(page,info,'provider-safe-return-'+width);const context=await page.request.get('/api/business-workspaces');expect(context.ok()).toBe(true);expect((await context.json()).selectedWorkspaceId).toBeNull();}finally{await page.goto('about:blank');await logout();}
});

test('unknown current capacity outcome requires explicit refreshed review before another save',async({page},info)=>{
 const width=info.project.name.includes('mobile')?320:1440;await page.setViewportSize({width,height:width===320?800:960});const db=localAuditService(),actor=await auditIdentity(db,'company-driver@loadgistic.local'),logout=await localSupportLogin(page,actor.id);let writes=0,releaseRefresh=()=>{};
 const locale=width===320?'om':'en',catalog=locale==='en'?{}:JSON.parse(readFileSync('src/lib/i18n/messages/'+locale+'.json','utf8')),t=(message:string)=>catalog[message]||message;if(locale!=='en')await page.context().addCookies([{name:'loadgistic_language',value:locale,url:'http://127.0.0.1:3100'}]);
 try{
  await page.goto('/app/home',{waitUntil:'load'});await page.getByRole('button',{name:t('Current capacity'),exact:true}).click();const dialog=page.getByRole('dialog',{name:t('Current capacity'),exact:true});await dialog.getByRole('button',{name:t('Edit'),exact:true}).click();
  const form=page.getByTestId('capacity-form');await expect(form).toBeVisible();await expect(dialog.getByRole('button',{name:t('Planned route'),exact:true})).toBeVisible();const before=await form.locator('input[name="expectedReportId"]').inputValue();expect(before).not.toBe('');
  await page.route('**/api/capacity',async route=>{if(route.request().method()==='POST'){writes++;await route.fulfill({status:503,json:{error:'Changes could not be saved. Please try again.'}});}else await route.continue();});
  await form.getByRole('button',{name:t('Save'),exact:true}).click();await expect(form.getByRole('alert')).toBeInViewport();await view(page,info,'capacity-unknown-'+width);
  await expect(form.getByRole('button',{name:t('Save'),exact:true})).toBeDisabled();await expect(form.getByRole('button',{name:t('Refresh'),exact:true})).toBeVisible();await expect(dialog.getByRole('button',{name:t('Planned route'),exact:true})).toHaveCount(0);expect(writes).toBe(1);
  await page.unroute('**/api/capacity');let refreshRequested=false;const held=new Promise<void>(resolve=>releaseRefresh=resolve);const refreshMatch=(url:URL)=>url.pathname==='/app/home'&&url.searchParams.has('_rsc');await page.route(refreshMatch,async route=>{refreshRequested=true;await held;await route.continue();});await form.getByRole('button',{name:t('Refresh'),exact:true}).click();await expect(dialog).toHaveCount(0);await expect.poll(()=>refreshRequested).toBe(true);await expect(page.getByRole('button',{name:t('Current capacity'),exact:true})).toBeDisabled();const refreshed=page.waitForResponse(response=>refreshMatch(new URL(response.url())));releaseRefresh();await refreshed;await expect(page.getByRole('button',{name:t('Current capacity'),exact:true})).toBeEnabled();await page.unroute(refreshMatch);await page.getByRole('button',{name:t('Current capacity'),exact:true}).click();await expect(dialog.getByRole('button',{name:t('Edit'),exact:true})).toBeVisible();await view(page,info,'capacity-rechecked-'+width);expect(writes).toBe(1);
 }finally{releaseRefresh();await page.goto('about:blank').catch(()=>{});await logout();}
});

test('planned route denial removes the old route after an interrupted save',async({page},info)=>{
 const width=info.project.name.includes('mobile')?320:1440;await page.setViewportSize({width,height:width===320?800:960});const db=localAuditService(),actor=await auditIdentity(db,'company-driver@loadgistic.local'),logout=await localSupportLogin(page,actor.id);let writes=0;
 try{
  await page.goto('/app/home',{waitUntil:'load'});await page.getByRole('button',{name:'Planned route',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Planned route',exact:true});await expect(dialog.locator('.trip-route-row:not(.trip-route-current)')).toHaveCount(1);await dialog.getByRole('button',{name:'Edit',exact:true}).click();
  await page.route('**/api/mobile/capacity/trip-plan?**',async route=>{if(route.request().method()==='POST'){writes++;await route.fulfill({status:503,json:{error:{message:'Could not load the trip plan.'}}});}else await route.fulfill({status:403,json:{error:{message:'Your account cannot update this vehicle.'}}});});
  await dialog.getByRole('button',{name:'Save planned route',exact:true}).click();await expect(dialog.getByRole('button',{name:'Save planned route',exact:true})).toBeDisabled();await dialog.getByRole('button',{name:'Refresh',exact:true}).click();await expect(dialog.locator('fieldset')).toHaveCount(0);await expect(dialog.locator('.signal-route-stops')).toHaveCount(0);await expect(dialog.getByRole('alert')).toBeVisible();await view(page,info,'planned-denied-'+width);expect(writes).toBe(1);await page.unroute('**/api/mobile/capacity/trip-plan?**');await dialog.getByRole('button',{name:'Refresh',exact:true}).click();await expect(dialog.locator('.trip-route-row:not(.trip-route-current)')).toHaveCount(1);await expect(dialog.getByRole('button',{name:'Edit',exact:true})).toBeVisible();await view(page,info,'planned-recovered-'+width);expect(writes).toBe(1);
 }finally{await page.unroute('**/api/mobile/capacity/trip-plan?**');await page.goto('about:blank');await logout();}
});
