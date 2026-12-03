import {test,expect as baseExpect} from './browser-test';
const expect=baseExpect.configure({timeout:15000});
import nextEnv from '@next/env';
import {createClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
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

test('a verified broker chooses only the business username and opens the private workspace',async({page,browser})=>{
 test.setTimeout(120000);
 const db=localService(),suffix=randomUUID().slice(0,12),handle='broker-ui-'+suffix;
 const email=handle+'@example.test';
 const result=await db.auth.admin.createUser({email,email_confirm:true});expect(result.error).toBeNull();
 const id=result.data.user!.id;
 const guest=await browser.newContext({baseURL:'http://127.0.0.1:3100'});
 try{
  await localSupportLogin(page,id);
  await acceptAuditContentPolicy(db,id);
  const before=await db.rpc('user_username_state',{actor_user_id:id});
  expect(before.error).toBeNull();expect(before.data.username_chosen).toBe(false);
  await page.goto('/signup?audience=BUSINESS');
  await expect(page).toHaveURL(url=>url.pathname==='/workspaces'&&url.searchParams.get('start')==='business');
  await expect(page.getByRole('heading',{name:'Create a freight broker or enterprise workspace'})).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Username',exact:true})).toHaveCount(0);
  await page.getByLabel('Account name',{exact:true}).fill('Synthetic Freight Desk');
  const field=page.getByRole('textbox',{name:'Workspace username',exact:true});
  await field.fill('sheger-freight-network-01');
  const duplicate=page.waitForResponse(r=>r.url().endsWith('/api/business-workspaces')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Create workspace'}).click();expect((await duplicate).status()).toBe(409);
  await expect(page.getByRole('alert').filter({hasText:'That handle is already in use.'})).toHaveText('That handle is already in use. Choose another.');
  await field.fill('@'+handle.toUpperCase());await expect(field).toHaveValue(handle);
  const saving=page.waitForResponse(r=>r.url().endsWith('/api/business-workspaces')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Create workspace'}).click();
  const saved=await saving;expect(saved.status()).toBe(201);const workspace=await saved.json();
  expect(workspace).toMatchObject({actorId:id,membershipRole:'OWNER',handle});
  await expect(page).toHaveURL(url=>url.pathname==='/'&&url.searchParams.get('view')==='private'&&url.searchParams.get('partners')==='find'&&url.searchParams.get('workspace')===workspace.id);
  await page.goto('/app/business/account');
  const businessAccount=page.getByRole('main');
  await expect(businessAccount.getByRole('heading',{name:'Synthetic Freight Desk',exact:true})).toBeVisible();
  await expect(businessAccount.getByRole('paragraph').filter({hasText:new RegExp('^@'+handle+'$')})).toBeVisible();
  expect(before.data.username).toEqual(expect.any(String));
  await expect(page.getByText('@'+before.data.username,{exact:true})).toHaveCount(0);
  await page.goto('/?view=private');await expect(page).toHaveURL(url=>url.pathname==='/'&&url.searchParams.get('view')==='private');
  const privateNetwork=page.getByRole('region',{name:'Private Capacity Network',exact:true});
  await expect(privateNetwork).toBeVisible();
  await expect(privateNetwork).toContainText('Submit your business licence to activate your network.');
  await expect(privateNetwork).not.toContainText('Submit your freight broker licence to activate your network.');
  await expect(privateNetwork.getByRole('link',{name:'Open documents',exact:true})).toHaveAttribute('href','/app/business/account');
  expect((await page.request.get('/api/business-workspaces/'+workspace.id)).status()).toBe(200);
  const after=await db.rpc('user_username_state',{actor_user_id:id});expect(after.error).toBeNull();expect(after.data).toEqual(before.data);
  expect((await guest.request.get('/@'+handle)).status()).toBe(404);
  expect((await guest.request.get('/@'+before.data.username)).status()).toBe(404);
 }finally{
  await guest.close();
  // Exact generated handle + authenticated owner must agree before removing
  // this workspace. Its workflow tables are not writable over the service API.
  if(!/^broker-ui-[0-9a-f-]{12}$/.test(handle)||!/^[-a-f0-9]{36}$/.test(id))throw Error('LOCAL_BROKER_FIXTURE_INVALID');
  const cleanup=`do $cleanup$ declare w uuid;begin
   select id into w from public.business_workspaces where handle='${handle}';
   if w is null then return;end if;
   if not exists(select 1 from public.business_workspace_members where workspace_id=w and user_id='${id}' and role='OWNER')
    or exists(select 1 from public.business_workspace_members where workspace_id=w and user_id<>'${id}') then raise exception 'LOCAL_BROKER_WORKSPACE_SCOPE';end if;
   delete from public.business_workspace_selections where workspace_id=w and actor_user_id='${id}';
   delete from public.business_workspace_audit where workspace_id=w and actor_user_id='${id}';
   delete from public.business_workspace_members where workspace_id=w and user_id='${id}';
   delete from public.business_workspaces where id=w and handle='${handle}';
   delete from public.account_public_handles where subject_kind='BUSINESS' and subject_id=w and handle='${handle}';
  end $cleanup$;`;
  execFileSync('docker',['exec','-i','supabase_db_loadgistic-local','psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'],{input:cleanup,stdio:['pipe','pipe','pipe']});
  expect((await db.from('audit_logs').delete().eq('actor_user_id',id)).error).toBeNull();
  expect((await db.auth.admin.deleteUser(id)).error).toBeNull();
 }
});
