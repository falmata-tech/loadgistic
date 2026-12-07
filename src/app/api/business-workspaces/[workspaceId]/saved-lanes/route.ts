import {z} from 'zod';
import {businessActor,businessBody,businessFailure,businessJson,businessLimit,BusinessHttpError} from '@/lib/business-workspaces/http';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';
import {savedLaneFilters} from '@/lib/broker-saved-lanes.js';

const uuid=z.string().uuid();
const command=z.discriminatedUnion('action',[
 z.object({action:z.literal('SAVE'),name:z.string().trim().min(1).max(64),privateMarket:z.boolean(),filters:z.record(z.string(),z.string())}).strict(),
 z.object({action:z.literal('REMOVE'),id:uuid}).strict(),
]);
type Context={params:Promise<{workspaceId:string}>};

async function respond(request:Request,{params}:Context){
 try{
  const target=uuid.safeParse((await params).workspaceId);
  if(!target.success)throw new BusinessHttpError(400,'INVALID_BUSINESS_INPUT');
  const actor=await businessActor(request);
  await businessLimit(actor,'saved-lanes');
  let input:unknown={action:'LIST'};
  if(request.method==='POST'){
   const parsed=command.safeParse(await businessBody(request));
   if(!parsed.success)throw new BusinessHttpError(400,'INVALID_BUSINESS_INPUT');
   input=parsed.data;
   if(parsed.data.action==='SAVE'){
    let filters;
    try{filters=savedLaneFilters(parsed.data.filters,{strict:true});}catch{throw new BusinessHttpError(400,'INVALID_BUSINESS_INPUT');}
    if(!Object.keys(filters).length)throw new BusinessHttpError(400,'INVALID_BUSINESS_INPUT');
    input={...parsed.data,filters,privateMarket:true};
   }
  }
  const {data,error}=await createSupabaseAdminClient().rpc('broker_lane_command',{
   actor_user_id:actor,target_workspace_id:target.data,command:input,
  });
  if(error?.message==='BUSINESS_FORBIDDEN')throw new BusinessHttpError(403,'BUSINESS_FORBIDDEN');
  if(error?.message==='SAVED_LANE_LIMIT')throw new BusinessHttpError(409,'SAVED_LANE_LIMIT');
  if(error?.message==='INVALID_BUSINESS_INPUT')throw new BusinessHttpError(400,'INVALID_BUSINESS_INPUT');
  if(error||!Array.isArray(data))throw Error('SAVED_LANES_UNAVAILABLE');
  return businessJson(data.map(lane=>({...lane,filters:savedLaneFilters(lane.filters),privateMarket:true})));
 }catch(error){return businessFailure(error);}
}
export const GET=respond;
export const POST=respond;
