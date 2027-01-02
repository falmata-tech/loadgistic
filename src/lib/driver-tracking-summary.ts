import {z} from 'zod';
import {todayDate} from './date-calendar.js';
import {shipmentOperation,vehicleUse,stopTime} from './tracking-sessions/contracts.ts';

// Shared by the private web and mobile clients. These are PostgreSQL IDs,
// including deterministic fixture keys that predate RFC-versioned UUIDs.
const id=z.guid();
const stopWindow=z.strictObject({start:stopTime,end:stopTime}).refine(time=>time.start<time.end);
const item=z.strictObject({
 dispatchOperation:shipmentOperation.optional(),vehicleUse:vehicleUse.optional(),
 pickupWindow:stopWindow.optional(),deliveryWindow:stopWindow.optional(),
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

// A schedule is a reminder, never proof of arrival, loading or completion.
// Dates are local calendar days in Ethiopia, including when the device is abroad.
export function expectedDriverStop(item:DriverTrackingItem,now=new Date()){
 // An incident can interrupt either leg. It does not establish that freight was collected.
 if(item.status==='ISSUE')return null;
 const pickup=Boolean(item.pickupDate||item.pickupWindow)&&['CREATED','TO_PICKUP','LOADING'].includes(item.status);
 const date=pickup?item.pickupDate:item.deliveryDate;
 if(!date&&!pickup)return null;
 const past=date&&date<todayDate(now,'Africa/Addis_Ababa');
 const label=pickup?(past?'Pickup date passed':'Expected pickup'):(past?'Delivery date passed':'Expected delivery');
 return {label,date,window:pickup?item.pickupWindow:item.deliveryWindow};
}

// A disruption needs the agreed schedule, without guessing which stop is next.
// Some existing offers have pickup hours but no pickup day. Never attach the
// delivery day to that window, especially on jobs that can run overnight.
export function driverSchedule(item:DriverTrackingItem,now=new Date()){
 if(item.status==='ISSUE')return [
  {label:'Pickup',date:item.pickupDate,window:item.pickupWindow},
  {label:'Delivery',date:item.deliveryDate,window:item.deliveryWindow}
 ].filter(stop=>stop.date||stop.window);
 const stop=expectedDriverStop(item,now);
 return stop?[stop]:[];
}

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
