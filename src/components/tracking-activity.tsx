'use client';

import {SurfaceSkeleton} from './loading-state';
import React from 'react';
import {Clock3,Eye,Link2,RefreshCw} from 'lucide-react';
import {browserRequest} from '@/lib/browser-request';
import {trackingActivityViewSchema,type TrackingActivityView} from '@/lib/tracking-sessions/contracts';
import {trackingOpenVisit} from '@/lib/tracking-sessions/open-visit.js';
import {Text} from './localization';
import {DisplayDate} from './display-date';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import styles from './tracking-record.module.css';

type Scope={sessionId:string;shipmentId?:never}|{shipmentId:string;sessionId?:never};
const labels={LINK_CREATED:'Customer tracking link created',LINK_SHARED:'Customer link sharing started',GUEST_OPENED:'Opened by an external party',OWNER_OPENED:'Opened by load owner',PROVIDER_OPENED:'Opened by transporter',DRIVER_OPENED:'Opened by assigned driver'};
type Reply={ok?:boolean;data?:unknown};

/** Kept separate from polling. Only a visible record entry creates an opening. */
export function useTrackingOpen(scope:Scope,enabled=true,headers?:Record<string,string>,alreadyRecorded=false){
 const key=scope.sessionId||scope.shipmentId,visit=React.useRef(trackingOpenVisit(key));
 const initial=React.useRef({key,recorded:alreadyRecorded});
 const attempt=React.useRef({id:'',state:'idle' as 'idle'|'pending'|'recorded'|'failed'});
 const [failed,setFailed]=React.useState(false),retry=React.useRef(null as (()=>void)|null);
 const headerKey=JSON.stringify(headers||{});
 React.useEffect(()=>{
  if(!enabled)return;
  let disposed=false;
  const record=async()=>{
   if(document.visibilityState!=='visible')return;
   const openId=visit.current.enter(key);
   if(attempt.current.id===openId&&['pending','recorded'].includes(attempt.current.state))return;
   attempt.current={id:openId,state:'pending'};
   if(initial.current.key===key&&initial.current.recorded){initial.current.recorded=false;attempt.current.state='recorded';return;}
   try{
    const {response,data}=await browserRequest<Reply>('/api/tracking/activity',{method:'POST',headers:{'Content-Type':'application/json',...JSON.parse(headerKey)},body:JSON.stringify({action:headers?'GUEST_OPEN':'OPEN',...scope,openId})});
    if(!response.ok||data.ok!==true)throw Error();
    if(attempt.current.id===openId)attempt.current.state='recorded';
    if(!disposed)setFailed(false);
   }catch{if(attempt.current.id===openId)attempt.current.state='failed';if(!disposed)setFailed(true);}
  };
  retry.current=()=>void record();
  const visible=()=>{if(document.visibilityState==='visible')void record();else visit.current.leave();};
  const restored=(event:PageTransitionEvent)=>{if(event.persisted)void record();};
  void record();document.addEventListener('visibilitychange',visible);window.addEventListener('pageshow',restored);
  return()=>{disposed=true;retry.current=null;document.removeEventListener('visibilitychange',visible);window.removeEventListener('pageshow',restored);};
 // Scope is represented by its stable identifier; caller objects need not be memoized.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[key,enabled,headerKey]);
 return {failed,retry:()=>retry.current?.()};
}

export function TrackingActivity(props:Scope&{recordOpen?:boolean}){
 const scope:Scope=props.sessionId?{sessionId:props.sessionId}:{shipmentId:props.shipmentId!};
 const key=props.sessionId||props.shipmentId;
 const {failed,retry}=useTrackingOpen(scope,props.recordOpen!==false);
 const [openedScope,setOpenedScope]=React.useState(''),[busy,setBusy]=React.useState(false),[error,setError]=React.useState(false);
 const [data,setData]:[TrackingActivityView|null,(value:TrackingActivityView|null|((previous:TrackingActivityView|null)=>TrackingActivityView|null))=>void]=React.useState(null);
 const open=openedScope===key;
 const seq=React.useRef(0),lock=React.useRef(false),scopeRef=React.useRef(key);scopeRef.current=key;
 React.useEffect(()=>{seq.current++;setOpenedScope('');setData(null);setError(false);lock.current=false;setBusy(false);},[key]);
 React.useEffect(()=>()=>{seq.current++;},[]);
 async function load(cursor?:string){
  if(lock.current)return;lock.current=true;const version=++seq.current,requestedScope=key;setBusy(true);setError(false);
  try{
   const query=new URLSearchParams();if(scope.sessionId)query.set('sessionId',scope.sessionId);else query.set('shipmentId',scope.shipmentId!);if(cursor)query.set('cursor',cursor);
   const {response,data:body}=await browserRequest<Reply>('/api/tracking/activity?'+query,{cache:'no-store'});
   if(!response.ok||body.ok!==true){
    if([401,403,404,410].includes(response.status)&&version===seq.current&&scopeRef.current===requestedScope)setData(null);
    throw Error();
   }
   const value=trackingActivityViewSchema.parse(body.data);
   if(version===seq.current&&scopeRef.current===requestedScope)setData(previous=>cursor&&previous?{...value,events:[...previous.events,...value.events.filter(event=>!previous.events.some(old=>old.id===event.id))]}:value);
  }catch{if(version===seq.current&&scopeRef.current===requestedScope)setError(true);}
  finally{if(version===seq.current&&scopeRef.current===requestedScope){lock.current=false;setBusy(false);}}
 }
 return <>
  <button type="button" className="button secondary small" aria-haspopup="dialog" onClick={()=>{setOpenedScope(key);void load();}}><Clock3 size={16} aria-hidden="true"/><Text message="Tracking activity"/></button>
  {open?<TrackingDetailDialog title="Tracking activity" closeLabel="Close" onClose={()=>setOpenedScope('')} className={styles.taskDialog} closeOnBackground={false}>
   <div className={styles.activityToolbar}><span className="meta"><Text message="Last 90 days"/></span><button type="button" className="button secondary small" disabled={busy} onClick={()=>{retry();void load();}}><RefreshCw size={16} aria-hidden="true"/><Text message="Refresh activity"/></button></div>
   {failed?<p role="status" className="meta"><Text message="Some tracking activity could not be recorded."/></p>:null}
   {error?<p role="alert"><Text message="Tracking activity is unavailable. Try again."/></p>:null}
   {!data&&busy?<SurfaceSkeleton compact label="Loading…"/>:null}
   {data?.events.length?<ol className={styles.activityTimeline}>{data.events.map(event=><li key={event.id}>
    <span className={styles.activityIcon}>{event.kind.startsWith('LINK_')?<Link2 size={16} aria-hidden="true"/>:<Eye size={16} aria-hidden="true"/>}</span>
    <div><strong><Text message={labels[event.kind]}/></strong><time dateTime={event.occurredAt}><DisplayDate value={event.occurredAt} time seconds/></time></div>
   </li>)}</ol>:data&&!error?<p className="meta"><Text message="No tracking activity yet."/></p>:null}
   {data?.nextCursor?<button type="button" className="button secondary" disabled={busy} onClick={()=>void load(data.nextCursor!)}><Text message="Load earlier activity"/></button>:null}
   <p className="meta"><Text message="Access records show when tracking was opened, not proof that a person read it."/></p>
  </TrackingDetailDialog>:null}
 </>;
}
