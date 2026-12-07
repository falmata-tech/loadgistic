import {writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {expect} from './browser-test';
import {auditDeleteVehicles,auditFleetDriver,auditFleetProvider,checked,localAuditService} from './audit-helpers';
import {createProviderVehicle} from '../../src/lib/fleet.js';

// These two smoke jobs mutate locations. They must never borrow a managed
// example vehicle that can carry a preserved, genuine phone observation.
export async function createSmokeDrivingFixture(info:any,cargo:string){
 const service=localAuditService(),nonce=randomUUID().slice(0,8),prefix=`smoke-employed-${nonce}`;
 let owner:any,actor:any,vehicleId='',shipmentId='',stage='OWNER_PENDING',cleaned=false;
 const journal=()=>writeFileSync(info.outputPath('smoke-driving-owned.json'),JSON.stringify({
  nonce,prefix,cargo,stage,cleaned,ownerId:owner?.id||null,organizationId:owner?.organization_id||null,
  actorId:actor?.id||null,actorEmail:actor?.email||null,vehicleId:vehicleId||null,shipmentId:shipmentId||null,
  nativeInstallationsCreated:false
 },null,2)+'\n',{mode:0o600});
 journal();
 async function cleanup(page?:any){
  if(cleaned)return;
  if(page&&!page.isClosed())await page.goto('about:blank',{waitUntil:'commit',timeout:10000});
  stage='VALIDATE_OWNERSHIP';journal();
  if(!owner){stage='OWNER_SETUP_UNCONFIRMED';journal();return;}
  const savedOwner=checked(await service.auth.admin.getUserById(owner.id)).user;
  expect(savedOwner.email).toBe(owner.email);
  expect(owner.email).toBe(`${prefix}-${owner.suffix}@loadgistic.local`);
  const organization=checked(await service.from('organizations').select('id,handle').eq('id',owner.organization_id).single());
  expect(organization.handle).toBe(`${prefix}-${owner.suffix}`);
  const members=checked(await service.from('organization_members').select('user_id,membership_role').eq('organization_id',owner.organization_id));
  expect(members.filter((row:any)=>row.user_id===owner.id)).toEqual([{user_id:owner.id,membership_role:'OWNER'}]);
  expect(members.every((row:any)=>row.user_id===owner.id||row.user_id===actor?.id&&row.membership_role==='DRIVER')).toBe(true);
  const vehicles=checked(await service.from('vehicles').select('id,plate').eq('organization_id',owner.organization_id));
  expect(vehicles.length).toBeLessThanOrEqual(1);
  if(vehicles.length){
   expect(vehicles[0].plate.toUpperCase()).toBe(`SMK-${nonce}`.toUpperCase());
   if(vehicleId)expect(vehicles[0].id).toBe(vehicleId);else vehicleId=vehicles[0].id;
   expect(checked(await service.rpc('real_location_device_in_use',{target_vehicle_id:vehicleId}))).toBe(false);
  }
  if(actor){
   const savedActor=checked(await service.auth.admin.getUserById(actor.id)).user;
   expect(savedActor.email).toBe(actor.email);expect(actor.email).toMatch(/^fleet-audit-[0-9a-f-]+@example\.test$/);
   const drivers=checked(await service.from('drivers').select('user_id,organization_id').eq('user_id',actor.id));
   expect(drivers).toEqual([{user_id:actor.id,organization_id:owner.organization_id}]);
   const shipments=checked(await service.from('provider_shipments').select('id,created_by,provider_organization_id,assigned_vehicle_id,assigned_driver_user_id,cargo_summary').eq('created_by',actor.id));
   expect(shipments.length).toBeLessThanOrEqual(1);
   for(const shipment of shipments){
    expect(shipment).toMatchObject({created_by:actor.id,provider_organization_id:owner.organization_id,assigned_vehicle_id:vehicleId,assigned_driver_user_id:actor.id,cargo_summary:cargo});
    if(shipmentId)expect(shipment.id).toBe(shipmentId);else shipmentId=shipment.id;
    // These jobs capture location and navigate; neither uploads a proof/photo.
    expect(checked(await service.from('provider_shipment_events').select('id').eq('shipment_id',shipment.id).not('proof_storage_path','is',null))).toHaveLength(0);
   }
  }
  stage='DELETE_OWNED_SHIPMENT';journal();
  if(shipmentId){
   checked(await service.from('access_email_deliveries').delete().eq('entity_id',shipmentId));
   checked(await service.from('audit_logs').delete().eq('entity_id',shipmentId));
   checked(await service.from('provider_shipments').delete().eq('id',shipmentId).eq('created_by',actor.id).eq('assigned_vehicle_id',vehicleId));
  }
  stage='DELETE_OWNED_VEHICLE';journal();
  if(vehicleId){
   checked(await service.from('capacities').delete().eq('vehicle_id',vehicleId));
   checked(await service.from('audit_logs').delete().eq('entity_id',vehicleId));checked(await auditDeleteVehicles(service,'id',vehicleId));
  }
  stage='DELETE_DRIVER_BEFORE_OWNER';journal();
  if(actor){
   checked(await service.from('drivers').delete().eq('user_id',actor.id).eq('organization_id',owner.organization_id));
   checked(await service.from('organization_members').delete().eq('user_id',actor.id).eq('organization_id',owner.organization_id));
   checked(await service.from('driver_permissions').delete().eq('user_id',actor.id));
   checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
   checked(await service.auth.admin.deleteUser(actor.id));
  }
  stage='DELETE_OWNER_AND_ORGANIZATION';journal();
  checked(await service.from('audit_logs').delete().eq('actor_user_id',owner.id));
  checked(await service.from('audit_logs').delete().eq('entity_id',owner.organization_id));
  checked(await service.from('organization_members').delete().eq('user_id',owner.id).eq('organization_id',owner.organization_id));
  checked(await service.from('organizations').delete().eq('id',owner.organization_id));
  checked(await service.auth.admin.deleteUser(owner.id));
  stage='VERIFY_ABSENCE';journal();
  const ids=[owner.id,...(actor?[actor.id]:[])];
  const readback={profiles:checked(await service.from('profiles').select('id').in('id',ids)).length,
   drivers:checked(await service.from('drivers').select('id').in('user_id',ids)).length,
   organizations:checked(await service.from('organizations').select('id').eq('id',owner.organization_id)).length,
   members:checked(await service.from('organization_members').select('id').eq('organization_id',owner.organization_id)).length,
   vehicles:vehicleId?checked(await service.from('vehicles').select('id').eq('id',vehicleId)).length:0,
   assignments:vehicleId?checked(await service.from('driver_vehicle_assignments').select('id').eq('vehicle_id',vehicleId)).length:0,
   capacities:vehicleId?checked(await service.from('capacities').select('id').eq('vehicle_id',vehicleId)).length:0,
   shipments:shipmentId?checked(await service.from('provider_shipments').select('id').eq('id',shipmentId)).length:0,
   driverPermissions:actor?checked(await service.from('driver_permissions').select('user_id').eq('user_id',actor.id)).length:0};
  expect(Object.values(readback).every(count=>count===0)).toBe(true);
  for(const id of ids){const found=await service.auth.admin.getUserById(id);expect(found.data.user).toBeNull();expect(found.error?.status).toBe(404);}
  writeFileSync(info.outputPath('smoke-driving-cleanup-readback.json'),JSON.stringify({...readback,authActors:0},null,2)+'\n',{mode:0o600});
  cleaned=true;stage='COMPLETE';journal();
 }
 try{
  owner=await auditFleetProvider(service,prefix);stage='VEHICLE_PENDING';journal();
  vehicleId=(await createProviderVehicle(owner,{useBasis:'OWNED',make:'Isuzu',model:'Smoke driver fixture',plate:`SMK-${nonce}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
  stage='DRIVER_PENDING';journal();
  const driver=await auditFleetDriver(service,owner,vehicleId),identity=checked(await service.auth.admin.getUserById(driver.id)).user;
  actor={...driver,email:identity.email};stage='PUBLISH_PENDING';journal();
  expect(checked(await service.rpc('set_provider_vehicle_publication',{actor_user_id:owner.id,target_vehicle_id:vehicleId,requested_state:'LIVE'}))).toMatchObject({vehicleId,state:'LIVE'});
  expect(checked(await service.rpc('real_location_device_in_use',{target_vehicle_id:vehicleId}))).toBe(false);
  expect(checked(await service.rpc('capacity_active_driver_id',{target_vehicle_id:vehicleId}))).toBe(actor.id);
  stage='READY';journal();
  return {service,owner,actor,actorId:actor.id,vehicleId,cleanup,recordShipment(id:string){expect(id).toMatch(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);shipmentId=id;stage='SHIPMENT_CREATED';journal();}};
 }catch(error){
  try{await cleanup();}catch(cleanupError){throw new AggregateError([error,cleanupError],'SMOKE_DRIVING_SETUP_AND_CLEANUP_FAILED');}
  throw error;
 }
}
