'use client';
import {DisplayDate} from '@/components/display-date';
import {trackingStatusLabels} from './tracking-progress-panel';
import React from 'react';
import {trackingSessionViewSchema,type TrackingSessionAccess,type TrackingSessionView} from '@/lib/tracking-sessions/contracts';
import {guestTrackingSession,trackingAccessLifetimeMs,trackingBrowserGrantHeader} from '@/lib/tracking-sessions/client';
import {trackingRefreshAllowed,trackingSessionIsActive,trackingSessionRefreshDelay} from '@/lib/tracking-refresh-policy.js';
import {trackingSessionStatusMessage} from '@/lib/tracking-sessions/status';
import {locationSourceLabel} from '@/lib/location-source.js';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import {TrackingLocationMap} from './tracking-location-map';
import {Text,useTranslation} from './localization';
import styles from './tracking-record.module.css';
import {useTrackingOpen} from './tracking-activity';

function grantHeaders(browserGrant:string,embedded:boolean){
  const headers:Record<string,string>={[trackingBrowserGrantHeader]:browserGrant};
  if(embedded)headers['x-loadgistic-tracking-widget']='1';
  return headers;
 }

export function TrackingSessionGuest({initial,sessionId:resumeId,expiresAt:resumeExpiry,browserGrant,onClosed,embedded=false}:{embedded?:boolean;initial?:Pick<TrackingSessionAccess,'session'|'expiresAt'>;sessionId?:string;expiresAt?:string;browserGrant:string;onClosed?:()=>void}){
 const {t}=useTranslation(),id=initial?.session.id||resumeId||'',pending=React.useRef(null as AbortController|null),failures=React.useRef(0),ending=React.useRef(false);
 const deadline=React.useRef(Math.min(Date.parse(initial?.expiresAt||resumeExpiry||''),Date.now()+trackingAccessLifetimeMs));
 const [session,setSession]:[TrackingSessionView|null,(value:TrackingSessionView|null)=>void]=React.useState(initial?.session||null);
 const [busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),[closed,setClosed]=React.useState(false),[visible,setVisible]=React.useState(true),[checkingAccess,setCheckingAccess]=React.useState(!initial);
 const [timelineOpen,setTimelineOpen]=React.useState(false);
 const [couldNotOpen,setCouldNotOpen]=React.useState(false);
 const opened=React.useRef(Boolean(initial));
 const close=React.useCallback(()=>{
  if(ending.current)return;ending.current=true;pending.current?.abort();setClosed(true);setSession(null);
 },[]);
 async function closeTracking(){
  close();
  try{await fetch('/api/tracking/access',{method:'DELETE',headers:grantHeaders(browserGrant,embedded),signal:AbortSignal.timeout(5000)});}catch{}
 }
 const load=React.useCallback(async(quiet=false)=>{
  if(ending.current||pending.current||!id||Date.now()>=deadline.current)return;
  const request=new AbortController();pending.current=request;if(!quiet){setBusy(true);setError('');}
  try{
   const response=await fetch(`/api/tracking/sessions/${encodeURIComponent(id)}`,{cache:'no-store',headers:{accept:'application/json',...grantHeaders(browserGrant,embedded)},signal:AbortSignal.any([request.signal,AbortSignal.timeout(20000)])});
   if([401,403,404,410].includes(response.status)){if(!request.signal.aborted){if(embedded&&!opened.current)setCouldNotOpen(true);close();}return;}
   const body=await response.json();if(!response.ok||body.ok!==true)throw Error();
   const value=guestTrackingSession(trackingSessionViewSchema.parse(body.data),id);
   if(!request.signal.aborted&&Date.now()<deadline.current){opened.current=true;setSession(value);setCheckingAccess(false);failures.current=0;setError('');}
  }catch{if(!request.signal.aborted){failures.current=Math.min(2,failures.current+1);setError('Could not refresh Tracking. Please try again.');}}
  finally{if(pending.current===request){pending.current=null;setBusy(false);}}
 },[id,browserGrant,embedded,close]);
 React.useEffect(()=>{if(!initial)void load();},[initial,load]);
 useTrackingOpen({sessionId:id},Boolean(session)&&!checkingAccess&&!closed,grantHeaders(browserGrant,embedded),Boolean(initial));
 const active=!session||trackingSessionIsActive(session);
 React.useEffect(()=>{
  if(closed)return;
  const changed=()=>{
   const shown=document.visibilityState==='visible';
   setVisible(shown);setCheckingAccess(true);setTimelineOpen(false);setBusy(false);setError('');
   pending.current?.abort();pending.current=null;
   if(shown&&Date.now()>=deadline.current)close();else if(shown)void load(true);
  };
  const restored=(event:PageTransitionEvent)=>{if(event.persisted)changed();};
  document.addEventListener('visibilitychange',changed);
  window.addEventListener('pageshow',restored);
  return()=>{document.removeEventListener('visibilitychange',changed);window.removeEventListener('pageshow',restored);};
 },[load,close,closed]);
 React.useEffect(()=>{
  const timer=window.setInterval(()=>{if(!Number.isFinite(deadline.current)||Date.now()>=deadline.current)void close();},1000);
  return()=>{window.clearInterval(timer);pending.current?.abort();pending.current=null;};
 },[close]);
 React.useEffect(()=>{
  if(closed||!active||!visible)return;
  let stopped=false,timer:number|undefined;
  const allowed=()=>!stopped&&trackingRefreshAllowed({active,visible:document.visibilityState==='visible',expiresAt:deadline.current,now:Date.now()});
  function schedule(){
   if(allowed())timer=window.setTimeout(async()=>{if(allowed())await load(true);schedule();},trackingSessionRefreshDelay(failures.current));
  }
  schedule();return()=>{stopped=true;window.clearTimeout(timer);};
 },[closed,visible,load,active]);
 if(closed)return <section className="stack" role="status"><Text message={couldNotOpen?'Could not open tracking here. Try the private link in your browser.':'This tracking view has closed. If the link no longer works, contact the sender.'}/>{onClosed?<button type="button" className="button" onClick={onClosed}><Text message="Enter code again"/></button>:null}</section>;
 const tracking=session?.state==='CONNECTED'?session.tracking:null;
 const events=checkingAccess?[]:tracking?.events||[];
 return <section className={styles.sharedOverview} aria-busy={busy}>
  <header className={styles.sessionHeader}>
   {session&&!checkingAccess?<div className={styles.sessionTitle}>
    <h1>{session.reference}</h1>
    <p>{session.cargoSummary}</p>
    {tracking?<div className={styles.sessionStatus}>
     <span className="status" role="status"><Text message={trackingSessionStatusMessage(session)}/></span>
     <span className="tracking-mode-banner">
      <Text message={tracking.trackingMode==='LOCATION_AND_STATUS'?'Location and status updates':'Status updates'}/>
      {tracking.location?<><span aria-hidden="true"> · </span><Text message={locationSourceLabel(tracking.location.source)}/></>:null}
     </span>
    </div>:null}
   </div>:null}
   <div className={styles.actions}>
    <button type="button" className="button secondary small" disabled={busy} onClick={()=>void load()}><Text message={busy?'Refreshing…':'Refresh updates'}/></button>
    {events.length?<button type="button" className="button secondary small" aria-haspopup="dialog" onClick={()=>setTimelineOpen(true)}><Text message="Status timeline"/></button>:null}
    <button type="button" className="button secondary small" onClick={()=>void closeTracking()}><Text message="Close Tracking"/></button>
   </div>
  </header>
  {error?<p className="alert error" role="alert">{t(error)}</p>:null}
  {!session||checkingAccess?(!error?<p role="status"><Text message="Checking Tracking access"/></p>:null):<>
   {session.state==='PENDING_PROVIDER'?<p className="permission-note"><Text message="Waiting for the transporter to connect."/></p>:session.state==='CANCELLED'?<p role="status"><Text message="Tracking cancelled"/></p>:null}
   <div className={styles.sessionMap}>
    <TrackingLocationMap showProgress={Boolean(tracking)} shipment={{status:tracking?.status||'CREATED',trackingMode:tracking?.trackingMode||'STATUS_ONLY',route:session.route,location:tracking?.location||null,truck:null,recordedStatuses:tracking?.events.map(event=>event.status)||[]}}/>
   </div>
   {timelineOpen&&events.length?<TrackingDetailDialog title="Status timeline" closeLabel="Close" onClose={()=>setTimelineOpen(false)}><ol className={styles.timeline}>{events.map(event=><li key={event.id}><div><strong><Text message={trackingStatusLabels[event.status]||'Tracking update'}/></strong><p><time dateTime={event.createdAt}><DisplayDate value={event.createdAt} time/></time></p>{event.note?<p>{event.note}</p>:null}</div></li>)}</ol></TrackingDetailDialog>:null}
  </>}
 </section>;
}
