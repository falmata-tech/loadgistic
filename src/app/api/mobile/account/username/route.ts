import {mobileVerifiedIdentity} from '@/lib/mobile/server';
import {usernameResponse} from '@/lib/identity/account-username';
export const runtime='nodejs';
export function POST(request:Request){
 return usernameResponse(request,async()=>(await mobileVerifiedIdentity(request)).id);
}
