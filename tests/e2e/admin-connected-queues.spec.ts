import {test,expect as baseExpect} from './browser-test';
import {randomUUID} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import {auditAccountPath,createAuditUser,localAuditService,auditFleetProvider,checked} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {adminQueueEvidence} from '../../scripts/lib/browser-workflow-evidence.mjs';
// These assertions wait for streamed authorized/denied pages. Dedicated
// performance gates retain their own bounds; the total case bound stays120s.
const expect=baseExpect.configure({timeout:20000});

async function failureEvidence(page:any,info:any,stage:string,error:unknown,pageErrors:string[]){
 // Capture is best-effort and cannot replace the original workflow failure.
 let recordCards=null,notFound=null;
 try{recordCards=await page.locator('.admin-operation-record-card').count();notFound=await page.getByRole('heading',{name:'Page not found',exact:true}).count();}catch{}
 const evidence=adminQueueEvidence({title:info.title,project:info.project.name,stage,pageUrl:page.url(),error,recordCards,notFound,pageErrors});
 if(!evidence)return;
 console.log('CI_BROWSER_WORKFLOW_EVIDENCE '+JSON.stringify(evidence));
 try{
  const file=info.outputPath('sanitized-failure-stage.json');mkdirSync(path.dirname(file),{recursive:true});writeFileSync(file,JSON.stringify(evidence,null,2)+'\n');
 }catch{/* CI retains the same typed stdout record. */}
}

async function settledLocalLogin(page:any,id:string){
 // End the previous actor's application document before replacing its cookies.
 // This is scoped to these synthetic cases; the shared helper stays unchanged.
 await page.goto('about:blank');
 return localSupportLogin(page,id);
}

// Exact disposable local records; these checks never submit moderation or erasure.
test.use({trace:'off',screenshot:'off'});
async function identity(db:SupabaseClient,ids:string[],role:'ADMIN'|'SUPPORT'|'DRIVER',permissions:Record<string,boolean>={}){
 const email=`admin-queue-${randomUUID()}@example.test`;
 const id=checked(await createAuditUser(db,{email,email_confirm:true})).user.id;ids.push(id);
 checked(await db.from('profiles').update({role,active:true,full_name:`Synthetic ${role.toLowerCase()} reviewer`}).eq('id',id));
 if(role==='SUPPORT')checked(await db.from('support_agent_profiles').insert({user_id:id,active:true,available:false,can_manage_support:false,...permissions}));
 return id;
}
async function cleanIdentities(db:SupabaseClient,ids:string[]){
 for(const id of ids){
  checked(await db.from('audit_logs').delete().eq('actor_user_id',id));
  checked(await db.from('audit_logs').delete().eq('entity_id',id));
  checked(await db.auth.admin.deleteUser(id));
 }
}

test('retired staff capacity feed cannot expose records and the public map remains available',async({page},info)=>{
 test.setTimeout(120000);const db=localAuditService(),ids:string[]=[];let stage='SETUP';let logout:(()=>Promise<unknown>)|undefined;
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.name));
 try{
  const admin=await identity(db,ids,'ADMIN');logout=await settledLocalLogin(page,admin);
  stage='RETIRED_PAGE';await page.goto('/admin/capacity-network?status=EMPTY&status=PARTIAL&q=Synthetic%20transporter');
  // A streamed Next.js notFound can return the shell with HTTP 200 while
  // rendering the 404 state. Assert the actual page and the 410 API below.
  await expect(page.getByRole('heading',{name:'Page not found',exact:true})).toBeVisible();
  await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0);
  stage='RETIRED_API';const retiredApi=await page.request.get('/api/admin/capacity-network?status=EMPTY&status=PARTIAL');
  expect(retiredApi.status()).toBe(410);
  expect((await retiredApi.json()).error.code).toBe('PLATFORM_CAPACITY_RETIRED');
  expect(retiredApi.headers()['cache-control']).toContain('no-store');
  // Reload cannot revive the old privileged feed or silently broaden access.
  stage='RELOAD_DENIAL';await page.reload();await expect(page.getByRole('heading',{name:'Page not found',exact:true})).toBeVisible();
  stage='PUBLIC_MAP';await page.goto('/');await expect(page.locator('.leaflet-container')).toBeVisible();
  const invalid=await page.request.get('/api/public/capacity?status=EMPTY&status=PARTIAL');expect(invalid.status()).toBe(400);
  await page.screenshot({path:info.outputPath('retired-admin-feed-public-map.png'),scale:'css'});
  expect(errors).toEqual([]);
 }catch(error){await failureEvidence(page,info,stage,error,errors);throw new Error('RETIRED_CAPACITY_ROUTE_WORKFLOW_FAILED: '+stage,{cause:error});}
 finally{await logout?.();await cleanIdentities(db,ids);}
});

test('Driver Open owner reaches its exact fleet and retains delegated workspace denial',async({page},info)=>{
 test.setTimeout(120000);const db=localAuditService(),ids:string[]=[];let owner:Awaited<ReturnType<typeof auditFleetProvider>>|undefined,stage='SETUP';const logouts:Array<()=>Promise<unknown>>=[];
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.name));
 try{
  owner=await auditFleetProvider(db,'admin-owner-link');const driver=await identity(db,ids,'DRIVER'),admin=await identity(db,ids,'ADMIN');
  checked(await db.from('organization_members').insert({organization_id:owner.organization_id,user_id:driver,membership_role:'DRIVER'}));
  checked(await db.from('drivers').insert({organization_id:owner.organization_id,user_id:driver,name:'Synthetic assigned driver'}));
  stage='ADMIN_DRIVER';logouts.push(await settledLocalLogin(page,admin));await page.goto(`/admin/operations/drivers/${driver}`);
  const details=page.locator('.admin-operation-record-card');await expect(details).toBeVisible();
  const ownerLink=details.getByRole('link',{name:'Open owner',exact:true});await expect(ownerLink).toHaveAttribute('href',`/admin/operations/workspaces/${owner.organization_id}?kind=ORGANIZATION`);
  await details.screenshot({path:info.outputPath('driver-owner-link.png')});await ownerLink.click();
  stage='EXACT_OWNER';await expect(page).toHaveURL(new RegExp(`/admin/operations/workspaces/${owner.organization_id}\\?kind=ORGANIZATION$`));await expect(details).toBeVisible();
  await expect(page.getByRole('heading',{name:`Audit fleet ${owner.suffix}`,exact:true})).toBeVisible();
  await expect(details).toContainText(`@admin-owner-link-${owner.suffix}`);await details.screenshot({path:info.outputPath('driver-exact-owner.png')});
  const operations=await identity(db,ids,'SUPPORT',{can_manage_operations:true});stage='DELEGATED_DRIVER';logouts.push(await settledLocalLogin(page,operations));await page.goto(`/admin/operations/drivers/${driver}`);
  await expect(details).toBeVisible();await expect(details.getByRole('link',{name:'Open owner',exact:true})).toHaveCount(0);
  await page.goto(`/admin/operations/workspaces/${owner.organization_id}?kind=ORGANIZATION`);
  stage='WORKSPACE_DENIED';await expect(page).toHaveURL(/\/admin\/operations$/);await expect(page.getByRole('heading',{name:'Platform Records',exact:true})).toBeVisible();await expect(details).toHaveCount(0);
  expect(errors).toEqual([]);
 }catch(error){await failureEvidence(page,info,stage,error,errors);throw new Error('ADMIN_DRIVER_OWNER_WORKFLOW_FAILED: '+stage,{cause:error});}
 finally{
  for(const logout of logouts)await logout();await cleanIdentities(db,ids);
  if(owner){checked(await db.from('audit_logs').delete().eq('actor_user_id',owner.id));checked(await db.from('audit_logs').delete().eq('entity_id',owner.organization_id));checked(await db.auth.admin.deleteUser(owner.id));checked(await db.from('organizations').delete().eq('id',owner.organization_id));}
 }
});

test('Content and deletion overflow pages recover saved synthetic cases with unchanged controls',async({page},info)=>{
 test.setTimeout(120000);const db=localAuditService(),ids:string[]=[],reportId=randomUUID(),requestId=randomUUID();let owner:Awaited<ReturnType<typeof auditFleetProvider>>|undefined,stage='SETUP';const logouts:Array<()=>Promise<unknown>>=[];
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.name));
 try{
  owner=await auditFleetProvider(db,'admin-queue-page');const admin=await identity(db,ids,'ADMIN'),subject=await identity(db,ids,'DRIVER');
  checked(await db.from('content_reports').insert({id:reportId,organization_id:owner.organization_id,handle:`admin-queue-page-${owner.suffix}`,category:'PROFILE',detail:`Synthetic queue case ${reportId}`,reporter_digest:randomUUID().replaceAll('-','').repeat(2),created_at:'2099-01-01T00:00:00Z'}));
  checked(await db.from('account_deletion_requests').insert({id:requestId,subject_user_id:subject,requested_at:'1900-01-01T00:00:00Z',review_due_at:'1900-01-31T00:00:00Z'}));
  logouts.push(await settledLocalLogin(page,admin));stage='CONTENT_OVERFLOW';await page.goto('/admin/reviews/content?page=99999');
  const report=page.locator('section').filter({has:page.getByText(`Synthetic queue case ${reportId}`,{exact:true})});await expect(report).toBeVisible();await report.getByRole('button',{name:'Review report',exact:true}).click();
  for(const name of ['Hide reported content','Dismiss report'])await expect(report.getByRole('button',{name,exact:true})).toBeVisible();
  await expect(page.getByText('No content reports yet.',{exact:true})).toHaveCount(0);await expect(page.getByRole('link',{name:'Previous',exact:true})).toHaveCount(0);const reportDialog=report.getByRole('dialog',{name:'Review content report',exact:true});await reportDialog.screenshot({path:info.outputPath('content-review-controls.png')});await reportDialog.getByRole('button',{name:'Cancel',exact:true}).click();await expect(reportDialog).toHaveCount(0);await report.screenshot({path:info.outputPath('content-overflow-recovered.png')});
  stage='PRIVACY_OVERFLOW';await page.goto('/admin/privacy?page=99999');const request=page.locator(`section[data-request-id="${requestId}"]`);await expect(request).toBeVisible();
  await expect(request.getByRole('link',{name:'Review account',exact:true})).toHaveAttribute('href',await auditAccountPath(db,admin,subject));
  await request.getByRole('button',{name:'Process deletion request',exact:true}).click();await expect(request.getByRole('checkbox')).toHaveAttribute('required','');await expect(request.getByLabel('Type DELETE to confirm')).toHaveAttribute('pattern','DELETE');await expect(request.getByRole('dialog',{name:'Process deletion request',exact:true}).getByRole('button',{name:'Process deletion request',exact:true})).toBeVisible();
  await expect(page.getByText('No deletion requests yet.',{exact:true})).toHaveCount(0);await expect(page.getByRole('link',{name:'Previous',exact:true})).toHaveCount(0);const deletionDialog=request.getByRole('dialog',{name:'Process deletion request',exact:true});await deletionDialog.screenshot({path:info.outputPath('privacy-review-controls.png')});await deletionDialog.getByRole('button',{name:'Cancel',exact:true}).click();await expect(deletionDialog).toHaveCount(0);await request.screenshot({path:info.outputPath('privacy-overflow-recovered.png')});
  stage='PRIVACY_ATTENTION';await page.goto('/admin/attention');
  const caseUrl=`/admin/privacy?case=${requestId}`;
  await page.locator(`a[href="${caseUrl}"]`).click();
  await expect(page.locator('section[data-request-id]')).toHaveCount(1);
  await expect(request).toBeVisible();
  await page.goto(`${caseUrl}&page=99999`);
  await expect(request).toBeVisible();
  await expect(page.getByRole('link',{name:'Account deletion requests',exact:true})).toHaveAttribute('href','/admin/privacy');
  const incomplete=await page.request.post(`/api/admin/privacy/${requestId}?detail=1`,{form:{reviewed:'yes',confirmation:'CANCEL'},maxRedirects:0});
  const result=new URL(incomplete.headers().location, 'http://127.0.0.1:3100');
  expect(result.searchParams.get('case')).toBe(requestId);
  expect(result.searchParams.get('error')).toBe('Review the exact request and confirm DELETE.');
  stage='WORKSPACE_CORRECTION';
  const workspaceList='/admin/operations?'+new URLSearchParams({view:'WORKSPACES',q:owner.suffix,page:'1'});
  await page.goto(workspaceList);
  await expect(page.getByLabel('Search organizations and profiles',{exact:true})).toHaveValue(owner.suffix);
  const workspace=page.locator('.admin-record-list article').filter({hasText:owner.suffix});
  await workspace.getByRole('link',{name:'Open',exact:true}).click();
  const edit=page.getByRole('button',{name:'Edit account name',exact:true});
  await expect(edit).toBeInViewport({ratio:1});
  await edit.click();
  const correction=page.getByRole('dialog',{name:'Edit account name',exact:true});
  const correctedName='Corrected synthetic fleet '+owner.suffix;
  await correction.getByLabel('Account name',{exact:true}).fill(correctedName);
  await correction.getByLabel('Reason',{exact:true}).fill('Verify scoped return after correction');
  await correction.getByRole('button',{name:'Save account name',exact:true}).click();
  await expect(page.getByText('Business name corrected.',{exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:correctedName,exact:true})).toBeVisible();
  expect(checked(await db.from('organizations').select('name').eq('id',owner.organization_id).single()).name).toBe(correctedName);
  await page.locator('.page-header').getByRole('link',{name:'Workspaces',exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/admin/operations'&&url.searchParams.get('q')===owner!.suffix&&url.searchParams.get('page')==='1');
  await expect(workspace.getByText(correctedName,{exact:true})).toBeVisible();
  stage='INVALID_PAGE';await page.goto('/admin/privacy?page=1.5');await expect(request).toBeVisible();await page.goto('/admin/reviews/content?page=1.5');await expect(report).toBeVisible();
  const trust=await identity(db,ids,'SUPPORT',{can_manage_trust:true});stage='TRUST_SCOPE';logouts.push(await settledLocalLogin(page,trust));await page.goto('/admin/reviews/content?page=99999');await expect(report).toBeVisible();
  await page.goto('/admin/privacy?page=99999');await expect(page).toHaveURL(/\/admin\/reviews(?:\?.*)?$/);await expect(page.getByRole('heading',{name:'Review Center',exact:true})).toBeVisible();await expect(page.locator(`section[data-request-id="${requestId}"]`)).toHaveCount(0);
  const operations=await identity(db,ids,'SUPPORT',{can_manage_operations:true});stage='CONTENT_DENIED';logouts.push(await settledLocalLogin(page,operations));await page.goto('/admin/reviews/content?page=99999');await expect(page).toHaveURL(/\/admin\/operations(?:\?.*)?$/);await expect(page.getByRole('heading',{name:'Platform Records',exact:true})).toBeVisible();await expect(page.locator(`form[action="/api/admin/content/${reportId}"]`)).toHaveCount(0);
  expect(checked(await db.from('content_reports').select('status').eq('id',reportId).single()).status).toBe('PENDING');expect(checked(await db.from('account_deletion_requests').select('status').eq('id',requestId).single()).status).toBe('REQUESTED');expect(errors).toEqual([]);
 }catch(error){await failureEvidence(page,info,stage,error,errors);throw new Error('ADMIN_QUEUE_PAGING_WORKFLOW_FAILED: '+stage,{cause:error});}
 finally{
  for(const logout of logouts)await logout();checked(await db.from('content_reports').delete().eq('id',reportId));checked(await db.from('account_deletion_requests').delete().eq('id',requestId));await cleanIdentities(db,ids);
  if(owner){checked(await db.from('audit_logs').delete().eq('actor_user_id',owner.id));checked(await db.auth.admin.deleteUser(owner.id));checked(await db.from('organizations').delete().eq('id',owner.organization_id));}
 }
});
