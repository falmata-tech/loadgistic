import {z} from 'zod';
import {businessActor,businessBody,businessFailure,businessJson,businessLimit} from '@/lib/business-workspaces/http';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';
const fields={points:z.array(z.object({placeRef:z.string().min(1).max(180)}).strict()).min(2).max(5),vehicles:z.array(z.string().uuid()).min(1).nullable()};
const record={id:z.string().uuid(),revision:z.number().int().positive()};
const command=z.discriminatedUnion('action',[z.object({action:z.literal('ADD'),...fields}).strict(),z.object({action:z.literal('EDIT'),...record,...fields}).strict(),z.object({action:z.literal('REMOVE'),...record}).strict()]);
function failure(message:string){
 const code=['CORRIDOR_ALREADY_EXISTS','CORRIDOR_CHANGED','CORRIDOR_NOT_FOUND','FORBIDDEN','INVALID_CORRIDOR','LOCALITY_REQUIRED','CAPACITY_PLACE_DUPLICATE','CAPACITY_ROUTE_POINTS_REQUIRED','SUBSCRIPTION_ACCESS_REQUIRED'].find(x=>message.includes(x));
 return businessJson({error:{code:code||'UNAVAILABLE',message:code==='CORRIDOR_CHANGED'?'This corridor changed. Refresh and try again.':code==='CORRIDOR_ALREADY_EXISTS'?'This corridor is already saved.':code==='FORBIDDEN'?'Your fleet owner manages the transporter profile.':'Check your selected vehicles and cities.'}},code==='FORBIDDEN'||code==='SUBSCRIPTION_ACCESS_REQUIRED'?403:code==='CORRIDOR_NOT_FOUND'?404:code?.startsWith('CORRIDOR_')?409:code?400:503);
}
export async function GET(request:Request){
 try{const actor=await businessActor(request);await businessLimit(actor,'corridor-read',120);
  const {data,error}=await createSupabaseAdminClient().rpc('transporter_corridor_workspace',{actor_user_id:actor});
  return error?failure(error.message):businessJson(data);
 }catch(e){return businessFailure(e);}
}
export async function POST(request:Request){
 try{const actor=await businessActor(request);await businessLimit(actor,'corridor-write');
  const parsed=command.safeParse(await businessBody(request));if(!parsed.success)return failure('INVALID_CORRIDOR');
  const {data,error}=await createSupabaseAdminClient().rpc('manage_transporter_corridor',{actor_user_id:actor,command:parsed.data});
  return error?failure(error.message):businessJson({id:data});
 }catch(e){return businessFailure(e);}
}
