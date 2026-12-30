import 'server-only';
import {z} from 'zod';
import {createSupabaseAdminClient} from '../supabase-adapter.js';
import {teamConversationHref,teamQueuePath} from '../team-navigation.js';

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

type AttentionKind='DOCUMENT'|'SUPPORT';

export function staffWorkHref(item:z.infer<typeof exception>,role:string){
 if(item.kind==='DOCUMENT')return '/admin/reviews?'+new URLSearchParams({tab:'documents',status:'PENDING',attention:item.id});
 if(item.kind==='SUPPORT'){
  const waiting=teamQueuePath('support',role,{view:'WAITING'});
  // Staff can see a waiting summary. Reading the thread requires assignment.
  return role==='ADMIN'?teamConversationHref('support',item.id,waiting):waiting+'&attention='+item.id;
 }
 if(item.kind==='DELIVERY')return '/admin/operations/tracking/'+item.related_id;
 return '/admin/privacy?'+new URLSearchParams({case:item.id});
}

// The queues have different orderings from Needs attention. Find the page
// without walking the whole inbox or relying on a file name. The lookup only
// reads a sort key and a count, after an actor-scoped exception check. All
// details and permissions, including can_claim, come from the normal queue RPC.
export async function staffQueueTarget(actorId:string,kind:AttentionKind,value:unknown,pageSize:number){
 const parsed=z.string().uuid().safeParse(value);
 if(!parsed.success)return null;
 const id=parsed.data.toLowerCase();
 if(!(await staffWorkExceptions(actorId)).some(item=>item.kind===kind&&item.id===id))return null;
 const client=createSupabaseAdminClient();
 const document=kind==='DOCUMENT';
 const table=document?'verification_requests':'support_conversations';
 const clock=document?'submitted_at':'created_at';
 const status=document?'PENDING':'WAITING';
 const scope=(head:boolean)=>{
  const query=client.from(table).select(head?'id':clock,head?{head:true,count:'exact'}:{}).eq('status',status);
  return document?query:query.is('assigned_agent_user_id',null);
 };
 const current=await scope(false).eq('id',id).maybeSingle();
 if(current.error)throw Error('STAFF_WORK_UNAVAILABLE');
 if(!current.data)return null;
 // Preserve PostgreSQL's fractional seconds, including same-millisecond ties.
 const time=z.string().datetime({offset:true}).parse((current.data as Record<string,unknown>)[clock]);
 const before=await scope(true).or(`${clock}.${document?'gt':'lt'}.${time},and(${clock}.eq.${time},id.lt.${id})`);
 if(before.error||before.count===null)throw Error('STAFF_WORK_UNAVAILABLE');
 return {id,status,page:1+Math.floor(before.count/pageSize)};
}

// A review or claim can move rows between the count and the authorized read.
// Never substitute the next item, even when it has exactly the same title.
export function selectedStaffRows<T extends {id:string;status:string}>(items:T[],target:{id:string;status:string}|null){
 return items.filter(item=>item.id===target?.id&&item.status===target.status);
}

export async function staffBrokerWork(actorId:string,targetId:string){
 const {data,error}=await createSupabaseAdminClient().rpc('staff_broker_work',{actor_user_id:actorId,target_user_id:targetId});
 if(error)throw Error(error.message==='FORBIDDEN'?'FORBIDDEN':'STAFF_WORK_UNAVAILABLE');
 return brokerWork.array().max(12).parse(data);
}
