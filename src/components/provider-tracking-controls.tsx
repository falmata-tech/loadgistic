"use client";


import {Text,FeedbackText,Localized,useTranslation} from '@/components/localization';
import React from 'react';
import { Camera, Check, CircleCheckBig, LocateFixed, Navigation, PackageCheck, PackageOpen, RefreshCw, Route, TriangleAlert, Upload } from 'lucide-react';
import {browserRequest} from '@/lib/browser-request';
import {trackingIssueRecovery,trackingProgress} from '@/lib/tracking-progress.js';
import {approximateLocationArea} from '@/lib/approximate-location-area.js';
import { obscureCoordinate,isValidCoordinate } from '@/lib/location-privacy.js';
import {createForegroundLocationRunner,trackingLocationResult,trackingPrivacyRadius,TRACKING_LOCATION_INTERVAL_MS,TRACKING_PRIVACY_RADII_KM} from '@/lib/tracking-location-controls.js';
import {RecordTaskDialog} from './record-task-dialog';
import {ProofCamera,type CameraProof} from './proof-camera';

const trackingActions=[
  {status:'TO_PICKUP',label:'Going to pickup',hint:'The Driver is travelling to load',Icon:Route},
  {status:'LOADING',label:'Loading',hint:'The vehicle is being loaded',Icon:PackageCheck},
  {status:'IN_TRANSIT',label:'En route',hint:'The shipment is moving to delivery',Icon:Navigation},
  {status:'UNLOADING',label:'Unloading',hint:'The vehicle is being unloaded',Icon:PackageOpen},
  {status:'COMPLETED',label:'Complete',hint:'Tracking is finished',Icon:CircleCheckBig},
  {status:'ISSUE',label:'Problem',hint:'Report an issue',Icon:TriangleAlert}
] as const;

const travelStatuses=new Set(['TO_PICKUP','IN_TRANSIT']);
const proofStatuses=new Set(['LOADING','UNLOADING']);
type LocationState='idle'|'requesting'|'saving'|'saved'|'waiting'|'paused'|'error';
type SafeLocation={area:string;lat:number;lng:number;precisionKm:number};
type CameraStatus='LOADING'|'UNLOADING';
type StagedPhoto=CameraProof&{shipmentId:string;operationalStatus:string;status:CameraStatus};
type ProofSaveReply={ok?:boolean;next?:string;code?:string;error?:string};
type SavedProofState={ok?:boolean;status?:string;canCaptureProof?:boolean};
type ProofFailure={message:string;refresh?:boolean;signIn?:boolean};
const proofUnconfirmed='Could not confirm this change. Refresh before retrying.';

export function ProviderTrackingControls({trackingId,trackingMode,trackingSource,operationalStatus,nextStatuses,recordedStatuses=[],allowDeviceLocation,canCaptureProof,defaultPrecisionKm,returnTo,focused=false,task=false,trackingReference}:{trackingId:string;trackingMode:string;trackingSource?:string|null;operationalStatus:string;nextStatuses:string[];recordedStatuses?:string[];allowDeviceLocation:boolean;canCaptureProof:boolean;defaultPrecisionKm?:number;returnTo?:string;focused?:boolean;task?:boolean;trackingReference?:string}){
  const {t}=useTranslation();
  const statusEndpoint=`/api/provider-shipments/${trackingId}/status`;
  const available=React.useMemo(()=>new Set(nextStatuses),[nextStatuses]);
  const sharesLocation=trackingMode==='LOCATION_AND_STATUS';
  const usesGps=sharesLocation&&trackingSource==='GPS';
  const usesPhone=sharesLocation&&!usesGps;
  const assignedDriverRequired=(status:string)=>(!canCaptureProof&&proofStatuses.has(status))||(!allowDeviceLocation&&sharesLocation&&travelStatuses.has(status));
  const selectable=trackingActions.filter(action=>available.has(action.status)&&!assignedDriverRequired(action.status));
  const recovering=operationalStatus==='ISSUE';
  const recovery=recovering?trackingIssueRecovery(recordedStatuses,selectable.map(action=>action.status)):null;
  const first=recovering?'':selectable[0]?.status||'';
  const [selection,setSelection]=React.useState({operationalStatus,status:first});
  const [cameraOpen,setCameraOpen]=React.useState(false),[stagedPhoto,setStagedPhoto]=React.useState(null as StagedPhoto|null);
  const [proofSaving,setProofSaving]=React.useState(false),[proofFailure,setProofFailure]=React.useState(null as ProofFailure|null);
  const [refreshing,setRefreshing]=React.useState(false);
  const proofSubmission=React.useRef(null as AbortController|null);
  const sameStage=selection.operationalStatus===operationalStatus;
  const selected=sameStage&&(!selection.status||selectable.some(action=>action.status===selection.status))?selection.status:first;
  if(!sameStage){setSelection({operationalStatus,status:first});setCameraOpen(false);setStagedPhoto(null);setProofFailure(null);}
  if(sameStage&&!canCaptureProof&&(cameraOpen||stagedPhoto||proofFailure)){setCameraOpen(false);setStagedPhoto(null);setProofFailure(null);}
  function setSelected(status:string){setSelection({operationalStatus,status});setCameraOpen(false);setStagedPhoto(null);setProofFailure(null);setError('');}
  const cameraStatus=selected==='LOADING'||selected==='UNLOADING'?selected:null;
  const proof=stagedPhoto?.shipmentId===trackingId&&stagedPhoto.operationalStatus===operationalStatus&&stagedPhoto.status===cameraStatus?stagedPhoto:null;
  function usePhoto(photo:CameraProof){
    if(!cameraStatus)return;
    setStagedPhoto({...photo,shipmentId:trackingId,operationalStatus,status:cameraStatus});setCameraOpen(false);setError('');
  }
  function openCamera(){setStagedPhoto(null);setCameraOpen(true);setError('');}
  const [locationState,setLocationState]=React.useState('idle' as LocationState);
  const [error,setError]=React.useState('');
  const [locationProblem,setLocationProblem]=React.useState('');
  const [submitting,setSubmitting]=React.useState(false);
  const [ready,setReady]=React.useState(false);
  const [editing,setEditing]=React.useState(false);
  React.useEffect(()=>{setReady(true);},[]);
  React.useEffect(()=>()=>proofSubmission.current?.abort(),[trackingId]);
  React.useEffect(()=>{if(!focused)return;const reveal=()=>{if(window.location.hash==='#shipment-status-update')setEditing(true);};reveal();window.addEventListener('hashchange',reveal);return()=>window.removeEventListener('hashchange',reveal);},[focused]);
  const action=trackingActions.find(item=>item.status===selected);
  const [precisionKm,setPrecisionKm]=React.useState(trackingPrivacyRadius(defaultPrecisionKm));
  const [savedPrecision,setSavedPrecision]=React.useState(defaultPrecisionKm!==undefined&&[1,3,5,10,20,40].includes(defaultPrecisionKm)?defaultPrecisionKm:null);
  const runner=React.useRef(createForegroundLocationRunner(()=>document.visibilityState==='visible'));
  const lastSaved=React.useRef(0);
  const busy=locationState==='requesting'||locationState==='saving';
  const autoLocationActive=usesPhone&&allowDeviceLocation&&!['COMPLETED','CANCELLED'].includes(operationalStatus);

  const readSafeLocation=React.useCallback((signal:AbortSignal)=>new Promise<SafeLocation>((resolve,reject)=>{
    if(!window.isSecureContext||!navigator.geolocation){reject(new Error('Device location is unavailable in this browser.'));return;}
    const abort=()=>reject(new DOMException('Location request cancelled.','AbortError'));
    signal.addEventListener('abort',abort,{once:true});
    navigator.geolocation.getCurrentPosition(position=>{
      signal.removeEventListener('abort',abort);if(signal.aborted)return;
      if(!isValidCoordinate(position.coords.latitude,position.coords.longitude)){reject(new Error('Your device returned an invalid location. Try again.'));return;}
      const point=obscureCoordinate(position.coords.latitude,position.coords.longitude,precisionKm);
      resolve({area:approximateLocationArea(point.lat,point.lng),lat:point.lat,lng:point.lng,precisionKm});
    },problem=>{signal.removeEventListener('abort',abort);if(signal.aborted)return;reject(new Error(problem.code===problem.PERMISSION_DENIED?'Allow location for this site, then try again.':'The device could not provide a location. Try again.'));},{enableHighAccuracy:false,timeout:15000,maximumAge:120000});
  }),[precisionKm]);

  function locationError(problem:unknown){setSubmitting(false);setLocationState('error');setLocationProblem(problem instanceof Error?problem.message:'Approximate location could not be saved.');}
  const sendLocation=React.useCallback(async()=>{
    if(!autoLocationActive||runner.current.busy||document.visibilityState!=='visible')return;
    if(lastSaved.current&&Date.now()-lastSaved.current<TRACKING_LOCATION_INTERVAL_MS){setLocationState('waiting');return;}
    setLocationProblem('');
    await runner.current.run({read:readSafeLocation,onState:setLocationState,
      save:async(location:SafeLocation,signal:AbortSignal)=>{
        const body={locationArea:location.area,approximateLat:location.lat,approximateLng:location.lng,locationPrecisionKm:location.precisionKm,locationSource:'DEVICE_OBSCURED'};
        const response=await fetch(`/api/provider-shipments/${trackingId}/location`,{method:'POST',signal,body:JSON.stringify(body),headers:{'content-type':'application/json','x-loadgistic-automatic-location':'1'}});
        const result=await response.json();if(!response.ok)throw new Error(result.error||'Approximate location could not be saved.');return result;
      },
      onResult:(result:unknown,location:SafeLocation)=>{
        const state=trackingLocationResult(result);setLocationState(state);
        if(state==='saved'){lastSaved.current=Date.now();setSavedPrecision(location.precisionKm);}
      },onError:locationError
    });
  },[autoLocationActive,readSafeLocation,trackingId]);

  React.useEffect(()=>{
    setSubmitting(false);
    const refresh=()=>{
      if(document.visibilityState!=='visible'){runner.current.cancel();setSubmitting(false);setLocationState('paused');return;}
      if(autoLocationActive)void sendLocation();else setLocationState('idle');
    };
    refresh();const interval=window.setInterval(()=>{if(autoLocationActive)void sendLocation();},TRACKING_LOCATION_INTERVAL_MS);
    document.addEventListener('visibilitychange',refresh);
    return()=>{runner.current.cancel();window.clearInterval(interval);document.removeEventListener('visibilitychange',refresh);};
  },[autoLocationActive,sendLocation]);

  async function refreshProof(){
    if(proofSubmission.current)return;
    const read=new AbortController();proofSubmission.current=read;
    setRefreshing(true);
    let leavingAfterRead=false;
    try{
      const {response,data}=await browserRequest<SavedProofState>(statusEndpoint,{signal:read.signal,cache:'no-store'},20000);
      if(read.signal.aborted)return;
      if(response.status===401){setStagedPhoto(null);setProofFailure({message:'Log in to update Tracking.',signIn:true});return;}
      const isCurrent=response.ok&&data?.ok===true&&typeof data.status==='string'&&typeof data.canCaptureProof==='boolean';
      if(response.status===404||isCurrent&&(!data.canCaptureProof||data.status!==operationalStatus)){
        setStagedPhoto(null);window.location.reload();leavingAfterRead=true;return;
      }
      if(isCurrent){setProofFailure(null);return;}
      throw new Error('PROOF_SAVE_UNCONFIRMED');
    }catch{
      if(!read.signal.aborted)setProofFailure({message:proofUnconfirmed,refresh:true});
    }finally{
      if(!leavingAfterRead){
        proofSubmission.current=null;
        if(!read.signal.aborted)setRefreshing(false);
      }
    }
  }

  async function submit(event:React.FormEvent<HTMLFormElement>){
    if(cameraStatus){
      event.preventDefault();
      if(!proof){setError('Take a photo in the app before saving this update.');return;}
      if(proofSubmission.current||refreshing||proofFailure?.refresh||proofFailure?.signIn)return;
      const form=event.currentTarget;
      const body=new FormData(form);
      if(body.get('nextStatus')!==proof.status)return;
      body.set('proof',proof.file);body.set('proofCaptureId',proof.captureId);
      const upload=new AbortController();proofSubmission.current=upload;
      setProofSaving(true);setProofFailure(null);setError('');
      let leavingAfterSave=false;
      try{
        const {response,data}=await browserRequest<ProofSaveReply>(form.action,{
          method:'POST',headers:{Accept:'application/json'},body,signal:upload.signal
        },60000);
        if(upload.signal.aborted)return;
        if(response.ok&&data?.ok===true&&data.next){window.location.replace(data.next);leavingAfterSave=true;return;}
        if(response.status===401){setStagedPhoto(null);setProofFailure({message:'Log in to update Tracking.',signIn:true});return;}
        if(response.status<500&&data?.error){
          setStagedPhoto(null);
          setProofFailure({message:data.error,refresh:response.status===403||response.status===404||
            ['TRACKING_PROOF_CAPTURE_CHANGED','TRACKING_CHANGED','INVALID_STATUS_TRANSITION'].includes(data.code||'')});
          return;
        }
        throw new Error('PROOF_SAVE_UNCONFIRMED');
      }catch{
        if(!upload.signal.aborted)setProofFailure({message:proofUnconfirmed,refresh:true});
      }finally{
        if(!leavingAfterSave){
          proofSubmission.current=null;
          if(!upload.signal.aborted)setProofSaving(false);
        }
      }
      return;
    }
    if(!usesPhone||!travelStatuses.has(selected))return;
    event.preventDefault();if(!ready||runner.current.busy||document.visibilityState!=='visible')return;
    if(!allowDeviceLocation){locationError(new Error('The assigned Driver must make this travel update from their workspace.'));return;}
    const form=event.currentTarget;const fields=new FormData(form);setError('');setLocationProblem('');setSubmitting(true);
    await runner.current.run({read:readSafeLocation,onState:setLocationState,
      save:async(location:SafeLocation,signal:AbortSignal)=>{
        if(!allowDeviceLocation)throw new Error('The assigned Driver must make this travel update from their workspace.');
        const body=new URLSearchParams();for(const [key,value] of fields.entries())if(typeof value==='string')body.append(key,value);
        body.set('locationArea',location.area);body.set('approximateLat',String(location.lat));body.set('approximateLng',String(location.lng));body.set('locationPrecisionKm',String(location.precisionKm));body.set('locationSource','DEVICE_OBSCURED');
        const response=await fetch(form.action,{method:'POST',body,signal});
        if(!response.ok)throw new Error('The Tracking update could not be saved.');
        return response.url;
      },onResult:(url:string)=>window.location.assign(url),onError:locationError
    });
  }

  const terminal=['CANCELLED','COMPLETED'].includes(operationalStatus);
  const formBusy=!ready||busy||submitting||proofSaving||refreshing;
  const needsProofReadback=!!cameraStatus&&!!(proofFailure?.refresh||proofFailure?.signIn);
  function journeyStep(item:typeof trackingActions[number],index:number){
    const driverRequired=assignedDriverRequired(item.status);
    const enabled=!terminal&&available.has(item.status)&&!driverRequired;
    const isSelected=selected===item.status&&!terminal;
    const state=trackingProgress(item.status,operationalStatus,recordedStatuses,nextStatuses);
    const hint=recovery?.last===item.status?'Last confirmed':recovery?.recommended===item.status?'Next':state;
    const content=<><span className="tracking-step-number" aria-hidden="true">{state==='Completed'?<Check/>:index+1}</span><span className="tracking-step-copy"><strong><Text message={item.label}/></strong><span className="tracking-step-state"><Text message={hint}/></span>{enabled&&item.status==='LOADING'&&operationalStatus==='CREATED'?<small><Text message="Already at pickup"/></small>:null}{driverRequired&&available.has(item.status)?<small><Text message="Assigned Driver only"/></small>:null}</span></>;
    return <li key={item.status} aria-current={state==='Current'?'step':undefined} data-state={state} data-recommended={recovery?.recommended===item.status||undefined}>
      {enabled?<label className={`tracking-step available ${isSelected?'selected':''}`}><input type="radio" name="nextStatus" value={item.status} checked={isSelected} onChange={()=>setSelected(item.status)}/>{content}</label>:<div className={`tracking-step ${state==='Completed'?'complete':state==='Current'?'current':'pending'}`}>{content}</div>}
    </li>;
  }
  const journey=<Localized as="ol" copy={["aria-label"]} className="tracking-journey" aria-label="Shipment progress">{trackingActions.filter(item=>item.status!=='ISSUE'&&(!focused||available.has(item.status))).map(journeyStep)}</Localized>;
  const locationStatus=usesGps?<div className="automatic-location" role="status"><LocateFixed aria-hidden="true"/><span><strong><Text message="This shipment uses the vehicle’s GPS device for location."/></strong></span></div>:usesPhone?<div className={`automatic-location ${locationState}`} role="status"><LocateFixed aria-hidden="true"/><span><strong>{!allowDeviceLocation?<Text message="Assigned Driver location"/>:locationState==='paused'?<Text message="Location updates paused"/>:locationState==='error'?<Text message="Location update failed"/>:locationState==='requesting'?<Text message="Finding Driver location…"/>:locationState==='saving'?<Text message="Saving approximate location…"/>:locationState==='saved'?<Text message="Approximate location shared · {radius} km" values={{radius:savedPrecision??precisionKm}}/>:locationState==='waiting'?<Text message="Waiting for the next location update"/>:autoLocationActive?<Text message="Location update ready"/>:<Text message="Location starts during travel"/>}</strong>{locationState==='error'&&locationProblem?<small role="alert"><FeedbackText message={locationProblem} fallback="Approximate location could not be saved."/></small>:null}{!focused?<small>{allowDeviceLocation?<Text message="Updates about every 10 minutes during travel. Keep this screen open and visible; updates pause when the phone locks or you leave this screen."/>:<Text message="Updates require the assigned Driver’s open, visible Tracking screen. They pause when the phone locks or that screen closes."/>}</small>:null}</span></div>:null;
  const locationControls=usesPhone&&allowDeviceLocation?<div className="form-group tracking-location-controls"><label htmlFor={`tracking-radius-${trackingId}`}><Text message="Location privacy radius"/></label><select id={`tracking-radius-${trackingId}`} value={precisionKm} disabled={!ready||busy||submitting} onChange={event=>setPrecisionKm(Number(event.target.value))}>{TRACKING_PRIVACY_RADII_KM.map(radius=><option key={radius} value={radius}>{radius}<Text message=" km"/></option>)}</select>{savedPrecision!==null?<small><Text message="Last saved radius: {radius} km." values={{radius:savedPrecision}}/></small>:<small><Text message="No location has been saved yet."/></small>}<small><Text message="The selected radius applies to the next saved location. A larger radius shares a broader area. Changing it does not alter earlier updates."/></small>{autoLocationActive?<button type="button" className="button secondary small" disabled={busy||submitting} onClick={()=>void sendLocation()}><RefreshCw aria-hidden="true"/>{locationState==='error'?<Text message="Retry location"/>:<Text message="Update location"/>}</button>:null}{locationState==='waiting'?<small><Text message="No new location was saved. Updates are limited to once every 10 minutes."/></small>:null}</div>:null;
  if(terminal&&focused)return null;
  if(terminal)return <section className="card tracking-control-panel"><h2>{operationalStatus==='CANCELLED'?<Text message="Tracking cancelled"/>:<Text message="Tracking complete"/>}</h2>{journey}<p>{operationalStatus==='CANCELLED'?<Text message="Guest access has ended. Earlier Tracking events are retained."/>:<Text message="No further status update is needed."/>}</p></section>;

  return <section id={focused?'shipment-status-update':undefined} className="card tracking-control-panel" data-tracking-task={task||undefined} data-tracking-write-pending={formBusy||undefined} data-tracking-write-checkpoint={needsProofReadback||undefined}>
    {focused&&!task?<button type="button" className="button secondary" aria-expanded={editing} aria-controls={`shipment-update-form-${trackingId}`} onClick={()=>setEditing((value:boolean)=>!value)}><Route aria-hidden="true"/><Text message={editing?'Close':'Tracking update'}/></button>:null}
    {focused?locationStatus:null}
    <div id={focused?`shipment-update-form-${trackingId}`:undefined} hidden={focused&&!editing&&!task}>
    {!focused?<div className="control-panel-title"><div className="panel-title-copy"><Route aria-hidden="true"/><div><h2><Text message="Tracking update"/></h2><p>{operationalStatus==='ISSUE'?<Text message="Problem reported. Choose where the shipment resumes."/>:operationalStatus==='CREATED'?<Text message="Ready to start. Choose the first update."/>:<Text message="Current: {status}" values={{status:t(trackingActions.find(item=>item.status===operationalStatus)?.label||operationalStatus)}}/>}</p></div></div></div>:null}
    {!focused?locationStatus:null}
    {locationControls?task?<RecordTaskDialog title="Current location" returnLabel="Tracking update" reference={trackingReference||t('Tracking')} icon={<LocateFixed aria-hidden="true"/>}>{locationStatus}{locationControls}</RecordTaskDialog>:locationControls:null}
    {error?<div className="flash error" role="alert"><FeedbackText message={error} fallback="The Tracking update could not be saved."/></div>:null}
    <form action={statusEndpoint} method="post" encType="multipart/form-data" className={`tracking-action-form${recovering?' tracking-recovery-form':''}`} aria-busy={proofSaving||refreshing||undefined} onSubmit={submit}>
      {returnTo?<input type="hidden" name="returnTo" value={returnTo}/>:null}
      <fieldset className="form-group tracking-action-fieldset" disabled={formBusy||needsProofReadback}><legend><Text message="Shipment progress"/></legend>{journey}
        {available.has('ISSUE')?<label className={`tracking-problem-choice ${selected==='ISSUE'?'selected':''}`}><input type="radio" name="nextStatus" value="ISSUE" checked={selected==='ISSUE'} onChange={()=>setSelected('ISSUE')}/><TriangleAlert aria-hidden="true"/><span><strong><Text message="Report a problem"/></strong><small><Text message="Pause the journey and explain what happened."/></small></span></label>:null}
      </fieldset>
      {selected&&!proofFailure?<div className="tracking-selection" aria-live="polite"><strong>{selected==='ISSUE'?<Text message="Report a problem"/>:<Text message="Ready to save: {status}" values={{status:t(action?.label||'No available update')}}/>}</strong><span>{selected==='ISSUE'?<Text message="Add a short explanation below."/>:<Text message="Nothing changes until you save."/>}</span></div>:null}
      {selected==='ISSUE'?<div className="form-group tracking-proof-input"><label htmlFor={`tracking-issue-${trackingId}`}><TriangleAlert aria-hidden="true"/><Text message="What happened?"/></label><textarea id={`tracking-issue-${trackingId}`} name="note" required maxLength={1000}/></div>:<input type="hidden" name="note" value={action?.label||''}/>}
      {selected==='ISSUE'?<div className="form-group tracking-proof-input"><label htmlFor={`tracking-photo-${trackingId}`}><Upload aria-hidden="true"/><Text message="Photo proof (optional)"/></label><input id={`tracking-photo-${trackingId}`} name="proof" type="file" accept="image/jpeg,image/png,image/webp"/></div>:null}
      {cameraStatus?<div className="tracking-proof-input">
        <div className="tracking-proof-actions">
          {proof?<span className="status blue" role="status" data-tracking-proof-staged><Check size={14} aria-hidden="true"/><Text message="Photo ready"/></span>:null}
          {!needsProofReadback? <>
            {!proof?<strong><Text message="Photo proof required"/></strong>:null}
            <button type="button" className="button secondary small" disabled={formBusy} onClick={()=>{setProofFailure(null);openCamera();}}><Camera size={16} aria-hidden="true"/><Text message={proof?'Retake photo':'Open camera'}/></button>
          </>:null}
        </div>
        {proofFailure?<div className="tracking-proof-actions">
          <p className="flash error" role="alert"><FeedbackText message={proofFailure.message} fallback="The Tracking update could not be saved."/></p>
          {proofFailure.refresh?<button type="button" className="button secondary small" disabled={refreshing} onClick={()=>void refreshProof()}><RefreshCw size={16} aria-hidden="true"/><Text message={refreshing?'Refreshing…':'Refresh shipment'}/></button>:null}
          {proofFailure.signIn?<a className="button secondary small" href="/login"><Text message="Sign in"/></a>:null}
        </div>:null}
      </div>:null}
      {selectable.length?<button className="button" disabled={formBusy||needsProofReadback||!selected||Boolean(cameraStatus&&!proof)}>{submitting||proofSaving?<Text message="Saving…"/>:<><Check aria-hidden="true"/>{action?<Text message="Save {status}" values={{status:t(action.label)}}/>:<Text message="Save update"/>}</>}</button>:<div className="tracking-finished"><CircleCheckBig aria-hidden="true"/><span><strong><Text message="No status update available"/></strong><small><Text message="Check the current assignment and Tracking state."/></small></span></div>}
    </form></div>
    {cameraStatus&&cameraOpen?<ProofCamera key={`${trackingId}:${operationalStatus}:${cameraStatus}`} purpose="SHIPMENT" shipmentId={trackingId} status={cameraStatus} stageLabel={t(action?.label||cameraStatus)} onCancel={()=>setCameraOpen(false)} onUsePhoto={usePhoto}/>:null}
  </section>;
}
