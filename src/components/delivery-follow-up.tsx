'use client';

import React from 'react';
import Link from 'next/link';
import {ArrowRightLeft,CheckCircle2,PackagePlus} from 'lucide-react';
import {z} from 'zod';
import {browserRequest} from '@/lib/browser-request';
import {handoverResult,privateTrackingStop,trackingSessionId,type TrackingSessionView} from '@/lib/tracking-sessions/contracts';
import {nextDelivery,type DeliveryDraft,type FollowUp} from '@/lib/tracking-sessions/next-delivery';
import {Text,useTranslation} from './localization';
import {SurfaceSkeleton} from './loading-state';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import styles from './delivery-follow-up.module.css';

const stopResult=z.object({ok:z.literal(true),data:z.object({stops:z.array(privateTrackingStop).max(3)}).strict()}).strict();
type FormProps={draft:DeliveryDraft;close:()=>void;onBusy:(value:boolean)=>void;created:(session:TrackingSessionView)=>void};

type ShipmentNavigation={openShipment?:(id:string)=>void};

// Keep the office's filtered list or delivery run mounted. Deep links and
// modified clicks still open the independently authorized shipment page.
export function ShipmentLink({id,openShipment,className,children}:ShipmentNavigation&{
 id:string;className?:string;children:React.ReactNode
}){
 return <Link className={className} href={'/app/tracking/'+encodeURIComponent(id)} prefetch={false}
  onNavigate={openShipment?(event:{preventDefault():void})=>{event.preventDefault();openShipment(id);}:undefined}>{children}</Link>;
}

export function DeliveryFollowUp({session,disabled,form,openShipment}:ShipmentNavigation&{
 session:TrackingSessionView;disabled:boolean;form:(props:FormProps)=>React.ReactNode
}){
 const {t}=useTranslation();
 const [kind,setKind]=React.useState(null as FollowUp|null);
 const [draft,setDraft]=React.useState(null as DeliveryDraft|null);
 const [pending,setPending]=React.useState(false),[error,setError]=React.useState(false);
 const [busy,setBusy]=React.useState(false);
 const abort=React.useRef(null as AbortController|null);
 React.useEffect(()=>()=>abort.current?.abort(),[]);
 const close=()=>{abort.current?.abort();setPending(false);setKind(null);setDraft(null);};
 async function start(action:FollowUp){
  if(!session.workspaceId||pending||busy)return;
  abort.current?.abort();
  const controller=new AbortController();abort.current=controller;
  setError(false);setKind(action);setPending(true);
  try{
   const query=new URLSearchParams({workspaceId:session.workspaceId,sessionId:session.id});
   const {response,data}=await browserRequest('/api/tracking/stops?'+query,{signal:controller.signal,cache:'no-store'});
   if(controller.signal.aborted)return;
   if(!response.ok)throw Error();
   const origin=nextDelivery(session,action,stopResult.parse(data).data.stops);
   if(!origin)throw Error();
   setDraft(origin);
  }catch{if(!controller.signal.aborted)setError(true);}
  finally{if(!controller.signal.aborted)setPending(false);}
 }
 function created(result:TrackingSessionView){
  if(result.workspaceId===session.workspaceId&&trackingSessionId.safeParse(result.id).success){
   const source=draft?.assignedVehicleId&&!draft.relatedSessionId?'?from='+encodeURIComponent(session.id):'';
   // Shared space is an invitation to suggest the same vehicle, so have
   // the server recheck the dispatch grant first when a suggestion is needed.
   if(openShipment&&!source){openShipment(result.id);return;}
   window.location.assign('/app/tracking/'+encodeURIComponent(result.id)+source);
  }
 }
 const available=kind==='delivery'?session.canAddDelivery&&(!draft?.assignedVehicleId||draft.assignedVehicleId===session.assignedVehicleId):session.canAddHandover;
 return <>
  {session.canAddDelivery&&<button type="button" className="button secondary small" aria-haspopup="dialog" disabled={disabled} onClick={()=>void start('delivery')}>
   <PackagePlus size={16} aria-hidden="true"/><Text message="Add another delivery"/>
  </button>}
  {session.canAddHandover&&<button type="button" className="button secondary small" aria-haspopup="dialog" disabled={disabled} onClick={()=>void start('handover')}>
   <ArrowRightLeft size={16} aria-hidden="true"/><Text message="Add a handover"/>
  </button>}
  {kind&&<TrackingDetailDialog title={kind==='delivery'?'Add another delivery':'Add a handover'} closeLabel="Close"
    className={styles.sheet} busy={busy} onClose={close} closeOnBackground={false}>
   {pending?<SurfaceSkeleton kind="records" label="Loading Tracking"/>:
    !available||error||!draft?<div role="alert" className="stack">
     <p>{t('Could not load stops.')}</p>
     {available&&<button type="button" className="button secondary" onClick={()=>void start(kind)}><Text message="Try again"/></button>}
    </div>:form({draft,close,onBusy:setBusy,created})}
  </TrackingDetailDialog>}
 </>;
}

export function HandoverStatus({session,refresh,disabled,openShipment}:ShipmentNavigation&{
 session:TrackingSessionView;refresh:()=>Promise<boolean>;disabled:boolean
}){
 const {t}=useTranslation();
 const [open,setOpen]=React.useState(false),[busy,setBusy]=React.useState(false);
 const [error,setError]=React.useState(''),[reporting,setIssue]=React.useState(false);
 const [notes,setNotes]=React.useState({ISSUE:'',RECEIVED:''});
 const lock=React.useRef(false);
 const state=session.handoverState;
 if(!state||!session.workspaceId)return null;
 const received=state==='RECEIVED';
 const issue=state==='WAITING'&&reporting;
 const next=issue?'ISSUE':'RECEIVED';
 async function save(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(disabled||lock.current||!session.canRecordHandover)return;
  const note=notes[next].replace(/[\r\n\t]+/g,' ').trim();
  if(!handoverResult.shape.note.safeParse(note).success){setError(issue?'What happened?':'Received by');return;}
  lock.current=true;setBusy(true);setError('');
  try{
   const {response,data}=await browserRequest<{ok:boolean;data?:{state:string}}>('/api/tracking/handovers',{
    method:'POST',headers:{'Content-Type':'application/json',accept:'application/json'},
    body:JSON.stringify({sessionId:session.id,workspaceId:session.workspaceId,state:next,note})
   });
   if(!response.ok||!data?.ok||data.data?.state!==next||!await refresh())throw Error();
   setOpen(false);setNotes({ISSUE:'',RECEIVED:''});
  }catch{setError('Check the previous leg and handover before continuing.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <section className={styles.transfer} aria-label={t('Handover')}>
  {received?<CheckCircle2 size={19} aria-hidden="true"/>:<ArrowRightLeft size={19} aria-hidden="true"/>}
  <div>
   <strong>{received?<Text message="Handover recorded"/>:session.route[0]?.label}</strong>
   <small>{session.handoverFromId?<ShipmentLink id={session.handoverFromId} openShipment={openShipment}><Text message="Previous shipment"/> · {session.priorReference}</ShipmentLink>:session.priorReference}{received&&session.route[0]?.label?' · '+session.route[0].label:''}</small>
   {session.handoverNote&&<p>{session.handoverNote}</p>}
   {!received&&!session.canRecordHandover&&<p><Text message="Record receipt of the previous leg before assigning this shipment."/></p>}
  </div>
  {session.canRecordHandover&&!received&&<button type="button" className="button small" aria-haspopup="dialog" disabled={disabled}
    onClick={()=>{setIssue(false);setError('');setOpen(true);}}><Text message="Record handover"/></button>}
  {open&&!received&&session.canRecordHandover&&<TrackingDetailDialog title="Record handover" closeLabel="Close" busy={busy} onClose={()=>setOpen(false)} closeOnBackground={false}>
   <form className={styles.receipt} onSubmit={save}>
    <div><strong>{session.priorReference} · {session.route[0]?.label}</strong><p>{session.priorCargo||session.cargoSummary}</p></div>
    <fieldset disabled={busy||disabled}>
     {state==='WAITING'?<div className={styles.outcome}>
      <button type="button" aria-pressed={!issue} onClick={()=>{setIssue(false);setError('');}}><Text message="Received"/></button>
      <button type="button" aria-pressed={issue} onClick={()=>{setIssue(true);setError('');}}><Text message="Report an issue"/></button>
     </div>:<p><strong><Text message="Handover issue"/></strong> · {session.handoverNote}</p>}
     <label><Text message={issue?'What happened?':'Received by'}/>
      <textarea name="note" maxLength={300} rows={2} required value={notes[next]}
       onChange={event=>{const value=event.target.value;setNotes({...notes,[next]:value});setError('');}}/>
     </label>
     {error&&<p className="alert error" role="alert">{t(error)}</p>}
     <button className="button" type="submit"><Text message={issue?'Report an issue':'Confirm receipt'}/></button>
    </fieldset>
   </form>
  </TrackingDetailDialog>}
 </section>;
}
