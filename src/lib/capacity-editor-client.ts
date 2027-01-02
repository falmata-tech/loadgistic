import {approximateLocationArea} from './approximate-location-area.js';
import {browserRequest} from './browser-request';
import {capacityJourneyInput} from './capacity-journey.js';
import { obscureCoordinate,isValidCoordinate,validateCapacityPrivacyRadius } from './location-privacy.js';

export type DriverLocation={lat:number;lng:number;radius:number;area:string;updatedAt:string};

// Only the obscured point leaves the geolocation callback, even for a draft.
export function readDriverLocation(radius:number):Promise<DriverLocation>{
  validateCapacityPrivacyRadius('BOTH',radius);
  return new Promise((resolve,reject)=>{
    if(!window.isSecureContext||!navigator.geolocation){reject(new Error('Use a secure browser with location access to update this vehicle.'));return;}
    navigator.geolocation.getCurrentPosition(position=>{
      if(!isValidCoordinate(position.coords.latitude,position.coords.longitude)){reject(new Error('Your device returned an invalid location. Try again.'));return;}
      const point=obscureCoordinate(position.coords.latitude,position.coords.longitude,radius);
      resolve({...point,radius,area:approximateLocationArea(point.lat,point.lng),updatedAt:new Date().toISOString()});
    },error=>reject(new Error(error.code===error.PERMISSION_DENIED?'Allow location for Loadgistic in your browser, then try again.':'The device could not provide a location. Please try again.')),{enableHighAccuracy:true,timeout:20000,maximumAge:0});
  });
}

export async function saveDriverLocation(vehicleId:string,location:DriverLocation):Promise<DriverLocation>{
  const {response,data:result}=await capacityRequest<Record<string,unknown>>('/api/capacity/location',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({vehicleId,approximateLat:location.lat,approximateLng:location.lng,locationPrecisionKm:location.radius})});
  if(!response.ok)throw new Error(String(result.error||'Vehicle location could not be saved.'));
  return {lat:Number(result.approximateLat),lng:Number(result.approximateLng),radius:Number(result.locationPrecisionKm),area:String(result.locationArea),updatedAt:String(result.locationUpdatedAt)};
}

type SavedJourney={journeyStartAt?:string|null;journeyEndAt?:string|null};
export async function submitCapacityForm(form:HTMLFormElement,openedJourney?:SavedJourney){
  // A hidden input named "action" shadows HTMLFormElement.action.
  const endpoint=form.getAttribute('action');
  if(!endpoint)throw new Error('This editor cannot save right now. Please reload it.');
  const fields=new FormData(form);
  // The EAT clock picker has minute precision. A stop-only edit must not
  // silently move a saved start or end back by up to a minute.
  if(openedJourney&&endpoint==='/api/capacity'){
    for(const name of ['journeyStartAt','journeyEndAt'] as const){
      const saved=openedJourney[name];
      const draft=fields.get(name);
      if(saved&&draft&&draft===capacityJourneyInput(saved))fields.set(name,saved);
    }
  }
  // Capacity and corridor editors normally contain only text. Send them like
  // native HTML forms, preserving repeated city fields and their order.
  let body:FormData|URLSearchParams=new URLSearchParams();
  for(const [name,value] of fields){
    if(typeof value!=='string'){body=fields;break;}
    body.append(name,value);
  }
  let reply:{response:Response;data:{ok?:boolean;error?:string}};
  try{reply=await capacityRequest<{ok?:boolean;error?:string}>(endpoint,{method:'POST',headers:{Accept:'application/json'},body});}
  catch(problem){if(endpoint==='/api/capacity')throw Object.assign(problem instanceof Error?problem:new Error('The saved change could not be confirmed. Refresh before trying again.'),{capacityRecovery:'CHECK'});throw problem;}
  const {response,data:result}=reply;
  if(!response.ok||(endpoint==='/api/capacity'?result?.ok!==true:!result?.ok)){
    const recovery=endpoint==='/api/capacity'?([401,403,404,410].includes(response.status)?'DENIED':response.status===408||response.status===409||response.status>=500||response.ok?'CHECK':null):null;
    const message=recovery==='CHECK'&&response.status!==409?'The saved change could not be confirmed. Refresh before trying again.':result?.error||'Changes could not be saved. Please try again.';
    throw Object.assign(new Error(message),recovery?{capacityRecovery:recovery}:{});
  }
}

async function capacityRequest<T>(url:string,init:RequestInit){
  try{return await browserRequest<T>(url,init);}
  catch(error){
    if(error instanceof Error&&error.message==='REQUEST_TIMEOUT')throw new Error('Saving took too long. Refresh to check whether it saved before trying again.');
    if(error instanceof SyntaxError)throw new Error('Your session may have expired. Sign in again, then retry.');
    throw new Error('Connection lost. Refresh to check whether it saved before trying again.');
  }
}
