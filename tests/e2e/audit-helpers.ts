import {createAuditUser,isContinuityTestEndpoint} from '../../scripts/local-scenario-user.mjs';
export {createAuditUser};
import {expect} from '@playwright/test';
import type {Page} from 'playwright-core';
import nextEnv from '@next/env';
import {createClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
export function localAuditService(){
 nextEnv.loadEnvConfig(process.cwd(),true,{info(){},error(){}});
 const endpoint=process.env.NEXT_PUBLIC_SUPABASE_URL||'';const url=new URL(endpoint);
 if(!['127.0.0.1','localhost'].includes(url.hostname)||(url.port!=='55321'&&!isContinuityTestEndpoint(url)))throw new Error('LOCAL_LOADGISTIC_REQUIRED');
 return createClient(endpoint,process.env.SUPABASE_SERVICE_ROLE_KEY||'',{auth:{persistSession:false,autoRefreshToken:false}});
}
export async function choosePersonalUsername(page:Page,username:string,next:string){
 await expect(page).toHaveURL((url:URL)=>url.pathname==='/username'&&url.searchParams.get('next')===next,{timeout:30000});
 await page.getByLabel('Username',{exact:true}).fill(username);
 await page.getByRole('button',{name:'Save username',exact:true}).click();
 await expect(page).not.toHaveURL((url:URL)=>url.pathname==='/username',{timeout:30000});
}
export function checked(result:any){expect(result.error).toBeNull();return result.data;}
// GIVEN existing-content workflows use consented, disposable local identities.
// The Play consent workflow explicitly opts out and exercises the visible prompt.
export async function acceptAuditContentPolicy(service:any,id:string){
 const endpoint=new URL(service.supabaseUrl);
 if(!['127.0.0.1','localhost'].includes(endpoint.hostname)||(endpoint.port!=='55321'&&!isContinuityTestEndpoint(endpoint)))throw Error('LOCAL_FIXTURE_CONSENT_REQUIRED');
 const identity=checked(await service.auth.admin.getUserById(id)).user;
 if(identity.app_metadata?.loadgistic_review)return;
 const synthetic=identity.app_metadata?.fixture_source==='loadgistic'||/@(?:loadgistic\.local|example\.test)$/.test(identity.email||'');
 if(!synthetic)throw Error('SYNTHETIC_FIXTURE_CONSENT_REQUIRED');
 const profile=checked(await service.from('profiles').select('role').eq('id',id).single());
 if(['TRANSPORTER','DRIVER'].includes(profile.role))checked(await service.rpc('accept_content_policy',{actor_user_id:id,policy_version:'2026-10-09'}));
}
export async function auditIdentity(service:any,email:string){
 const fixture=JSON.parse(readFileSync('resources/fixtures/managed-market.json','utf8'));const users=fixture.tables?.users||fixture.users;
 const original=users?.find((user:{email:string})=>user.email===email);
 if(original){
  // A retired alias can retain the fixture's old email. Select the active,
  // verified fixture account by its managed identity instead of that alias.
  const identity=checked(await service.from('profiles').select('id,role,drives_truck').eq('full_name',original.name).eq('role',original.role).eq('active',true).single());
  const auth=checked(await service.auth.admin.getUserById(identity.id)).user;
  if(auth.app_metadata?.fixture_source!=='loadgistic'||!auth.email_confirmed_at)throw new Error('LOCAL_FIXTURE_IDENTITY_NOT_ACTIVE');
  return identity;
 }
 const identity=checked(await service.from('profiles').select('id,role,drives_truck').eq('email',email).eq('active',true).maybeSingle());
 if(!identity)throw new Error('LOCAL_AUDIT_IDENTITY_MISSING');
 return identity;
}
export async function auditLogin(page:any,email:string,requestedDestination?:string){
 const identity=await auditIdentity(localAuditService(),email);
 const {localSupportLogin}=await import('./provider-support-helper');
 const provider=['TRANSPORTER','DRIVER'].includes(identity.role);
 const workHome=identity.drives_truck===true?'/app/home':'/app/home/vehicles';
 const destination=requestedDestination||(identity.role==='ADMIN'?'/admin':identity.role==='SUPPORT'?'/support':'/app/home');
 await localSupportLogin(page,identity.id);await page.goto(destination,{waitUntil:'domcontentloaded',timeout:60000});
 if(!requestedDestination)await expect(page).toHaveURL((url:URL)=>url.pathname===(provider?workHome:destination),{timeout:30000});
 await expect(page.locator('.app-main')).toBeVisible({timeout:30000});
}
export async function auditProvider(service:any,prefix:string,{contentPolicyAccepted=true,managedExample=false}={}){
 const suffix=randomUUID().slice(0,8);const email=`${prefix}-${suffix}@loadgistic.local`;
 const auth=checked(await createAuditUser(service,{email,password:'Loadgistic123!',email_confirm:true,
  ...(managedExample?{app_metadata:{fixture_source:'loadgistic'}}:{})}));const id=auth.user.id;
 try{
  checked(await service.from('profiles').update({active:true,role:'DRIVER',full_name:`Audit Driver ${suffix}`}).eq('id',id));
  const base=checked(await service.from('provider_profiles').select('city,city_place_ref').not('city_place_ref','is',null).limit(1).single());
  const provider=checked(await service.from('provider_profiles').insert({user_id:id,business_name:`Audit Provider ${suffix}`,handle:`${prefix}-${suffix}`,city:base.city,city_place_ref:base.city_place_ref}).select('id').single());
  // Real managed signup creates the unpublished company page atomically.
  // Keep synthetic providers valid when Account embeds their profile editor.
  checked(await service.from('company_pages').insert({provider_profile_id:provider.id,headline:'Self-managed transport services',about:'Complete this transporter profile before publishing.',published:false}));
  if(contentPolicyAccepted)await acceptAuditContentPolicy(service,id);
  return {id,email,role:'DRIVER',driver_kind:'SELF_MANAGED',provider_profile_id:provider.id,suffix};
 }catch(error){checked(await service.auth.admin.deleteUser(id));throw error;}
}

// New personal-provider vehicles are Draft and have no implicit driver. Set up
// the exact owner/driver pair through the same guarded commands as the app.
export async function auditAssignAndPublishSelfDrivenVehicle(service:any,actor:{id:string},vehicleId:string){
 expect(checked(await service.rpc('set_provider_driving_mode',{actor_user_id:actor.id,requested_drives_truck:true}))).toBe(true);
 const {updateFleetDriverAccess}=await import('../../src/lib/fleet.js');
 await updateFleetDriverAccess(actor,actor.id,{vehicleId,canManageCapacity:true,canManageTracking:true});
 expect(checked(await service.rpc('capacity_active_driver_id',{target_vehicle_id:vehicleId}))).toBe(actor.id);
 expect(checked(await service.rpc('set_provider_vehicle_publication',{
  actor_user_id:actor.id,target_vehicle_id:vehicleId,requested_state:'LIVE'
 }))).toMatchObject({vehicleId,state:'LIVE'});
}

export async function auditFleetProvider(service:any,prefix:string,{managedExample=false}={}){
 const suffix=randomUUID().slice(0,8),email=`${prefix}-${suffix}@loadgistic.local`;
 const id=checked(await createAuditUser(service,{email,email_confirm:true,
  ...(managedExample?{app_metadata:{fixture_source:'loadgistic'}}:{})})).user.id;
 checked(await service.from('profiles').update({role:'TRANSPORTER',active:true,full_name:`Audit fleet ${suffix}`}).eq('id',id));
 const organization=checked(await service.from('organizations').insert({name:`Audit fleet ${suffix}`,handle:`${prefix}-${suffix}`,type:'TRANSPORT_COMPANY'}).select('id').single());
 checked(await service.from('organization_members').insert({organization_id:organization.id,user_id:id,membership_role:'OWNER'}));
 checked(await service.from('company_pages').insert({organization_id:organization.id,published:false}));
 await acceptAuditContentPolicy(service,id);
 return {id,email,role:'TRANSPORTER',organization_id:organization.id,provider_profile_id:null,suffix};
}

// Disposable fixtures only: production history uses restricted foreign keys.
export async function auditDeleteVehicles(service:any,column:string,value:string|string[]){
 const url=new URL(service.supabaseUrl);if(!['localhost','127.0.0.1'].includes(url.hostname)||(url.port!=='55321'&&!isContinuityTestEndpoint(url))||!['id','provider_profile_id','organization_id'].includes(column))throw Error('LOCAL_FIXTURE_DELETION_REQUIRED');
 let query=service.from('vehicles').select('id');query=Array.isArray(value)?query.in(column,value):query.eq(column,value);
 const rows=checked(await query),ids=rows.map((row:{id:string})=>row.id);
 if(ids.length)checked(await service.from('vehicle_capacity_sharing').delete().in('vehicle_id',ids));
 let deletion=service.from('vehicles').delete();return await (Array.isArray(value)?deletion.in(column,value):deletion.eq(column,value));
}

export async function auditProof(service:any,shipmentId:string){
 const bytes=readFileSync('public/icon-192.png'),path=`tracking-proof/${shipmentId}/${randomUUID()}.png`;
 checked(await service.storage.from('shipment-proof').upload(path,bytes,{contentType:'image/png'}));
 return {path:`supabase://shipment-proof/${path}`,originalName:'synthetic-proof.png',mimeType:'image/png'};
}

export async function auditTrackingOwnerLogin(page:any,email:string,shipmentId?:string){
 // Registered account ownership is independent of a guest link/code. Use the
 // ordinary local account helper, then bind the returned session to one load.
 // The unqualified route redirects team members to their business list,
 // which can interrupt navigation to the specific shipment below.
 await auditLogin(page,email,'/app/tracking?view=personal');
 return auditOpenTrackingOwnerShipment(page,shipmentId);
}
export async function auditOpenTrackingOwnerShipment(page:any,shipmentId?:string){
 const owned=shipmentId?checked(await localAuditService().from('tracking_sharing_controls').select('business_workspace_id').eq('shipment_id',shipmentId).maybeSingle()):null;
 const path='/api/tracking/sessions?page=1'+(owned?.business_workspace_id?'&workspaceId='+owned.business_workspace_id:'');
 const response=await page.request.get(path);expect(response.status()).toBe(200);
 const result=await response.json();expect(result.ok).toBe(true);
 const sessions=(result.data?.sessions||[]).filter((session:{shipmentId:string})=>!shipmentId||session.shipmentId===shipmentId);
 if(sessions.length!==1||!sessions[0].id)throw Error('EXACT_TRACKING_OWNER_SESSION_REQUIRED');
 await page.goto(`/app/tracking/${sessions[0].id}`,{waitUntil:'domcontentloaded'});
 await expect(page.getByRole('heading',{name:sessions[0].reference,exact:true}).first()).toBeVisible({timeout:30000});
 return sessions[0];
}

export async function auditFleetDriver(service:any,owner:any,vehicleId:string){
 const id=checked(await createAuditUser(service,{email:`fleet-audit-${randomUUID()}@example.test`,email_confirm:true})).user.id;
 checked(await service.from('profiles').update({role:'DRIVER',active:true,full_name:'Audit company driver'}).eq('id',id));
 checked(await service.from('organization_members').insert({organization_id:owner.organization_id,user_id:id,membership_role:'DRIVER'}));
 checked(await service.from('drivers').insert({organization_id:owner.organization_id,user_id:id,name:'Audit company driver'}));
 await acceptAuditContentPolicy(service,id);
 const {updateFleetDriverAccess}=await import('../../src/lib/fleet.js');
 await updateFleetDriverAccess(owner,id,{vehicleId,canManageCapacity:true,canManageTracking:true});
 return {id,role:'DRIVER',driver_kind:'COMPANY',organization_id:owner.organization_id};
}

async function shipmentTaskLabel(page:any,message:string){
 const language=await page.locator('.language-picker select').first().inputValue().catch(()=> 'en');
 if(!['am','om','so'].includes(language))return message;
 const catalog=JSON.parse(readFileSync('src/lib/i18n/messages/'+language+'.json','utf8'));return catalog[message]||message;
}
// Wait for the streamed task trigger before opening the current record task.
// A one-shot visibility read can otherwise return before its markup arrives,
// leaving callers trying to edit the still-closed, mounted dialog contents.
export async function auditOpenShipmentTask(page:any,title:string,triggerTitle=title){
 const label=await shipmentTaskLabel(page,title),dialog=page.getByRole('dialog',{name:label,exact:true});
 if(await dialog.isVisible())return;
 const trigger=page.getByRole('button',{name:await shipmentTaskLabel(page,triggerTitle),exact:true}).and(page.locator('[aria-haspopup="dialog"]'));
 await expect(trigger).toBeVisible();
 await trigger.click();await expect(dialog).toBeVisible();
}
export const auditOpenRecordTask=auditOpenShipmentTask;

export async function auditOpenTrackingProgress(page:any){
 const controls=page.locator('.tracking-control-panel');
 const task=page.getByRole('button',{name:await shipmentTaskLabel(page,'Tracking update'),exact:true});
 await expect(controls.filter({visible:true}).or(task.filter({visible:true})).first()).toBeVisible();
 if(!(await controls.isVisible()))await auditOpenShipmentTask(page,'Tracking update');
 await expect(controls).toBeVisible();
 await expect(page.getByTestId('tracking-map-workspace').locator('.tracking-progress-toggle')).toHaveCount(0);
 const toggle=controls.locator('button[aria-controls^="shipment-update-form-"]');
 if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
 await expect(controls.locator('form.tracking-action-form')).toBeVisible();
}

export async function auditAccountPath(service:any,administratorId:string,targetId:string){
 const rows=checked(await service.rpc('admin_user_username_lookup',{actor_user_id:administratorId,requested_user_ids:[targetId],requested_username:null}));
 expect(rows).toHaveLength(1);expect(rows[0].user_id).toBe(targetId);
 expect(rows[0].username).toMatch(/^[a-z0-9][a-z0-9_-]{1,63}$/);
 return '/admin/operations/users/@'+rows[0].username;
}
