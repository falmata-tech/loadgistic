'use client';

import React from 'react';
import {browserRequest} from '@/lib/browser-request';
import {trackingCustomerAccessSchema} from '@/lib/tracking-sessions/contracts';
import {Text} from './localization';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import styles from './tracking-record.module.css';

type Scope={sessionId:string;shipmentId?:never}|{shipmentId:string;sessionId?:never};
type Props=Scope&{disabled?:boolean;onEnded?:()=>void;onPending?:(pending:boolean)=>void};
type Status='loading'|'hidden'|'ready'|'ended'|'failed';
const endpoint='/api/tracking/customer-access';
async function customerAccess(scope:Scope,method:'GET'|'POST',signal?:AbortSignal){
 const query=scope.sessionId?'sessionId='+encodeURIComponent(scope.sessionId):'shipmentId='+encodeURIComponent(scope.shipmentId!);
 const {response,data}=await browserRequest<{ok?:boolean;data?:unknown}>(method==='GET'?endpoint+'?'+query:endpoint,
  method==='GET'?{signal,cache:'no-store'}:{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(scope)});
 if(!response.ok||data.ok!==true)throw Error();
 return trackingCustomerAccessSchema.parse(data.data);
}

// This action only closes customer links. Progress, proof and agreement
// controls always use their own shipment permissions and endpoints.
export function CustomerTrackingAccess({sessionId,shipmentId,disabled,onEnded,onPending}:Props){
 const host=React.useRef(null as HTMLDivElement|null);
 const [status,setStatus]=React.useState('loading' as Status);
 const [refresh,setRefresh]=React.useState(0);
 const [confirming,setConfirming]=React.useState(false);
 const [busy,setBusy]=React.useState(false);
 const lock=React.useRef(false);
 React.useEffect(()=>{
  const scope:Scope=sessionId?{sessionId}:{shipmentId:shipmentId!};
  const dialog=host.current?.closest('dialog');
  let attempt:AbortController|undefined;
  // Shipment details stay mounted while closed. Only request permission
  // when the person actually opens them, and check again on next open.
  function check(){
   attempt?.abort();
   if(dialog&&!dialog.open||lock.current)return;
   const controller=new AbortController();
   attempt=controller;
   setStatus('loading');
   void customerAccess(scope,'GET',controller.signal).then(result=>{
    if(!controller.signal.aborted)setStatus(result.ended?'ended':result.canEnd?'ready':'hidden');
   },()=>{if(!controller.signal.aborted)setStatus('failed');});
  }
  const observer=new MutationObserver(check);
  if(dialog)observer.observe(dialog,{attributes:true,attributeFilter:['open']});
  check();
  return()=>{observer.disconnect();attempt?.abort();};
 },[refresh,sessionId,shipmentId]);
 async function end(){
  if(lock.current||disabled||status!=='ready')return;
  lock.current=true;setBusy(true);onPending?.(true);
  try{
   const scope:Scope=sessionId?{sessionId}:{shipmentId:shipmentId!};
   // A connection can drop after the server commits. Check the current
   // permission once instead of automatically repeating a permanent action.
   const next=await customerAccess(scope,'POST').catch(()=>customerAccess(scope,'GET'));
   if(!next.ended)throw Error();
   setStatus('ended');onEnded?.();
  }catch{setStatus('failed');}
  finally{lock.current=false;setBusy(false);onPending?.(false);setConfirming(false);}
 }
 return <div ref={host} hidden={status==='hidden'||status==='loading'} aria-busy={busy}>
  {status==='failed'?<div className={styles.actions}>
   <p role="alert"><Text message="Could not confirm customer access. Refresh to try again."/></p>
   <button type="button" className="button secondary small" onClick={()=>setRefresh(refresh+1)}><Text message="Refresh"/></button>
  </div>:null}
  {status==='ended'?<p role="status"><Text message="Customer access ended"/></p>:null}
  {status==='ready'?<button type="button" className="button secondary small danger-outline" disabled={busy||disabled} aria-haspopup="dialog" onClick={()=>setConfirming(true)}><Text message="End customer access"/></button>:null}
  {confirming?<TrackingDetailDialog title="End customer access?" closeLabel="Close" busy={busy} closeOnBackground={false} onClose={()=>setConfirming(false)} className={styles.taskDialog}>
   <p><Text message="This permanently disables all customer links for this shipment. The tracking agreement and team access stay in place."/></p>
   <div className={styles.actions}>
    <button type="button" className="button secondary" disabled={busy} onClick={()=>setConfirming(false)}><Text message="Cancel"/></button>
    <button type="button" className="button danger" disabled={busy||disabled} onClick={()=>void end()}><Text message="End customer access"/></button>
   </div>
  </TrackingDetailDialog>:null}
 </div>;
}
