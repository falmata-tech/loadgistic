import 'server-only';
import {z} from 'zod';
import {createSupabaseAdminClient} from './supabase-adapter.js';

const task=z.object({
  vehicleId:z.string().uuid(),
  shipmentId:z.string().uuid(),
  eventId:z.string().uuid(),
  requestedAt:z.string(),
  vehicle:z.string(),
  ownsVehicle:z.boolean(),
});
export type CapacityReview=z.infer<typeof task>;

export async function readCapacityReviews(actorId:string):Promise<CapacityReview[]>{
  const {data,error}=await createSupabaseAdminClient().rpc('capacity_review_snapshot',{actor_user_id:actorId});
  if(error)throw Error('CAPACITY_REVIEWS_UNAVAILABLE');
  return task.array().max(30).parse(data);
}
