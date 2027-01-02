import {test,expect as baseExpect} from './browser-test';
const expect=baseExpect.configure({timeout:30000});
import type {Page,Browser} from 'playwright-core';
import {randomUUID} from 'node:crypto';
import {auditIdentity,createAuditUser,localAuditService,checked} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';

async function withSupportPair(page:Page,browser:Browser,run:(pair:{
  service:ReturnType<typeof localAuditService>,id:string,staffPage:Page,loginMember:()=>Promise<void>
})=>Promise<void>){
 const service=localAuditService();
 const admin=await auditIdentity(service,'admin@loadgistic.local');
 const staff=await browser.newContext({baseURL:process.env.PLAYWRIGHT_BASE_URL||'http://127.0.0.1:3100',viewport:page.viewportSize()!}),staffPage=await staff.newPage();staffPage.setDefaultTimeout(20_000);
 const signouts:(()=>Promise<unknown>)[]=[];
 let id='';
 try{
  id=checked(await createAuditUser(service,{email:`provider-support-${randomUUID()}@example.test`,email_confirm:true})).user.id;
  signouts.push(await localSupportLogin(staffPage,admin.id));
  await run({service,id,staffPage,loginMember:async()=>{signouts.push(await localSupportLogin(page,id));}});
 }finally{
  for(const signout of signouts)await signout();
  await staff.close();
  if(id){
   checked(await service.from('support_conversations').delete().eq('customer_user_id',id));
   checked(await service.from('audit_logs').delete().eq('actor_user_id',id));
   checked(await service.auth.admin.deleteUser(id));
  }
 }
}

test('transport companies, owner-operators and company drivers retain dashboard conversations',async({page,browser},info)=>{
 test.setTimeout(180000);page.setDefaultTimeout(20_000);
 await withSupportPair(page,browser,async({service,id,staffPage,loginMember})=>{
  let chat='';
  const organization=checked(await service.from('organizations').insert({name:'Support fixture fleet',handle:`support-org-${id}`,type:'TRANSPORT_COMPANY',public_visibility:'PRIVATE'}).select('id').single()).id;
  try{
   checked(await service.from('company_pages').insert({organization_id:organization,published:false}));
   for(const kind of ['SELF_MANAGED','COMPANY','TRANSPORTER']){
    const role=kind==='TRANSPORTER'?'TRANSPORTER':'DRIVER';
    checked(await service.from('drivers').delete().eq('organization_id',organization).eq('user_id',id));
    checked(await service.from('organization_members').delete().eq('user_id',id));
    checked(await service.from('provider_profiles').delete().eq('user_id',id));
    if(kind==='SELF_MANAGED'){const provider=checked(await service.from('provider_profiles').insert({user_id:id,business_name:'Owner-driver support fixture',handle:`support-driver-${id}`,public_visibility:'PRIVATE'}).select('id').single());checked(await service.from('company_pages').insert({provider_profile_id:provider.id,published:false}));}
    else checked(await service.from('organization_members').insert({user_id:id,organization_id:organization,membership_role:kind==='COMPANY'?'DRIVER':'OWNER'}));
    if(kind==='COMPANY')checked(await service.from('drivers').insert({organization_id:organization,user_id:id,name:'Provider support review'}));
    checked(await service.from('profiles').update({role,active:true,full_name:'Provider support review'}).eq('id',id));
    await loginMember();await page.goto('/app/home/vehicles',{waitUntil:'domcontentloaded'});
    // A company Driver has Home and Support, but no fleet-management tab.
    await expect(page).toHaveURL(kind==='COMPANY'?/\/app\/home$/:/\/app\/home\/vehicles$/);
     // Fleet management is the Home workspace for a non-driving owner; it does
     // not need a duplicate global destination. Employed drivers cannot enter it.
     await expect(page.getByRole('navigation',{name:'Manage vehicles',exact:true})).toHaveCount(kind==='COMPANY'?0:1);
     if(kind==='COMPANY')await expect(page.getByRole('navigation',{name:'Site navigation'}).getByRole('link',{name:'Manage vehicles',exact:true})).toHaveCount(0);
    await expect(page.locator('.app-main .surface-skeleton')).toHaveCount(0);
    if((page.viewportSize()?.width||0)<980){const nav=page.getByRole('navigation',{name:'Mobile navigation',exact:true});await nav.getByRole('button',{name:'More',exact:true}).click();await page.getByRole('dialog',{name:'More navigation'}).getByRole('link',{name:'Support',exact:true}).click();}
    else await page.getByRole('navigation',{name:'Site navigation',exact:true}).getByRole('link',{name:'Support',exact:true}).click();
    await expect(page).toHaveURL(/\/app\/support/);
    await page.goto('/app/more',{waitUntil:'domcontentloaded'});await expect(page.getByRole('heading',{name:'Account',exact:true})).toBeVisible();await page.goto('/app/support',{waitUntil:'domcontentloaded'});
    await page.getByRole('link',{name:'New chat',exact:true}).click();
    await page.getByLabel('What do you need?').fill(`Help with ${role} capacity`);await page.getByRole('button',{name:'Send to support'}).click();
    await expect(page.getByText(`Help with ${role} capacity`,{exact:true})).toBeVisible();await expect(page.getByRole('combobox',{name:'Language'})).toBeEnabled();chat=new URL(page.url()).searchParams.get('conversation')!;expect(chat).toBeTruthy();
    await page.getByLabel('Message',{exact:true}).fill('My dashboard question');await expect(page.getByLabel('Message',{exact:true})).toHaveValue('My dashboard question');const sent=page.waitForResponse(r=>r.url().endsWith(`/api/support/conversations/${chat}/messages`)&&r.request().method()==='POST');await page.getByRole('button',{name:'Send',exact:true}).click();expect((await sent).status()).toBe(200);await expect(page.getByText('My dashboard question',{exact:true})).toBeVisible();
    await staffPage.goto(`/support/${chat}`);await staffPage.getByLabel('Message',{exact:true}).fill('We can help you update your capacity.');await staffPage.getByRole('button',{name:'Send',exact:true}).click();
    await expect(page.getByText('We can help you update your capacity.',{exact:true})).toBeVisible({timeout:20000});
    await page.screenshot({path:info.outputPath(`${kind.toLowerCase()}-support.png`),fullPage:true});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.getByRole('button',{name:'End chat',exact:true}).click();await expect(page.getByRole('link',{name:'New chat',exact:true})).toBeVisible();expect(checked(await service.from('support_conversations').select('status').eq('id',chat).single()).status).toBe('CLOSED');
   }
  }finally{
   checked(await service.from('drivers').delete().eq('organization_id',organization).eq('user_id',id));
   checked(await service.from('organization_members').delete().eq('organization_id',organization).eq('user_id',id));
   checked(await service.from('organizations').delete().eq('id',organization));
  }
 });
});

for(const role of ['SHIPPER','RECEIVER'] as const){
 test(`personal support for a returning ${role.toLowerCase()} account with an existing username`,async({page,browser})=>{
  test.setTimeout(90000);
  await withSupportPair(page,browser,async({service,id,staffPage,loginMember})=>{
   checked(await service.from('profiles').update({role,active:true}).eq('id',id));
   await loginMember();
   await page.goto('/app/support?new=1');
   const consent=page.getByRole('dialog',{name:'Before you share'});
   await expect(consent).toBeVisible();
   await consent.getByRole('checkbox').check();
   await consent.getByRole('button',{name:'Accept and continue'}).click();
   await expect(consent).toHaveCount(0);
   const body='Please check my '+role.toLowerCase()+' account.';
   await page.getByLabel('What do you need?').fill(body);
   await page.getByRole('button',{name:'Send to support'}).click();
   await expect(page.getByText(body,{exact:true})).toBeVisible();
   const chat=checked(await service.from('support_conversations').select('id').eq('customer_user_id',id).in('status',['OPEN','WAITING']).single()).id;
   await staffPage.goto('/support/'+chat);
   await staffPage.getByLabel('Message',{exact:true}).fill('We received your account question.');
   await staffPage.getByRole('button',{name:'Send',exact:true}).click();
   await expect(page.getByText('We received your account question.',{exact:true})).toBeVisible();
   await page.getByRole('button',{name:'End chat',exact:true}).click();
   await expect(page.getByRole('link',{name:'New chat',exact:true})).toBeVisible();
  });
 });
}
