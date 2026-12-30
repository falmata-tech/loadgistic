import {approveLocalBusinessDocuments} from './business-verification-helper';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {expect} from './browser-test';
import {checked,createAuditUser,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import type {Page} from 'playwright-core';

// Real network permission for private-profile journeys. Each test owns its
// temporary broker, reviewed documents, relationship and exact vehicle grant.
export async function privateCapacityViewer(page:Page,vehicleId:string){
 const db=localAuditService(),suffix=randomUUID().slice(0,8),handle='profile-viewer-'+suffix;
 const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
 if(!uuid.test(vehicleId))throw Error('EXACT_PROFILE_VEHICLE_REQUIRED');
 let actorId='',workspaceId='',connectionId='',grantId='';
 let logout:(()=>Promise<unknown>)|undefined;
 async function cleanup(){
  if(logout)await logout();
  // These workflow tables intentionally have no service-role DELETE grant.
  // Guard the disposable scope and remove it atomically on the isolated DB.
  if(workspaceId){
   for(const id of [actorId,workspaceId,connectionId,grantId].filter(Boolean))if(!uuid.test(id))throw Error('INVALID_PROFILE_FIXTURE_SCOPE');
   const sql=`begin;set local lock_timeout='5s';set local statement_timeout='20s';
   do $cleanup$ declare w uuid:='${workspaceId}';a uuid:='${actorId}';c uuid:=nullif('${connectionId}','')::uuid;g uuid:=nullif('${grantId}','')::uuid;
   begin
    if not exists(select 1 from public.business_workspaces where id=w and handle='${handle}')
      or not exists(select 1 from public.business_workspace_members where workspace_id=w and user_id=a and role='OWNER')
      or exists(select 1 from public.business_workspace_members where workspace_id=w and user_id<>a)
      or exists(select 1 from public.account_connections where (requester_id=w or recipient_id=w) and id is distinct from c)
      or exists(select 1 from public.account_capacity_grants where recipient_id=w and id is distinct from g)
      or exists(select 1 from public.tracking_sharing_controls where business_workspace_id=w)
    then raise exception 'EXACT_PROFILE_FIXTURE_REQUIRED';end if;
    delete from public.audit_logs where entity_id in(c,g) or actor_user_id=a;
    delete from public.account_capacity_grants where id=g and connection_id=c and vehicle_id='${vehicleId}'::uuid and recipient_id=w;
    delete from public.account_connections where id=c and requester_id=w and requested_by=a;
    delete from public.verification_requests where submitted_by=a and subject_id=w;
    delete from public.business_workspace_selections where workspace_id=w;
    delete from public.business_workspace_audit where workspace_id=w;
    delete from public.business_workspace_invitations where workspace_id=w;
    delete from public.business_workspace_members where workspace_id=w;
    delete from public.business_workspaces where id=w and handle='${handle}';
    -- Check the scoped rows in this local transaction before committing.
    -- The application has no permission to read these tables directly.
    if exists(select 1 from public.business_workspaces where id=w)
     or exists(select 1 from public.account_capacity_grants where id=g)
     or exists(select 1 from public.account_connections where id=c)
     then raise exception 'PRIVATE_PROFILE_FIXTURE_REMAINS';end if;
   end $cleanup$;commit;`;
   try{execFileSync('docker',['exec','supabase_db_loadgistic-local','psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',sql],{timeout:25000,stdio:'pipe'});}
   catch{throw Error('PRIVATE_PROFILE_FIXTURE_CLEANUP_FAILED');}
  }
  if(actorId){checked(await db.from('audit_logs').delete().eq('actor_user_id',actorId));checked(await db.auth.admin.deleteUser(actorId));}
 }
 try{
  const vehicle=checked(await db.from('vehicles').select('organization_id,provider_profile_id').eq('id',vehicleId).single());
  const targetKind=vehicle.organization_id?'ORGANIZATION':'PROVIDER_PROFILE',targetId=vehicle.organization_id||vehicle.provider_profile_id;
  const providerOwner=vehicle.organization_id
   ?checked(await db.from('organization_members').select('user_id').eq('organization_id',targetId).eq('membership_role','OWNER').single()).user_id
   :checked(await db.from('provider_profiles').select('user_id').eq('id',targetId).single()).user_id;
  // Callers use both managed marketplace examples and temporary non-example
  // profiles. Match the new viewer to the original owner's server marker.
  const owner=checked(await db.auth.admin.getUserById(providerOwner)).user;
  const managedExample=['loadgistic','loadgistic-production-pilot-v1'].includes(owner.app_metadata?.fixture_source);
  actorId=checked(await createAuditUser(db,{email:handle+'@loadgistic.local',email_confirm:true,
   ...(managedExample?{app_metadata:{fixture_source:'loadgistic'}}:{})})).user.id;
  checked(await db.from('profiles').update({role:'SHIPPER',active:true,first_name:'Synthetic',last_name:'Profile viewer',full_name:'Synthetic profile viewer'}).eq('id',actorId));
  checked(await db.rpc('accept_content_policy',{actor_user_id:actorId,policy_version:'2026-10-09'}));
  workspaceId=checked(await db.rpc('business_workspace_create',{actor_user_id:actorId,command:{kind:'BROKER',name:'Synthetic profile viewer',handle}})).id;
  await approveLocalBusinessDocuments(db,actorId,workspaceId);
  connectionId=checked(await db.rpc('request_account_connection',{actor_user_id:actorId,target_kind:targetKind,target_id:targetId})).id;
  checked(await db.rpc('decide_account_connection',{actor_user_id:providerOwner,target_connection_id:connectionId,decision:'ACCEPT'}));
  grantId=checked(await db.rpc('grant_account_capacity_access',{actor_user_id:providerOwner,target_connection_id:connectionId,target_vehicle_id:vehicleId})).id;
  logout=await localSupportLogin(page,actorId);
  const response=await page.request.get(`/api/business-workspaces/${workspaceId}/capacity`);
  expect(response.ok(),'The new broker can read its private network').toBe(true);
  expect((await response.json()).items.some((item:{vehicle_id:string})=>item.vehicle_id===vehicleId),'The exact granted vehicle is visible').toBe(true);
  return {workspaceId,actorId,handle,grantId,cleanup};
 }catch(error){await cleanup();throw error;}
}
