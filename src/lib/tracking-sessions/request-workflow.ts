import React from 'react';
import {acceptedResult,incomingResult,targetResult,type RequestCommand} from './requests';
import type {z} from 'zod';
export type SendTrackingRequest=(command:RequestCommand)=>Promise<unknown>;
type TargetResponse=z.infer<typeof targetResult>;
export type Target=TargetResponse['items'][number];
export type Incoming=z.infer<typeof incomingResult>[number];

// A driver who operates their own vehicle can be both named parties in
// the API's “vehicle · driver · transporter” label. Preserve every other label.
function vehicleLabel(label:string) {
 const parts=label.split(' · ');
 return parts.length===3&&parts[1]===parts[2]?parts.slice(0,2).join(' · '):label;
}

function requestFailureMessage(error:unknown){
 const code=error&&typeof error==='object'&&'code' in error?error.code:null;
 if(code==='TRACKING_SESSION_CHANGED'||code==='TRACKING_SESSION_ALREADY_CONNECTED'||code==='TRACKING_SESSION_CONNECTED'||code==='TRACKING_SHARING_CHANGED')return 'This selection is no longer available in this workspace.';
 if(code==='TRACKING_ACCESS_DENIED'||code==='TRACKING_SESSION_FORBIDDEN')return 'This action is not available for this vehicle and account.';
 if(code==='TRACKING_SESSION_NOT_FOUND')return 'This shipment is not available.';
 if(code==='TRACKING_TERMS_ACCEPTANCE_REQUIRED')return 'Review the current GPS reporting terms and accept that version to continue.';
 if(code==='TRACKING_PHONE_REQUIRED')return 'Phone reporting requires a recent update from the assigned driver’s phone.';
 if(code==='TRACKING_GPS_REQUIRED')return 'Choose location tracking with an assigned GPS device to accept these terms.';
 if(code==='TRACKING_USE_CONFLICT')return 'This vehicle is unavailable for these dates. Review the trip or choose another vehicle.';
 if(code==='TRACKING_USE_CONFIRMATION_REQUIRED')return 'Review the current vehicle use before accepting.';
 if(code==='TRACKING_RELATED_CHANGED')return 'Check the original vehicle, pickup and dates before adding another delivery.';
 if(code==='TRACKING_HANDOVER_REQUIRED')return 'Record receipt of the previous leg before assigning this shipment.';
 if(code==='TRACKING_HANDOVER_CHANGED')return 'Check the previous leg and handover before continuing.';
 if(code==='VEHICLE_DEDICATED')return 'This vehicle has a dedicated agreement. Choose another vehicle or review the agreement in Manage partners.';
 if(code==='VEHICLE_TRACKING_REVIEW_HOLD')return 'This vehicle is under review. You can continue active shipments. Contact Loadgistic Support before starting new work.';
 return 'Could not load Tracking sessions. Please try again.';
}

export function useTrackingRequests(send:SendTrackingRequest,sessionId?:string,initialQuery='',initialVehicleId?:string){
 const [query,setQueryValue]=React.useState(''),[searched,setSearched]=React.useState(false);
 const [target,setTarget]:[TargetResponse|null,(next:TargetResponse|null)=>void]=React.useState(null as TargetResponse|null);
 const currentResult=React.useRef(null as TargetResponse|null);
 const [suggestedVehicle,setSuggestedVehicle]=React.useState(Boolean(initialVehicleId));
 const [incoming,setIncoming]:[Incoming[],(x:Incoming[]|((rows:Incoming[])=>Incoming[]))=>void]=React.useState([] as Incoming[]),[shipment,setShipment]=React.useState('');
 const [busy,setBusy]=React.useState(true),[error,setError]=React.useState('');
 const generation=React.useRef(0),locked=React.useRef(false),keepRouteVehicle=React.useRef(false);
 const run=React.useCallback(async(command:RequestCommand,vehicleId?:string)=>{
  if(locked.current)return;
  const current=++generation.current;locked.current=true;setBusy(true);setError('');
  try{
   currentResult.current=null;
   const response=await send(command);
   if(current!==generation.current)return;
   switch(command.action){
    case 'INBOX':setIncoming(incomingResult.parse(response));break;
    case 'DECLINE':if(response!==true)throw Error();setIncoming(rows=>rows.filter(row=>row.id!==command.sessionId));break;
    case 'ACCEPT':setShipment(acceptedResult.parse(response).shipmentId);setIncoming(rows=>rows.filter(row=>row.id!==command.sessionId));break;
    default:{
     const result=targetResult.parse(response);
     // Older servers can include public vehicles marked connected:false.
     // A Dispatch handoff must stay pinned to the exact physical vehicle.
     const showResults=command.action==='SEARCH'&&command.query.trim().length>=2
      &&result.status!=='EXPIRED'&&!(vehicleId&&result.selected);
     const items=showResults?result.items
      .filter(row=>row.connected&&(!vehicleId||row.vehicleId===vehicleId))
      .map(row=>({...row,label:vehicleLabel(row.label)})):[];
     const visible={...result,items,selected:result.selected?vehicleLabel(result.selected):null};
     currentResult.current=visible;
     setTarget(visible);
     setSearched(showResults);
     break;
    }
   }
  }catch(failure){if(current===generation.current){setError(requestFailureMessage(failure));setIncoming([]);setTarget(null);}}
  finally{if(current===generation.current){locked.current=false;setBusy(false);}}
 },[send]);
 const refresh=React.useCallback(()=>{
  if(!sessionId)return run({action:'INBOX'});
  const vehicleId=keepRouteVehicle.current?initialVehicleId:undefined;
  return run({action:'SEARCH',sessionId,query:vehicleId?initialQuery:''},vehicleId);
 },[run,sessionId,initialQuery,initialVehicleId]);
 React.useEffect(()=>{
  setShipment('');setQueryValue(initialQuery);setIncoming([]);setTarget(null);
  keepRouteVehicle.current=Boolean(initialVehicleId);setSuggestedVehicle(Boolean(initialVehicleId));setSearched(false);
  // A discarded mount (including Strict Mode replay) must not start a second
  // vehicle search. An immediate manual refresh has priority over this read.
  const mountedAt=generation.current;
  void Promise.resolve().then(()=>{if(generation.current===mountedAt)return refresh();});
  return()=>{generation.current++;locked.current=false;currentResult.current=null;};
 },[refresh,initialQuery,initialVehicleId]);
 function setQuery(value:string){
  if(locked.current)return;
  keepRouteVehicle.current=false;setSuggestedVehicle(false);currentResult.current=null;
  setQueryValue(value);setSearched(false);setError('');setTarget(target?{...target,items:[]}:null);
 }
 return {query,setQuery,searched,suggestedVehicle,target,incoming,shipment,busy,error,refresh,
  search:()=>{
   if(!sessionId||query.trim().length<2)return;
   if(keepRouteVehicle.current)return refresh();
   return run({action:'SEARCH',sessionId,query:query.trim()});
  },
  select:(row:Target)=>{
   if(!sessionId||!target||target!==currentResult.current||!row.connected)return;
   if(!target.items.some(item=>item.vehicleId===row.vehicleId&&item.driverId===row.driverId))return;
   return run({action:'SELECT',sessionId,vehicleId:row.vehicleId,driverId:row.driverId,revision:target.revision});
  },
  withdraw:()=>sessionId&&target?.selected&&run({action:'WITHDRAW',sessionId,revision:target.revision}),
  decline:(row:Incoming)=>run({action:'DECLINE',sessionId:row.id,revision:row.revision}),
  accept:(row:Incoming,trackingMode:'STATUS_ONLY'|'LOCATION_AND_STATUS')=>{
   if(row.acceptancePaused)return;
   const termsRevision=row.continuityTerms?.proposed?.revision;
   return run({action:'ACCEPT',sessionId:row.id,revision:row.revision,trackingMode,
    ...(row.vehicleUse?{vehicleUse:row.vehicleUse}:{}),
    ...(termsRevision===undefined?{}:{termsRevision})});
  }
 };
}
