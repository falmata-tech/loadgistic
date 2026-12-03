import {mobileActor,mobileBody,mobileJson,mobileFailure,MobileError} from '@/lib/mobile/server';
import {readHandoverAlerts,acknowledgeHandoverAlert} from '@/lib/handover-alert-server';
import {limitMobileChatAlerts} from '@/lib/mobile/chat-read-server';
async function respond(request:Request){try{
 const user=await mobileActor(request,true);await limitMobileChatAlerts(user.id);
 const query=new URL(request.url).searchParams;
 const includeCapacity=query.get('capacityReview')==='1';
 const visibility=includeCapacity&&query.get('visibility')==='1'?{present:query.get('foreground')==='1'}:undefined;
 return mobileJson(request.method==='GET'?await readHandoverAlerts(user.id,includeCapacity,visibility):await acknowledgeHandoverAlert(user.id,await mobileBody(request),includeCapacity,visibility));
 }catch(error){const code=error instanceof Error?error.message:'';
  return mobileFailure(['FORBIDDEN','HANDOVER_ALERT_CHANGED','INVALID_HANDOVER_ALERT'].includes(code)?new MobileError(code==='FORBIDDEN'?403:code==='HANDOVER_ALERT_CHANGED'?409:400,code,'This update is not available. Refresh your updates.'):error);
 }}
export const GET=respond;export const POST=respond;
