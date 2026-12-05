import {businessActor,businessBody,businessFailure,businessJson,businessLimit,BusinessHttpError} from '@/lib/business-workspaces/http';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';

export const runtime='nodejs';

export async function POST(request:Request){
 try{
  const actorId=await businessActor(request);
  await businessLimit(actorId,'example-visibility',20);
  const input=await businessBody(request);
  if(Object.keys(input).length!==1||typeof input.hideExamples!=='boolean')throw new BusinessHttpError(400,'INVALID_BUSINESS_INPUT');
  const {data,error}=await createSupabaseAdminClient().rpc('set_own_example_visibility',{
   actor_user_id:actorId,hide_examples:input.hideExamples
  });
  if(error?.message.includes('BUSINESS_FORBIDDEN'))throw new BusinessHttpError(403,'BUSINESS_FORBIDDEN');
  if(error||data!==input.hideExamples)throw new BusinessHttpError(503,'BUSINESS_UNAVAILABLE');
  return businessJson({hideExamples:data});
 }catch(error){return businessFailure(error);}
}
