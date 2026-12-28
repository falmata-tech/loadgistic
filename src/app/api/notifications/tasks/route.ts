import {getCurrentUser} from '@/lib/auth';
import {checkRateLimit} from '@/lib/rate-limit';
import {readTaskAlerts} from '@/lib/task-alert-server';

const headers={'Cache-Control':'private, no-store',Vary:'Cookie, Authorization'};
export async function GET(){
 try{
  const actor=await getCurrentUser();
  if(!actor)return Response.json({ok:false},{status:401,headers});
  const rate=await checkRateLimit('task-alerts:'+actor.id,30,60000);
  if(!rate.allowed)return Response.json({ok:false},{status:429,headers});
  return Response.json(await readTaskAlerts(actor),{headers});
 }catch{return Response.json({ok:false},{status:503,headers});}
}
