import {test,expect as baseExpect} from './browser-test';
const expect=baseExpect.configure({timeout:15000});
import nextEnv from '@next/env';
import {createClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {createAuditUser,acceptAuditContentPolicy} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';

function localService(){
  nextEnv.loadEnvConfig(process.cwd(),true,{info(){},error(){}});
  const endpoint=process.env.NEXT_PUBLIC_SUPABASE_URL||'';const url=new URL(endpoint);
  if(!['127.0.0.1','localhost'].includes(url.hostname)||url.port!=='55321')throw new Error('LOCAL_LOADGISTIC_REQUIRED');
  return createClient(endpoint,process.env.SUPABASE_SERVICE_ROLE_KEY||'',{auth:{persistSession:false,autoRefreshToken:false}});
}
async function login(page:any,email:string){
  const service=localService(),identity=await service.from('profiles').select('id').eq('email',email).single();
  expect(identity.error).toBeNull();await localSupportLogin(page,identity.data!.id);
}
async function post(page:any,input:unknown){
  return page.evaluate(async(body:unknown)=>{
    const response=await fetch('/api/account/details',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    return {status:response.status,data:await response.json()};
  },input);
}
async function saveAccountDetails(page:any,form:any){
  const response=page.waitForResponse((item:any)=>item.url().endsWith('/api/account/details')&&item.request().method()==='POST');
  await form.getByRole('button',{name:'Save account details'}).click();
  const saved=await response;expect(saved.status()).toBe(200);expect(await saved.json()).toEqual({ok:true});
  await expect(form.getByRole('status')).toHaveText('Account details saved.');
}
async function openAccountDetails(page:any){
  await page.getByRole('button',{name:'Edit details',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Account details',exact:true});
  await expect(dialog).toBeVisible();
  return dialog.getByRole('form',{name:'Account details'});
}

test('providers and Company drivers save private account phones even with limited access',async({page}:{page:any},info:any)=>{
  test.setTimeout(180000);const service=localService();const suffix=randomUUID().slice(0,8);
  const runtimeDiagnostics:{pageErrors:{name:string;message:string}[];moreResponses:{kind:string;status:number}[]}={pageErrors:[],moreResponses:[]};
  page.on('pageerror',(error:{name:string;message:string})=>{
    if(runtimeDiagnostics.pageErrors.length<20)runtimeDiagnostics.pageErrors.push({name:['Error','TypeError','SyntaxError','RangeError'].includes(error.name)?error.name:'Error',message:error.message==='frame.join is not a function'?error.message:'[message omitted]'});
  });
  page.on('response',(response:any)=>{
    const url=new URL(response.url());
    if(url.pathname==='/app/more'&&['localhost','127.0.0.1'].includes(url.hostname)&&url.port==='3100'&&response.request().method()==='GET'&&runtimeDiagnostics.moreResponses.length<32)runtimeDiagnostics.moreResponses.push({kind:url.searchParams.has('_rsc')?'refresh':'page',status:response.status()});
  });
  const identities:{id:string;email:string;kind:string}[]=[];let orgId='';
  const snapshots=path.resolve('artifacts/account-details-2026-09-14');mkdirSync(snapshots,{recursive:true});
  try{
    for(const kind of ['owner','company','independent']){
      const email=`account-${kind}-${suffix}@loadgistic.local`;
      const created=await createAuditUser(service,{email,password:'Loadgistic123!',email_confirm:true});
      expect(created.error).toBeNull();const id=created.data.user!.id;identities.push({id,email,kind});
      expect((await service.from('profiles').update({role:kind==='owner'?'TRANSPORTER':'DRIVER',active:true,drives_truck:kind!=='owner',full_name:`Account ${kind}`,phone:'+251900000010'}).eq('id',id)).error).toBeNull();
    }
    const [owner,company,independent]=identities;
    const org=await service.from('organizations').insert({name:`Account Fleet ${suffix}`,handle:`account-${suffix}`,type:'TRANSPORT_COMPANY'}).select('id').single();
    expect(org.error).toBeNull();orgId=org.data!.id;
    expect((await service.from('organization_members').insert([{user_id:owner.id,organization_id:orgId,membership_role:'OWNER'},{user_id:company.id,organization_id:orgId,membership_role:'DRIVER'}])).error).toBeNull();
    expect((await service.from('drivers').insert({user_id:company.id,organization_id:orgId,name:'Account company',phone:'+251911111111'})).error).toBeNull();
    const provider=await service.from('provider_profiles').insert({user_id:independent.id,business_name:'Account Independent',handle:`account-independent-${suffix}`}).select('id').single();
    expect(provider.error).toBeNull();
    expect((await service.from('company_pages').insert([{organization_id:orgId,contact_phone:'+251922222222'},
      {provider_profile_id:provider.data!.id,contact_phone:'+251933333333'}])).error).toBeNull();
    const publicBefore=await service.from('company_pages').select('*').or(`organization_id.eq.${orgId},provider_profile_id.eq.${provider.data!.id}`).order('id');
    expect(publicBefore.error).toBeNull();
    for(const identity of identities){
      await acceptAuditContentPolicy(service,identity.id);
      await login(page,identity.email);await page.goto('/app/more?tab=details',{waitUntil:'domcontentloaded',timeout:60000});
      let form=await openAccountDetails(page);
      await expect(form).toBeVisible();await expect(page.getByText('No plan assigned',{exact:true})).toHaveCount(0);
      await form.getByLabel('First name',{exact:true}).fill('Abebe');
      await form.getByLabel('Last / father name',{exact:true}).fill(`Tesfaye ${identity.kind}`);
      await form.getByLabel('Account phone').fill('+251900123456');
      await saveAccountDetails(page,form);
      const saved=await service.from('profiles').select('full_name,phone,role,email,active').eq('id',identity.id).single();
      expect(saved.error).toBeNull();expect(saved.data).toEqual({full_name:`Abebe Tesfaye ${identity.kind}`,phone:'+251900123456',role:identity.kind==='owner'?'TRANSPORTER':'DRIVER',email:identity.email,active:true});
      await page.reload();form=await openAccountDetails(page);await expect(form.getByLabel('First name',{exact:true})).toHaveValue('Abebe');
      await expect(form.getByLabel('Last / father name',{exact:true})).toHaveValue(`Tesfaye ${identity.kind}`);
      await expect(form.getByLabel('Account phone')).toHaveValue('+251900123456');
      await expect(form.getByRole('button',{name:'Save account details'})).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      if(identity.kind!=='owner')await page.screenshot({path:path.join(snapshots,`${info.project.name}-${identity.kind}.png`),fullPage:true,scale:'css'});
      // Server validation leaves the entered draft intact; no reload or redirect.
      await form.getByLabel('Account phone').fill('-------');
      await form.getByRole('button',{name:'Save account details'}).click();
      await expect(form.getByRole('alert')).toContainText('valid phone');await expect(form.getByLabel('Account phone')).toHaveValue('-------');
      expect((await service.from('profiles').select('phone').eq('id',identity.id).single()).data?.phone).toBe('+251900123456');
      const forged=await post(page,{name:'Forged',phone:'',actor_user_id:owner.id,role:'ADMIN',email:'tampered@example.test'});
      expect(forged.status).toBe(400);
      await form.getByLabel('Account phone').fill('');await saveAccountDetails(page,form);
      await page.reload();form=await openAccountDetails(page);await expect(form.getByLabel('Account phone')).toHaveValue('');
      expect((await service.from('profiles').select('phone').eq('id',identity.id).single()).data?.phone).toBeNull();
    }
    const callback=await service.from('drivers').select('name,phone').eq('user_id',company.id).single();
    expect(callback.error).toBeNull();expect(callback.data).toEqual({name:'Abebe Tesfaye company',phone:'+251911111111'});
    const publicAfter=await service.from('company_pages').select('*').or(`organization_id.eq.${orgId},provider_profile_id.eq.${provider.data!.id}`).order('id');
    expect(publicAfter.error).toBeNull();expect(publicAfter.data).toEqual(publicBefore.data);
    // Own public callbacks work without fleet publication permissions; private phones stay separate.
    for(const identity of [company,independent]){
      await login(page,identity.email);await page.goto('/app/more?tab=details',{waitUntil:'domcontentloaded',timeout:60000});
      let form=await openAccountDetails(page);
      await form.getByLabel('Public contact phone',{exact:true}).fill('+251900222333');
      await saveAccountDetails(page,form);await page.reload();form=await openAccountDetails(page);
      await expect(form.getByLabel('Public contact phone',{exact:true})).toHaveValue('+251900222333');
      expect((await service.from('profiles').select('phone,public_callback_phone').eq('id',identity.id).single()).data).toEqual({phone:null,public_callback_phone:'+251900222333'});
      await form.getByLabel('Public contact phone',{exact:true}).fill('');await saveAccountDetails(page,form);await page.reload();form=await openAccountDetails(page);
      await expect(form.getByLabel('Public contact phone',{exact:true})).toHaveValue('');
      expect((await service.from('profiles').select('phone,public_callback_phone').eq('id',identity.id).single()).data).toEqual({phone:null,public_callback_phone:null});
    }
    const companyPageAfterCallbacks=await service.from('company_pages').select('*').eq('organization_id',orgId).single();
    expect(companyPageAfterCallbacks.error).toBeNull();expect(companyPageAfterCallbacks.data).toEqual(publicBefore.data!.find((row:{organization_id:string|null})=>row.organization_id===orgId));

    // Exercise this form's native POST fallback after the streamed shell renders.
    // A cloned form has no React submit handler; the visible button posts HTML.
    await page.getByRole('dialog',{name:'Account details',exact:true}).getByRole('form',{name:'Account details'}).evaluate((form:HTMLFormElement)=>form.replaceWith(form.cloneNode(true)));
    const nativeForm=page.getByRole('dialog',{name:'Account details',exact:true}).getByRole('form',{name:'Account details'});
    await nativeForm.getByLabel('Account phone').fill('+251900654321');
    const nativePost=page.waitForResponse((response:any)=>response.url().includes('/api/account/details')&&response.request().method()==='POST');
    await nativeForm.getByRole('button',{name:'Save account details'}).click();
    expect((await nativePost).status()).toBe(303);
    await expect(page.getByRole('status').filter({hasText:'Account details saved.'})).toBeVisible();
    const savedForm=await openAccountDetails(page);await expect(savedForm.getByLabel('Account phone')).toHaveValue('+251900654321');
    expect(new URL(page.url()).searchParams.has('phone')).toBe(false);
    // Same browser's session is revalidated against current persisted activation.
    expect((await service.from('profiles').update({active:false}).eq('id',independent.id)).error).toBeNull();
    expect((await post(page,{name:'Inactive edit',phone:''})).status).toBe(401);
    await page.context().clearCookies();await page.goto('/about');
    expect((await post(page,{name:'Anonymous edit',phone:''})).status).toBe(401);
    const crossOrigin=await page.request.post('/api/account/details',{headers:{origin:'https://example.invalid'},data:{name:'Forged',phone:''}});
    expect(crossOrigin.status()).toBe(403);
  }finally{
    const runtimePath=info.outputPath('account-runtime-diagnostics.json');mkdirSync(path.dirname(runtimePath),{recursive:true});writeFileSync(runtimePath,JSON.stringify(runtimeDiagnostics,null,2)+'\n');
    const ids=identities.map(identity=>identity.id);
    if(ids.length)expect((await service.from('audit_logs').delete().in('actor_user_id',ids)).error).toBeNull();
    if(orgId)expect((await service.from('organizations').delete().eq('id',orgId)).error).toBeNull();
    for(const id of ids)expect((await service.auth.admin.deleteUser(id)).error).toBeNull();
  }
});

test('a verified new member chooses a private username before opening a business workspace',async({page,browser})=>{
 test.setTimeout(120000);
 const db=localService(),suffix=randomUUID().slice(0,12),username='member-test-'+suffix;
 const result=await db.auth.admin.createUser({email:'username-'+suffix+'@example.test',email_confirm:true});
 expect(result.error).toBeNull();
 const id=result.data.user!.id;
 const guest=await browser.newContext({baseURL:'http://127.0.0.1:3100'});
 try{
  await localSupportLogin(page,id);
  await page.goto('/workspaces?start=business',{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('heading',{name:'Choose your username'})).toBeVisible();
  // The default role on a pristine confirmed Auth actor varies across installation
  // history. Accept policy on this synthetic account so the username gate is the
  // only outstanding prerequisite for the mutation.
  const accepted=await db.rpc('accept_content_policy',{actor_user_id:id,policy_version:'2026-10-09'});expect(accepted.error).toBeNull();
  const before=await page.request.post('/api/business-workspaces',{headers:{origin:'http://127.0.0.1:3100'},data:{action:'SELECT',workspaceId:null}});
  expect(before.status()).toBe(403);expect((await before.json()).error.code).toBe('USERNAME_REQUIRED');
  const invitation=await page.request.post('/api/business-workspaces/invitations/'+randomUUID()+'/accept',{headers:{origin:'http://127.0.0.1:3100'},data:{}});
  expect(invitation.status()).toBe(403);expect((await invitation.json()).error.code).toBe('USERNAME_REQUIRED');
  const field=page.getByLabel('Username',{exact:true});
  await field.fill('sheger-freight-network-01');
  await page.getByRole('button',{name:'Save username'}).click();
  await expect(page.locator('form.auth-primary-form').getByRole('alert')).toHaveText('That username is unavailable. Choose another.');
  await field.fill('@'+username.toUpperCase());
  await expect(field).toHaveValue(username);
  await page.getByRole('button',{name:'Save username'}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/workspaces'&&url.searchParams.get('start')==='business',{timeout:30000});
  await expect(page.getByRole('heading',{name:'Your workspaces'})).toBeVisible();
  const saved=await db.rpc('user_username_state',{actor_user_id:id});
  expect(saved.error).toBeNull();expect(saved.data).toEqual({username,username_chosen:true});
  const privateProfile=await guest.request.get('/@'+username);
  expect(privateProfile.status()).toBe(404);
 }finally{
  await guest.close();
  expect((await db.from('audit_logs').delete().eq('actor_user_id',id)).error).toBeNull();
  const removed=await db.auth.admin.deleteUser(id);
  expect(removed.error).toBeNull();
 }
});
