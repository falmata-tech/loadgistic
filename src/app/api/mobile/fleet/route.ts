import { z } from 'zod';
import { mobileActor, mobileBody, mobileFailure, mobileJson, MobileError } from '@/lib/mobile/server';
import { getProviderCapacityWorkspace } from '@/lib/provider-capacity.js';
import { canManageProviderFleet, canManageProviderVehicles, createProviderVehicle, getFleetDriver, getFleetDriverPage, getFleetVehiclePage, updateFleetDriverAccess, updateProviderVehicleDetails, setProviderVehicleAttachedTrailer } from '@/lib/fleet.js';
import { addFleetDriver, updateFleetDriverContact, removeFleetDriver, pendingFleetInvitations, cancelFleetInvitation, sendFleetInvitation } from '@/lib/fleet-driver-management';
import { VEHICLE_CONFIGURATIONS, vehicleConfigurationImage } from '@/lib/vehicle-configurations';
import { retiredVehiclePage, setVehicleLifecycle } from '@/lib/lifecycle.js';
import { checkRateLimit } from '@/lib/rate-limit';
import { errorMessage } from '@/lib/errors';
import {getProviderPublication} from '@/lib/provider-authority.js';
import {profileVehicleNumber} from '@/lib/vehicle-number.js';
import {readOwnerFleetMap} from '@/lib/fleet-map-server.js';
import {capacityLocationSource,selectedCapacityLocation} from '@/lib/capacity-location-selection.js';
import {fleetRosterFilters} from '@/lib/fleet-roster.js';
export const runtime = 'nodejs';
const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const createTruck = z.object({ action: z.literal('ADD_TRUCK'), make: z.string().trim().min(1).max(100), model: z.string().trim().min(1).max(100), plate: z.string().trim().max(40), cargoConfiguration: z.string().refine(value => VEHICLE_CONFIGURATIONS.some(item => item.name === value)), trailerInterchangeable: z.boolean().default(false), supportedTrailerConfigurations: z.array(z.string()).max(15).default([]),useBasis:z.enum(['OWNED','FINANCED','PERMISSION']) }).strict();
const createDriver = z.object({ action: z.literal('ADD_DRIVER'), name: z.string().trim().min(2).max(100), email: z.string().trim().email().max(254), phone: z.string().trim().min(7).max(32) }).strict();
const assignDriver = z.object({ action: z.literal('ASSIGN_DRIVER'), driverId: z.string().uuid(), vehicleId: z.union([z.string().uuid(), z.literal('')]), canManageCapacity: z.boolean(), canManageTracking: z.boolean() }).strict();
const command = z.discriminatedUnion('action', [createTruck, createDriver, assignDriver,
 createTruck.omit({ trailerInterchangeable: true, supportedTrailerConfigurations: true }).extend({ action: z.literal('EDIT_TRUCK'), vehicleId: z.string().uuid() }),
 z.object({ action: z.literal('TRAILER'), vehicleId: z.string().uuid(), cargoConfiguration: z.string().min(1).max(100) }).strict(),
 z.object({ action: z.literal('LIFECYCLE'), vehicleId: z.string().uuid(), active: z.boolean(), reason: z.string().trim().min(5).max(500), confirm: z.literal(true) }).strict(),
 z.object({ action: z.literal('DRIVER_CONTACT'), driverId: z.string().uuid(), name: z.string().trim().min(2).max(100), phone: z.string().trim().min(7).max(32) }).strict(),
 z.object({ action: z.literal('REMOVE_DRIVER'), driverId: z.string().uuid(), confirm: z.literal(true) }).strict(),
 z.object({ action: z.literal('INVITATION'), invitationId: z.string().uuid(), operation: z.enum(['SEND', 'CANCEL']) }).strict(),
]);
type FleetActor = Awaited<ReturnType<typeof mobileActor>>;
const EMPTY_PAGE = { items: [], page: 1, pageCount: 1 };
function fleetPage(params:URLSearchParams,key:string){
 const value=params.get(key);
 return value&&/^[1-9][0-9]{0,4}$/.test(value)?Math.min(10000,Number(value)):1;
}
// Only the focused, authorized vehicle read needs the driver record link.
// A selected source describes the setup. The displayed fix may predate a
// source change, so never date it with the capacity report's timestamp.
function vehicleAssignment(row:Record<string,unknown>,driver:Record<string,unknown>,capacity?:Record<string,unknown>){
 const selection=object(row.location_selection);
 const timestamp=(value:unknown)=>typeof value==='string'&&Number.isFinite(Date.parse(value))?{updatedAt:value}:null;
 const locationSource=capacityLocationSource(selection);
 const fix=selectedCapacityLocation({
  selection:{source:locationSource,selectedAt:selection.selectedAt},
  published:timestamp(capacity?.location_updated_at),phone:timestamp(object(row.driver_location).updatedAt)
 });
 return {driverId:typeof driver.id==='string'?driver.id:null,locationSource,locationUpdatedAt:fix?.updatedAt??null};
}
function fleetVehicles(vehicles:unknown[],capacities:unknown[],detail=false){
 const latest=new Map<string,Record<string,unknown>>();
 for(const value of capacities){const capacity=object(value),id=String(capacity.vehicle_id||'');if(id&&!latest.has(id))latest.set(id,capacity);}
 return vehicles.map(value => { const row = object(value), driver = object(row.assigned_driver),capacity=latest.get(String(row.id)); return {
        id: String(row.id || ''), make: String(row.make || ''), model: String(row.model || ''), platformNumber:profileVehicleNumber(row.platform_number), plate: String(row.plate || ''), configuration: String(row.cargo_configuration || row.category || ''),
        interchangeable: row.trailer_interchangeable === true, supported: Array.isArray(row.supported_trailer_configurations) ? row.supported_trailer_configurations.filter((item: unknown) => typeof item === 'string') : [],
        useBasis:['OWNED','FINANCED','PERMISSION'].includes(String(row.use_basis))?row.use_basis:null,
        publicationState:row.publication_status,authority:row.authority,
        ...(typeof row.external_sharing_permitted==='boolean'?{externallyShareable:row.external_sharing_permitted}:{}),
        capacityStatus:typeof capacity?.status==='string'?capacity.status:null,
        sharingMode:typeof capacity?.sharing_mode==='string'?capacity.sharing_mode:null,
        ...(detail?vehicleAssignment(row,driver,capacity):{}),
        image: vehicleConfigurationImage(String(row.cargo_configuration || row.category || '')), driver: typeof driver.name === 'string' ? driver.name : null,
 }; });
}
function fleetDrivers(drivers:{items:unknown[];page:number;pageCount:number},includeAssignedLabel=false){
 return {drivers:drivers.items.map(value=>{const row=object(value);return {id:String(row.id||''),name:String(row.name||''),email:String(row.email||''),phone:String(row.phone||''),isOwner:row.is_owner===true,
  vehicleId:String(row.assigned_vehicle_id||''),...(includeAssignedLabel?{assignedVehicle:typeof row.assigned_vehicles==='string'?row.assigned_vehicles:null}:{}),canManageCapacity:Boolean(row.can_manage_capacity),canManageTracking:Boolean(row.can_manage_tracking)};}),driverPage:drivers.page,driverPageCount:drivers.pageCount};
}
function fleetRetired(retired:{items:unknown[];page:number;pageCount:number}){
 return {retired:retired.items.map(value=>{const item=object(value);return {id:String(item.id),label:[item.platform_number,item.make,item.model].filter(Boolean).join(' · ')};}),retiredPage:retired.page,retiredPageCount:retired.pageCount};
}
async function fleetInvitations(user:FleetActor){
 return (await pendingFleetInvitations(user.id)).map(item=>({id:item.id,name:item.driver_name,email:item.email,expiresAt:item.expires_at,sentAt:item.email_sent_at}));
}
function fleetPresentation(user:FleetActor,owner:boolean){
 return {singleTruck:owner&&user.provider_operating_model==='SELF_MANAGED_DRIVER',canManage:owner,canManageDrivers:owner,
  currentDriverId:user.current_driver_id||null,currentDrivenVehicleId:user.current_driven_vehicle_id||null,configurations:VEHICLE_CONFIGURATIONS};
}
async function readFleetTask(user:FleetActor,params:URLSearchParams,view:string){
 if(!['vehicles','map','archive','drivers','driver','vehicle','devices','choices'].includes(view))throw new MobileError(400,'INVALID_INPUT','Check the vehicle or driver details.');
 if(!canManageProviderFleet(user))throw new MobileError(403,'FORBIDDEN','This vehicle or driver is not available to your account.');
 const base={...fleetPresentation(user,true),mapAvailable:true,vehicles:[],invitations:[],...fleetRetired(EMPTY_PAGE),...fleetDrivers(EMPTY_PAGE)};
 if(view==='devices')return {...base,canAddTruck:false};
 if(view==='drivers'){
  const [drivers,invitations]=await Promise.all([getFleetDriverPage(user,{page:fleetPage(params,'driverPage'),pageSize:10}),fleetInvitations(user)]);
  return {...base,canAddTruck:false,...fleetDrivers(drivers),invitations};
 }
 if(view==='driver'){
  const id=z.string().uuid().safeParse(params.get('id'));
  if(!id.success)throw new MobileError(400,'INVALID_INPUT','Check the vehicle or driver details.');
  try{
   const driver=await getFleetDriver(user,id.data);
   return {...base,canAddTruck:false,...fleetDrivers({items:[driver],page:1,pageCount:1},true)};
  }catch(error){
   if(error instanceof Error&&error.message==='NOT_FOUND')return {...base,canAddTruck:false};
   throw error;
  }
 }
 if(view==='map'){
  const [workspace,retired]=await Promise.all([getProviderCapacityWorkspace(user),retiredVehiclePage(user,1,1)]);
  return {...base,canAddTruck:!base.singleTruck||workspace.vehicles.length===0,activeTotal:workspace.vehicles.length,
   vehicles:fleetVehicles(workspace.vehicles,workspace.capacities),hasRetiredVehicles:retired.items.length>0,dispatch:await readOwnerFleetMap(user,workspace)};
 }
 const filters=fleetRosterFilters({query:params.get('vehicleQuery'),publication:params.get('publication'),space:params.get('space')});
 if(view==='archive'){
  const [active,retired]=await Promise.all([getFleetVehiclePage(user,{page:1,pageSize:1,filters:fleetRosterFilters(),optionsOnly:true}),retiredVehiclePage(user,fleetPage(params,'retiredPage'))]);
  return {...base,canAddTruck:!base.singleTruck||active.activeTotal===0,activeTotal:active.activeTotal,...fleetRetired(retired)};
 }
 if(view==='vehicle'){
  const id=z.string().uuid().safeParse(params.get('id'));
  if(!id.success)throw new MobileError(400,'INVALID_INPUT','Check the vehicle or driver details.');
  const found=await getFleetVehiclePage(user,{vehicleId:id.data,page:1,pageSize:1,filters:fleetRosterFilters()});
  return {...base,canAddTruck:!base.singleTruck||found.activeTotal===0,activeTotal:found.activeTotal,vehicles:fleetVehicles(found.items,found.capacities,true)};
 }
 if(view==='choices'){
  const choices=await getFleetVehiclePage(user,{page:fleetPage(params,'truckPage'),pageSize:10,filters:fleetRosterFilters({query:filters.query}),optionsOnly:true});
  return {choices:choices.items.map((value:unknown)=>{const truck=object(value);return {id:String(truck.id),make:String(truck.make),model:String(truck.model),platformNumber:profileVehicleNumber(truck.platform_number),plate:String(truck.plate||'')};}),page:choices.page,pageCount:choices.pageCount};
 }
 const [vehicles,retired]=await Promise.all([getFleetVehiclePage(user,{page:fleetPage(params,'truckPage'),pageSize:12,filters}),retiredVehiclePage(user,1,1)]);
 return {...base,canAddTruck:!base.singleTruck||vehicles.activeTotal===0,activeTotal:vehicles.activeTotal,
  vehiclePage:vehicles.page,vehiclePageCount:vehicles.pageCount,vehicles:fleetVehicles(vehicles.items,vehicles.capacities),hasRetiredVehicles:retired.items.length>0};
}
export async function GET(request: Request) {
  try {
    const user=await mobileActor(request),params=new URL(request.url).searchParams,view=params.get('view');
    // The original response remains available to installed clients that do not
    // request a focused fleet task.
    if(view!==null)return mobileJson(await readFleetTask(user,params,view));
    const owner=canManageProviderFleet(user),base=fleetPresentation(user,owner);
    const [workspace,retired,drivers,invitations,publication]=await Promise.all([
     getProviderCapacityWorkspace(user),canManageProviderVehicles(user)?retiredVehiclePage(user,fleetPage(params,'retiredPage')):EMPTY_PAGE,
     owner?getFleetDriverPage(user,{page:fleetPage(params,'driverPage'),pageSize:10}):EMPTY_PAGE,
     owner?fleetInvitations(user):[],owner?getProviderPublication(user):null
    ]);
    return mobileJson({...base,canAddTruck:owner&&(!base.singleTruck||workspace.vehicles.length===0),publication,invitations,
      dispatch:owner?await readOwnerFleetMap(user,workspace):[],vehicles:fleetVehicles(workspace.vehicles,workspace.capacities),
      ...fleetRetired(retired),...fleetDrivers(drivers)});
  } catch (error) { return mobileFailure(error); }
}
export async function POST(request: Request) {
  try {
    const user = await mobileActor(request), parsed = command.safeParse(await mobileBody(request));
    if (!parsed.success) throw new MobileError(400, 'INVALID_INPUT', 'Check the vehicle or driver details.');
    const input = parsed.data;
    try {
      if (input.action === 'ADD_TRUCK') { const truck = await createProviderVehicle(user, input); return mobileJson({ ok: true, id: truck.id }); }
      if (['EDIT_TRUCK', 'TRAILER', 'LIFECYCLE'].includes(input.action) && !canManageProviderVehicles(user)) throw new MobileError(403, 'FORBIDDEN', 'Only the transporter account owner can do this.');
      if (input.action === 'EDIT_TRUCK') { await updateProviderVehicleDetails(user, input.vehicleId, input); return mobileJson({ ok: true }); }
      if (input.action === 'TRAILER') { await setProviderVehicleAttachedTrailer(user, input.vehicleId, input.cargoConfiguration); return mobileJson({ ok: true }); }
      if (input.action === 'LIFECYCLE') { await setVehicleLifecycle(user, input.vehicleId, { active: input.active, reason: input.reason }); return mobileJson({ ok: true }); }
      if (!canManageProviderFleet(user)) throw new MobileError(403, 'FORBIDDEN', 'Only the transporter account owner can manage drivers.');
      if (input.action === 'ADD_DRIVER') { const rate = await checkRateLimit(`fleet-driver-add:${user.id}`, 20, 10 * 60000); if (!rate.allowed) throw new MobileError(429, 'PLEASE_WAIT', 'Please wait before adding more drivers.'); const id = await addFleetDriver(user.id, input); return mobileJson({ ok: true, id }); }
      if (input.action === 'DRIVER_CONTACT') await updateFleetDriverContact(user.id, input.driverId, input);
      else if (input.action === 'REMOVE_DRIVER') await removeFleetDriver(user.id, input.driverId);
      else if (input.action === 'INVITATION') {
        if (input.operation === 'CANCEL') await cancelFleetInvitation(user.id, input.invitationId);
        else return mobileJson({ ok: true, delivery: await sendFleetInvitation(user.id, input.invitationId) });
      } else await updateFleetDriverAccess(user, input.driverId, input);
      return mobileJson({ ok: true });
    } catch (error) {
      if (error instanceof MobileError) throw error;
      const code = error instanceof Error ? error.message : '';
      if (['FORBIDDEN', 'SUBSCRIPTION_ACCESS_REQUIRED', 'NOT_FOUND'].includes(code)) throw new MobileError(403, 'FORBIDDEN', 'This vehicle or driver is not available to your account.');
      if(['SINGLE_TRUCK_LIMIT','TRUCK_CHANGED','TRUCK_CHANGE_REQUIRED','TRUCK_CHANGE_CONFIRMATION_REQUIRED','TRUCK_HAS_ACTIVE_TRACKING','AGREEMENT_GPS_LOCKED','GPS_DEVICE_HAS_ACTIVE_TRACKING'].includes(code))throw new MobileError(409,code,errorMessage(error));
      if (/^(INVALID_|DRIVER_|VEHICLE_|TRUCK_|INCOMPATIBLE_|NOT_INTERCHANGEABLE|LIFECYCLE_|INVITATION_)/.test(code)) throw new MobileError(400, 'INVALID_INPUT', errorMessage(error));
      throw error;
    }
  } catch (error) { return mobileFailure(error); }
}
