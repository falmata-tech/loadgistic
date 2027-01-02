import {randomUUID} from 'node:crypto';
import {expect} from './browser-test';
import {auditAssignAndPublishSelfDrivenVehicle,auditDeleteVehicles,auditProof,auditProvider,checked,localAuditService} from './audit-helpers';
import {attachFixtureGps,elapseFixtureWindow,removeFixtureGps,requireContinuityBrowser} from './tracking-continuity-fixture';
import {approveLocalBusinessDocuments} from './business-verification-helper';
import {cleanupBroker} from './tracking-local-database';
import {connectTrackingVehicle,registeredTrackingOwner,cleanupTrackingOwnerFixtures} from './tracking-session-fixtures';
import {createProviderVehicle} from '../../src/lib/fleet.js';

type Service=ReturnType<typeof localAuditService>;
type Incident={id:string;reference:string;vehicleNumber:string};
type Agreement={sessionId:string;shipmentId:string;ownerId:string;vehicleId:string;providerId:string;driverEmail:string;reference:string;vehicleNumber:string};

export async function withConnectedAgreement(service:Service,inspect:(agreement:Agreement)=>Promise<void>){
 requireContinuityBrowser(process.env.PLAYWRIGHT_BASE_URL||'');
 const suffix=randomUUID().slice(0,8),handle='tracking-link-'+suffix,gate=randomUUID();
 let ownerId='',workspaceId='',vehicleId='',sessionId='',hardwareReady=false;
 let provider:Awaited<ReturnType<typeof auditProvider>>|undefined;
 try{
  const owner=await registeredTrackingOwner(service,handle+'@example.test');
  ownerId=owner.id;
  workspaceId=checked(await service.rpc('business_workspace_create',{actor_user_id:ownerId,command:{name:'Tracking link '+suffix,handle,kind:'BROKER'}})).id;
  checked(await service.from('profiles').update({first_name:'Continuity test owner'}).eq('id',ownerId));
  await approveLocalBusinessDocuments(service,ownerId,workspaceId);
  provider=await auditProvider(service,'continuity',{managedExample:true});
  vehicleId=(await createProviderVehicle(provider,{useBasis:'OWNED',make:'Test',model:'Freight van',plate:'TRUST-'+suffix,cargoConfiguration:'Mini Box Truck',trailerInterchangeable:false})).id;
  checked(await service.from('company_pages').update({published:true}).eq('provider_profile_id',provider.provider_profile_id));
  await auditAssignAndPublishSelfDrivenVehicle(service,provider,vehicleId);
  await connectTrackingVehicle(service,ownerId,provider,vehicleId);
  attachFixtureGps(provider.id,vehicleId,gate);hardwareReady=true;
  const vehicleNumber=checked(await service.from('vehicles').select('platform_number').eq('id',vehicleId).single()).platform_number;
  const today=new Date(),delivery=new Date(today.getTime()+2*86_400_000);
  const session=checked(await service.rpc('create_tracking_session_with_terms',{actor_user_id:ownerId,command:{
   workspaceId,route:[{placeRef:'builtin:addis ababa'},{placeRef:'builtin:dire dawa'}],cargoDescription:'Synthetic broker load '+suffix,
   pickupDate:today.toISOString().slice(0,10),deliveryDate:delivery.toISOString().slice(0,10),continuityTerms:{reportingWindowMinutes:45},
  }}));
  sessionId=session.id;
  const request=(command:Record<string,unknown>)=>service.rpc('manage_tracking_request',{actor:ownerId,session_id:sessionId,command});
  const available=checked(await request({action:'SEARCH',query:vehicleNumber}));
  const target=available.items.find((item:{vehicleId:string})=>item.vehicleId===vehicleId);expect(target).toBeTruthy();
  const selected=checked(await request({action:'SELECT',vehicleId,driverId:target.driverId,revision:available.revision}));
  const agreed=checked(await service.rpc('accept_tracking_request',{actor_user_id:provider.id,target_session_id:sessionId,requested_revision:selected.revision,command:{trackingMode:'LOCATION_AND_STATUS',termsRevision:1}}));
  const proposal=checked(await service.rpc('manage_tracking_continuity_terms',{actor_user_id:provider.id,target_session_id:sessionId,command:{action:'PROPOSE_TERMS',revision:agreed.revision,continuityTerms:{reportingWindowMinutes:75}}}));
  const signed=checked(await service.rpc('manage_tracking_continuity_terms',{actor_user_id:ownerId,target_session_id:sessionId,command:{action:'ACCEPT_TERMS',revision:proposal.revision,termsRevision:2}}));
  expect(signed.continuityTerms.accepted.reportingWindowMinutes).toBe(75);
  await inspect({sessionId,shipmentId:agreed.shipmentId,ownerId,vehicleId,providerId:provider.id,driverEmail:provider.email,reference:session.reference,vehicleNumber});
 }finally{
  if(workspaceId)cleanupBroker(workspaceId,ownerId,handle,sessionId,provider?.id||'',vehicleId);
  if(provider&&hardwareReady)removeFixtureGps(provider.id,vehicleId,gate);
  if(vehicleId){checked(await service.from('audit_logs').delete().eq('entity_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));}
  if(provider){checked(await service.from('audit_logs').delete().eq('actor_user_id',provider.id));checked(await service.auth.admin.deleteUser(provider.id));}
  await cleanupTrackingOwnerFixtures();
 }
}

export async function withIncident(service:Service,inspect:(incident:Incident)=>Promise<void>){
 await withConnectedAgreement(service,async agreement=>{
  const proof=await auditProof(service,agreement.shipmentId);
  try{
   const id=elapseFixtureWindow(agreement.sessionId,agreement.ownerId,agreement.providerId,agreement.vehicleId,proof.path);
   const report=checked(await service.rpc('report_tracking_interruption',{
    actor_user_id:agreement.ownerId,target_session_id:agreement.sessionId,target_case_id:id,
   }));
   expect(report.caseId).toBe(id);
   await inspect({id,reference:agreement.reference,vehicleNumber:agreement.vehicleNumber});
  }finally{
   checked(await service.storage.from('shipment-proof').remove([proof.path.slice('supabase://shipment-proof/'.length)]));
  }
 });
}
