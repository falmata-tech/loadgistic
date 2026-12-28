import {execFileSync} from 'node:child_process';
import {randomBytes,randomUUID} from 'node:crypto';
import type {Page,Route} from 'playwright-core';
import {test,expect as baseExpect} from './browser-test';
import {auditProvider,checked,createAuditUser,localAuditService} from './audit-helpers';
import {localMailpitNumericCode} from './mailpit-helper';
import {localSupportLogin} from './provider-support-helper';
import {localDatabase} from './tracking-local-database';
import {approveLocalBusinessDocuments} from './business-verification-helper';
import {partnerInviteStorageKey} from '../../src/lib/partner-invite.js';

const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const prefix='invite-audit-';
const expect=baseExpect.configure({timeout:20000});
function cleanup(issuer:string,provider:string,profile:string,workspaces:string[]){
 const ids=[issuer,provider,profile,...workspaces];
 if(!ids.every(id=>uuid.test(id)))throw Error('EXACT_INVITE_FIXTURE_REQUIRED');
 const workspaceList=workspaces.map(id=>`'${id}'`).join(',')||'null';
 const sql=`begin;
 do $cleanup$ begin
 if not exists(select from auth.users u where u.id='${issuer}' and u.email like '${prefix}%@example.test') or
    not exists(select from auth.users u where u.id='${provider}' and u.email like '${prefix}%@loadgistic.local') or
    not exists(select from public.provider_profiles p where p.id='${profile}' and p.user_id='${provider}') or
    exists(select from public.business_workspaces w where w.id in(${workspaceList}) and w.handle not like '${prefix}%') or
    exists(select from public.account_connections c where (c.requester_id in(${workspaceList}) or c.recipient_id='${profile}')
      and not(c.requester_id in(${workspaceList}) and c.recipient_id='${profile}' and c.requested_by='${issuer}')) then
   raise exception 'EXACT_INVITE_FIXTURE_REQUIRED';
 end if;
 delete from public.account_connections where requester_id in(${workspaceList}) and recipient_id='${profile}' and requested_by='${issuer}';
 delete from loadgistic_identity.partner_invites where issuer_actor_id in('${issuer}','${provider}');
 delete from public.audit_logs where actor_user_id in('${issuer}','${provider}');
 delete from public.business_workspace_selections where actor_user_id='${issuer}';
 delete from public.verification_requests where submitted_by='${issuer}' and subject_id in(${workspaceList});
 delete from public.business_workspace_audit where workspace_id in(${workspaceList});
 delete from public.business_workspace_members where workspace_id in(${workspaceList}) and user_id='${issuer}';
 delete from public.business_workspaces where id in(${workspaceList});
 end $cleanup$;
 commit;`;
 execFileSync('docker',['exec',localDatabase(),'psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',sql],{encoding:'utf8',timeout:15000,stdio:'pipe'});
}

async function getLink(page:Page,email:string){
 const field=page.getByLabel('Partner’s email',{exact:true});
 const dialog=page.getByRole('dialog').filter({has:field});
 const submit=dialog.getByRole('button',{name:'Create invite link',exact:true});
 await expect(dialog.locator('[aria-busy="true"]')).toHaveCount(0);
 await field.fill(email);
 expect(await field.evaluate((input:HTMLInputElement)=>input.validity.valid)).toBe(true);
 await expect(submit).toBeEnabled();
 await submit.scrollIntoViewIfNeeded();
 await expect.poll(()=>submit.evaluate(button=>{
  const {left,top,width,height}=button.getBoundingClientRect();
  return document.elementFromPoint(left+width/2,top+height/2)?.closest('button')===button;
 })).toBe(true);
 const isCreate=(request:{url():string;method():string})=>new URL(request.url()).pathname==='/api/partner-invites'&&request.method()==='POST';
 const [,created]=await Promise.all([
  page.waitForRequest(isCreate,{timeout:10000}),
  page.waitForResponse(response=>isCreate(response.request()),{timeout:25000}),
  submit.click()
 ]);
 expect(created.status()).toBe(201);
 const url=await page.getByLabel('Invitation link',{exact:true}).inputValue();
 expect(new URL(url).hash).toMatch(/^#invite=[A-Za-z0-9_-]{43}$/);
 return url;
}

test('partner links survive sign-in and make only the confirmed workspace connection',async({page,browser},info)=>{
 test.setTimeout(150000);
 const service=localAuditService(),suffix=randomUUID().slice(0,8);
 const {user}=checked(await createAuditUser(service,{email:`${prefix}${suffix}@example.test`,email_confirm:true}));
 const hauler=await auditProvider(service,'invite-audit');
 const recipient=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize()??undefined,extraHTTPHeaders:{'x-forwarded-for':'127.0.0.244'}});
 const receiver=await recipient.newPage();const ids:string[]=[];
 page.setDefaultTimeout(20000);receiver.setDefaultTimeout(20000);
 try{
  checked(await service.from('profiles').update({role:'SHIPPER',active:true,full_name:'Invite test shipper',first_name:'Invite test shipper'}).eq('id',user.id));
  checked(await service.rpc('accept_content_policy',{actor_user_id:user.id,policy_version:'2026-10-09'}));
  async function createWorkspace(name:string,handle:string){
   const saved=checked(await service.rpc('business_workspace_create',{actor_user_id:user.id,command:{name,handle,kind:'BROKER'}}));
   ids.push(saved.id);
   await approveLocalBusinessDocuments(service,user.id,saved.id);
   return saved.id as string;
  }
  const workspace=await createWorkspace('Invite test shipper',`${prefix}${suffix}`);
  const second=await createWorkspace('Second invite workspace',`${prefix}${suffix}-second`);
  checked(await service.rpc('business_workspace_select',{actor_user_id:user.id,target_workspace_id:workspace}));

  await localSupportLogin(page,user.id);
  await page.goto(`/?view=private&partners=connections&workspace=${workspace}`,{waitUntil:'domcontentloaded'});
  await expect(page).toHaveURL(url=>url.pathname==='/app/network'&&url.searchParams.get('workspace')===workspace);
  const inviteAction=page.getByRole('button',{name:'Invite a transporter',exact:true});
  await inviteAction.click();
  const invitation=page.getByRole('dialog',{name:'Invite a transporter',exact:true});
  await expect(invitation.getByLabel('Partner’s email',{exact:true})).toBeVisible();
  await expect(invitation.getByRole('button',{name:'Create invite link',exact:true})).toBeEnabled();
  await page.screenshot({path:info.outputPath('eligible-partner-invite.png')});
  await page.keyboard.press('Escape');
  await expect(invitation).toHaveCount(0);
  await expect(inviteAction).toBeFocused();
  await inviteAction.click();
  const take=await getLink(page,hauler.email);
  await receiver.goto(take,{waitUntil:'domcontentloaded'});
  await expect(receiver.getByText('A business invited you to connect.')).toBeVisible();
  await expect(receiver).toHaveURL(url=>!url.hash&&!url.search);
  expect(await receiver.evaluate(key=>Boolean(sessionStorage.getItem(key)),partnerInviteStorageKey)).toBe(true);
  expect(checked(await service.from('account_connections').select('id').eq('requester_id',workspace))).toHaveLength(0);

  await receiver.getByRole('link',{name:'Sign in',exact:true}).last().click();
  await receiver.getByRole('textbox',{name:'Email',exact:true}).fill(hauler.email);
  const since=Date.now();
  await receiver.getByRole('button',{name:'Email me a code',exact:true}).click({noWaitAfter:true});
  await expect(receiver.getByTestId('email-code-form')).toBeVisible({timeout:45000});
  const code=await localMailpitNumericCode(hauler.email,since,['Your Loadgistic signup code','Your Loadgistic sign-in code']);
  await receiver.getByLabel('Six-digit code',{exact:true}).fill(code);
  await receiver.getByRole('button',{name:'Continue',exact:true}).click({noWaitAfter:true});
  await expect(receiver).toHaveURL(/\/partner-invite$/,{timeout:45000});
  expect(await receiver.evaluate(key=>Boolean(sessionStorage.getItem(key)),partnerInviteStorageKey)).toBe(true);
  await receiver.getByRole('button',{name:'Review invitation',exact:true}).click();
  await expect(receiver.getByText('Invitation from Invite test shipper',{exact:true})).toBeVisible();
  await receiver.getByRole('button',{name:'Accept connection',exact:true}).click();
  await expect(receiver.getByRole('status').filter({hasText:'Connected'})).toBeVisible();
  expect(checked(await service.from('account_connections').select('status').eq('requester_id',workspace)).map((row:{status:string})=>row.status)).toEqual(['ACCEPTED']);

  await receiver.getByTestId('auth-access-shell').getByRole('link',{name:'Manage partners',exact:true}).click();
  await receiver.getByRole('button',{name:'Invite a logistics team',exact:true}).click();
  const ask=await getLink(receiver,user.email);
  await page.goto(ask,{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('button',{name:'Review invitation',exact:true})).toBeDisabled({timeout:20000});
  const pickWorkspace=page.getByRole('combobox',{name:'Business workspace',exact:true});
  await pickWorkspace.selectOption({label:'Second invite workspace'});
  await expect(pickWorkspace).toHaveValue(second);
  await page.getByRole('button',{name:'Review invitation',exact:true}).click();
  await expect(page.getByRole('button',{name:'Send connection request',exact:true})).toBeVisible();
  await page.route(/\/api\/partner-invites\?workspaceId=/,(route:Route)=>route.abort('timedout'),{times:1});
  await page.getByRole('button',{name:'Send connection request',exact:true}).click();
  await expect(page.locator('main').getByRole('alert')).toHaveText('Could not save the invitation. Try again.');
  await expect(pickWorkspace).toHaveValue(second);
  expect(checked(await service.from('account_connections').select('id').eq('requester_id',second))).toHaveLength(0);
  await page.getByRole('button',{name:'Send connection request',exact:true}).click();
  await expect(page.getByRole('status').filter({hasText:'Request sent'})).toBeVisible();
  const rows=checked(await service.from('account_connections').select('id,status').eq('requester_id',second));
  expect(rows.map((row:{status:string})=>row.status)).toEqual(['PENDING']);
  expect(checked(await service.from('account_capacity_grants').select('id').eq('connection_id',rows[0].id))).toHaveLength(0);
  expect(checked(await service.rpc('business_workspace_context',{actor_user_id:user.id})).selectedWorkspaceId).toBe(workspace);

  const network=await page.context().newPage();
  try{
   await expect(page.getByRole('status').filter({hasText:'Request sent'})).toContainText('Second invite workspace');
   if(process.env.LOADGISTIC_E2E_PARTNER_CAPTURE==='1')await page.screenshot({path:info.outputPath('invite-workspace-confirmed.png')});
   const href=await page.getByRole('link',{name:'Switch workspace',exact:true}).getAttribute('href');
   const scopedNetwork=new URL(href!,page.url()).searchParams.get('continue');
   expect(scopedNetwork).toBe(`/?view=private&partners=connections&workspace=${second}`);
   // A cached Manage partners link can still arrive after a different tab has switched the account.
   await network.goto(scopedNetwork!,{waitUntil:'domcontentloaded'});
   await expect(network.getByText('This selection is no longer available in this workspace.',{exact:true})).toBeVisible();
   const recovery=network.locator('main').getByRole('link',{name:'Switch workspace',exact:true});
   await expect(recovery).toHaveAttribute('href',href!);
   await recovery.click();
   await expect(network.getByRole('heading',{name:'Your workspaces',exact:true})).toBeVisible({timeout:15000});
   const target=network.getByRole('article').filter({hasText:'Second invite workspace'});
   const open=target.getByRole('button',{name:'Open Second invite workspace',exact:true});
   await expect(open).toBeEnabled();
   const switching=network.waitForResponse(response=>new URL(response.url()).pathname==='/api/business-workspaces'&&response.request().method()==='POST');
   await open.click();
   expect((await switching).status()).toBe(200);
   await expect(network).toHaveURL(url=>url.pathname==='/app/network'&&url.searchParams.get('workspace')===second,{timeout:25000});
   await expect(network.getByText('This selection is no longer available in this workspace.',{exact:true})).toHaveCount(0);
   expect(checked(await service.rpc('business_workspace_context',{actor_user_id:user.id})).selectedWorkspaceId).toBe(second);
  }finally{await network.close();}

  await receiver.goto('/app/network',{waitUntil:'domcontentloaded',timeout:30_000});
  const requestCard=receiver.getByRole('article').filter({hasText:'Second invite workspace'});
  await expect(requestCard.getByRole('button',{name:'Accept',exact:true})).toBeVisible({timeout:20_000});
  const decline=receiver.waitForResponse(response=>new URL(response.url()).pathname==='/api/account-connections'&&response.request().method()==='PATCH');
  await requestCard.getByRole('button',{name:'Decline',exact:true}).click();
  expect((await decline).status()).toBe(200);
  await expect(requestCard.getByRole('button',{name:'Accept',exact:true})).toHaveCount(0);
  expect(checked(await service.from('account_connections').select('status').eq('id',rows[0].id).single()).status).toBe('DECLINED');

  // Reopening this link from the active invite page changes only its fragment.
  await page.goto(ask,{waitUntil:'domcontentloaded'});
  const unavailable=page.locator('main').getByRole('alert').filter({hasText:'already been used'});
  const retryPreview=page.getByRole('button',{name:'Retry',exact:true});
  await expect(unavailable.or(retryPreview)).toBeVisible({timeout:25000});
  if(await retryPreview.isVisible())await retryPreview.click();
  await expect(unavailable).toBeVisible({timeout:20000});
  await expect(page).toHaveURL(url=>!url.hash);
 }finally{
  await recipient.close();
  cleanup(user.id,hauler.id,hauler.provider_profile_id,ids);
  checked(await service.auth.admin.deleteUser(hauler.id));
  checked(await service.auth.admin.deleteUser(user.id));
 }
});

test('a new logistics team can resume an invitation after email verification and workspace setup',async({page,browser},info)=>{
 test.setTimeout(120000);
 const service=localAuditService(),handle=`${prefix}${randomUUID().slice(0,8)}`,email=`${handle}@example.test`;
 const hauler=await auditProvider(service,'invite-audit');
 const recipient=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize()??undefined,extraHTTPHeaders:{'x-forwarded-for':'127.0.0.245'}});
 const guest=await recipient.newPage();guest.setDefaultTimeout(20000);
 function fixture(){
  if(!/^invite-audit-[0-9a-f]{8}@example\.test$/.test(email))throw Error('EXACT_INVITE_FIXTURE_REQUIRED');
  return JSON.parse(execFileSync('docker',['exec',localDatabase(),'psql','-X','-A','-t','-q','-U','postgres','-d','postgres','-c',
   `select json_build_object('actor',(select id from auth.users where email='${email}'),'workspace',(select id from public.business_workspaces where handle='${handle}'))`
  ],{encoding:'utf8',timeout:15000})) as {actor:string|null;workspace:string|null};
 }
 try{
  await localSupportLogin(page,hauler.id);
  const policy=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/account/policy'&&response.request().method()==='GET',{timeout:30000});
  await page.goto('/app/network',{waitUntil:'domcontentloaded'});
  expect(await (await policy).json()).toMatchObject({accepted:true});
  await page.getByRole('button',{name:'Invite a logistics team',exact:true}).click();
  await guest.route(/\/api\/partner-invites$/,(route:Route)=>route.abort('timedout'),{times:1});
  await guest.goto(await getLink(page,email),{waitUntil:'domcontentloaded'});
  await expect(guest.locator('main').getByRole('alert')).toHaveText('Could not load invitations. Try again.');
  await expect(guest).toHaveURL(url=>!url.hash&&!url.search);
  if(process.env.LOADGISTIC_E2E_PARTNER_CAPTURE==='1')await guest.screenshot({path:info.outputPath('invite-preview-retry.png')});
  await guest.getByRole('button',{name:'Retry',exact:true}).click();
  await guest.getByRole('link',{name:'Sign up',exact:true}).last().click();
  await expect(guest.getByRole('radio',{name:'Plan freight with your transporters',exact:true})).toBeChecked();
  await guest.getByRole('textbox',{name:'Email',exact:true}).fill(email);
  const since=Date.now();
  await guest.getByRole('button',{name:'Email me a code',exact:true}).click();
  const codeField=guest.getByLabel('Six-digit code',{exact:true});
  await expect(codeField).toBeVisible({timeout:20000});
  await codeField.fill(await localMailpitNumericCode(email,since,['Your Loadgistic signup code','Your Loadgistic sign-in code']));
  await guest.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(guest).toHaveURL(/\/workspaces\?start=business$/,{timeout:30000});
  await guest.getByRole('checkbox',{name:'I agree to the Terms and content rules.',exact:true}).check();
  await guest.getByRole('button',{name:'Accept and continue',exact:true}).click();
  await guest.getByLabel('Business name',{exact:true}).fill('Invitation signup logistics');
  await guest.getByLabel('Business username',{exact:true}).fill(handle);
  await expect(guest.getByRole('heading',{name:'Create a logistics workspace',exact:true})).toBeVisible();
  const creation=guest.waitForResponse(response=>new URL(response.url()).pathname==='/api/business-workspaces'
    &&response.request().method()==='POST'&&response.request().postDataJSON()?.action==='CREATE');
  await guest.getByRole('button',{name:'Create workspace',exact:true}).click();
  const created=await creation;expect(created.status()).toBe(201);
  expect(created.request().postDataJSON()?.kind).toBe('LOGISTICS_PROVIDER');
  const saved=await created.json();expect(saved.id).toMatch(uuid);
  // This positive connection journey resumes only after the business owner’s
  // three current documents have been reviewed through the ordinary commands.
  const registered=fixture();expect(registered.actor).toMatch(uuid);expect(registered.workspace).toMatch(uuid);
  expect(registered.workspace).toBe(saved.id);
  checked(await service.from('profiles').update({first_name:'Invitation test owner'}).eq('id',registered.actor!));
  await approveLocalBusinessDocuments(service,registered.actor!,registered.workspace!);
  await guest.getByRole('link',{name:'Resume partner invitation',exact:true}).click();
  await guest.getByRole('button',{name:'Review invitation',exact:true}).click();
  await guest.getByRole('button',{name:'Send connection request',exact:true}).click();
  await expect(guest.getByRole('status').filter({hasText:'Request sent'})).toBeVisible();
  const {workspace}=fixture();
  expect(workspace).toMatch(uuid);
  await expect(guest.getByTestId('auth-access-shell').getByRole('link',{name:'Manage partners',exact:true})).toHaveAttribute('href',`/?view=private&partners=connections&workspace=${workspace}`);
  expect(checked(await service.from('account_connections').select('status').eq('requester_id',workspace!).eq('recipient_id',hauler.provider_profile_id))).toEqual([{status:'PENDING'}]);
 }finally{
  await recipient.close();
  const {actor,workspace}=fixture();
  if(actor){
   cleanup(actor,hauler.id,hauler.provider_profile_id,workspace?[workspace]:[]);
   checked(await service.auth.admin.deleteUser(actor));
  }else checked(await service.from('audit_logs').delete().eq('actor_user_id',hauler.id));
  checked(await service.auth.admin.deleteUser(hauler.id));
 }
});

test('Expo opens a transporter invitation and preserves it while starting business signup',async({page},info)=>{
 test.skip(process.env.LOADGISTIC_E2E_PARTNER_EXPO!=='1','A local Expo preview with the Loadgistic API proxy is required.');
 test.setTimeout(150000);
 const service=localAuditService(),suffix=randomUUID().slice(0,8),email=`${prefix}${suffix}@example.test`;
 const {user}=checked(await createAuditUser(service,{email,email_confirm:true}));
 const hauler=await auditProvider(service,'invite-audit'),workspaces:string[]=[];
 page.setDefaultTimeout(20000);
 await page.setViewportSize({width:320,height:740});
 try{
  checked(await service.from('profiles').update({role:'SHIPPER',active:true,full_name:'Invite app shipper',first_name:'Invite app shipper'}).eq('id',user.id));
  checked(await service.rpc('accept_content_policy',{actor_user_id:user.id,policy_version:'2026-10-09'}));
  for(const [index,name] of ['Current invite workspace','Other invite workspace'].entries()){
   const saved=checked(await service.rpc('business_workspace_create',{actor_user_id:user.id,command:{name,handle:`${prefix}${suffix}-${index}`,kind:'BROKER'}}));
   workspaces.push(saved.id);
   await approveLocalBusinessDocuments(service,user.id,saved.id);
  }
  const [current,other]=workspaces;
  checked(await service.rpc('business_workspace_select',{actor_user_id:user.id,target_workspace_id:current}));
  await localSupportLogin(page,hauler.id);
  await page.goto('/app/network',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Invite a logistics team',exact:true}).click();
  const url=new URL(await getLink(page,email));
  const expoUrl='http://localhost:8084'+url.pathname;
  await page.route(/\/api\/partner-invites$/,(route:Route)=>route.abort('timedout'),{times:1});
  await page.goto(expoUrl+url.hash,{waitUntil:'domcontentloaded'});
  await expect(page.getByText('Could not load invitations. Try again.',{exact:true})).toBeVisible({timeout:30000});
  await expect(page).toHaveURL(value=>!value.hash);
  await page.getByRole('button',{name:'Retry',exact:true}).click();
  await expect(page.getByText('A transporter invited you to connect.')).toBeVisible({timeout:30000});
  await expect(page).toHaveURL(value=>!value.hash);
  const unknownToken=Buffer.from(randomBytes(32)).toString('base64url');
  await page.goto(`${expoUrl}#invite=${unknownToken}`,{waitUntil:'domcontentloaded'});
  await expect(page.getByText('This invitation has expired, been revoked, or already been used.',{exact:true})).toBeVisible({timeout:20000});
  await expect(page.getByRole('button',{name:'Retry',exact:true})).toHaveCount(0);
  await page.goto(expoUrl+url.hash,{waitUntil:'domcontentloaded'});
  await expect(page.getByText('A transporter invited you to connect.')).toBeVisible({timeout:20000});
  await page.getByRole('link',{name:'Sign up',exact:true}).click();
  await expect(page.getByRole('radio',{name:'Plan freight with your transporters',exact:true})).toBeChecked();
  expect(await page.evaluate(key=>Boolean(sessionStorage.getItem(key)),partnerInviteStorageKey)).toBe(true);
  expect(checked(await service.from('account_connections').select('id').eq('recipient_id',hauler.provider_profile_id))).toHaveLength(0);

  await page.goto(expoUrl,{waitUntil:'domcontentloaded'});
  await page.getByRole('link',{name:'Sign in',exact:true}).click();
  await page.getByLabel('Email',{exact:true}).fill(email);
  const since=Date.now();
  await page.getByRole('button',{name:'Send code',exact:true}).click();
  await page.getByLabel('Sign-in code',{exact:true}).fill(await localMailpitNumericCode(email,since,['Your Loadgistic sign-in code','Your Loadgistic signup code']));
  await page.getByRole('button',{name:'Sign in',exact:true}).last().click();
  await expect(page).toHaveURL(expoUrl,{timeout:30000});
  await page.getByRole('button',{name:'Other invite workspace',exact:true}).click();
  await page.getByRole('button',{name:'Review invitation',exact:true}).click();
  await page.getByRole('button',{name:'Send connection request',exact:true}).click();
  await expect(page.getByText('Request sent',{exact:true})).toBeVisible();
  expect(checked(await service.rpc('business_workspace_context',{actor_user_id:user.id})).selectedWorkspaceId).toBe(current);
  await page.screenshot({path:info.outputPath('expo-invite-workspace-confirmed.png')});
  await page.getByRole('link',{name:'Switch workspace',exact:true}).click();
  await page.getByRole('button',{name:/Other invite workspace/}).click();
  await expect(page).toHaveURL(url=>url.searchParams.get('workspace')===other&&url.searchParams.get('partners')==='connections',{timeout:20000});
  await expect(page.getByText('This selection is no longer available in this workspace.',{exact:true})).toHaveCount(0);
  expect(checked(await service.rpc('business_workspace_context',{actor_user_id:user.id})).selectedWorkspaceId).toBe(other);
  expect(checked(await service.from('account_connections').select('status').eq('requester_id',other).eq('recipient_id',hauler.provider_profile_id))).toEqual([{status:'PENDING'}]);
 }finally{
  cleanup(user.id,hauler.id,hauler.provider_profile_id,workspaces);
  checked(await service.auth.admin.deleteUser(user.id));
  checked(await service.auth.admin.deleteUser(hauler.id));
 }
});
