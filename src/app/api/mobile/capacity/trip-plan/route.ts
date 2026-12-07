import {z} from 'zod';
import {businessActor,businessBody,businessFailure,businessJson,businessLimit} from '@/lib/business-workspaces/http';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';
import {capacityJourneyWindow} from '@/lib/capacity-journey.js';
import {MAX_UPCOMING_ROUTES,ROUTE_LIMIT_MESSAGE} from '@/lib/trip-plan';
const leg=z.object({route_id:z.string().uuid().optional(),reserved:z.number().int().min(0).max(100).nullable().optional(),confirm_estimate:z.boolean().optional(),points:z.array(z.object({placeRef:z.string().min(1).max(180)}).strict()).min(2).max(5),starts:z.string().max(40),ends:z.string().max(40),inquiries:z.boolean()}).strict();
const start=z.object({action:z.literal('START'),assignment:z.string().uuid(),revision:z.number().int().nonnegative(),current_id:z.string().uuid().nullable(),route_id:z.string().uuid(),available_percent:z.number().int().min(0).max(100),accepted_loads:z.enum(['FTL','PTL','BOTH']).optional()}).strict().refine(v=>v.available_percent!==100||v.accepted_loads!==undefined);
// Keep the bounded legacy input shape long enough to return the specific
// recovery message when an older client tries to save multiple future legs.
const edit=z.object({assignment:z.string().uuid(),revision:z.number().int().nonnegative(),legs:z.array(leg).max(12)}).strict();
async function handle(request:Request,write:boolean){
 try{
  const actor=await businessActor(request);await businessLimit(actor,write?'trip-plan-write':'trip-plan-read',write?30:120);
  const vehicle=z.string().uuid().safeParse(new URL(request.url).searchParams.get('vehicle'));
  if(!vehicle.success)return businessJson({error:{message:'Choose a vehicle.'}},400);
  let command=null,rpc='vehicle_trip_workspace';
  if(write){
   const parsed=z.union([edit,start]).safeParse(await businessBody(request));if(!parsed.success)return businessJson({error:{message:'Check the route cities and times.'}},400);
   if('action' in parsed.data){command=parsed.data;rpc='start_vehicle_planned_route';}
   else if(parsed.data.legs.length>MAX_UPCOMING_ROUTES)return businessJson({error:{message:ROUTE_LIMIT_MESSAGE}},409);
   else try{command={...parsed.data,legs:parsed.data.legs.map(l=>{const window=capacityJourneyWindow(l.starts,l.ends);return {...l,starts:window.start,ends:window.end};})};}
   catch{return businessJson({error:{message:'Check the route cities and times.'}},400);}
  }
  const {data,error}=await createSupabaseAdminClient().rpc(rpc,{actor_user_id:actor,vehicle:vehicle.data,command});
  if(!error)return businessJson(data);
  const message=error.message;
  if(message.includes('PLANNED_ROUTE_LIMIT'))return businessJson({error:{message:ROUTE_LIMIT_MESSAGE}},409);
  if(message.includes('TRIP_PLAN_BEFORE_CURRENT_ARRIVAL'))return businessJson({error:{message:'Set the planned departure at or after the current route’s expected arrival.'}},409);
  if(message.includes('FORBIDDEN'))return businessJson({error:{message:'Your account cannot update this vehicle.'}},403);
  if(/TRIP_PLAN_CHANGED|TRUCK_DRIVER_CHANGED/.test(message))return businessJson({error:{message:'The vehicle or trip plan changed. Refresh and try again.'}},409);
  if(message.includes('TRIP_PLAN_OFF_DUTY'))return businessJson({error:{message:'Publish current capacity before adding a planned route.'}},409);
  if(/CAPACITY_DRIVER_LOCATION_REQUIRED|LOCATION_SOURCE_PENDING/.test(message))return businessJson({error:{message:'Update the vehicle location before starting this route.'}},409);
  if(/INVALID_TRIP|LOCALITY_REQUIRED|CAPACITY_PLACE|CAPACITY_ROUTE/.test(message))return businessJson({error:{message:'Check the route cities, dates and estimated percentage.'}},400);
  return businessJson({error:{message:'Could not load the trip plan.'}},503);
 }catch(e){return businessFailure(e);}
}
export function GET(request:Request){return handle(request,false);}
export function POST(request:Request){return handle(request,true);}
