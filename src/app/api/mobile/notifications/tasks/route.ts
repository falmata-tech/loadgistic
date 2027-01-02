import {mobileActor,mobileFailure,mobileJson,MobileError} from '@/lib/mobile/server';
import {checkRateLimit} from '@/lib/rate-limit';
import {readTaskAlerts} from '@/lib/task-alert-server';

export async function GET(request:Request){
 try{
  const actor=await mobileActor(request);
  const query=new URL(request.url).searchParams;
  const rate=await checkRateLimit('task-alerts:'+actor.id,30,60000);
  if(!rate.allowed)throw new MobileError(429,'PLEASE_WAIT','Please wait a moment.');
  return mobileJson(await readTaskAlerts(actor,query.get('agreements')==='1',query.get('shifts')==='1'));
 }catch(error){return mobileFailure(error);}
}
