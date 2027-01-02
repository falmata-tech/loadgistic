import type {z} from 'zod';
import {clockTimeParts} from '../../../../src/lib/date-calendar.js';
import {distanceKm} from '../../../../src/lib/pstl.js';
import type {savedTrackingStop,trackingStopInput} from '../../../../src/lib/tracking-sessions/contracts';
import type {Place} from '../components/place-picker';

type StopInput=z.input<typeof trackingStopInput>;
export type SavedStop=z.output<typeof savedTrackingStop>;
export type Pin=NonNullable<StopInput['pin']>;
export type TrackingStopDraft=Place&{
 pin?:Pin;
 saved?:SavedStop;
 instructions?:string;
 windowStart?:string;
 windowEnd?:string;
};
export type Point=[number,number];

// The catalog label and coordinates are presentation data. Resolve saved
// records on the server in the selected workspace when the request commits.
export function stopInput(stop:TrackingStopDraft):StopInput{
 const instructions=stop.instructions?.trim();
 return {
  placeRef:stop.placeRef,
  ...(stop.saved?{savedStopId:stop.saved.id}:stop.pin?{pin:stop.pin}:{}),
  ...(instructions?{instructions}:{}),
  ...(stop.windowStart||stop.windowEnd?{windowStart:stop.windowStart,windowEnd:stop.windowEnd}:{})
 };
}

export function readStopPin(stop?:{latitude:number|null;longitude:number|null}):Point|null{
 if(!stop||stop.longitude===null||stop.latitude===null||
  !(Math.abs(stop.longitude)<=180&&Math.abs(stop.latitude)<=90))return null;
 return [stop.longitude,stop.latitude];
}

export function stopInRange([lng,lat]:Point,[longitude,latitude]:Point){
 return Math.abs(longitude)<=180&&Math.abs(latitude)<=90&&
  distanceKm({lat,lng},{lat:latitude,lng:longitude})<=50;
}

export function formatStopWindow(stop:{windowStart?:string|null;windowEnd?:string|null}){
 const start=clockTimeParts(stop.windowStart),end=clockTimeParts(stop.windowEnd);
 return start&&end?`${start.hour}:${start.minute} ${start.period} – ${end.hour}:${end.minute} ${end.period}`:'';
}

// HH:mm values from the stop form use a single local date only if both
// shipment dates are known. Overlapping windows are valid.
export function routeStopError(stops:StopInput[],pickupDate:string,deliveryDate:string){
 if(!pickupDate&&(stops[0]?.windowStart||stops[0]?.windowEnd))return 'Choose a pickup date for the pickup window.';
 let latestStart='';
 for(const [index,stop] of stops.entries()){
  const previous=stops[index-1];
  if(stop.placeRef&&previous?.placeRef===stop.placeRef&&
   (!(stop.pin||stop.savedStopId)||!(previous.pin||previous.savedStopId))){
   return 'For stops in the same city, drop a different pin at each stop.';
  }
  if(pickupDate&&pickupDate===deliveryDate&&stop.windowStart&&stop.windowEnd){
   if(stop.windowEnd<=latestStart)return 'Choose a later time for the next stop.';
   if(stop.windowStart>latestStart)latestStart=stop.windowStart;
  }
 }
 return '';
}
