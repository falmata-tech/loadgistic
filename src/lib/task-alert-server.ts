import 'server-only';
import {z} from 'zod';
import type {WorkspaceAlert as Task} from './workspace-alerts';
import {createSupabaseAdminClient} from './supabase-adapter.js';
import type {ManagedCurrentUser} from './identity/supabase';
import {managedBusinessContext} from './identity/business-context.js';
import {getManagedDriverAccess,getManagedWorkspaceAccess} from './identity/workspace-access.js';
import {providerWorkspaceCapabilities} from './provider-workspace.js';

// PostgreSQL also accepts canonical UUIDs without an RFC version nibble,
// including deterministic IDs from the managed fixtures.
const id=z.guid();
const stamp=z.string().datetime({offset:true});
const request=z.object({id,updatedAt:stamp});
const shipments=z.array(request).max(50);
const pendingPartner=z.array(request.strict()).max(1);
const photos=z.object({
 currentRoute:z.object({id}).nullable(),
 requests:z.array(z.object({id,requestedAt:stamp}))
});

// Resolve the current actor exactly as the destination does. The existing
// database functions reauthorize every read, including the selected membership
// revision. Only identifiers and the signal time leave this server boundary.
export async function readTaskAlerts(actor:ManagedCurrentUser){
 const workspace=managedBusinessContext(actor);
 const scope={actorId:actor.id,workspaceId:workspace?.id??null};
 if(!actor.active||!getManagedWorkspaceAccess(actor).granted||
    ['ADMIN','SUPPORT'].includes(actor.platform_role||actor.role))return {...scope,items:[]};
 const provider=['TRANSPORTER','DRIVER'].includes(actor.role);
 if(!provider&&!workspace||provider&&actor.username_chosen===false)return {...scope,items:[]};
 const {ownsProviderAccount,drivesTruck,currentDriverId,currentDrivenVehicleId}=providerWorkspaceCapabilities(actor);
 const driver=getManagedDriverAccess(actor);
 const client=createSupabaseAdminClient();
 const signal=AbortSignal.timeout(6000);
 async function read(name:string,args:Record<string,unknown>){
  const {data,error}=await client.rpc(name,args).abortSignal(signal);
  if(error){
   // Revoked relationships are no longer tasks. Storage failures must not
   // masquerade as the user resolving all their work.
   if(['DIRECTORY_FORBIDDEN','DIRECTORY_REVISION_CONFLICT','DIRECTORY_WORKSPACE_REQUIRED',
       'CARGO_PHOTO_FORBIDDEN','CARGO_PHOTO_ROUTE_CHANGED'].includes(error.message))return null;
   throw Error('TASK_ALERTS_UNAVAILABLE');
  }
  if(data===null&&name==='cargo_photo_driver_assignment')return null;
  if(data==null)throw Error('TASK_ALERTS_UNAVAILABLE');
  return data;
 }
 async function partner():Promise<Task|null>{
  if(!ownsProviderAccount&&(!workspace?.permissions.team||workspace.kind==='RECEIVER'))return null;
  const data=await read('pending_partner_task',{
   actor_user_id:actor.id,requested_workspace_id:workspace?.id??null,
   required_membership_revision:workspace?.membershipRevision??null
  });
  if(!data)return null;
  const item=pendingPartner.parse(data)[0];
  return item?{kind:'PARTNER_REQUEST',id:item.id,workspaceId:workspace?.id??null,updatedAt:item.updatedAt}:null;
 }
 async function shipment():Promise<Task|null>{
  if(!provider||!ownsProviderAccount&&!driver?.can_manage_tracking)return null;
  const data=await read('incoming_tracking_requests',{actor:actor.id});
  const item=data&&shipments.parse(data)[0];
  return item?{kind:'SHIPMENT_REQUEST',id:item.id,workspaceId:null,updatedAt:item.updatedAt}:null;
 }
 async function photo():Promise<Task|null>{
  if(!provider||!drivesTruck||currentDriverId!==actor.id||!currentDrivenVehicleId)return null;
  const target={actor_user_id:actor.id,target_vehicle_id:currentDrivenVehicleId};
  const data=await read('cargo_photo_provider_state',{...target,target_route_id:null});
  if(!data)return null;
  const state=photos.parse(data);
  const item=state.currentRoute&&state.requests[0];
  if(!item)return null;
  // Ownership permits inspection even after reassignment. Only the driver
  // who can capture a photo now should be prompted to respond.
  const assignment=id.nullable().parse(await read('cargo_photo_driver_assignment',target));
  return assignment?{kind:'PHOTO_REQUEST',id:item.id,workspaceId:null,updatedAt:item.requestedAt}:null;
 }
 const items=await Promise.all([shipment(),partner(),photo()]);
 return {...scope,items:items.filter((item):item is Task=>item!==null)};
}
