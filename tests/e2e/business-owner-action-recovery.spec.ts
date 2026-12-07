import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {test,expect} from './browser-test';
import {auditProvider,auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles,auditLogin,checked,localAuditService} from './audit-helpers';
import {registeredTrackingOwner,cleanupTrackingOwnerFixtures,trackingFixtureLoopback} from './tracking-session-fixtures';
import {localDatabase} from './tracking-local-database';
import {createProviderVehicle} from '../../src/lib/fleet.js';
import {createProviderShipment} from '../../src/lib/provider-tracking.js';
import {providerTrackingRecipientDigest} from '../../src/lib/security.js';

test.use({actionTimeout:15000,trace:'off',screenshot:'off'});

test('shared business owner preserves uncertain approval and review until exact saved-state readback',async({page},info)=>{
 test.setTimeout(180000);const service=localAuditService(),nonce=randomUUID().slice(0,8),handle='owner-recovery-'+nonce;
 const own={actorId:'',vehicleId:'',shipmentId:'',ownerId:'',workspaceId:'',handle};let provider:any;
 const record=()=>writeFileSync(info.outputPath('owner-recovery-owned.json'),JSON.stringify(own,null,2),{mode:0o600});record();
 try{
  provider=await auditProvider(service,'owner-recovery');own.actorId=provider.id;record();
  own.vehicleId=(await createProviderVehicle(provider,{useBasis:'OWNED',make:'Isuzu',model:'Owner recovery',plate:'REC-'+nonce,cargoConfiguration:'Mini Box Truck',trailerInterchangeable:false})).id;record();
  await auditAssignAndPublishSelfDrivenVehicle(service,provider,own.vehicleId);
  const email='owner-recovery-'+nonce+'@example.test',owner=await registeredTrackingOwner(service,email);own.ownerId=owner.id;record();
  checked(await service.from('profiles').update({first_name:'Recovery',last_name:'Owner'}).eq('id',own.ownerId));
  own.workspaceId=checked(await service.rpc('business_workspace_create',{actor_user_id:own.ownerId,command:{name:'Owner recovery '+nonce,handle,kind:'SHIPPER'}})).id;record();
  checked(await service.rpc('business_workspace_select',{actor_user_id:own.ownerId,target_workspace_id:own.workspaceId}));
  const city=async(name:string)=>checked(await service.from('place_catalog').select('id').eq('normalized_name',name).limit(1).single()).id;
  own.shipmentId=(await createProviderShipment(provider,{vehicleId:own.vehicleId,originPlaceRef:await city('addis ababa'),destinationPlaceRef:await city('adama'),expectedDeliveryDate:new Date(Date.now()+86400000).toISOString().slice(0,10),cargoSummary:'Synthetic owner recovery '+nonce,customerEmail:email,trackingMode:'STATUS_ONLY'})).id;record();
  // Deliberate local state fixture: proof-capture itself is covered by the
  // camera-proof/completion journeys. This task exercises exact owner writes.
  for(const status of ['TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING'])checked(await service.rpc('update_provider_tracking_status',{actor_user_id:provider.id,target_shipment_id:own.shipmentId,command:{next_status:status,...(['LOADING','UNLOADING'].includes(status)?{proof:{path:`supabase://shipment-proof/${own.shipmentId}/synthetic-owner-proof.jpg`,original_name:'synthetic-owner-proof.jpg',mime_type:'image/jpeg'}}:{})}}));
  const proof={recipient_digest:providerTrackingRecipientDigest(email),verified_at:new Date().toISOString()};
  const sharing=checked(await service.rpc('tracking_owner_sharing',{target_shipment_id:own.shipmentId,...proof}));
  checked(await service.rpc('tracking_owner_sharing_command',{actor_user_id:own.ownerId,target_shipment_id:own.shipmentId,...proof,command:{action:'ATTACH_BUSINESS',workspaceId:own.workspaceId,expectedRevision:sharing.revision}}));
  await page.context().setExtraHTTPHeaders({'x-forwarded-for':trackingFixtureLoopback(nonce)});
  await auditLogin(page,email,'/app/business/tracking/'+own.shipmentId);
  const endpoint=`/api/business-workspaces/${own.workspaceId}/tracking/${own.shipmentId}/actions`,read=endpoint.slice(0,-8);
  await expect(page.getByRole('button',{name:'Approve unloading',exact:true})).toBeVisible({timeout:30000});
  let posts=0;const reject=async(route:any)=>{if(route.request().method()==='POST'){posts++;await route.fulfill({status:503,contentType:'application/json',body:'{"error":{"message":"Synthetic response unavailable"}}'});}else await route.continue();};
  await page.route('**'+endpoint,reject);
  await page.getByRole('button',{name:'Approve unloading',exact:true}).click();
  await expect(page.getByRole('button',{name:'Approve unloading',exact:true})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Check saved Tracking',exact:true})).toBeVisible();expect(posts).toBe(1);
  expect(checked(await service.from('provider_shipments').select('operational_status').eq('id',own.shipmentId).single()).operational_status).toBe('UNLOADING');
  await page.getByRole('button',{name:'Check saved Tracking',exact:true}).click();
  await expect(page.getByRole('button',{name:'Resume draft',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Resume draft',exact:true}).click();await page.unroute('**'+endpoint,reject);
  const approve=page.waitForResponse(r=>new URL(r.url()).pathname===endpoint&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Approve unloading',exact:true}).click();expect((await approve).status()).toBe(200);
  await expect(page.locator('.status.completed')).toBeVisible({timeout:30000});await expect(page.getByRole('button',{name:'Review the provider',exact:true})).toBeVisible({timeout:30000});
  await page.getByRole('button',{name:'Review the provider',exact:true}).click();const task=page.getByRole('dialog',{name:'Review the provider',exact:true});
  await task.getByRole('combobox',{name:'Rating',exact:true}).selectOption('5');await task.getByRole('textbox').fill('Recoverable review '+nonce);await task.getByRole('checkbox').check();expect((await task.getByRole('checkbox').boundingBox())!.width).toBeLessThanOrEqual(24);
  let held:any;const hold=async(route:any)=>{if(route.request().method()==='POST'){posts++;held=route;}else await route.continue();};await page.route('**'+endpoint,hold);
  await task.getByRole('button',{name:'Publish review',exact:true}).click();await expect.poll(()=>Boolean(held)).toBe(true);
  await expect(task.getByRole('button',{name:'Close editor',exact:true})).toBeDisabled();
  await held.fulfill({status:200,contentType:'application/json',body:'{"ok":"true"}'});
  await expect(task.getByRole('button',{name:'Publish review',exact:true})).toBeDisabled();await expect(task.getByRole('textbox')).toHaveValue('Recoverable review '+nonce);
  await task.getByRole('button',{name:'Close editor',exact:true}).click();await page.getByRole('button',{name:'Review the provider',exact:true}).click();await expect(task.getByRole('textbox')).toHaveValue('Recoverable review '+nonce);
  const failRead=async(route:any)=>route.fulfill({status:503,contentType:'application/json',body:'{"error":{"message":"Synthetic read unavailable"}}'});await page.route('**'+read,failRead);
  await task.getByRole('button',{name:'Check saved Tracking',exact:true}).click();await expect(task.getByRole('button',{name:'Resume draft',exact:true})).toHaveCount(0);await expect(task.getByRole('button',{name:'Publish review',exact:true})).toBeDisabled();expect(posts).toBe(2);
  await page.screenshot({path:info.outputPath('owner-review-unknown-'+page.viewportSize()!.width+'.png'),scale:'css',animations:'disabled'});
  await page.unroute('**'+read,failRead);const checkedRead=page.waitForResponse(r=>new URL(r.url()).pathname===read&&r.request().method()==='GET');await task.getByRole('button',{name:'Check saved Tracking',exact:true}).click();expect((await checkedRead).status()).toBe(200);await expect(task.getByRole('button',{name:'Resume draft',exact:true})).toBeVisible({timeout:20000});await task.getByRole('button',{name:'Resume draft',exact:true}).click();await page.unroute('**'+endpoint,hold);
  const published=page.waitForResponse(r=>new URL(r.url()).pathname===endpoint&&r.request().method()==='POST');await task.getByRole('button',{name:'Publish review',exact:true}).click();expect((await published).status()).toBe(200);
  await expect(page.getByText('Your review is published.',{exact:true})).toBeVisible();const finalReview=page.getByRole('dialog',{name:'Your review',exact:true});await expect(finalReview).toContainText('Recoverable review '+nonce);
  const saved=await page.request.get(read);expect(saved.status()).toBe(200);expect(await saved.json()).toMatchObject({id:own.shipmentId,workspaceId:own.workspaceId,isOwner:true,status:'COMPLETED',canApprove:false,canReview:false,review:{rating:5,note:'Recoverable review '+nonce}});
  await page.reload();await page.getByRole('button',{name:'Your review',exact:true}).click();await expect(page.getByRole('dialog',{name:'Your review',exact:true})).toContainText('Recoverable review '+nonce);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('owner-review-saved-'+page.viewportSize()!.width+'.png'),scale:'css',animations:'disabled'});
  writeFileSync(info.outputPath('owner-recovery-outcome.json'),JSON.stringify({postsHeldBeforeCommit:posts,realApproval:true,realReview:true,readback:true,reload:true,scope:own},null,2),{mode:0o600});
 }finally{
  const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;if(!/^owner-recovery-[a-f0-9]{8}$/.test(handle)||Object.entries(own).some(([key,value])=>key!=='handle'&&value&&!uuid.test(value)))throw Error('EXACT_OWNER_RECOVERY_SCOPE_REQUIRED');
  if(own.workspaceId){const sql=`begin;set local lock_timeout='5s';set local statement_timeout='15s';do $cleanup$ begin
   if not exists(select 1 from public.business_workspaces where id='${own.workspaceId}' and handle='${handle}' and name='Owner recovery ${nonce}') or not exists(select 1 from public.business_workspace_members where workspace_id='${own.workspaceId}' and user_id='${own.ownerId}' and role='OWNER') or exists(select 1 from public.business_workspace_members where workspace_id='${own.workspaceId}' and user_id<>'${own.ownerId}') or not exists(select 1 from auth.users where id='${own.ownerId}' and email='owner-recovery-${nonce}@example.test' and raw_app_meta_data->>'fixture_source'='loadgistic' and raw_app_meta_data->>'fixture_key'like'tracking-owner-%') then raise exception 'OWNER_RECOVERY_SCOPE_CHANGED';end if;
   ${own.shipmentId?`if not exists(select 1 from public.provider_shipments where id='${own.shipmentId}' and created_by='${own.actorId}' and assigned_vehicle_id='${own.vehicleId}' and cargo_summary='Synthetic owner recovery ${nonce}') then raise exception 'OWNER_RECOVERY_SHIPMENT_CHANGED';end if;delete from public.tracking_sharing_audit where shipment_id='${own.shipmentId}';delete from public.access_email_deliveries where entity_id='${own.shipmentId}';delete from public.audit_logs where entity_id='${own.shipmentId}';delete from public.provider_shipments where id='${own.shipmentId}';`:''}
   if exists(select 1 from public.account_connections where requester_id='${own.workspaceId}' or recipient_id='${own.workspaceId}') or exists(select 1 from public.tracking_sharing_controls where business_workspace_id='${own.workspaceId}') then raise exception 'OWNER_RECOVERY_REFERENCES_CHANGED';end if;
   delete from public.business_workspace_selections where workspace_id='${own.workspaceId}';delete from public.business_workspace_audit where workspace_id='${own.workspaceId}';delete from public.business_workspace_members where workspace_id='${own.workspaceId}';delete from public.business_workspaces where id='${own.workspaceId}' and handle='${handle}';end $cleanup$;commit;`;
   execFileSync('docker',['exec',localDatabase(),'psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',sql],{timeout:20000,stdio:'pipe'});
  }
  if(own.vehicleId){checked(await service.from('audit_logs').delete().eq('entity_id',own.vehicleId));checked(await auditDeleteVehicles(service,'id',own.vehicleId));}
  if(own.actorId){checked(await service.from('audit_logs').delete().eq('actor_user_id',own.actorId));checked(await service.auth.admin.deleteUser(own.actorId));}
  await cleanupTrackingOwnerFixtures();
  for(const [table,id]of [['provider_shipments',own.shipmentId],['vehicles',own.vehicleId],['profiles',own.actorId],['profiles',own.ownerId]])if(id)expect(checked(await service.from(table).select('id').eq('id',id))).toHaveLength(0);
  writeFileSync(info.outputPath('owner-recovery-cleanup.json'),JSON.stringify({exactScope:true,cleaned:true,...own},null,2),{mode:0o600});
 }
});
