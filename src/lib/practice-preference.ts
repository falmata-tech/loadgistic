import {createSupabaseAdminClient} from './supabase-adapter.js';
import {BusinessHttpError} from './business-workspaces/http';

export async function ownPracticePreference(actorId:string,hidden?:boolean) {
 const {data,error}=await createSupabaseAdminClient().rpc('own_practice_preference',{
  actor_user_id:actorId,next_hidden:hidden??null
 });
 if(error?.message.includes('BUSINESS_FORBIDDEN'))throw new BusinessHttpError(403,'BUSINESS_FORBIDDEN');
 if(error||typeof data!=='boolean'||(hidden!==undefined&&data!==hidden))throw new BusinessHttpError(503,'BUSINESS_UNAVAILABLE');
 return data;
}
