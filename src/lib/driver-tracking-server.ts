import 'server-only';
import type {ManagedCurrentUser} from './identity/supabase';
import {getManagedDriverAccess,getManagedWorkspaceAccess} from './identity/workspace-access.js';
import {providerWorkspaceCapabilities} from './provider-workspace.js';
import {createSupabaseAdminClient} from './supabase-adapter.js';
import {parseDriverTrackingSummary,type DriverTrackingSummary} from './driver-tracking-summary';

export function driverTrackingQuery(request:Request){
 const params=new URL(request.url).searchParams;
 if(Array.from(params.keys()).some(key=>key!=='page'&&key!=='brief')||
    params.getAll('page').length>1||params.getAll('brief').length>1||
    (params.has('brief')&&!['1','2'].includes(params.get('brief')!)))return null;
 const raw=params.get('page')??'1';
 return /^[1-9][0-9]{0,6}$/.test(raw)&&Number(raw)<=1_000_000?{page:Number(raw),brief:params.get('brief')==='2'?2 as const:params.has('brief')}:null;
}

export async function readDriverTrackingSummary(actor:ManagedCurrentUser,page:number,brief:boolean|2=false):Promise<DriverTrackingSummary>{
 const {drivesTruck,currentDriverId,currentDrivenVehicleId:vehicleId,ownsProviderAccount}=providerWorkspaceCapabilities(actor);
 const empty={actorId:actor.id,vehicleId:null,activeCount:0,page:1,pageCount:1,items:[]};
 if(!actor.active||actor.username_chosen===false||!['TRANSPORTER','DRIVER'].includes(actor.role)||
    !['TRANSPORTER','DRIVER'].includes(actor.platform_role||actor.role)||
    !getManagedWorkspaceAccess(actor).granted||!drivesTruck||currentDriverId!==actor.id||!vehicleId||
    (!ownsProviderAccount&&!getManagedDriverAccess(actor)?.can_manage_tracking))return empty;

 const {data,error}=await createSupabaseAdminClient().rpc(brief?'driver_tracking_summary_with_brief':'driver_tracking_summary',{
  actor_user_id:actor.id,target_vehicle_id:vehicleId,requested_page:page
 }).abortSignal(AbortSignal.timeout(5000));
 if(error)throw Error('DRIVER_TRACKING_UNAVAILABLE');
 const result=parseDriverTrackingSummary(data,{actorId:actor.id,vehicleId});
 if(result.page!==Math.min(page,result.pageCount))throw Error('DRIVER_TRACKING_UNAVAILABLE');
 // Installed apps parse v1 with strict item keys. Keep their contract even
 // when an adapter accidentally supplies the expanded projection.
 if(brief===true)return {...result,items:result.items.map(({vehicleUse:_use,...item})=>item)};
 if(!brief)return {...result,items:result.items.map(({vehicleUse:_use,dispatchOperation:_type,pickupWindow:_pickup,deliveryWindow:_delivery,...item})=>item)};
 return result;
}
