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
 async function expectPrivateProfile(){
  const response=await request.get(publicPath);
  expect(response.status()).toBe(200);
  const html=await response.text();
  expect(html).toContain('Sign in to view this profile.');
  for(const value of [name,bio,'+12025550147',email])expect(html).not.toContain(value);
  const endpoint='/api/public/logistics-directory?handle='+handle;
  expect(await (await request.get(endpoint+'&includeBasic=1')).json()).toMatchObject({items:[]});
  // Existing app versions cannot render a listing without a city.
  expect(await (await page.request.get(endpoint)).json()).toMatchObject({items:[]});
  const basic=await page.request.get(endpoint+'&includeBasic=1');
  expect(basic.status()).toBe(200);
  expect(await basic.json()).toEqual({items:[{handle,name,city:'',coverage:'',bio:'',phone:null,example:true}],next:null});
 }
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
  const read=async()=>{const response=await page.request.get(api+"?structured=1");expect(response.status(),response.headers()['content-type']).toBe(200);return response.json();};
  if(nativePreview){
   await approveLocalBusinessDocuments(db,actor.id,workspaceId);
   const native=await page.context().newPage();
   native.setDefaultTimeout(35_000);
   await native.setViewportSize({width:320,height:740});
   try{
    const expo='http://localhost:8084';
    await native.goto(expo+'/account',{waitUntil:'domcontentloaded'});
    await native.getByLabel('Email',{exact:true}).fill(email,{timeout:60_000});
    const since=Date.now();
    const [sent]=await Promise.all([
     native.waitForResponse(item=>new URL(item.url()).pathname==='/api/mobile/auth/request'&&item.request().method()==='POST'),
     native.getByRole('button',{name:'Send code',exact:true}).click()
    ]);
    expect(sent.ok(),`Sign-in code request returned ${sent.status()}`).toBe(true);
    await native.getByLabel('Sign-in code',{exact:true}).fill(await localMailpitNumericCode(email,since,['Your Loadgistic sign-in code','Your Loadgistic signup code']));
    const signed=native.waitForResponse(item=>new URL(item.url()).pathname==='/api/mobile/auth/verify'&&item.request().method()==='POST');
    await native.getByRole('button',{name:'Sign in',exact:true}).last().click();
    expect((await signed).status()).toBe(200);
    await expect.poll(()=>native.evaluate(()=>Boolean(sessionStorage.getItem('loadgistic.account.refresh.v1')))).toBe(true);
    // Follow the actual member navigation. Reloading the entire app here
    // races the post-login redirect and replays session restoration.
    await expect(native).toHaveURL(url=>url.pathname==='/'&&url.searchParams.get('view')==='private',{timeout:30_000});
    await native.getByRole('button',{name:'Account',exact:true}).filter({visible:true}).last().click();
    await expect(native).toHaveURL(url=>url.pathname==='/business-account');
    await native.getByRole('button',{name:'Workspace details',exact:true}).click({timeout:45_000});
    await native.getByRole('button',{name:'Manage profile',exact:true}).click();
    const editProfile=native.getByRole('button',{name:'Edit profile',exact:true});
    const retryRead=native.getByRole('button',{name:'Refresh',exact:true});
    await expect(editProfile.or(retryRead)).toBeVisible({timeout:35_000});
    if(await retryRead.isVisible())await retryRead.click();
    await editProfile.click();
    await native.getByRole('textbox',{name:'Business bio',exact:true}).fill(bio);
    await native.getByRole('button',{name:'Services and coverage',exact:true}).click();
    const services=native.getByTestId('logistics-choices');
    await services.getByRole('checkbox',{name:'Freight brokerage'}).click();
    await services.getByRole('button',{name:'Vehicle types needed'}).click();
    await services.getByRole('checkbox',{name:'Cargo van',exact:true}).click();
    await services.getByRole('button',{name:'Vehicle types needed'}).click();
    await native.screenshot({path:info.outputPath('native-service-editor.png')});
    await services.getByRole('button',{name:'Done',exact:true}).click();
    await native.getByRole('textbox',{name:'Coverage notes',exact:true}).fill('Addis Ababa to Adama');
    await native.getByRole('textbox',{name:'Business phone',exact:true}).fill('+1 (202) 555-0147');
    expect(await native.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
    for(const name of ['Save draft','Publish details']){
     const action=native.getByRole('button',{name,exact:true});
     await expect(action).toBeInViewport({ratio:0.99});
     expect(await action.evaluate(element=>{
      const rect=element.getBoundingClientRect(),target=document.elementFromPoint(rect.x+rect.width/2,rect.bottom-3);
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
    expect(await read()).toMatchObject({published:false,eligible:true,services:['Freight brokerage'],vehicles:['Cargo van'],bio,phone:'+12025550147'});
    await expectPrivateProfile();
    await native.getByRole('button',{name:'Edit profile',exact:true}).click();
    await saveFromApp(()=>native.getByRole('button',{name:'Publish details',exact:true}).click());
    await expect(native.getByText('Details published.',{exact:true})).toBeVisible({timeout:30_000});
    expect(await read()).toMatchObject({published:true,eligible:true,bio,phone:'+12025550147'});
    await expect(native.getByRole('button',{name:'Hide details',exact:true})).toBeInViewport({ratio:0.99});
    await native.screenshot({path:info.outputPath('native-logistics-profile-published.png')});
    await native.getByRole('button',{name:'View profile',exact:true}).click();
    await expect(native).toHaveURL(url=>url.pathname==='/logistics-partner'&&url.searchParams.get('handle')===handle);
    // The account screen stays mounted behind the pushed profile.
    await expect(native.getByText('About the business',{exact:true}).filter({visible:true})).toBeVisible({timeout:30_000});
    await expect(native.getByText(bio,{exact:true}).filter({visible:true})).toBeVisible({timeout:30_000});
    await native.getByRole('button',{name:'Back',exact:true}).filter({visible:true}).last().click();
    await expect(native).toHaveURL(url=>url.pathname==='/business-account',{timeout:15_000});
    await native.getByRole('button',{name:'Hide details',exact:true}).click();
    const confirmation=native.getByTestId('action-confirmation');
    await saveFromApp(()=>confirmation.getByRole('button',{name:'Hide details',exact:true}).click());
    await expect(native.getByText('Details hidden.',{exact:true})).toBeVisible({timeout:30_000});
    expect(await read()).toMatchObject({published:false,eligible:true,services:['Freight brokerage'],vehicles:['Cargo van'],bio,phone:'+12025550147'});
    await expectPrivateProfile();
    await native.getByRole('button',{name:'Workspace details',exact:true}).click();
    await expect(native.getByRole('button',{name:'Manage profile',exact:true})).toBeVisible();
   }catch(error){
    if(new URL(native.url()).pathname==='/business-account'){
     await native.screenshot({path:info.outputPath('mobile-business-account-failure.png')}).catch(()=>{});
    }
    throw error;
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
  const open=page.getByRole('button',{name:'Manage profile',exact:true});
  // A cold local API build may finish after the profile request times out.
  // Exercise its dedicated read-only retry. Never repeat a save automatically.
  const retry=page.getByRole('region').filter({has:page.getByRole('heading',{name:'Directory profile',exact:true})}).getByRole('button',{name:'Refresh',exact:true});
  await expect(open.or(retry)).toBeVisible({timeout:45_000});
  if(await retry.isVisible())await retry.click();
  await open.click({timeout:25_000});
  const dialog=page.getByRole('dialog',{name:'Directory profile',exact:true});
  await expect(dialog.getByText(name,{exact:true})).toBeVisible();
  expect(await read()).toMatchObject({published:false,eligible:false,phone:null,bio:'',coverage:''});
  await page.screenshot({path:info.outputPath('logistics-profile-draft-desktop.png')});
  await dialog.getByRole('button',{name:'Edit profile',exact:true}).click();
  await page.setViewportSize({width:320,height:740});
  await dialog.getByRole('textbox',{name:'Business bio',exact:true}).fill(bio);
  await dialog.getByRole('button',{name:'Services and coverage'}).click();
  const services=page.getByRole('dialog',{name:'Services and coverage'});
  await services.getByRole('checkbox',{name:'Freight forwarding'}).click();
  await services.getByRole('button',{name:'Cancel'}).click();
  await dialog.getByRole('button',{name:'Services and coverage'}).click();
  await expect(services.getByRole('checkbox',{name:'Freight forwarding'})).toHaveAttribute('aria-checked','false');
  await services.getByRole('checkbox',{name:'Freight brokerage'}).click();
  await services.getByRole('button',{name:'Vehicle types needed'}).click();
  await services.getByRole('checkbox',{name:'Cargo van'}).click();
  await services.getByRole('button',{name:'Vehicle types needed'}).click();
  async function pickCity(field:string,city:string){
   await services.getByRole('combobox',{name:field}).fill(city);
   await services.getByRole('option').filter({hasText:city}).first().click({timeout:20_000});
  }
  await pickCity('City','Addis Ababa');
  await services.getByRole('button',{name:'Route',exact:true}).click();
  await pickCity('Origin','Addis Ababa');
  await services.getByRole('button',{name:'Done'}).click();
  await expect(services.getByRole('alert')).toBeVisible();
  await pickCity('Destination','Adama');
  await page.screenshot({path:info.outputPath('logistics-profile-coverage.png')});
  await services.getByRole('button',{name:'Done'}).click();
  await dialog.getByRole('textbox',{name:'Coverage notes',exact:true}).fill('Addis Ababa to Adama');
  await dialog.getByRole('textbox',{name:'Business phone',exact:true}).fill('+1 (202) 555-0147');
  await expect(dialog.getByRole('button',{name:'Publish details',exact:true})).toHaveCount(0);
  await expect(dialog.getByRole('button',{name:'Close',exact:true})).toBeInViewport();
  expect(await dialog.evaluate(element=>element.scrollWidth<=element.clientWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath('logistics-profile-edit-phone.png')});
  await save('Save draft');
  await expect(dialog.getByRole('status')).toHaveText('Draft saved.',{timeout:30_000});
  expect(await read()).toMatchObject({published:false,eligible:false,bio,phone:'+12025550147',coverage:'Addis Ababa to Adama'});
  const savedDetails=await read();
  expect(savedDetails).toMatchObject({services:['Freight brokerage'],vehicles:['Cargo van'],areas:[{label:expect.stringMatching(/Addis Ababa/)}],lanes:[{from:{label:expect.stringMatching(/Addis Ababa/)},to:{label:expect.stringMatching(/Adama/)}}]});
  await expectPrivateProfile();

  await approveLocalBusinessDocuments(db,actor.id,workspaceId);
  await dialog.getByRole('button',{name:'Refresh',exact:true}).click();
  await expect(dialog.getByRole('button',{name:'Refresh',exact:true})).toHaveCount(0,{timeout:30_000});
  await dialog.getByRole('button',{name:'Edit profile',exact:true}).click();
  await save('Publish details');
  await expect(dialog.getByRole('status')).toHaveText('Details published.',{timeout:30_000});
  expect(await read()).toMatchObject({published:true,eligible:true,bio,phone:'+12025550147'});
  await expect(dialog.getByRole('link',{name:'View profile',exact:true})).toHaveAttribute('href',publicPath);
  for(const action of ['Edit profile','View profile','Hide details']){
   await expect(dialog.getByText(action,{exact:true})).toBeInViewport({ratio:0.99});
  }
  await page.screenshot({path:info.outputPath('logistics-profile-published-phone.png')});
  const publicProfile=await request.get(publicPath);
  expect(publicProfile.status()).toBe(200);
  const publicHtml=await publicProfile.text();
  expect(publicHtml).toContain(bio);
  // This owner is a managed example. Publishing a demo must never offer a real call.
  expect(publicHtml).not.toContain('tel:+12025550147');
  const details=await request.get('/api/public/logistics-directory?structured=1&handle='+handle);
  expect(await details.json()).toMatchObject({items:[{services:savedDetails.services,vehicles:savedDetails.vehicles,areas:savedDetails.areas,lanes:savedDetails.lanes}]});
  const listing=await request.get('/api/public/logistics-directory?handle='+handle);
  expect(await listing.json()).toMatchObject({items:[{handle,bio,example:true,phone:null}]});
  expect(publicHtml).not.toContain(email);

  await page.reload({waitUntil:'domcontentloaded'});
  await open.click();
  await dialog.getByRole('button',{name:'Hide details',exact:true}).click();
  await save('Hide details');
  await expect(dialog.getByRole('status')).toHaveText('Details hidden.',{timeout:30_000});
  const unpublished=await read();
  expect(unpublished).toMatchObject({published:false,eligible:true,services:['Freight brokerage'],vehicles:['Cargo van'],bio,phone:'+12025550147'});
  await expectPrivateProfile();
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
  await expect(dialog.getByRole('link',{name:'View profile',exact:true})).toHaveCount(0);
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
