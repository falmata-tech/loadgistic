import 'server-only';
import {createSupabaseAdminClient} from './supabase-adapter.js';
import {handoverAlertInput,handoverAlertSnapshot} from './handover-alerts.js';
import type {HandoverAlertSnapshot} from './handover-alerts.js';
import {readCapacityReviews} from './capacity-reviews';

type VisibilityOptions={present:boolean;emailChoice?:boolean};
export async function visibilitySnapshot(actor:string,options:VisibilityOptions){
 const {data,error}=await createSupabaseAdminClient().rpc('provider_visibility_snapshot',{
  actor,present:options.present,email_choice:options.emailChoice??null
 });
 if(error)throw Error(error.message==='FORBIDDEN'?'FORBIDDEN':'PROVIDER_UPDATES_UNAVAILABLE');
 return handoverAlertSnapshot({...data,unreadCount:data.items.length});
}
async function providerUpdates(actorId:string,snapshot:unknown,visibility?:VisibilityOptions){
 const handovers=handoverAlertSnapshot(snapshot);
 const [reviews,reminders]=await Promise.all([readCapacityReviews(actorId),visibility?visibilitySnapshot(actorId,visibility):null]);
 const tasks=reviews.map(task=>({id:task.vehicleId,approvedAt:task.requestedAt,approvalKind:'CAPACITY' as const,unread:true}));
 return {...reminders,unreadCount:handovers.unreadCount+tasks.length+(reminders?.unreadCount??0),items:[...tasks,...handovers.items,...(reminders?.items??[])]};
}
export async function readHandoverAlerts(actorId:string,includeCapacity=false,visibility?:VisibilityOptions):Promise<HandoverAlertSnapshot>{
 const {data,error}=await createSupabaseAdminClient().rpc('driver_handover_alert_snapshot',{actor_user_id:actorId});
 if(error)throw Error(error.message==='FORBIDDEN'?'FORBIDDEN':'HANDOVER_ALERT_UNAVAILABLE');
 return includeCapacity?providerUpdates(actorId,data,visibility):handoverAlertSnapshot(data);
}
export async function acknowledgeHandoverAlert(actorId:string,input:unknown,includeCapacity=false,visibility?:VisibilityOptions):Promise<HandoverAlertSnapshot>{
 if(visibility&&typeof input==='object'&&input!==null&&Object.keys(input).length===1&&'reminderEmail' in input&&typeof input.reminderEmail==='boolean'){
  return readHandoverAlerts(actorId,true,{present:true,emailChoice:input.reminderEmail});
 }
 const parsed=handoverAlertInput(input);
 const {data,error}=await createSupabaseAdminClient().rpc('acknowledge_driver_handover_alert',{actor_user_id:actorId,target_shipment_id:parsed.id,expected_approved_at:parsed.approvedAt});
 if(error)throw Error(['FORBIDDEN','HANDOVER_ALERT_CHANGED'].includes(error.message)?error.message:'HANDOVER_ALERT_UNAVAILABLE');
 return includeCapacity?providerUpdates(actorId,data,visibility):handoverAlertSnapshot(data);
}
