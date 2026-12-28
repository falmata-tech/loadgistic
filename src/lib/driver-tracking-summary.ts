import {z} from 'zod';

// Shared by the private web and mobile clients. These are PostgreSQL IDs,
// including deterministic fixture keys that predate RFC-versioned UUIDs.
const id=z.guid();
const item=z.strictObject({
 id,code:z.string().trim().min(1).max(80),
 status:z.enum(['CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','ISSUE']),
 origin:z.string().trim().min(1).max(300),
 destination:z.string().trim().min(1).max(300),
 pickupDate:z.iso.date().nullable(),deliveryDate:z.iso.date().nullable(),
 updatedAt:z.iso.datetime({offset:true})
});
const pageSize=5;
const summary=z.strictObject({
 actorId:id,vehicleId:id.nullable(),activeCount:z.int().nonnegative(),
 page:z.int().positive(),pageCount:z.int().positive(),items:z.array(item).max(pageSize)
}).refine(value=>(
 (value.vehicleId!==null||value.activeCount===0)&&
 value.pageCount===Math.max(1,Math.ceil(value.activeCount/pageSize))&&
 value.page<=value.pageCount&&
 value.items.length===Math.min(pageSize,value.activeCount-(value.page-1)*pageSize)&&
 new Set(value.items.map(entry=>entry.id)).size===value.items.length
));

export type DriverTrackingSummary=z.infer<typeof summary>;
export type DriverTrackingItem=z.infer<typeof item>;

// A null vehicle explicitly clears stale results after permission loss.
// Never render a response for another account or a replacement vehicle.
export function parseDriverTrackingSummary(value:unknown,scope:{actorId:string;vehicleId:string}):DriverTrackingSummary{
 const result=summary.safeParse(value);
 if(!result.success||result.data.actorId!==scope.actorId||
   (result.data.vehicleId!==null&&result.data.vehicleId!==scope.vehicleId)){
  throw Error('INVALID_DRIVER_TRACKING_SUMMARY');
 }
 return result.data;
}
