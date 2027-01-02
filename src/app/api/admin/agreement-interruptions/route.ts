import {BusinessHttpError,businessActor,businessBody,businessFailure,businessJson,businessLimit} from '@/lib/business-workspaces/http';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';
import {shiftReview} from '@/lib/tracking-sessions/shift-reviews';

export const runtime='nodejs';
export async function POST(request:Request){
 try{
  const actor=await businessActor(request);
  await businessLimit(actor,'agreement-interruption-review',20);
  const command=shiftReview.safeParse(await businessBody(request));
  if(!command.success)throw new BusinessHttpError(400,'INVALID_BUSINESS_INPUT');
  const {caseId,version,outcome,explanation}=command.data;
  const {data,error}=await createSupabaseAdminClient().rpc('review_agreement_interruption',{
   actor_user_id:actor,target_case:caseId,expected_version:version,outcome,explanation
  });
  if(error?.message==='FORBIDDEN')throw new BusinessHttpError(403,'FORBIDDEN');
  if(error?.message==='AGREEMENT_CASE_CHANGED')throw new BusinessHttpError(409,'AGREEMENT_CASE_CHANGED');
  if(error||data!==version+1)throw new Error('AGREEMENT_REVIEW_UNAVAILABLE');
  return businessJson({ok:true});
 }catch(error){return businessFailure(error);}
}
