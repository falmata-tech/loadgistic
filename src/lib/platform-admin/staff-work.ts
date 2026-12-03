import 'server-only';
import {z} from 'zod';
import {createSupabaseAdminClient} from '../supabase-adapter.js';

const exception=z.object({
 id:z.string().uuid(),
 kind:z.enum(['DOCUMENT','SUPPORT','DELIVERY','PRIVACY']),
 label:z.string(),
 status:z.string(),
 due_at:z.string(),
 related_id:z.string().uuid().nullable(),
});
const brokerWork=z.object({
 id:z.string().uuid(),reference:z.string(),state:z.string(),updated_at:z.string(),
 workspace_id:z.string().uuid(),workspace_name:z.string(),shipment_id:z.string().uuid().nullable(),
 shipment_code:z.string().nullable(),transporter:z.string().nullable(),
});

export async function staffWorkExceptions(actorId:string){
 const {data,error}=await createSupabaseAdminClient().rpc('staff_work_exceptions',{actor_user_id:actorId});
 if(error)throw Error(error.message==='FORBIDDEN'?'FORBIDDEN':'STAFF_WORK_UNAVAILABLE');
 return exception.array().max(40).parse(data);
}

export async function staffBrokerWork(actorId:string,targetId:string){
 const {data,error}=await createSupabaseAdminClient().rpc('staff_broker_work',{actor_user_id:actorId,target_user_id:targetId});
 if(error)throw Error(error.message==='FORBIDDEN'?'FORBIDDEN':'STAFF_WORK_UNAVAILABLE');
 return brokerWork.array().max(12).parse(data);
}
