import type {Page} from 'playwright-core';
import {test,expect} from './browser-test';
import nextEnv from '@next/env';
import {createClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {auditIdentity,checked} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {privateContactDigest,guestSupportAccessCode} from '../../src/lib/security.js';
import {storePrivateUpload,removePrivateUpload} from '../../src/lib/private-storage.js';

function localService(){
  nextEnv.loadEnvConfig(process.cwd(),true,{info(){},error(){}});
  const endpoint=process.env.NEXT_PUBLIC_SUPABASE_URL||'';const url=new URL(endpoint);
  if(!['127.0.0.1','localhost'].includes(url.hostname)||url.port!=='55321')throw new Error('LOCAL_LOADGISTIC_REQUIRED');
  return createClient(endpoint,process.env.SUPABASE_SERVICE_ROLE_KEY||'',{auth:{persistSession:false,autoRefreshToken:false}});
}
const sessions:(()=>Promise<unknown>)[]=[];
test.afterEach(async()=>{for(const close of sessions.splice(0))await close();});
async function loginAs(page:Page,userId:string){
 sessions.push(await localSupportLogin(page,userId));
}
async function followHistory(page:Page,label:'Older messages'|'Latest messages'){
 const link=page.getByRole('navigation',{name:'Message history'}).getByRole('link',{name:label,exact:true});
 const href=await link.getAttribute('href');
 expect(href).toBeTruthy();
 const destination=new URL(href!,page.url());
 expect(destination.searchParams.has('before')).toBe(label==='Older messages');
 expect(destination.href).not.toBe(page.url());
 await link.click();
 await expect(page).toHaveURL(destination.href,{timeout:30000});
}
async function capture(page:Page,info:any,label:string){
  // Streaming can leave matching message nodes hidden behind a route fallback.
  await expect(page.locator('.support-thread')).toBeVisible({timeout:30000});
  await expect(page.getByRole('navigation',{name:'Message history'}).getByRole('link',{name:'Latest messages',exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath(label+'.png'),fullPage:true,scale:'css'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
// An active account may still be completing signup. Select the intended
// managed fixture without changing its handle or skipping onboarding.
async function completedIdentity(service:ReturnType<typeof localService>,alias:string){
 const identity=await auditIdentity(service,alias+'@loadgistic.local');
 expect(checked(await service.rpc('user_username_state',{actor_user_id:identity.id})).username_chosen).toBe(true);
 return identity.id;
}
async function supportAgent(service:ReturnType<typeof localService>){
 const id=await completedIdentity(service,'support');
 expect(checked(await service.from('support_agent_profiles').select('active,can_manage_support').eq('user_id',id).single()))
  .toMatchObject({active:true,can_manage_support:true});
 return id;
}
const timestamp=(i:number)=>new Date(Date.UTC(2026,0,1,0,0,i)).toISOString();

test('invalid archive recovery does not expose a conversation or offer public chat',async({page}:{page:Page})=>{
 await page.goto('/help',{waitUntil:'domcontentloaded'});
 const signIn=page.getByRole('main').getByRole('link',{name:'Sign in',exact:true});
 await expect(signIn).toBeVisible();
 await expect(signIn).toHaveAttribute('href','/login?from=support');
 await expect(page.getByLabel('Recovery code')).toHaveCount(0);
 expect((await page.request.post('/api/guest-support/access',{form:{email:'former@example.test',code:'invalid'}})).status()).toBe(410);
});

test('a business customer can read personal support history without claiming a personal username',async({page}:{page:Page})=>{
  test.setTimeout(60000);
  const service=localService(),conversation=randomUUID();
  // Business members can use their account for Support before creating a
  // workspace. Unlike createAuditUser, direct local signup leaves the
  // optional personal username unclaimed.
  const customer=checked(await service.auth.admin.createUser({
    email:`support-history-${conversation}@example.test`,email_confirm:true,
  })).user.id;
  let close:Awaited<ReturnType<typeof localSupportLogin>>|undefined;
  try {
    checked(await service.from('profiles').update({role:'SHIPPER',active:true}).eq('id',customer));
    checked(await service.rpc('accept_content_policy',{actor_user_id:customer,policy_version:'2026-10-09'}));
    checked(await service.from('support_conversations').insert({
      id:conversation,customer_user_id:customer,personal_request:true,category:'ACCOUNT',status:'CLOSED',
    }));
    checked(await service.from('support_messages').insert({
      conversation_id:conversation,sender_user_id:customer,body:'Help choosing my business name',
    }));
    close=await localSupportLogin(page,customer);
    await page.goto(`/app/support?conversation=${conversation}`);
    await expect(page.locator('.support-message')).toHaveText(/Help choosing my business name/,{timeout:30000});
    expect(checked(await service.rpc('user_username_state',{actor_user_id:customer})).username_chosen).toBe(false);
  } finally {
    await close?.();
    checked(await service.from('support_conversations').delete().eq('id',conversation).eq('customer_user_id',customer));
    checked(await service.from('audit_logs').delete().eq('actor_user_id',customer));
    checked(await service.auth.admin.deleteUser(customer));
  }
});

test('member and assigned staff can page every retained message without shifting history',async({page}:{page:any},info:any)=>{
  test.setTimeout(120000);const service=localService();const member=await completedIdentity(service,'driver');
  const agent=await supportAgent(service);const id=randomUUID();
  expect((await service.from('support_conversations').insert({id,customer_user_id:member,assigned_agent_user_id:agent,category:'ACCOUNT',status:'CLOSED'})).error).toBeNull();
  try{
    expect((await service.from('support_messages').insert(Array.from({length:121},(_,i)=>({id:randomUUID(),conversation_id:id,sender_user_id:member,body:`History message ${i+1}`,created_at:timestamp(i)})))).error).toBeNull();
    await loginAs(page,member);await page.goto(`/app/support?conversation=${id}`);
    const messages=page.locator('.support-message');await expect(messages).toHaveCount(50);
    await expect(messages.first()).toContainText('History message 72');
    await expect(page.getByRole('navigation',{name:'Message history'})).toContainText('Latest messages (50)');
    await followHistory(page,'Older messages');
    await expect(messages.first()).toContainText('History message 22');await expect(messages).toHaveCount(50);
    const historyUrl=page.url();
    expect((await service.from('support_messages').insert({conversation_id:id,sender_user_id:member,body:'New historical import'})).error).toBeNull();
    await page.reload();await expect(messages.first()).toContainText('History message 22');await expect(page).toHaveURL(historyUrl);
    await capture(page,info,'member-history');
    await followHistory(page,'Older messages');await expect(messages).toHaveCount(21);
    await expect(page.getByText('Beginning of conversation')).toBeVisible();await expect(messages.first()).toContainText('History message 1');
    await followHistory(page,'Latest messages');await expect(messages.last()).toContainText('New historical import');
    await loginAs(page,agent);await page.goto(`/support/${id}`);
    await followHistory(page,'Older messages');await expect(messages.first()).toContainText('History message 23');await expect(messages).toHaveCount(50);
    await capture(page,info,'staff-history');
    const staffHistory=page.url();
    expect((await service.from('support_conversations').update({assigned_agent_user_id:null}).eq('id',id)).error).toBeNull();
    // The streaming shell may already have sent 200 before notFound resolves.
    await page.goto(staffHistory);await expect(page.getByRole('heading',{name:'Page not found',exact:true})).toBeVisible();await expect(messages).toHaveCount(0);
    await loginAs(page,await completedIdentity(service,'admin'));await page.goto(staffHistory);
    await expect(messages).toHaveCount(50);await expect(messages.first()).toContainText('History message 23');
    await loginAs(page,await completedIdentity(service,'transporter'));await page.goto(`/app/support?conversation=${id}`);
    await expect(page.getByRole('heading',{name:'Page not found',exact:true})).toBeVisible();await expect(messages).toHaveCount(0);
  }finally{expect((await service.from('support_conversations').delete().eq('id',id)).error).toBeNull();}
});

test('retired guest recovery denies historical reads and staff attachments require assignment',async({page,browser}:{page:any;browser:any},info:any)=>{
  test.setTimeout(180000);const service=localService();const agent=await supportAgent(service);
  const email=`history-${randomUUID()}@example.test`;let id:string|undefined;let stored:any;let staff:any;
  try{
    id=randomUUID();
    expect((await service.from('guest_support_conversations').insert({id,email,email_digest:privateContactDigest(email),phone:'+251911000000',status:'OPEN',assigned_agent_user_id:agent})).error).toBeNull();
    expect((await service.from('guest_support_messages').insert({conversation_id:id,sender_kind:'GUEST',body:'Synthetic history test opening',created_at:timestamp(0)})).error).toBeNull();
    const rows=Array.from({length:120},(_,i)=>({id:randomUUID(),conversation_id:id,sender_kind:'GUEST',body:`Guest history ${i+1}`,created_at:timestamp(i+1)}));
    expect((await service.from('guest_support_messages').insert(rows)).error).toBeNull();
    expect((await service.from('guest_support_conversations').update({assigned_agent_user_id:agent,status:'OPEN'}).eq('id',id)).error).toBeNull();
    const bytes=readFileSync(path.resolve('public/brand/loadgistic-icon.png'));
    stored=await storePrivateUpload(new File([bytes],'history.png',{type:'image/png'}),'guest-support');
    const attachmentId=randomUUID();
    expect((await service.from('guest_support_attachments').insert({id:attachmentId,conversation_id:id,message_id:rows[29].id,file_path:stored.path,original_name:'history.png',mime_type:'image/png',size_bytes:bytes.length})).error).toBeNull();
    await page.goto('/help',{waitUntil:'domcontentloaded'});
    await expect(page.getByLabel('Recovery code')).toHaveCount(0);
    expect((await page.request.post('/api/guest-support/access',{form:{email,code:guestSupportAccessCode(id)}})).status()).toBe(410);
    expect((await page.request.get('/help/'+id)).status()).toBe(404);
    const attachmentUrl=`/api/guest-support/${id}/attachments/${attachmentId}`;
    expect((await page.request.get(attachmentUrl)).status()).toBe(404);
    expect((await page.request.post(`/api/guest-support/${id}/messages`,{form:{body:'Cannot reply'}})).status()).toBe(410);
    staff=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize(),extraHTTPHeaders:{'x-forwarded-for':'127.0.0.245'}});const staffPage=await staff.newPage();
    await loginAs(staffPage,agent);await staffPage.goto(`/support/assisted/${id}`);
    await expect(staffPage.getByRole('heading',{name:'Page not found',exact:true})).toBeVisible();
    await expect(staffPage.locator('.guest-support-thread,.support-message')).toHaveCount(0);
    // The retired staff page does not revoke an assigned agent's existing
    // private-file authorization; losing the assignment still must revoke it.
    expect((await staffPage.request.get(attachmentUrl)).ok()).toBe(true);
    expect((await service.from('guest_support_conversations').update({assigned_agent_user_id:null,status:'WAITING'}).eq('id',id)).error).toBeNull();
    expect((await staffPage.request.get(attachmentUrl)).ok()).toBe(false);
    expect((await page.request.get(attachmentUrl)).ok()).toBe(false);
    await staffPage.goto(`/support/assisted/${id}`);await expect(staffPage.getByRole('heading',{name:'Page not found',exact:true})).toBeVisible();
    await expect(staffPage.locator('.guest-support-thread,.support-message')).toHaveCount(0);
    await page.context().clearCookies();expect((await page.request.get(attachmentUrl)).ok()).toBe(false);
  }finally{
    if(staff)await staff.close();if(stored)await removePrivateUpload(stored.path);
    if(id){expect((await service.from('access_email_deliveries').delete().eq('entity_id',id)).error).toBeNull();expect((await service.from('guest_support_conversations').delete().eq('id',id)).error).toBeNull();}
  }
});
