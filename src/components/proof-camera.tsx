'use client';

import React from 'react';
import {Camera,RotateCcw} from 'lucide-react';
import {browserRequest} from '@/lib/browser-request';
import {browserCameraLocation,browserCameraPhoto,stopPhotoCamera} from '@/lib/cargo-space-photo/browser-capture.js';
import {Text,useTranslation} from './localization';
import styles from './cargo-space-camera.module.css';

export type CameraProof={file:File;captureId:string};
type Draft=CameraProof&{location?:ReturnType<typeof browserCameraLocation>};
type CaptureReply={captureId?:string;error?:{code?:string}};
type CameraState={stage:'OPENING'}|{stage:'LIVE';captureId:string}|{stage:'REVIEW';draft:Draft}|{stage:'UNAVAILABLE';message:string;retry?:false};
type Props={onCancel:()=>void}&(
 {purpose:'CAPACITY';vehicleId:string;routeId?:string;routeLabel?:string;onSaved:()=>void}|
 {purpose:'SHIPMENT';shipmentId:string;status:'LOADING'|'UNLOADING';stageLabel:string;onUsePhoto:(photo:CameraProof)=>void}
);
const capacityEndpoint='/api/capacity/cargo-space-photos';

export function ProofCamera(props:Props){
 const capacity=props.purpose==='CAPACITY';
 const scope=capacity?{vehicleId:props.vehicleId,routeId:props.routeId}:{shipmentId:props.shipmentId,status:props.status};
 const captureCommand=JSON.stringify(scope);
 const captureEndpoint=capacity?capacityEndpoint+'/capture':'/api/tracking/shipment-proof/capture';
 const {t}=useTranslation(),titleId=React.useId();
 const [state,setState]=React.useState({stage:'OPENING'} as CameraState);
 const [attempt,setAttempt]=React.useState(0),[capturing,setCapturing]=React.useState(false),[saving,setSaving]=React.useState(false);
 const [error,setError]=React.useState(''),[retakeRequired,setRetakeRequired]=React.useState(false),[preview,setPreview]=React.useState('');
 const dialog=React.useRef(null as HTMLDialogElement|null),video=React.useRef(null as HTMLVideoElement|null);
 const primary=React.useRef(null as HTMLButtonElement|null);
 const camera=React.useRef(null as MediaStream|null),lifecycle=React.useRef(null as AbortController|null);
 const hasFrame=React.useRef(false),uploading=React.useRef(false);
 const draft=state.stage==='REVIEW'?state.draft:null;

 React.useEffect(()=>{
  const modal=dialog.current;
  modal?.showModal();
  return()=>{if(modal?.open)modal.close();};
 },[]);

 React.useEffect(()=>{
  const operation=new AbortController();
  lifecycle.current=operation;
  const view=video.current;
  let stream:MediaStream|null=null;
  const stop=()=>{
   stopPhotoCamera(stream);
   if(camera.current===stream)camera.current=null;
   if(view&&view.srcObject===stream)view.srcObject=null;
   stream=null;
  };
  async function start(){
   if(!navigator.mediaDevices?.getUserMedia||!view){
    setState({stage:'UNAVAILABLE',message:'Use the Loadgistic mobile app to take this photo.',retry:false});
    return;
   }
   try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:1280}},audio:false});
    if(operation.signal.aborted){stop();return;}
    camera.current=stream;
    view.srcObject=stream;
    await view.play();
   }catch(problem){
    stop();
    if(!operation.signal.aborted)setState({stage:'UNAVAILABLE',message:problem instanceof Error&&problem.name==='NotAllowedError'
     ?'Allow camera access in your browser to take a photo.':'Could not open the camera. Try again or use the Loadgistic mobile app.'});
    return;
   }
   try{
    const {response,data:result}=await browserRequest<CaptureReply>(captureEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:captureCommand,
     signal:operation.signal},20000);
    if(!response.ok||typeof result?.captureId!=='string'){
     if(!operation.signal.aborted&&result?.error?.code==='TRACKING_PROOF_CAPTURE_FORBIDDEN'){
      stop();setState({stage:'UNAVAILABLE',message:'Only the driver assigned to this shipment can take the photo.',retry:false});return;
     }
     if(!operation.signal.aborted&&result?.error?.code==='CARGO_PHOTO_ROUTE_CHANGED'){
      stop();setState({stage:'UNAVAILABLE',message:'The current route changed. Refresh the vehicle and try again.',retry:false});return;
     }
     throw new Error('PHOTO_SESSION_UNAVAILABLE');
    }
    if(!operation.signal.aborted)setState({stage:'LIVE',captureId:result.captureId});
   }catch{
    stop();
    if(!operation.signal.aborted)setState({stage:'UNAVAILABLE',message:'Could not start a photo capture. Try again.'});
   }
  }
  function stopWhenHidden(){
   if(document.visibilityState!=='hidden'||hasFrame.current)return;
   operation.abort();
   stop();
   setState({stage:'UNAVAILABLE',message:'Camera paused. Open it again when you are ready.'});
  }
  void start();
  document.addEventListener('visibilitychange',stopWhenHidden);
  return()=>{
   operation.abort();
   stop();
   document.removeEventListener('visibilitychange',stopWhenHidden);
  };
 },[captureEndpoint,captureCommand,attempt]);

 React.useEffect(()=>{
  if(!draft)return;
  const url=URL.createObjectURL(draft.file);
  setPreview(url);
  return()=>URL.revokeObjectURL(url);
 },[draft]);

 React.useEffect(()=>{
  if(state.stage==='LIVE'||state.stage==='REVIEW')primary.current?.focus({preventScroll:true});
 },[state.stage]);

 function reopen(){
  hasFrame.current=false;
  setPreview('');setError('');setRetakeRequired(false);setState({stage:'OPENING'});
  setAttempt((value:number)=>value+1);
 }

 function dismiss(){if(!uploading.current){dialog.current?.close();props.onCancel();}}

 async function take(){
  const view=video.current,signal=lifecycle.current?.signal;
  if(state.stage!=='LIVE'||hasFrame.current||!view||!signal||signal.aborted)return;
  const captureId=state.captureId;
  setError('');
  try{
   const shutterAt=Date.now(),file=browserCameraPhoto(view);
   hasFrame.current=true;
   setCapturing(true);
   stopPhotoCamera(camera.current);camera.current=null;
   const location=capacity?browserCameraLocation(shutterAt,signal):undefined;
   const saved=await file;
   if(!signal.aborted)setState({stage:'REVIEW',draft:{file:saved,captureId,location}});
  }catch{
   if(!signal.aborted){
    if(hasFrame.current)setState({stage:'UNAVAILABLE',message:'Could not take the photo. Try again.'});
    else setError('Wait for the camera preview, then try again.');
   }
  }finally{if(!signal.aborted)setCapturing(false);}
 }

 async function save(){
  const signal=lifecycle.current?.signal;
  if(!draft||uploading.current||retakeRequired||!signal||signal.aborted)return;
  if(props.purpose==='SHIPMENT'){
   dialog.current?.close();props.onUsePhoto({file:draft.file,captureId:draft.captureId});
   return;
  }
  uploading.current=true;setSaving(true);setError('');
  try{
   const location=await draft.location;
   if(signal.aborted)return;
   const body=new FormData();
   body.append('command',JSON.stringify({vehicleId:props.vehicleId,routeId:props.routeId,captureId:draft.captureId,location}));
   body.append('file',draft.file);
   const {response,data:result}=await browserRequest<CaptureReply>(capacityEndpoint,{method:'POST',body,signal},60000);
   if(signal.aborted)return;
   if(!response.ok){
    if(result?.error?.code==='CARGO_PHOTO_OUTSIDE_LOCATION'){
     setRetakeRequired(true);setError('The photo location is outside the reported area. Check your location and retake the photo.');
     return;
    }
    if(result?.error?.code==='CARGO_PHOTO_CAPTURE_EXPIRED'||result?.error?.code==='CARGO_PHOTO_CAPTURE_REQUIRED'){
     setRetakeRequired(true);setError('This capture is no longer valid. Retake the photo.');
     return;
    }
    if(result?.error?.code==='CARGO_PHOTO_ROUTE_CHANGED'){
     setState({stage:'UNAVAILABLE',message:'The current route changed. Refresh the vehicle and try again.',retry:false});
     return;
    }
    throw new Error('PHOTO_SAVE_UNAVAILABLE');
   }
   dialog.current?.close();props.onSaved();
  }catch{if(!signal.aborted)setError('Could not save the photo. Please try again.');}
  finally{uploading.current=false;if(!signal.aborted)setSaving(false);}
 }

 return <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onCancel={event=>{
  event.preventDefault();dismiss();
 }}>
  <div className={styles.body} aria-busy={capturing||saving}>
   <header>
    <h2 id={titleId}><Text message={capacity?'Take a cargo space photo':'Take a shipment photo'}/></h2>
    <p className="meta">{capacity?props.routeLabel||<Text message="Current route"/>:props.stageLabel}</p>
   </header>
   {state.stage==='UNAVAILABLE'?<p role="alert" className="alert error"><Text message={state.message}/></p>:draft?
    (preview?<img className={styles.media} src={preview} alt={t(capacity?'Cargo space photo preview':'Shipment proof photo')}/>:null):
    <div className={styles.camera}>
     <video className={styles.media} ref={video} muted playsInline aria-label={t('Live camera preview')}/>
     {state.stage==='OPENING'?<p role="status"><Text message="Opening camera…"/></p>:null}
    </div>}
   {capacity&&(state.stage==='OPENING'||state.stage==='LIVE')?<p className="meta"><Text message="Loadgistic shares only the proximity result with your partner."/></p>:null}
   {error?<p role="alert" className="alert error"><Text message={error}/></p>:null}
   <div className={styles.actions}>
    {draft?<>
     <button ref={primary} type="button" className="button" disabled={saving||retakeRequired} onClick={()=>void save()}><Text message={saving?'Saving…':capacity?'Save photo':'Use photo'}/></button>
     <button type="button" className="button secondary" disabled={saving} onClick={reopen}><RotateCcw size={16} aria-hidden="true"/><Text message="Retake photo"/></button>
    </>:state.stage==='UNAVAILABLE'?
      (state.retry===false?null:<button type="button" className="button" onClick={reopen}><Text message="Try camera again"/></button>):
      <button ref={primary} type="button" className="button" disabled={state.stage!=='LIVE'||capturing} onClick={()=>void take()}><Camera size={16} aria-hidden="true"/><Text message="Take photo"/></button>}
    <button type="button" className="button secondary" disabled={saving} onClick={dismiss}><Text message="Cancel"/></button>
   </div>
  </div>
 </dialog>;
}
