'use client';

import {DriverPhoneConsent} from './driver-phone-consent';
import {SurfaceSkeleton} from './loading-state';

import React from 'react';
import {Save,Smartphone} from 'lucide-react';
import {capacityPrivacyRadii,nextCapacityPrivacyRadius,nextEditorPrivacyRadius} from '@/lib/location-privacy.js';
import {readDriverLocation,saveDriverLocation,type DriverLocation} from '@/lib/capacity-editor-client';
import {locationSourceLabel} from '@/lib/location-source.js';
import {localizedSavedUpdate} from '@/lib/i18n/update-label.js';
import {parseDriverLocationSelection,type DriverLocationSelection,type LocationSource} from '@/lib/telematics-workspace';
import {Text,useTranslation} from './localization';
type SourceSnapshot=DriverLocationSelection;
type Choice='MOBILE';

function locationRequestFailure(reason:unknown,write:boolean){
 const timedOut=reason instanceof Error&&(reason.name==='TimeoutError'||reason.name==='AbortError');
 if(write&&timedOut)return 'Saving took too long. Refresh to check whether it saved before trying again.';
 if(timedOut)return 'The connection took too long. Try again.';
 if(reason instanceof TypeError||reason instanceof SyntaxError||!(reason instanceof Error)){
  return write?'Could not confirm this change. Refresh before retrying.':'Could not complete this request. Please try again.';
 }
 return reason.message;
}

async function responseBody(response:Response):Promise<Record<string,unknown>>{
 const value=await response.json();
 if(!value||typeof value!=='object'||Array.isArray(value))throw new SyntaxError();
 return value as Record<string,unknown>;
}
function serverError(body:Record<string,unknown>,fallback:string){
 const error=body.error;
 return typeof error==='string'?error:error&&typeof error==='object'&&typeof (error as {message?:unknown}).message==='string'?(error as {message:string}).message:fallback;
}
async function switchSource(snapshot:SourceSnapshot,mode:Choice,radius:number){
 const response=await fetch('/api/fleet/devices',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'SOURCE',input:{vehicleId:snapshot.vehicleId,source:mode,precisionKm:radius,expectedRevision:snapshot.revision}}),signal:AbortSignal.timeout(15000)});
 const body=await responseBody(response);
 if(!response.ok||body.ok!==true)throw Error(serverError(body,'Could not confirm this change. Refresh before retrying.'));
 const result=body.result;
 if(!result||typeof result!=='object'||typeof (result as {revision?:unknown}).revision!=='string')throw Error('Could not confirm this change. Refresh before retrying.');
 return (result as {revision:string}).revision;
}

export function DriverCapacityLocationEditor({vehicleId,location,publishedSource,onDuty,onBusyChange,onSaved,onCancel}:{vehicleId:string;location:DriverLocation|null;publishedSource?:string|null;onDuty:boolean;onBusyChange:(busy:boolean)=>void;onSaved:(mode:Choice,location:DriverLocation|null)=>void;onCancel:()=>void}){
 const {t}=useTranslation();
 const [snapshot,setSnapshot]=React.useState(null as SourceSnapshot|null);
 const [mode,setMode]=React.useState(null as LocationSource);
 const [radius,setRadius]=React.useState(nextCapacityPrivacyRadius(location?.radius));
 const [loadAttempt,setLoadAttempt]=React.useState(0);
 const [loading,setLoading]=React.useState(true),[busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
 const submitting=React.useRef(false);
 React.useEffect(()=>{
  const controller=new AbortController();setLoading(true);setError('');setSnapshot(null);
  void (async()=>{try{
   const response=await fetch(`/api/capacity/manual-location?vehicleId=${encodeURIComponent(vehicleId)}`,{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])});
   const body=await responseBody(response);
   if(!response.ok)throw Error(serverError(body,'Could not complete this request. Please try again.'));
   const saved=parseDriverLocationSelection(body,vehicleId);if(controller.signal.aborted)return;
   setSnapshot(saved);setMode(saved.source);setRadius(nextEditorPrivacyRadius(saved,location?.radius));
  }catch(reason){if(!controller.signal.aborted)setError(locationRequestFailure(reason,false));}
  finally{if(!controller.signal.aborted)setLoading(false);}})();
  return()=>controller.abort();
 },[vehicleId,loadAttempt]);
 async function save(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();if(busy||submitting.current||!snapshot?.canSetPhoneLocation||!snapshot?.canChangeLocationSource||mode!=='MOBILE')return;
  submitting.current=true;setBusy(true);onBusyChange(true);setError('');
  try{
   // An explicit, obscured phone fix must be saved even while Off Duty so a
   // fleet owner can configure the first capacity signal for this driver.
   // Saving the fix alone never publishes availability.
   const captured=await readDriverLocation(radius);
   if(snapshot.source!=='MOBILE'||radius!==snapshot.precisionKm){
    const revision=await switchSource(snapshot,mode,radius);
    setSnapshot({...snapshot,source:mode,precisionKm:radius,revision});
   }
   const saved=await saveDriverLocation(vehicleId,captured);
   onSaved(mode,saved);
  }catch(reason){setError(locationRequestFailure(reason,true));}
  finally{submitting.current=false;setBusy(false);onBusyChange(false);}
 }
 const current=snapshot?.source==='GPS'?'GPS device':snapshot?.source==='MOBILE'?'Driver’s phone':'Choose GPS or Phone';
 const mapSource=locationSourceLabel(publishedSource);
 const visibleLocation=mapSource?location:null;
 return <form className="capacity-signal-form" onSubmit={save} data-testid="driver-location-editor">
  <div className="capacity-signal-dialog-body" style={{minHeight:loading?'min(280px, 40dvh)':undefined,alignContent:'start'}} aria-busy={loading}>
   {loading?<SurfaceSkeleton kind="form" compact label="Loading location choice…"/>:null}
   {snapshot?<>
    <p className="meta"><Text message="Selected source"/>: <strong><Text message={current}/></strong></p>
    <p className="meta">{visibleLocation?<><Text message={mapSource}/> · {localizedSavedUpdate(visibleLocation.updatedAt,t,'location')}
     {visibleLocation.radius!==radius&&<><br/><Text message="Last saved radius: {radius} km." values={{radius:visibleLocation.radius}}/></>}</>:<Text message="No driver location shared yet"/>}</p>
    <fieldset disabled={busy||!snapshot.canSetPhoneLocation||!snapshot.canChangeLocationSource} className="capacity-signal-group"><legend><Text message="Capacity map location"/></legend>
     <div className="segmented-control capacity-visibility-choices">
      {snapshot.canSetPhoneLocation&&snapshot.canChangeLocationSource?<button type="button" aria-pressed={mode==='MOBILE'} onClick={()=>setMode('MOBILE')}><Smartphone aria-hidden="true"/><strong><Text message="Use my phone"/></strong></button>:null}
     </div>
     {mode==='MOBILE'?<p className="meta"><Text message={onDuty?'Phone location updates while Home is open.':'Phone location can be shared when this vehicle is On Duty.'}/></p>:null}
     <label htmlFor="driver-capacity-location-radius"><Text message="Location privacy radius"/><select id="driver-capacity-location-radius" value={radius} onChange={event=>setRadius(Number(event.target.value))}>{capacityPrivacyRadii('BOTH').map(value=><option value={value} key={value}>{value} km</option>)}</select></label>
    </fieldset>
    {snapshot.canSetPhoneLocation&&<DriverPhoneConsent key={vehicleId} vehicleId={vehicleId} disabled={busy}
     onBusy={value=>{setBusy(value);onBusyChange(value);}}/>}
    <p className="meta"><Text message="Dispatch shows an approximate area. Shipment Tracking and fleet GPS can continue separately."/></p>
   </>:null}
   {error?<><p className="alert error" role="alert">{t(error)}</p>{!snapshot?<button type="button" className="button secondary" disabled={loading} onClick={()=>setLoadAttempt((value:number)=>value+1)}><Text message="Try again"/></button>:null}</>:null}
  </div>
  <footer className="capacity-signal-dialog-footer"><button type="button" className="button secondary" disabled={busy} onClick={onCancel}><Text message="Cancel"/></button><button className="button" disabled={busy||loading||!snapshot?.canSetPhoneLocation||!snapshot?.canChangeLocationSource||mode!=='MOBILE'}><Save aria-hidden="true"/>{busy?<Text message="Saving…"/>:<Text message="Save location"/>}</button></footer>
 </form>;
}
