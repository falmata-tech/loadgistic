import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {test,expect} from './browser-test';
import {checked,localAuditService} from './audit-helpers';
import {approveLocalBusinessDocuments} from './business-verification-helper';
import {localMailpitNumericCode} from './mailpit-helper';
import {localSupportLogin} from './provider-support-helper';
import {localDatabase} from './tracking-local-database';
import {registeredTrackingOwner,trackingFixtureLoopback} from './tracking-session-fixtures';

test('a logistics workspace owner can draft, publish and withdraw public details',async({page,request},info)=>{
 test.skip(info.project.name!=='desktop-chromium','This journey checks desktop and narrow phone layouts with one disposable workspace.');
 const nativePreview=process.env.LOADGISTIC_RUN_NATIVE_PUBLIC_PROFILE==='1';
 test.setTimeout(nativePreview?300_000:180_000);
 const db=localAuditService(),suffix=randomUUID().slice(0,8),handle='public-profile-'+suffix;
 const name='Logistics desk '+suffix,email=handle+'@loadgistic.local';
 const bio='Coordinates scheduled and spot road freight.';
 const publicPath='/for-transporters/logistics-providers/'+handle;
 const actor=await registeredTrackingOwner(db,email);
 if(!actor.created)throw Error('NEW_LOGISTICS_PROFILE_FIXTURE_REQUIRED');
 let workspaceId='',testFailed=false;
 const journal=()=>writeFileSync(info.outputPath('logistics-profile-fixture.json'),JSON.stringify({actorId:actor.id,workspaceId,handle}),{mode:0o600});
 try{
  journal();
  checked(await db.from('profiles').update({first_name:'Local',last_name:'Reviewer'}).eq('id',actor.id));
  const cityPlaceRef=checked(await db.from('place_catalog').select('id').eq('normalized_name','addis ababa').limit(1).single()).id;
  workspaceId=checked(await db.rpc('business_workspace_create',{actor_user_id:actor.id,command:{kind:'BROKER',name,handle,cityPlaceRef}})).id;
  journal();
  checked(await db.rpc('business_workspace_select',{actor_user_id:actor.id,target_workspace_id:workspaceId}));
  await page.context().setExtraHTTPHeaders({'x-forwarded-for':trackingFixtureLoopback(suffix)});
  await localSupportLogin(page,actor.id);
  const api='/api/business-workspaces/'+workspaceId+'/public-profile';
  const read=async()=>{const response=await page.request.get(api);expect(response.status()).toBe(200);return response.json();};
  if(nativePreview){
   await approveLocalBusinessDocuments(db,actor.id,workspaceId);
   const native=await page.context().newPage();
   await native.setViewportSize({width:320,height:740});
   try{
    const expo='http://localhost:8084';
    await native.goto(expo+'/account',{waitUntil:'domcontentloaded'});
    await native.getByLabel('Email',{exact:true}).fill(email,{timeout:60_000});
    const since=Date.now();
    await native.getByRole('button',{name:'Send code',exact:true}).click();
    await native.getByLabel('Sign-in code',{exact:true}).fill(await localMailpitNumericCode(email,since,['Your Loadgistic sign-in code','Your Loadgistic signup code']));
    const signed=native.waitForResponse(item=>new URL(item.url()).pathname==='/api/mobile/auth/verify'&&item.request().method()==='POST');
    await native.getByRole('button',{name:'Sign in',exact:true}).last().click();
    expect((await signed).status()).toBe(200);
    await expect.poll(()=>native.evaluate(()=>Boolean(sessionStorage.getItem('loadgistic.account.refresh.v1')))).toBe(true);
    await native.goto(expo+'/business-account',{waitUntil:'domcontentloaded'});
    await native.getByRole('button',{name:'Workspace details',exact:true}).click({timeout:45_000});
    await native.getByRole('button',{name:'Manage public profile',exact:true}).click();
    await native.getByRole('button',{name:'Edit profile',exact:true}).click();
    await native.getByRole('textbox',{name:'Business bio',exact:true}).fill(bio);
    await native.getByRole('textbox',{name:'Service corridors',exact:true}).fill('Addis Ababa to Adama');
    await native.getByRole('textbox',{name:'Public business phone',exact:true}).fill('+1 (202) 555-0147');
    expect(await native.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
    for(const name of ['Save draft','Publish profile']){
     const action=native.getByRole('button',{name,exact:true});
     await expect(action).toBeInViewport();
     expect(await action.evaluate(element=>{
      const rect=element.getBoundingClientRect(),target=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
      return target!==null&&element.contains(target);
     })).toBe(true);
    }
    await native.screenshot({path:info.outputPath('native-logistics-profile-edit.png')});
    async function saveFromApp(click:()=>Promise<unknown>){
     const response=native.waitForResponse(item=>new URL(item.url()).pathname===api&&item.request().method()==='POST');
     await click();expect((await response).status()).toBe(200);
    }
    await saveFromApp(()=>native.getByRole('button',{name:'Save draft',exact:true}).click());
    await expect(native.getByText('Draft saved.',{exact:true})).toBeVisible({timeout:30_000});
    expect(await read()).toMatchObject({published:false,eligible:true,bio,phone:'+12025550147'});
    expect((await request.get(publicPath)).status()).toBe(404);
    await native.getByRole('button',{name:'Edit profile',exact:true}).click();
    await saveFromApp(()=>native.getByRole('button',{name:'Publish profile',exact:true}).click());
    await expect(native.getByText('Profile published.',{exact:true})).toBeVisible({timeout:30_000});
    expect(await read()).toMatchObject({published:true,eligible:true,bio,phone:'+12025550147'});
    await native.screenshot({path:info.outputPath('native-logistics-profile-published.png')});
    await native.getByRole('button',{name:'View public profile',exact:true}).click();
    await expect(native).toHaveURL(url=>url.pathname==='/logistics-provider'&&url.searchParams.get('handle')===handle);
    await expect(native.getByText(bio,{exact:true})).toBeVisible({timeout:30_000});
    await native.goBack();
    await native.getByRole('button',{name:'Unpublish profile',exact:true}).click();
    const confirmation=native.getByTestId('action-confirmation');
    await saveFromApp(()=>confirmation.getByRole('button',{name:'Unpublish profile',exact:true}).click());
    await expect(native.getByText('Profile unpublished.',{exact:true})).toBeVisible({timeout:30_000});
    expect(await read()).toMatchObject({published:false,eligible:true,bio,phone:'+12025550147'});
    expect((await request.get(publicPath)).status()).toBe(404);
    await native.getByRole('button',{name:'Workspace details',exact:true}).click();
    await expect(native.getByRole('button',{name:'Manage public profile',exact:true})).toBeVisible();
   }finally{await native.close();}
   return;
  }
  const save=async(label:string)=>{
   const response=page.waitForResponse(item=>new URL(item.url()).pathname===api&&item.request().method()==='PUT');
   await dialog.getByRole('button',{name:label,exact:true}).click();
   expect((await response).status()).toBe(200);
  };
  await page.setViewportSize({width:1280,height:850});
  await page.goto('/app/business/account',{waitUntil:'domcontentloaded'});
  const open=page.getByRole('button',{name:'Manage public profile',exact:true});
  await open.click();
  const dialog=page.getByRole('dialog',{name:'Public directory profile',exact:true});
  await expect(dialog.getByText(name,{exact:true})).toBeVisible();
  expect(await read()).toMatchObject({published:false,eligible:false,phone:null,bio:'',coverage:''});
  await page.screenshot({path:info.outputPath('logistics-profile-draft-desktop.png')});
  await dialog.getByRole('button',{name:'Edit profile',exact:true}).click();
  await page.setViewportSize({width:320,height:740});
  await dialog.getByRole('textbox',{name:'Business bio',exact:true}).fill(bio);
  await dialog.getByRole('textbox',{name:'Service corridors',exact:true}).fill('Addis Ababa to Adama');
  await dialog.getByRole('textbox',{name:'Public business phone',exact:true}).fill('+1 (202) 555-0147');
  await expect(dialog.getByRole('button',{name:'Publish profile',exact:true})).toHaveCount(0);
  await expect(dialog.getByRole('button',{name:'Close',exact:true})).toBeInViewport();
  expect(await dialog.evaluate(element=>element.scrollWidth<=element.clientWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath('logistics-profile-edit-phone.png')});
  await save('Save draft');
  await expect(dialog.getByRole('status')).toHaveText('Draft saved.',{timeout:30_000});
  expect(await read()).toMatchObject({published:false,eligible:false,bio,phone:'+12025550147',coverage:'Addis Ababa to Adama'});
  expect((await request.get(publicPath)).status()).toBe(404);

  await approveLocalBusinessDocuments(db,actor.id,workspaceId);
  await dialog.getByRole('button',{name:'Refresh',exact:true}).click();
  await expect(dialog.getByRole('button',{name:'Refresh',exact:true})).toHaveCount(0,{timeout:30_000});
  await dialog.getByRole('button',{name:'Edit profile',exact:true}).click();
  await save('Publish profile');
  await expect(dialog.getByRole('status')).toHaveText('Profile published.',{timeout:30_000});
  expect(await read()).toMatchObject({published:true,eligible:true,bio,phone:'+12025550147'});
  await expect(dialog.getByRole('link',{name:'View public profile',exact:true})).toHaveAttribute('href',publicPath);
  await page.screenshot({path:info.outputPath('logistics-profile-published-phone.png')});
  const publicProfile=await request.get(publicPath);
  expect(publicProfile.status()).toBe(200);
  const publicHtml=await publicProfile.text();
  expect(publicHtml).toContain(bio);
  expect(publicHtml).toContain('tel:+12025550147');
  expect(publicHtml).not.toContain(email);

  await page.reload({waitUntil:'domcontentloaded'});
  await open.click();
  await dialog.getByRole('button',{name:'Unpublish profile',exact:true}).click();
  await save('Unpublish profile');
  await expect(dialog.getByRole('status')).toHaveText('Profile unpublished.',{timeout:30_000});
  const unpublished=await read();
  expect(unpublished).toMatchObject({published:false,eligible:true,bio,phone:'+12025550147'});
  expect((await request.get(publicPath)).status()).toBe(404);
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  await page.getByRole('button',{name:'Edit workspace details',exact:true}).click();
  const workspaceDetails=page.getByRole('dialog',{name:'Edit workspace details',exact:true});
  await workspaceDetails.getByRole('textbox',{name:'Business name',exact:true}).fill(name+' East');
  const detailsSaved=page.waitForResponse(item=>new URL(item.url()).pathname===api.replace('/public-profile','')&&item.request().method()==='POST');
  await workspaceDetails.getByRole('button',{name:'Save changes',exact:true}).click();
  const workspaceResponse=await detailsSaved;
  expect(workspaceResponse.request().postDataJSON()).toMatchObject({action:'UPDATE_DETAILS',expectedVersion:unpublished.version});
  expect(workspaceResponse.status()).toBe(200);
  await expect(workspaceDetails).toBeHidden({timeout:30_000});
  await open.click();
  await expect(dialog.getByText(name+' East',{exact:true})).toBeVisible();
  await expect(dialog.getByRole('link',{name:'View public profile',exact:true})).toHaveCount(0);
 }catch(error){testFailed=true;throw error;}
 finally{
  try{
   const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
   if(!uuid.test(actor.id)||workspaceId&&!uuid.test(workspaceId)||!/^public-profile-[a-f0-9]{8}$/.test(handle))throw Error('EXACT_LOGISTICS_PROFILE_FIXTURE_REQUIRED');
   const sql=`begin;set local lock_timeout='5s';set local statement_timeout='20s';do $cleanup$ begin
    if not exists(select 1 from auth.users where id='${actor.id}' and email='${email}' and raw_app_meta_data->>'fixture_source'='loadgistic') then raise exception 'LOGISTICS_PROFILE_ACTOR_CHANGED';end if;
    ${workspaceId?`if not exists(select 1 from public.business_workspaces where id='${workspaceId}' and handle='${handle}' and name in('${name}','${name} East'))
     or not exists(select 1 from public.business_workspace_members where workspace_id='${workspaceId}' and user_id='${actor.id}' and role='OWNER')
     or exists(select 1 from public.business_workspace_members where workspace_id='${workspaceId}' and user_id<>'${actor.id}')
     or exists(select 1 from public.account_connections where requester_id='${workspaceId}' or recipient_id='${workspaceId}')
     or exists(select 1 from public.tracking_sessions where workspace_id='${workspaceId}') then raise exception 'LOGISTICS_PROFILE_FIXTURE_REFERENCES_CHANGED';end if;
    delete from public.verification_requests where subject_id='${workspaceId}' and submitted_by='${actor.id}';
    delete from public.business_workspace_selections where workspace_id='${workspaceId}';
    delete from public.business_workspace_audit where workspace_id='${workspaceId}';
    delete from public.business_workspace_members where workspace_id='${workspaceId}';
    delete from public.business_workspaces where id='${workspaceId}' and handle='${handle}';`:''}
    delete from public.audit_logs where actor_user_id='${actor.id}';
    delete from auth.users where id='${actor.id}';
    if exists(select 1 from auth.users where id='${actor.id}') then raise exception 'LOGISTICS_PROFILE_ACTOR_NOT_REMOVED';end if;
    end $cleanup$;commit;`;
   execFileSync('docker',['exec',localDatabase(),'psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',sql],{timeout:25_000,stdio:'pipe'});
  }catch(error){
   await info.attach('Public profile fixture cleanup error',{body:String(error),contentType:'text/plain'});
   if(!testFailed)throw error;
  }
 }
});
