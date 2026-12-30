import {mobileActor,mobileFailure,mobileJson,MobileError} from '@/lib/mobile/server';
import {driverTrackingPage,readDriverTrackingSummary} from '@/lib/driver-tracking-server';
import {checkRateLimit} from '@/lib/rate-limit';

export async function GET(request:Request){
 try{
  const actor=await mobileActor(request);
  const page=driverTrackingPage(request);
  if(!page)throw new MobileError(400,'INVALID_INPUT','Check the information and try again.');
  const rate=await checkRateLimit('driver-active-tracking:'+actor.id,60,60000);
  if(!rate.allowed)throw new MobileError(429,'PLEASE_WAIT','Please wait a moment.');
  return mobileJson(await readDriverTrackingSummary(actor,page));
 }catch(error){return mobileFailure(error);}
}
