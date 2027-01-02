import {getCurrentUser} from '@/lib/auth';
import {driverTrackingQuery,readDriverTrackingSummary} from '@/lib/driver-tracking-server';
import {checkRateLimit} from '@/lib/rate-limit';

const headers={'Cache-Control':'private, no-store','CDN-Cache-Control':'no-store',
 'Netlify-CDN-Cache-Control':'no-store',Vary:'Cookie, Authorization'};
const failure=(status:number)=>Response.json({ok:false},{headers,status});

export async function GET(request:Request){
 try{
  const actor=await getCurrentUser();
  if(!actor)return failure(401);
  const query=driverTrackingQuery(request);
  if(!query)return failure(400);
  const rate=await checkRateLimit('driver-active-tracking:'+actor.id,60,60000);
  if(!rate.allowed)return failure(429);
  return Response.json(await readDriverTrackingSummary(actor,query.page,query.brief),{headers});
 }catch{return failure(503);}
}
