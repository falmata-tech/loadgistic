import {createSupabaseServerClient} from '@/lib/supabase/server';
import {MobileError} from '@/lib/mobile/server';
import {usernameResponse} from '@/lib/identity/account-username';
export const runtime='nodejs';
export function POST(request:Request){
 return usernameResponse(request,async()=>{
  const client=await createSupabaseServerClient();
  const {data,error}=await client.auth.getUser();
  if(error||!data.user?.email_confirmed_at)throw new MobileError(401,'SIGN_IN_REQUIRED','Please sign in again.');
  return data.user.id;
 });
}
