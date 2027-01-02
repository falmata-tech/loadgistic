import type {TrackingSessionView} from './contracts';
import type {privateTrackingStop} from './contracts';
import type {z} from 'zod';

type PrivateStop=z.infer<typeof privateTrackingStop>;
export type FollowUp='delivery'|'handover';
export function vehicleUseLabel(use?:'EXCLUSIVE'|'SHARED'){
 return use==='EXCLUSIVE'?'Exclusive use':use==='SHARED'?'Shared space':'Confirm with transporter';
}

// Link by the server's session ID only. Never reuse the customer reference,
// recipient, proof, link, agreement, or private instructions for a different leg.
export function nextDelivery(session:TrackingSessionView,kind:FollowUp,stops:PrivateStop[]){
 const onward=kind==='handover';
 if(!session.workspaceId||session.state!=='CONNECTED'||!session.shipmentId||
    !(onward?session.canAddHandover:session.canAddDelivery))return null;
 if(stops.length&&(
  stops.length!==session.route.length||stops.some((stop,i)=>stop.placeRef!==session.route[i]?.placeRef)
 ))return null;
 const index=onward?session.route.length-1:0;
 const place=session.route[index], stop=stops[index];
 if(!place)return null;
 const pin=stop?.label&&stop.latitude!=null&&stop.longitude!=null?
  {label:stop.label,latitude:stop.latitude,longitude:stop.longitude}:undefined;
 const sharedPickup=!onward&&session.vehicleUse==='EXCLUSIVE';
 if(sharedPickup&&!session.pickupDate)return null;
 return {
  pickup:{placeLabel:stop?.placeLabel||place.label,input:{
   placeRef:place.placeRef,
   ...(pin?{pin}:{}),
   ...(!onward&&stop?.windowStart&&stop.windowEnd?{windowStart:stop.windowStart,windowEnd:stop.windowEnd}:{})
  }},
  pickupDate:onward?'':session.pickupDate,
  deliveryDate:onward?'':session.deliveryDate,
  cargoDescription:session.cargoSummary,
  vehicleUse:onward?undefined:session.vehicleUse,
  relatedSessionId:sharedPickup?session.id:undefined,
  handoverFromId:onward?session.id:undefined,
  assignedVehicleId:onward?undefined:session.assignedVehicleId,
  assignedVehicleNumber:onward?undefined:session.assignedVehicleNumber
 };
}
export type DeliveryDraft=NonNullable<ReturnType<typeof nextDelivery>>;

// A bound pickup inherits its exact stop from the previous job. Editing a
// delivery pin cannot repair an inherited city-only pickup in that city.
export function missingLockedPickupPin(draft:DeliveryDraft|null|undefined,route:readonly {placeRef:string}[]){
 return Boolean(draft&&(draft.handoverFromId||draft.relatedSessionId)&&!draft.pickup.input.pin
  &&route[0]?.placeRef===draft.pickup.input.placeRef&&route[1]?.placeRef===draft.pickup.input.placeRef);
}
