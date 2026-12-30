import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {writeFileSync,readFileSync} from 'node:fs';
import sharp from 'sharp';
import {test,expect} from './browser-test';
import {checked,localAuditService} from './audit-helpers';
import {registeredTrackingOwner,trackingFixtureLoopback} from './tracking-session-fixtures';
import {localSupportLogin} from './provider-support-helper';
import {localDatabase} from './tracking-local-database';
import {reviewLocalBusinessDocument} from './business-verification-helper';
import {expectSettledSheet} from './capacity-drawer-helper';

const types=['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'];
const labels=['Business owner National ID','Business license','Business location proof'];
for(const kind of ['BROKER','SHIPPER'])test(kind+' owner supplies all three documents before dispatch activates',async({page},info)=>{
 test.setTimeout(180000);
 const width=info.project.name.includes('mobile')?320:1440;
 await page.setViewportSize({width,height:width===320?800:960});
 const db=localAuditService(),suffix=randomUUID().slice(0,8),handle='policy-'+suffix,name='Pilot '+kind+' '+suffix;
 await page.context().setExtraHTTPHeaders({'x-forwarded-for':trackingFixtureLoopback(suffix)});
 const actor=await registeredTrackingOwner(db,handle+'@loadgistic.local');if(!actor.created)throw Error('NEW_POLICY_ACTOR_REQUIRED');
 checked(await db.from('profiles').update({first_name:null,last_name:null}).eq('id',actor.id));
 const workspace=checked(await db.rpc('business_workspace_create',{actor_user_id:actor.id,command:{kind:'BROKER',name,handle}}));
 if(kind==='SHIPPER'){
  // Existing enterprise evidence must stay covered after new enterprise signup
  // is retired. Restore only this new local fixture, before document snapshots.
  const sql=`begin;set local lock_timeout='5s';set local statement_timeout='10s';do $historical$
  begin
   if not exists(select 1 from auth.users where id='${actor.id}' and email='${handle}@loadgistic.local'
     and raw_app_meta_data->>'fixture_source'='loadgistic' and raw_app_meta_data->>'fixture_key' like 'tracking-owner-%')
    or exists(select 1 from public.verification_requests where subject_type='BUSINESS_WORKSPACE' and subject_id='${workspace.id}')
    then raise exception 'EXACT_HISTORICAL_POLICY_FIXTURE_REQUIRED';end if;
   update public.business_workspaces b set kind='SHIPPER'
    where b.id='${workspace.id}' and b.handle='${handle}' and b.kind='BROKER'
     and public.business_workspace_permission('${actor.id}',b.id,'OWNER');
   if not found then raise exception 'EXACT_HISTORICAL_POLICY_FIXTURE_REQUIRED';end if;
  end $historical$;commit;`;
  execFileSync('docker',['exec',localDatabase(),'psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',sql],{timeout:15000,stdio:'pipe'});
 }
 const logout=await localSupportLogin(page,actor.id),endpoint='/api/business-workspaces/'+workspace.id+'/documents';
 const receipt:any={kind,width,actorId:actor.id,workspaceId:workspace.id,requests:[],stages:[]};
 const record=(stage:string)=>{receipt.stages.push(stage);writeFileSync(info.outputPath('policy-outcome.json'),JSON.stringify(receipt,null,2));};
 async function capture(label:string){await expect(page.locator('.public-header').filter({visible:true})).toHaveCount(1);await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));await page.screenshot({path:info.outputPath(label+'.png'),animations:'disabled'});}
 async function closedCapacity(){expect((await page.request.get('/api/business-workspaces/'+workspace.id+'/capacity')).status()).toBe(403);await expect(page.getByRole('heading',{name:'Activate your dispatch network',exact:true})).toBeVisible();await expect(page.locator('.leaflet-container')).toHaveCount(0);}
 try{
  await page.goto('/?view=private',{waitUntil:'load'});await closedCapacity();const checklist=page.getByRole('list',{name:'Required business documents',exact:true});await expect(checklist.getByText('Required',{exact:true})).toHaveCount(3);await capture('three-required-'+width);record('all-three-required-network-denied');
  if(width===320){
   const catalog=JSON.parse(readFileSync('src/lib/i18n/messages/om.json','utf8'));
   await page.context().addCookies([{name:'loadgistic_language',value:'om',url:'http://127.0.0.1:3100'}]);await page.reload({waitUntil:'load'});
   await expect(page.getByRole('list',{name:catalog['Required business documents'],exact:true})).toBeVisible();await page.getByRole('button',{name:catalog['Submit document'],exact:true}).click();
   const localized=page.getByRole('dialog',{name:catalog['Business documents'],exact:true});await expect(localized.getByText(name,{exact:true})).toBeVisible();await expect(localized.getByText('@'+handle,{exact:true})).toBeVisible();await expect(localized.getByRole('button',{name:catalog.Close,exact:true})).toBeInViewport();expect(await localized.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);await capture('missing-owner-name-om-'+width);
   await page.context().addCookies([{name:'loadgistic_language',value:'en',url:'http://127.0.0.1:3100'}]);await page.reload({waitUntil:'load'});await closedCapacity();record('longer-language-phone-title-close-and-owner-context');
  }
  await page.getByRole('button',{name:'Submit document',exact:true}).click();let dialog=page.getByRole('dialog',{name:'Business documents',exact:true});
  await expect(dialog.getByText(name,{exact:true})).toBeVisible();await expect(dialog.getByText('@'+handle,{exact:true})).toBeVisible();await expect(dialog.getByLabel('Choose file',{exact:true})).toBeDisabled();await expect(dialog.getByRole('button',{name:'Send for review',exact:true})).toBeDisabled();
  await capture('missing-owner-name-'+width);await dialog.getByRole('link',{name:'Edit account details',exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/app/business/account'&&url.searchParams.get('edit')==='personal');
  const personal=page.getByRole('dialog',{name:'Your account',exact:true});await expect(personal.getByLabel('First name',{exact:true})).toBeVisible();await expect(personal.getByLabel('Username',{exact:true})).toHaveCount(0);await personal.getByLabel('First name',{exact:true}).fill('Pilot owner');
  const savedName=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/account/details'&&r.request().method()==='POST');await personal.getByRole('button',{name:'Save account details',exact:true}).click();expect((await savedName).status()).toBe(200);await expect(personal.getByRole('status')).toContainText('Account details saved.');await capture('owner-name-saved-'+width);await personal.getByRole('button',{name:'Close',exact:true}).click();await expect(personal).toHaveCount(0);await expect(page).toHaveURL(url=>url.pathname==='/app/business/account'&&!url.searchParams.has('edit')&&url.hash==='#business-documents');
  await expect.poll(async()=>{const response=await page.request.get(endpoint);return(await response.json()).managerName;}).toBe('Pilot owner');record('existing-private-name-task-saved-no-personal-username');
  const png=await sharp({create:{width:128,height:96,channels:3,background:'#1645b7'}}).png().toBuffer();
  for(let index=0;index<types.length;index++){
   await page.goto('/?view=private',{waitUntil:'load'});await closedCapacity();await page.getByRole('button',{name:'Submit document',exact:true}).click();dialog=page.getByRole('dialog',{name:'Business documents',exact:true});await dialog.getByRole('combobox',{name:'Document type',exact:true}).selectOption(types[index]);
   await expect(dialog.getByLabel('Document name',{exact:true})).toHaveValue(labels[index]);await expect(dialog.getByLabel('Choose file',{exact:true})).toBeEnabled();await dialog.getByLabel('Choose file',{exact:true}).setInputFiles({name:'fictional-'+types[index]+'.png',mimeType:'image/png',buffer:png});
   const close=dialog.getByRole('button',{name:'Close',exact:true});
   await expectSettledSheet(close);
   const box=await close.boundingBox();
   expect(box!.width).toBeGreaterThanOrEqual(44);
   expect(box!.height).toBeGreaterThanOrEqual(44);
   expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
   await capture('upload-'+types[index]+'-'+width);
   const upload=page.waitForResponse(r=>new URL(r.url()).pathname===endpoint&&r.request().method()==='POST');await dialog.getByRole('button',{name:'Send for review',exact:true}).click();const response=await upload;expect(response.status()).toBe(200);const value=await response.json();expect(value.ok).toBe(true);expect(value.id).toMatch(/^[a-f0-9-]{36}$/i);receipt.requests.push({id:value.id,type:types[index],bytes:png.length});await expect(dialog).toHaveCount(0);await expect(checklist.getByText('Awaiting review',{exact:true})).toHaveCount(1);await closedCapacity();await capture('awaiting-'+types[index]+'-'+width);record('pending-'+types[index]+'-denies-network');
   await reviewLocalBusinessDocument(db,actor.id,workspace.id,value.id);await page.getByRole('button',{name:'Check review status',exact:true}).click();
   // The third approval intentionally replaces the activation checklist with
   // Dispatch. Read the current owner-bound evidence instead of racing an
   // intermediate three-Approved frame that no longer belongs to the task.
   if(index<2)await expect(checklist.getByText('Approved',{exact:true})).toHaveCount(index+1);
   else{
    const saved=await page.request.get(endpoint);expect(saved.status()).toBe(200);const current=await saved.json();
    expect(current).toMatchObject({workspaceId:workspace.id,canManage:true,managerName:'Pilot owner'});
    for(const type of types)expect(current.documents.find((doc:any)=>doc.type===type)).toMatchObject({type,verified:true,expired:false});
    for(const request of receipt.requests)expect(current.requests.find((doc:any)=>doc.id===request.id)).toMatchObject({id:request.id,type:request.type,subjectId:workspace.id,subjectKind:'BUSINESS_WORKSPACE',status:'APPROVED',stale:false});
    receipt.currentOwnerDocuments=types.map(type=>({type,verified:true}));record('all-three-current-owner-documents-persist');
   }
   if(index<2){await closedCapacity();await capture('approved-'+types[index]+'-still-blocked-'+width);record('approved-'+types[index]+'-insufficient-alone');}
  }
  await expect(page.getByRole('heading',{name:'Activate your dispatch network',exact:true})).toHaveCount(0);await expect(page.locator('.leaflet-container')).toBeVisible();const capacity=await page.request.get('/api/business-workspaces/'+workspace.id+'/capacity');expect(capacity.status()).toBe(200);receipt.capacity=await capacity.json();await capture('all-three-activated-'+width);record('only-third-current-approved-document-activates-network');
 }catch(error){receipt.failure=String(error);record('failure');await page.screenshot({path:info.outputPath('failure.png')}).catch(()=>{});throw error;}
 finally{
  await page.goto('about:blank').catch(()=>{});await logout();const identity=checked(await db.auth.admin.getUserById(actor.id)).user;
  if(identity.email!==handle+'@loadgistic.local'||identity.app_metadata?.fixture_source!=='loadgistic'||!String(identity.app_metadata?.fixture_key).startsWith('tracking-owner-'))throw Error('EXACT_POLICY_FIXTURE_REQUIRED');
  const directory=checked(await db.rpc('business_workspace_directory',{actor_user_id:actor.id,target_workspace_id:workspace.id}));if(directory.workspace.id!==workspace.id||directory.workspace.handle!==handle||directory.workspace.membershipRole!=='OWNER'||directory.members.some((member:any)=>member.userId!==actor.id))throw Error('POLICY_WORKSPACE_SCOPE_CHANGED');
  const docs=checked(await db.from('verification_requests').select('id,storage_path').eq('subject_id',workspace.id).eq('submitted_by',actor.id));
  for(const doc of docs){if(!doc.storage_path.startsWith('supabase://verification/verification/'))throw Error('EXACT_POLICY_FILE_SCOPE_REQUIRED');checked(await db.storage.from('verification').remove([doc.storage_path.slice('supabase://verification/'.length)]));}
  const ids=docs.map((doc:any)=>"'"+doc.id+"'").join(',')||'null';
  const sql=`begin;set local lock_timeout='5s';do $scope$ begin
  if not exists(select 1 from auth.users where id='${actor.id}' and email='${handle}@loadgistic.local' and raw_app_meta_data->>'fixture_source'='loadgistic' and raw_app_meta_data->>'fixture_key' like 'tracking-owner-%') or not exists(select 1 from public.business_workspaces where id='${workspace.id}' and handle='${handle}') or not exists(select 1 from public.business_workspace_members where workspace_id='${workspace.id}' and user_id='${actor.id}' and role='OWNER' and active) or exists(select 1 from public.business_workspace_members where workspace_id='${workspace.id}' and user_id<>'${actor.id}') or exists(select 1 from public.account_connections where requester_id='${workspace.id}' or recipient_id='${workspace.id}') then raise exception 'EXACT_POLICY_CLEANUP_REQUIRED';end if;
  delete from public.audit_logs where actor_user_id='${actor.id}' or entity_id in(${ids});delete from public.verification_requests where subject_id='${workspace.id}' and submitted_by='${actor.id}';delete from public.business_workspace_selections where workspace_id='${workspace.id}';delete from public.business_workspace_audit where workspace_id='${workspace.id}';delete from public.business_workspace_invitations where workspace_id='${workspace.id}';delete from public.business_workspace_members where workspace_id='${workspace.id}' and user_id='${actor.id}';delete from public.business_workspaces where id='${workspace.id}' and handle='${handle}';end $scope$;commit;`;
  execFileSync('docker',['exec',localDatabase(),'psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',sql],{timeout:20000,stdio:'pipe'});checked(await db.auth.admin.deleteUser(actor.id));receipt.cleaned=true;record('exact-fixture-removed');
 }
});
