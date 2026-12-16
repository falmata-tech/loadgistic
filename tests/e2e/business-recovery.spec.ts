import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import sharp from 'sharp';
import {test,expect} from './browser-test';
import {auditIdentity,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {registeredTrackingOwner} from './tracking-session-fixtures';
import {localDatabase} from './tracking-local-database';
import {directoryResultsButton,expandPhoneDirectoryDetails} from './directory-filter-helper';

async function fixture(page:any,info?:{outputPath:(name:string)=>string}){
 const db=localAuditService(),suffix=randomUUID().slice(0,8),handle='second-pass-'+suffix;
 const actor=await registeredTrackingOwner(db,handle+'@loadgistic.local');
 if(!actor.created)throw Error('NEW_SYNTHETIC_ACTOR_REQUIRED');
 checked(await db.from('profiles').update({first_name:'Synthetic'}).eq('id',actor.id));
 const workspace=checked(await db.rpc('business_workspace_create',{actor_user_id:actor.id,command:{kind:'BROKER',name:'Second pass '+suffix,handle}}));
 const createdIds=[workspace.id];
 const manifest=()=>{if(info)writeFileSync(info.outputPath('owned-business-fixture.json'),JSON.stringify({actorId:actor.id,handle,workspaceIds:createdIds},null,2),{mode:0o600});};manifest();
 const logout=await localSupportLogin(page,actor.id);
 async function cleanup(){
  manifest();
  await page.goto('about:blank',{waitUntil:'commit'}).catch(()=>{});await logout();
  if(createdIds.some(id=>!(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i).test(id)))throw Error('EXACT_WORKSPACE_IDS_REQUIRED');
  const ids=createdIds.map(id=>`'${id}'`).join(',');
  const identity=checked(await db.auth.admin.getUserById(actor.id)).user;
  if(identity.email!==handle+'@loadgistic.local'||identity.app_metadata?.fixture_source!=='loadgistic'||!String(identity.app_metadata?.fixture_key||'').startsWith('tracking-owner-'))throw Error('EXACT_SYNTHETIC_ACTOR_REQUIRED');
  const context=checked(await db.rpc('business_workspace_context',{actor_user_id:actor.id}));
  if(context.actorId!==actor.id||createdIds.some(id=>!context.workspaces.some((item:{id:string;handle:string;membershipRole:string})=>item.id===id&&[handle,handle+'-new'].includes(item.handle)&&item.membershipRole==='OWNER')))throw Error('EXACT_SYNTHETIC_OWNERSHIP_REQUIRED');
  for(const id of createdIds){
   const directory=checked(await db.rpc('business_workspace_directory',{actor_user_id:actor.id,target_workspace_id:id}));
   if(directory.workspace.id!==id||directory.workspace.actorId!==actor.id||directory.workspace.membershipRole!=='OWNER'||directory.members.some((member:{userId:string})=>member.userId!==actor.id))throw Error('SYNTHETIC_WORKSPACE_MEMBERS_CHANGED');
  }
  const documents=checked(await db.from('verification_requests').select('id,storage_path').eq('submitted_by',actor.id).in('subject_id',createdIds));
  for(const doc of documents){
   if(!doc.storage_path?.startsWith('supabase://verification/verification/'))throw Error('EXACT_DOCUMENT_STORAGE_SCOPE_REQUIRED');
   const key=doc.storage_path.slice('supabase://verification/'.length);
   checked(await db.storage.from('verification').remove([key]));
  }
  const sql=`begin;set local lock_timeout='5s';set local statement_timeout='20s';
  do $scope$ begin
   if not exists(select 1 from public.business_workspaces where id='${workspace.id}' and handle='${handle}')
    or not exists(select 1 from auth.users where id='${actor.id}' and email='${handle}@loadgistic.local' and raw_app_meta_data->>'fixture_source'='loadgistic' and raw_app_meta_data->>'fixture_key' like 'tracking-owner-%')
    or exists(select 1 from public.business_workspaces w where w.id in(${ids}) and not exists(select 1 from public.business_workspace_members m where m.workspace_id=w.id and m.user_id='${actor.id}' and m.role='OWNER' and m.active))
    or exists(select 1 from public.business_workspaces where id in(${ids}) and handle not in('${handle}','${handle}-new'))
    or exists(select 1 from public.business_workspace_members where workspace_id in(${ids}) and user_id<>'${actor.id}')
    or exists(select 1 from public.account_connections where requester_id in(${ids}) or recipient_id in(${ids}))
   then raise exception 'EXACT_SECOND_PASS_FIXTURE_REQUIRED';end if;
   delete from public.audit_logs where actor_user_id='${actor.id}';
   delete from public.verification_requests where submitted_by='${actor.id}' and subject_id in(${ids});
   delete from public.business_workspace_selections where workspace_id in(${ids});
   delete from public.business_workspace_audit where workspace_id in(${ids});
   delete from public.business_workspace_invitations where workspace_id in(${ids});
   delete from public.business_workspace_members where workspace_id in(${ids}) and user_id='${actor.id}';
   delete from public.business_workspaces where id in(${ids}) and handle in('${handle}','${handle}-new');
  end $scope$;commit;`;
  execFileSync('docker',['exec',localDatabase(),'psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',sql],{timeout:25000,stdio:'pipe'});
  checked(await db.auth.admin.deleteUser(actor.id));
  const readback=`begin read only;set local statement_timeout='5s';select jsonb_build_object('workspaces',(select count(*)from public.business_workspaces where id in(${ids})),'members',(select count(*)from public.business_workspace_members where workspace_id in(${ids})),'invitations',(select count(*)from public.business_workspace_invitations where workspace_id in(${ids})),'documents',(select count(*)from public.verification_requests where submitted_by='${actor.id}' and subject_id in(${ids})),'actor',(select count(*)from auth.users where id='${actor.id}'));rollback;`;
  const counts=JSON.parse(execFileSync('docker',['exec',localDatabase(),'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',readback],{encoding:'utf8',timeout:10000,stdio:'pipe'}));
  if(info)writeFileSync(info.outputPath('business-fixture-cleanup.json'),JSON.stringify(counts,null,2),{mode:0o600});for(const [name,count]of Object.entries(counts))expect(count,'Exact synthetic '+name+' cleanup').toBe(0);
 }
 return {db,actor,workspace,createdIds,cleanup};
}

test('business document scope and uncertain upload recovery',async({page},info)=>{
 const width=info.project.name.includes('mobile')?320:1440;
 test.setTimeout(120000);await page.setViewportSize({width,height:width===320?800:960});
 const owned=await fixture(page,info),endpoint='/api/business-workspaces/'+owned.workspace.id+'/documents';
 const endpointMatch=(url:URL)=>url.pathname===endpoint;
 const requests:string[]=[];
 page.on('request',request=>{if(new URL(request.url()).pathname===endpoint)requests.push(request.method());});
 try{
  await page.goto('/app/business/account');
  await page.getByRole('button',{name:'Manage documents',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Business documents',exact:true});
  await dialog.getByRole('button',{name:'Submit document',exact:true}).click();
  const type=dialog.getByRole('combobox',{name:'Document type',exact:true}),name=dialog.getByLabel('Document name',{exact:true}),file=dialog.getByLabel('Choose file',{exact:true});
  const png=await sharp({create:{width:128,height:96,channels:3,background:'#1645b7'}}).png().toBuffer();
  const upload={name:'second-pass-current.png',mimeType:'image/png',buffer:png};
  await name.fill('Identity draft');await file.setInputFiles(upload);
  expect(await file.evaluate(input=>(input as HTMLInputElement).files?.length)).toBe(1);
  writeFileSync(info.outputPath('document-form-accessibility.txt'),await dialog.ariaSnapshot());
  await expect(type).toBeVisible();
  await page.screenshot({path:info.outputPath('business-documents-before-category-'+width+'.png')});
  await type.selectOption('BUSINESS_ADDRESS');
  await expect(name).toHaveValue('Business location proof');expect(await file.evaluate(input=>(input as HTMLInputElement).files?.length)).toBe(0);
  await name.fill('Second-pass address');await file.setInputFiles(upload);
  const beforeWrite=async(route:any)=>{if(route.request().method()==='POST')await route.abort();else await route.continue();};
  await page.route(endpointMatch,beforeWrite);
  await dialog.getByRole('button',{name:'Send for review',exact:true}).click();
  const send=dialog.locator('button[type="submit"]');
  await expect(send).toBeDisabled();await expect(dialog.getByText('Could not confirm submission. Check your documents before sending it again.',{exact:true})).toBeVisible();
  await expect(dialog.getByRole('button',{name:'Resume draft',exact:true})).toHaveCount(0);
  await dialog.getByRole('button',{name:'Close',exact:true}).click();await expect(dialog).not.toBeVisible();
  await page.getByRole('button',{name:'Manage documents',exact:true}).click();await expect(dialog).toBeVisible();
  await expect(name).toHaveValue('Second-pass address');expect(await file.evaluate(input=>(input as HTMLInputElement).files?.length)).toBe(1);await expect(send).toBeDisabled();
  await page.unroute(endpointMatch,beforeWrite);
  await dialog.getByRole('button',{name:'Refresh documents',exact:true}).click();
  await expect(dialog.getByRole('button',{name:'Resume draft',exact:true})).toBeVisible();
  await expect(send).toBeDisabled();await expect(name).toHaveValue('Second-pass address');expect(await file.evaluate(input=>(input as HTMLInputElement).files?.length)).toBe(1);
  const close=dialog.getByRole('button',{name:'Close',exact:true});
  await expect(close).toBeInViewport();
  const header=await dialog.getByRole('heading',{name:'Business documents',exact:true}).boundingBox();
  const exit=await close.boundingBox();expect(header!.y).toBeLessThanOrEqual(exit!.y+exit!.height);
  await page.screenshot({path:info.outputPath('business-documents-readback-'+width+'.png')});
  await dialog.getByRole('button',{name:'Resume draft',exact:true}).click();await expect(send).toBeEnabled();
  let commits=0;
  const afterWrite=async(route:any)=>{if(route.request().method()!=='POST'){await route.continue();return;}const saved=await route.fetch();expect(saved.status()).toBe(200);commits++;await route.abort();};
  await page.route(endpointMatch,afterWrite);
  const lostWrite=page.waitForEvent('requestfailed',request=>new URL(request.url()).pathname===endpoint&&request.method()==='POST');
  await send.click();await lostWrite;await expect(send).toBeDisabled();await expect(dialog.getByText('Could not confirm submission. Check your documents before sending it again.',{exact:true})).toBeVisible();
  await page.unroute(endpointMatch,afterWrite);
  await dialog.getByRole('button',{name:'Refresh documents',exact:true}).click();
  await expect(dialog.getByText('Document submitted for review.',{exact:true})).toHaveCount(0);
  await dialog.getByRole('button',{name:'Submitted documents',exact:true}).click();
  await expect(dialog.getByRole('heading',{name:'Submitted documents',exact:true})).toBeVisible();
  await expect(dialog.locator('form')).toHaveCount(0);
  await expect(dialog.getByRole('heading',{name:'Second-pass address',exact:true})).toBeVisible();
  const saved=checked(await owned.db.from('verification_requests').select('id,verification_type,status,document_name').eq('submitted_by',owned.actor.id).eq('subject_id',owned.workspace.id));
  expect(saved).toHaveLength(1);expect(saved[0]).toMatchObject({verification_type:'BUSINESS_ADDRESS',status:'PENDING',document_name:'Second-pass address'});
  expect(commits).toBe(1);expect(requests.filter(method=>method==='POST')).toHaveLength(2);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('business-documents-saved-'+width+'.png')});
  writeFileSync(info.outputPath('document-receipt.json'),JSON.stringify({width,categoryClearedFile:true,preWriteFailureKeptFile:true,unknownBlockedResend:true,readbackRequired:true,commits,savedCount:saved.length,requests},null,2));
  await page.keyboard.press('Escape');
  for(const locale of ['am','om','so'] as const){
   const catalog:Record<string,string>=JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8')),translated=(message:string)=>catalog[message]||message;
   await page.context().addCookies([{name:'loadgistic_language',value:locale,url:'http://127.0.0.1:3100'}]);
   await page.reload({waitUntil:'load'});
   const opener=page.getByRole('button',{name:translated('Manage documents'),exact:true});await opener.click();
   const translatedDialog=page.getByRole('dialog',{name:translated('Business documents'),exact:true});
   await expect(translatedDialog).toBeVisible();
   await translatedDialog.evaluate(element=>{element.scrollTop=element.scrollHeight;});
   const exit=translatedDialog.getByRole('button',{name:translated('Close'),exact:true});
   await expect(exit).toBeInViewport();const target=await exit.boundingBox();expect(target!.width).toBeGreaterThanOrEqual(44);expect(target!.height).toBeGreaterThanOrEqual(44);
   expect(await translatedDialog.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
   await page.screenshot({path:info.outputPath('business-documents-header-'+locale+'-'+width+'.png')});
   await page.keyboard.press('Escape');await expect(translatedDialog).toHaveCount(0);await expect(opener).toBeFocused();
  }
 }catch(error){await page.screenshot({path:info.outputPath('before-cleanup-failure.png')}).catch(()=>{});throw error;}finally{await owned.cleanup();}
});

test('workspace details conflict requires review before another save',async({page},info)=>{
 const width=info.project.name.includes('mobile')?320:1440;
 test.setTimeout(90000);await page.setViewportSize({width,height:width===320?800:960});
 const owned=await fixture(page,info),endpoint='/api/business-workspaces/'+owned.workspace.id;
 try{
  await page.goto('/app/business/account');
  await page.getByRole('button',{name:'Edit workspace details',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Edit workspace details',exact:true});
  await dialog.getByLabel('Business name',{exact:true}).fill('My stale draft');
  const current=await page.request.get(endpoint);expect(current.status()).toBe(200);const original=await current.json();
  const changed=await page.request.post(endpoint,{headers:{origin:'http://127.0.0.1:3100'},data:{action:'UPDATE_DETAILS',expectedVersion:original.workspace.version,name:'New authoritative name',cityPlaceRef:'builtin:adama'}});expect(changed.status()).toBe(200);
  const stale=page.waitForResponse(response=>new URL(response.url()).pathname===endpoint&&response.request().method()==='POST');
  await dialog.getByRole('button',{name:'Save changes',exact:true}).click();expect((await stale).status()).toBe(409);
  await expect(dialog.getByRole('button',{name:'Save changes',exact:true})).toBeDisabled();
  await dialog.getByRole('button',{name:'Refresh',exact:true}).click();
  await expect(dialog).toHaveCount(0);await expect(page.getByRole('status').filter({hasText:'Workspace details changed while you were editing. Review the latest details and reopen the form.'})).toBeVisible();
  const read=await page.request.get(endpoint);expect((await read.json()).workspace.name).toBe('New authoritative name');
  await page.getByRole('button',{name:'Edit workspace details',exact:true}).click();
  await expect(page.getByRole('dialog').getByLabel('Business name',{exact:true})).toHaveValue('New authoritative name');
  await expect(page.getByRole('dialog').getByLabel('Office city',{exact:true})).toHaveValue('Adama, Ethiopia');
  await page.screenshot({path:info.outputPath('workspace-authoritative-'+width+'.png')});
 }catch(error){await page.screenshot({path:info.outputPath('before-cleanup-failure.png')}).catch(()=>{});throw error;}finally{await owned.cleanup();}
});

test('workspace Create response loss resolves from exact saved ownership without a duplicate write',async({page},info)=>{
 const width=info.project.name.includes('mobile')?320:1440;
 test.setTimeout(90000);await page.setViewportSize({width,height:width===320?800:960});
 const owned=await fixture(page,info),endpoint=(url:URL)=>url.pathname==='/api/business-workspaces';
 const handle=owned.workspace.handle+'-new';let posts=0;
 const beforeWrite=async(route:any)=>{if(route.request().method()==='POST'){posts++;await route.abort();}else await route.fulfill({status:503,json:{error:{code:'BUSINESS_UNAVAILABLE'}}});};
 try{
  await page.goto('/workspaces');await page.getByRole('button',{name:/Logistics provider/}).click();
  await page.getByLabel('Business name',{exact:true}).fill('Second pass recovered');await page.getByLabel('Business username',{exact:true}).fill(handle);
  await page.route(endpoint,beforeWrite);await page.getByRole('button',{name:'Create workspace',exact:true}).click();
  await expect(page.getByRole('button',{name:'Create workspace',exact:true})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Resume draft',exact:true})).toHaveCount(0);
  await page.unroute(endpoint,beforeWrite);
  await page.getByRole('button',{name:'Refresh',exact:true}).click();
  await expect(page.getByRole('button',{name:'Resume draft',exact:true})).toBeVisible();
  await expect(page.getByLabel('Business name',{exact:true})).toHaveValue('Second pass recovered');
  await page.screenshot({path:info.outputPath('workspace-create-readback-'+width+'.png')});
  await page.getByRole('button',{name:'Resume draft',exact:true}).click();
  const afterWrite=async(route:any)=>{if(route.request().method()!=='POST'){await route.continue();return;}posts++;const saved=await route.fetch();expect(saved.status()).toBe(201);const body=await saved.json();owned.createdIds.push(body.id);await route.abort();};
  await page.route(endpoint,afterWrite);await page.getByRole('button',{name:'Create workspace',exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/'&&url.searchParams.get('view')==='private'&&url.searchParams.get('workspace')===owned.createdIds[1],{timeout:30000});
  await expect(page.getByRole('heading',{name:'Activate your dispatch network',exact:true})).toBeVisible();
  expect(posts).toBe(2);const saved=checked(await owned.db.rpc('business_workspace_context',{actor_user_id:owned.actor.id}));
  expect(saved.workspaces.filter((item:{handle:string})=>item.handle===handle)).toHaveLength(1);expect(saved.selectedWorkspaceId).toBe(owned.createdIds[1]);
  await page.screenshot({path:info.outputPath('workspace-create-recovered-'+width+'.png')});
 }catch(error){await page.screenshot({path:info.outputPath('before-cleanup-failure.png')}).catch(()=>{});throw error;}finally{await owned.cleanup();}
});

test('Updates email toggle recovers after a request never settles',async({page},info)=>{
 const width=info.project.name.includes('mobile')?320:1440;
 test.setTimeout(60000);await page.setViewportSize({width,height:width===320?800:960});
 const db=localAuditService(),actor=await auditIdentity(db,'driver@loadgistic.local');const logout=await localSupportLogin(page,actor.id);
 const endpoint=(url:URL)=>url.pathname==='/api/notifications/handover';let posts=0;
 let release!:()=>void;const wait=new Promise<void>(resolve=>{release=resolve;});
 const held=async(route:any)=>{if(route.request().method()!=='POST'){await route.continue();return;}posts++;await wait;await route.abort().catch(()=>{});};
 try{
  await page.goto('/app/home');
  await page.getByRole('button',{name:/Updates/}).first().click();
  const toggle=page.getByRole('checkbox',{name:'Email me when shared capacity needs attention while I’m away',exact:true});
  await expect(toggle).toBeEnabled();const before=await toggle.isChecked();
  await page.route(endpoint,held);await toggle.click();await expect(toggle).toBeDisabled();
  await expect(toggle).toBeEnabled({timeout:20000});expect(posts).toBe(1);expect(await toggle.isChecked()).toBe(before);
  await page.screenshot({path:info.outputPath('updates-recovered-'+width+'.png')});
  release();await page.unroute(endpoint,held);
 }finally{release();await page.goto('about:blank',{waitUntil:'commit'}).catch(()=>{});await logout();}
});

test('focused Trust and Sponsor forms keep their fields readable and GPS explains unavailable setup',async({page},info)=>{
 const width=info.project.name.includes('mobile')?320:1440;
 test.setTimeout(90000);await page.setViewportSize({width,height:width===320?800:960});
 const db=localAuditService(),actor=await auditIdentity(db,'admin@loadgistic.local'),logout=await localSupportLogin(page,actor.id);
 try{
  await page.goto('/admin/reviews?tab=documents',{waitUntil:'load'});
  const opener=page.getByRole('button',{name:'Review document',exact:true}).first();await opener.click();
  const review=page.getByRole('dialog',{name:'Review document',exact:true}),note=review.getByLabel('Review note',{exact:true});
  await expect(note).toBeVisible();const dimensions=await note.evaluate(input=>({width:input.getBoundingClientRect().width,parent:input.closest('dialog')!.getBoundingClientRect().width}));
  expect(dimensions.width).toBeGreaterThan(dimensions.parent*.75);
  await note.fill('A clear full-width note');
  for(const label of ['Approve','Request more information','Reject'])await expect(review.getByRole('button',{name:label,exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('review-form-readable-'+width+'.png')});await page.keyboard.press('Escape');await expect(opener).toBeFocused();
  await page.goto('/admin/featured?panel=sponsors',{waitUntil:'load'});await page.getByRole('button',{name:'Schedule sponsor',exact:true}).click();
  const sponsor=page.getByRole('dialog',{name:'Schedule sponsor',exact:true});
  await expect(sponsor.getByRole('combobox',{name:'Transporter',exact:true})).toBeVisible();
  if(width>600){
   for(const id of ['#sponsor-kind','#sponsor-provider'])expect((await sponsor.locator(id).boundingBox())!.width).toBeGreaterThan(id==='#sponsor-provider'?500:250);
   for(const label of ['Starts','Ends'])expect((await sponsor.locator(label==='Starts'?'#sponsor-start':'#sponsor-end').boundingBox())?.width||0).toBeGreaterThan(240);
  }
  await page.screenshot({path:info.outputPath('sponsor-form-readable-'+width+'.png')});
  await sponsor.getByRole('combobox',{name:'Sponsor type',exact:true}).selectOption('ADVERTISER');
  await expect(sponsor.getByLabel('Business name',{exact:true})).toBeVisible();
  await expect(sponsor.getByLabel('Short description',{exact:true})).toBeVisible();
  const start=sponsor.locator('#sponsor-start');await start.click();
  const calendar=page.getByRole('dialog',{name:'Choose date',exact:true});await expect(calendar).toBeVisible();
  await page.keyboard.press('Escape');await expect(calendar).toHaveCount(0);await expect(sponsor).toBeVisible();await expect(start).toBeFocused();
  await page.screenshot({path:info.outputPath('sponsor-advertiser-readable-'+width+'.png')});
  await page.keyboard.press('Escape');
  await page.goto('/admin/devices?q=BlueLine',{waitUntil:'load'});
  await page.getByRole('navigation',{name:'Transporters',exact:true}).getByRole('link',{name:'BlueLine Transport PLC'}).click();
  await page.getByRole('button',{name:'Add GPS device',exact:true}).click();
  const gps=page.getByRole('dialog',{name:'Add GPS device',exact:true});
  await expect(gps.getByRole('combobox',{name:'Tracker type',exact:true})).toBeDisabled();await expect(gps.getByText('Example GPS setup is unavailable.',{exact:true})).toBeVisible();
  await expect(gps.getByRole('button',{name:'Add GPS device',exact:true})).toBeDisabled();await page.screenshot({path:info.outputPath('gps-unavailable-'+width+'.png')});
 }finally{await page.goto('about:blank',{waitUntil:'commit'}).catch(()=>{});await logout();}
});

test('driver location remains visible from a fresh compact entry through viewport changes',async({page},info)=>{
 test.setTimeout(90000);await page.setViewportSize({width:320,height:800});
 const db=localAuditService(),actor=await auditIdentity(db,'company-driver@loadgistic.local'),logout=await localSupportLogin(page,actor.id);
 try{
  await page.goto('/app/home',{waitUntil:'load'});
  const map=page.getByTestId('capacity-summary').locator('.leaflet-container');
  await expect(map).toBeVisible();await expect(map.locator('.leaflet-tile-loaded').first()).toBeVisible();
  const marker=map.locator('.capacity-setting-truck-marker');await expect(marker).toBeVisible();
  async function inView(){await expect.poll(async()=>{const host=await map.boundingBox(),point=await marker.boundingBox();return Boolean(host&&point&&point.x>=host.x&&point.x+point.width<=host.x+host.width&&point.y>=host.y&&point.y+point.height<=host.y+host.height);},{timeout:10000}).toBe(true);}
  await inView();
  const planned=page.getByRole('button',{name:'Planned route',exact:true});await planned.click();
  const plan=page.getByRole('dialog',{name:'Planned route',exact:true});await expect(plan).toBeVisible();
  await expect(plan.locator('.trip-route-loading')).toHaveCount(0);
  await expect(plan.locator('.trip-route-row:not(.trip-route-current)')).toHaveCount(1);
  await page.screenshot({path:info.outputPath('driver-single-planned-route-320.png')});await page.keyboard.press('Escape');await expect(plan).toHaveCount(0);
  await inView();await page.screenshot({path:info.outputPath('driver-fresh-320.png')});
  await page.setViewportSize({width:1440,height:960});await inView();await page.screenshot({path:info.outputPath('driver-wide-1440.png')});
  await page.setViewportSize({width:320,height:800});await inView();await page.screenshot({path:info.outputPath('driver-resized-320.png')});
  await page.goto('/app/fleet/new',{waitUntil:'load'});await expect(page).toHaveURL(url=>url.pathname==='/app/home');
  await expect(page.getByTestId('capacity-summary')).toBeVisible();await expect(page.getByRole('button',{name:'Current capacity',exact:true})).toBeEnabled();
  await expect(page.getByRole('button',{name:'Add vehicle',exact:true})).toHaveCount(0);
  writeFileSync(info.outputPath('route-results.json'),JSON.stringify([{role:'Employed driver',width:320,requested:'/app/fleet/new',final:page.url(),outcome:'Authorized driver home; fleet creation denied',positive:'capacity-summary and Current capacity enabled'}],null,2));
 }finally{await page.goto('about:blank',{waitUntil:'commit'}).catch(()=>{});await logout();}
});

test('visitor Discover and Dispatch maps finish their real data and tiles before review',async({page},info)=>{
 const width=info.project.name.includes('mobile')?320:1440;
 test.setTimeout(90000);await page.setViewportSize({width,height:width===320?800:960});
 async function ready(){
  const map=page.locator('.leaflet-container').first();await expect(map).toBeVisible();
  await expect(page.locator('.map-loading-indicator,.public-feed-overlay.loading').filter({visible:true})).toHaveCount(0);
  await expect(map.locator('.leaflet-tile-loaded').first()).toBeVisible({timeout:30000});
  await expect.poll(()=>map.locator('.leaflet-marker-icon').evaluateAll(markers=>markers.some(marker=>{
   const box=marker.getBoundingClientRect(),host=marker.closest('.leaflet-container')!.getBoundingClientRect();
   return box.width>0&&box.height>0&&box.left<host.right&&box.right>host.left&&box.top<host.bottom&&box.bottom>host.top;
  })),{timeout:30000}).toBe(true);
  expect(await map.locator('.leaflet-tile-loaded').first().evaluate(tile=>{
   const image=tile as HTMLImageElement;return image.complete&&image.naturalWidth>=128&&image.src.includes('tile.openstreetmap.org/');
  })).toBe(true);
 }
 await page.goto('/?view=directory',{waitUntil:'load'});await ready();
 await page.screenshot({path:info.outputPath('discover-data-tiles-ready-'+width+'.png')});
 const directory=page.getByTestId('transporter-directory');
 await directoryResultsButton(directory).click();
 await directory.getByRole('textbox',{name:'Search transporters',exact:true}).fill('sheger-freight-network-01');
 await directory.getByRole('button',{name:'Sheger Freight Network',exact:true}).click();
 await ready();
 await expandPhoneDirectoryDetails(directory.getByTestId('directory-provider-card'));
 await expect(directory.getByTestId('directory-fleet-list')).toBeVisible();
 await page.screenshot({path:info.outputPath('discover-selected-fleet-'+width+'.png')});
 await page.goto('/?view=private',{waitUntil:'load'});await ready();
 await page.screenshot({path:info.outputPath('dispatch-data-tiles-ready-'+width+'.png')});
 const feed=await page.request.get('/api/public/capacity?exampleLocations=1');expect(feed.status()).toBe(200);
 const rows=(await feed.json()).items;expect(rows.length).toBeGreaterThan(0);expect(rows.every((row:{account_is_demo:boolean})=>row.account_is_demo===true)).toBe(true);
});

test('business Account keeps Team and personal settings in focused tasks with real invitation readback',async({page},info)=>{
 test.setTimeout(120000);const width=info.project.name.includes('mobile')?320:1440;await page.setViewportSize({width,height:width===320?800:960});
 const owned=await fixture(page,info),endpoint='/api/business-workspaces/'+owned.workspace.id,email=owned.workspace.handle+'-teammate@loadgistic.local';
 try{
  await page.goto('/app/business/account',{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('button',{name:'Manage documents',exact:true})).toBeVisible({timeout:30000});await expect(page.getByRole('button',{name:'Invite teammate',exact:true})).toHaveCount(0);
  const teamButton=page.getByRole('button',{name:'Team',exact:true});await expect(teamButton).toBeInViewport();await teamButton.click();const team=page.getByRole('dialog',{name:'Team',exact:true});await expect(team).toBeVisible();
  await team.getByRole('button',{name:'Invite teammate',exact:true}).click();const invite=page.getByRole('dialog',{name:'Invite teammate',exact:true});await invite.getByLabel('Email address',{exact:true}).fill(email);
  const sent=page.waitForResponse(r=>new URL(r.url()).pathname===endpoint&&r.request().method()==='POST');await invite.getByRole('button',{name:'Send invitation',exact:true}).click();expect((await sent).status()).toBe(200);await expect(invite).not.toBeVisible();await expect(team.getByText(email,{exact:true})).toBeVisible();await expect(team.getByRole('status')).toBeVisible();
  let saved=await (await page.request.get(endpoint)).json();expect(saved.invitations.filter((row:any)=>row.email===email)).toHaveLength(1);await page.screenshot({path:info.outputPath('business-team-saved-'+width+'.png')});
  const revoked=page.waitForResponse(r=>new URL(r.url()).pathname===endpoint&&r.request().method()==='POST');await team.getByRole('button',{name:'Revoke invitation',exact:true}).click();expect((await revoked).status()).toBe(200);await expect(team.getByText(email,{exact:true})).toHaveCount(0);saved=await (await page.request.get(endpoint)).json();expect(saved.invitations.filter((row:any)=>row.email===email)).toHaveLength(0);
  await team.getByRole('button',{name:'Overview',exact:true}).click();await expect(team).not.toBeVisible();await expect(teamButton).toBeFocused();
  const personalButton=page.getByRole('button',{name:'Your account',exact:true});await personalButton.click();const account=page.getByRole('dialog',{name:'Account',exact:true});await expect(account).toBeVisible();await account.getByRole('button',{name:'Edit your details',exact:true}).click();const personal=page.getByRole('dialog',{name:'Your account',exact:true});await expect(personal.getByLabel('First name',{exact:true})).toBeVisible();await personal.getByRole('button',{name:'Close',exact:true}).click();await expect(personal).not.toBeVisible();await expect(account).toBeVisible();await expect(account.getByRole('button',{name:'Edit your details',exact:true})).toBeFocused();await account.getByRole('button',{name:'Overview',exact:true}).click();await expect(personalButton).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.screenshot({path:info.outputPath('business-account-compact-'+width+'.png')});
 }finally{await owned.cleanup();}
});
