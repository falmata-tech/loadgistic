"use client";

import {routeReportTime} from '@/lib/capacity-space-estimate.js';
import React from 'react';
import {Camera,ChevronDown} from 'lucide-react';
import {Text,useTranslation} from './localization';
import {ProofCamera} from './proof-camera';
import {CapacityEditDialog} from './capacity-edit-dialog';
import {SurfaceSkeleton} from './loading-state';

type Photo={id:string;vehicleId:string;receivedAt:string;source:'CAMERA'|'UPLOAD';contentPath:string;captureVerification?:'NEAR_REPORTED_LOCATION'|'CAMERA_ONLY'|null};
type PhotoRequest={id:string;status:string;requestedAt:string};
type PhotoRoute={id:string;label:string;starts:string|null};
type ProviderState={currentRoute:PhotoRoute|null;photo:Photo|null;requests:{id:string;requestedAt:string}[]};
type BusinessState={currentRoute:PhotoRoute|null;photo:Photo|null;request:PhotoRequest|null};

class PhotoRequestError extends Error{
 constructor(readonly status:number){super('Cargo space photo is unavailable.');}
}

async function photoJson<T>(response:Response):Promise<T>{
 if(!response.ok)throw new PhotoRequestError(response.status);
 return response.json() as Promise<T>;
}

function usePhotoSummary<T>(endpoint:string){
 const [state,setState]=React.useState(null as T|null),[loading,setLoading]=React.useState(true),[failure,setFailure]=React.useState(null as number|null);
 const refresh=React.useCallback(async(signal?:AbortSignal)=>{
  setLoading(true);setFailure(null);
  try{
   const timeout=AbortSignal.timeout(30000);
   const result=await photoJson<T>(await fetch(endpoint,{cache:'no-store',signal:signal?AbortSignal.any([signal,timeout]):timeout}));
   if(!signal?.aborted)setState(result);
  }catch(error){
   if(!signal?.aborted){setState(null);setFailure(error instanceof PhotoRequestError?error.status:0);}
  }finally{if(!signal?.aborted)setLoading(false);}
 },[endpoint]);
 React.useEffect(()=>{
  const controller=new AbortController();
  void refresh(controller.signal);
  return()=>controller.abort();
 },[refresh]);
 return {state,setState,loading,failure,refresh};
}

function PrivatePhoto({photo}:{photo:Photo}){
 const {t,locale}=useTranslation(),region=React.useId();
 const [open,setOpen]=React.useState(false),[loaded,setLoaded]=React.useState(false),[failed,setFailed]=React.useState(false);
 const image=React.useRef(null as HTMLDivElement|null);
 const received=routeReportTime(photo.receivedAt,locale)+' EAT';
 function toggle(){setFailed(false);setLoaded(false);setOpen((value:boolean)=>!value);}
 React.useEffect(()=>{if(open&&(loaded||failed))image.current?.scrollIntoView({block:'nearest'});},[open,loaded,failed]);
 return <div className="cargo-photo-preview">
  <div className="cargo-photo-meta">
   <span className="cargo-photo-meta-copy">
    <span>{t('Photo received {date}',{date:received})}</span>
    {photo.captureVerification?<span className="cargo-photo-evidence"><Camera size={14} aria-hidden="true"/><span><Text message="Taken in app"/></span><span aria-hidden="true">·</span><span><Text message={photo.captureVerification==='NEAR_REPORTED_LOCATION'?'Near reported location':'Location not checked'}/></span></span>:null}
   </span>
   <button type="button" className="button secondary" aria-expanded={open} aria-controls={region} onClick={toggle}><Text message={open?'Close photo':'Open photo'}/></button>
  </div>
  {open?<div id={region} ref={image} className="cargo-photo-image" aria-busy={!loaded&&!failed}>
   {failed?<p role="alert" className="meta"><Text message="This photo cannot be opened."/></p>:<>
    {!loaded?<SurfaceSkeleton kind="media" label="Loading photo"/>:null}
    <img hidden={!loaded} src={photo.contentPath} alt={t('Cargo space photo')} referrerPolicy="no-referrer" onLoad={()=>setLoaded(true)} onError={()=>setFailed(true)}/>
   </>}
  </div>:null}
 </div>;
}

type ProviderPhotoProps = {
 vehicleId:string;
 canUpload:boolean;
 canRemove:boolean;
 expectedRouteId?:string;
 driverVehicleLabel?:string;
 disabled?:boolean;
};

export function ProviderCargoSpacePhoto(props:ProviderPhotoProps){
 return <ProviderCurrentPhoto key={`${props.vehicleId}:${props.expectedRouteId||''}`} {...props}/>;
}

function ProviderCurrentPhoto({vehicleId,canUpload,canRemove,expectedRouteId,driverVehicleLabel,disabled}:ProviderPhotoProps){
 const {t}=useTranslation();
 const [open,setOpen]=React.useState(false);
 const [changing,setChanging]=React.useState(false);
 const summary=usePhotoSummary<ProviderState>(`/api/capacity/cargo-space-photos?vehicleId=${encodeURIComponent(vehicleId)}${expectedRouteId?'&routeId='+encodeURIComponent(expectedRouteId):''}`);
 const route=summary.state?.currentRoute;
 const matches=Boolean(route&&(!expectedRouteId||route.id===expectedRouteId));
 const requested=Boolean(matches&&summary.state?.requests.length);
 const content=<div className="cargo-photo-panel-body">
   {matches&&route&&summary.state?
    <ProviderPhotoControls key={route.id} {...{vehicleId,canUpload,canRemove,route}} photo={summary.state.photo} refresh={summary.refresh} onChangeBusy={setChanging}/>:
    summary.loading?<SurfaceSkeleton compact label="Loading photo"/>:
    summary.failure!==null||expectedRouteId?
     <div className="cargo-photo-retry"><p role="alert" className="meta"><Text message={summary.failure===409||summary.failure===null?'The current route changed. Refresh the vehicle and try again.':'Cargo space photo is unavailable.'}/></p><button type="button" className="button secondary" onClick={()=>void summary.refresh()}><Text message="Try again"/></button></div>:
     <p className="meta"><Text message="Cargo space photos are available on the current route."/></p>}
  </div>;
 if(driverVehicleLabel){
  const title=requested?'New photo requested':'Current trip photo';
  return <>
   <button type="button" data-tool="PHOTO" disabled={disabled} data-attention={requested?'':undefined}
    aria-label={t('Current trip photo')} aria-description={requested?t(title):undefined}
    title={t(title)} aria-haspopup="dialog" onClick={()=>setOpen(true)}>
    <Camera aria-hidden="true"/><span data-caption="" aria-hidden="true"><Text message="Photo"/></span>
   </button>
   {open&&<CapacityEditDialog title={title} truck={driverVehicleLabel} busy={changing} onClose={()=>setOpen(false)} focusKey="photo">
    <section className="capacity-signal-dialog-body">{content}</section>
   </CapacityEditDialog>}
  </>;
 }
 return <details className="cargo-photo-panel">
  <summary><Camera aria-hidden="true"/><strong><Text message="Cargo space photo"/></strong>{requested?<span className="status yellow"><Text message="New photo requested"/></span>:null}<ChevronDown className="cargo-photo-chevron" aria-hidden="true"/></summary>
  {content}
 </details>;
}

function ProviderPhotoControls({vehicleId,route,photo,canUpload,canRemove,refresh,onChangeBusy}:{onChangeBusy:(busy:boolean)=>void;vehicleId:string;route:PhotoRoute;photo:Photo|null;canUpload:boolean;canRemove:boolean;refresh:()=>Promise<void>}){
 const {t}=useTranslation();
 const [error,setError]=React.useState(''),[notice,setNotice]=React.useState(''),[busy,setBusy]=React.useState(false);
 const [cameraOpen,setCameraOpen]=React.useState(false),locked=React.useRef(false);

 function openCamera(){setCameraOpen(true);setNotice('');setError('');}
 function closeCamera(){setCameraOpen(false);}
 function photoSaved(){closeCamera();setNotice('Photo saved.');void refresh();}
 async function remove(){
  if(!canRemove||!photo||locked.current)return;
  locked.current=true;setBusy(true);onChangeBusy(true);setError('');setNotice('');
  try{
   await photoJson(await fetch(photo.contentPath,{method:'DELETE',signal:AbortSignal.timeout(20000)}));
   setNotice('Photo removed.');await refresh();
  }catch{setError('Could not remove the photo. Please try again.');}
  finally{locked.current=false;setBusy(false);onChangeBusy(false);}
 }
 return <div className="stack" aria-busy={busy}>
   {route.label?<p className="meta">{route.label}</p>:null}
   {photo?<PrivatePhoto key={photo.id} photo={photo}/>:<p className="meta"><Text message="No photo yet"/></p>}
   {(canUpload||canRemove&&photo)?<div className="cargo-photo-actions">
    {canUpload?<button type="button" className="button secondary" disabled={busy} onClick={openCamera}><Camera size={16} aria-hidden="true"/><Text message="Open camera"/></button>:null}
    {canRemove&&photo?<button type="button" className="button secondary" disabled={busy} onClick={()=>void remove()}><Text message="Remove photo"/></button>:null}
   </div>:null}
   {canUpload&&cameraOpen?<ProofCamera purpose="CAPACITY" vehicleId={vehicleId} routeId={route.id} routeLabel={route.label} onCancel={closeCamera} onSaved={photoSaved}/>:null}
   {notice?<p role="status" className="meta">{t(notice)}</p>:null}
   {error?<p role="alert" className="alert error">{t(error)}</p>:null}
 </div>;
}

export function BusinessCargoSpacePhoto({workspaceId,vehicleId,routeId}:{workspaceId:string;vehicleId:string;routeId?:string}){
 const {t}=useTranslation();
 const {state,setState,loading,failure,refresh}=usePhotoSummary<BusinessState>(`/api/business-workspaces/${encodeURIComponent(workspaceId)}/capacity/photos?vehicleId=${encodeURIComponent(vehicleId)}${routeId?'&routeId='+encodeURIComponent(routeId):''}`);
 const [error,setError]=React.useState(''),[busy,setBusy]=React.useState(false);
 const idempotencyKey=React.useRef(null as string|null),locked=React.useRef(false);
 const currentRoute=state?.currentRoute&&(!routeId||routeId===state.currentRoute.id)?state.currentRoute:null;
 const pending=state?.request?.status==='PENDING';
 async function requestPhoto(){
  if(!state||!currentRoute||pending||locked.current)return;
  locked.current=true;setBusy(true);setError('');
  idempotencyKey.current??=crypto.randomUUID();
  try{
   const request=await photoJson<PhotoRequest>(await fetch(`/api/business-workspaces/${encodeURIComponent(workspaceId)}/capacity/photo-requests`,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({vehicleId,routeId:currentRoute.id,idempotencyKey:idempotencyKey.current}),signal:AbortSignal.timeout(20000)
   }));
   idempotencyKey.current=null;
   setState({...state,request});
  }catch(error){
   const status=error instanceof PhotoRequestError?error.status:0;
   if(status===409)idempotencyKey.current=null;
   if([401,403,404,409].includes(status))await refresh();
   if(status!==409)setError(status===429?'A new photo was requested recently.':'Could not request a photo. Please try again.');
  }finally{locked.current=false;setBusy(false);}
 }
 return <section className="cargo-photo-panel cargo-photo-inline" aria-label={t('Current trip photo')}>
  <h4><Camera aria-hidden="true"/><Text message="Current trip photo"/></h4>
  <div className="cargo-photo-panel-body" aria-busy={loading||busy}>
   {!state&&loading?<span className="cargo-photo-loading" role="status"><Camera size={16} aria-hidden="true"/><Text message="Loading photo"/></span>:null}
   {failure!==null?<div className="cargo-photo-retry"><p role="alert" className="meta"><Text message={failure===409?'The current route changed. Refresh the vehicle and try again.':'Cargo space photo is unavailable.'}/></p><button type="button" className="button secondary" onClick={()=>void refresh()}><Text message="Try again"/></button></div>:null}
   {currentRoute&&state?.photo?<PrivatePhoto key={state.photo.id} photo={state.photo}/>:currentRoute?<p className="meta"><Text message="No photo yet"/></p>:null}
   {currentRoute?<div className="cargo-photo-actions">{pending?<><span className="status yellow" role="status"><Text message="Photo requested"/></span><button type="button" className="button secondary" disabled={loading} onClick={()=>void refresh()}><Text message="Refresh"/></button></>:<button type="button" className="button secondary" disabled={busy||loading} onClick={()=>void requestPhoto()}><Text message={state?.photo?'Request new photo':'Request photo'}/></button>}</div>:null}
   {error?<p role="alert" className="alert error">{t(error)}</p>:null}
  </div>
 </section>;
}
