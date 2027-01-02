'use client';
import React from 'react';
import Link from 'next/link';
import {ArrowLeft,ArrowRight,Check,ChevronRight,ClipboardCheck,Plus,RefreshCw,Route} from 'lucide-react';
import {browserRequest} from '@/lib/browser-request';
import {manifestView,type Manifest,type ManifestCommand,type ManifestStop,type ManifestView} from '@/lib/tracking-sessions/manifests';
import {canDissolve,planLabel} from '@/lib/tracking-sessions/run-draft';
import {Text,useTranslation} from './localization';
import {StatusPill} from './status-pill';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import {SurfaceSkeleton} from './loading-state';
import {DeliveryRunEditor} from './delivery-run-editor';
import {RoutePreview} from './run-route-preview';
import styles from './delivery-runs.module.css';

const endpoint='/api/tracking/manifests';
const readError='Could not load delivery runs.';
type Scope={workspaceId:string}|{shipmentId:string};
type Request={page?:number;candidatePage?:number;command?:ManifestCommand};

function useRuns(scope:Scope,initialPage?:number){
 const entryPage=React.useRef(initialPage);entryPage.current=initialPage;
 const [data,setData]:[ManifestView|null,(value:ManifestView|null)=>void]=React.useState(null as ManifestView|null);
 const [error,setError]=React.useState('');
 const [busy,setBusy]=React.useState(false);
 const [shield,setShield]=React.useState(false);
 const current=React.useRef(null as AbortController|null);
 const params=new URLSearchParams(scope).toString();
 const load:(options?:Request)=>Promise<ManifestView|undefined>=React.useCallback(async({page,candidatePage,command}:Request={})=>{
  if(current.current)return;
  const request=new AbortController();
  current.current=request;setBusy(true);setError('');
  try{
   const query=new URLSearchParams(params);
   if(page)query.set('page',String(page));
   if(candidatePage)query.set('candidatePage',String(candidatePage));
   const send=()=>browserRequest<{ok?:boolean;data?:unknown}>(command?endpoint:endpoint+'?'+query,{
    cache:'no-store',signal:request.signal,...command?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)}:{}
   });
   // One retry for an interrupted read. A write may already have committed.
   const {response,data:body}=await send().catch((error:unknown)=>{
    if(command||request.signal.aborted||!(error instanceof Error&&error.message==='REQUEST_TIMEOUT'))throw error;
    return send();
   });
   if(request.signal.aborted)return;
   if(!response.ok||body.ok!==true){
    if([401,403,404,410].includes(response.status))setData(null);
    setError(response.status===409?'Run changed. Refresh and try again.':command?'Could not save the run. Check your shipments and try again.':readError);
    return;
   }
   const result=manifestView.parse(body.data);
   setData(result);setShield(false);return result;
  }catch{
   if(!request.signal.aborted)setError(command?'Check saved runs before trying again.':readError);
  }finally{
   if(current.current===request){current.current=null;setBusy(false);}
  }
 },[params]);
 React.useEffect(()=>{
  const refresh=()=>{
   if(document.visibilityState!=='visible'){
    current.current?.abort();current.current=null;setShield(true);setError('');setBusy(false);
   }else void load({page:entryPage.current});
  };
  refresh();document.addEventListener('visibilitychange',refresh);
  return ()=>{current.current?.abort();current.current=null;document.removeEventListener('visibilitychange',refresh);};
 },[load]);
 return {data,error,busy,load,shield};
}

type RunDetailsProps={run:Manifest;fromHome?:boolean;returnToStop?:string;busy:boolean;shipmentId?:string;openJob?:(id:string)=>void;update?:(stop:ManifestStop,plan:ManifestStop['plan'])=>void};
function RunDetails({run,shipmentId,fromHome=false,openJob,update,busy,returnToStop}:RunDetailsProps){
 const start=run.stops.findIndex(stop=>shipmentId?stop.shipmentId===shipmentId:!['CANCELLED','COMPLETED'].includes(stop.status));
 // Return to the actual stop, even when its status changed while the
 // dispatcher inspected the shipment. The first unfinished stop can differ.
 const savedIndex=run.stops.findIndex(stop=>stop.sessionId===returnToStop);
 const [active,setActive]=React.useState(savedIndex>=0?savedIndex:Math.max(0,start));
 const returnButton=React.useRef(null as HTMLButtonElement|null);
 React.useEffect(()=>{
  if(returnToStop)returnButton.current?.focus();
 },[returnToStop]);
 const rows=React.useRef(null as HTMLOListElement|null);
 const index=Math.min(active,run.stops.length-1);
 return <div className={styles.board}>
  <RoutePreview stops={run.stops} selected={index} onSelect={i=>{
   setActive(i);rows.current?.children[i]?.scrollIntoView({block:'nearest'});
  }}/>
  <ol className={styles.stops} ref={rows}>
   {run.stops.map((stop,i)=>{
    const show=index===i;
    return <li className={styles.stop} data-current={show} key={stop.sessionId}>
     <button type="button" className={styles.focus} aria-expanded={show} onClick={()=>setActive(i)}>
      <span className={styles.number}>{i+1}</span>
      <span className={styles.lines}><strong>{stop.recipient}</strong><span>{stop.delivery}</span></span>
      <StatusPill status={stop.status}/>
     </button>
     {show&&<div className={styles.detail}>
      <div className={styles.lines}><strong>{stop.brokerReference||stop.reference}</strong><span>{stop.cargoSummary}</span>
       <small><Text message="Pickup"/> · {stop.pickup}</small>
      </div>
      {stop.hasProof&&<span className={styles.proof}><ClipboardCheck size={16} aria-hidden="true"/><Text message="Delivery proof"/></span>}
      {stop.status==='ISSUE'&&<>
       {!update&&stop.plan!=='DELIVER'&&<strong role="status"><Text message={planLabel(stop.plan)}/></strong>}
       {update&&<fieldset className={styles.plans} disabled={busy}>
        <legend><Text message="Delivery instructions"/></legend>
        {(['RETRY','RETURN','DELIVER'] as const).map(plan=>
         <button className="button secondary small" type="button" key={plan} disabled={stop.plan===plan}
          aria-pressed={stop.plan===plan} onClick={()=>update(stop,plan)}>
          {stop.plan===plan&&<Check size={16}/>}<Text message={planLabel(plan)}/>
         </button>)}
       </fieldset>}
      </>}
      {openJob?<button ref={returnToStop===stop.sessionId?returnButton:undefined} className="button small" type="button" disabled={busy} onClick={()=>openJob(stop.sessionId)}>
       <Text message="View shipment"/><ArrowRight size={16}/>
      </button>:stop.shipmentId!==shipmentId?<Link prefetch={false} replace={fromHome}
       className="button secondary small" href={'/app/provider-shipments/'+stop.shipmentId+(fromHome?'?from=driver-home':'')}>
       <Text message="Open shipment"/><ArrowRight size={16}/>
      </Link>:null}
     </div>}
    </li>;
   })}
  </ol>
 </div>;
}

function Refresh({busy,refresh}:{busy:boolean;refresh:()=>void}){
 const {t}=useTranslation();
 return <button type="button" className="button secondary icon-button" aria-label={t('Refresh runs')} disabled={busy} onClick={refresh}><RefreshCw size={17}/></button>;
}

export function AssignedRun({shipmentId,fromHome=false}:{shipmentId:string;fromHome?:boolean}){
 const {data,busy,error,load,shield}=useRuns({shipmentId});
 const [open,setOpen]=React.useState(false);
 const run=data?.manifests.find(item=>item.stops.some(stop=>stop.shipmentId===shipmentId));
 if(!run||shield)return error?<button className="button secondary small" type="button" onClick={()=>void load()}><Text message="Refresh runs"/></button>:null;
 const step=run.stops.findIndex(s=>s.shipmentId===shipmentId)+1;
 return <>
  <button type="button" className={styles.choice} aria-haspopup="dialog" onClick={()=>setOpen(true)}>
   <Route size={19}/><span className={styles.lines}><strong>{run.title}</strong>
    <small><Text message="Delivery run"/> · {step}/{run.stops.length} · {run.stops[step-1].recipient}</small></span><ChevronRight size={17}/>
  </button>
  {open&&<TrackingDetailDialog title="Delivery run" closeLabel="Close" onClose={()=>setOpen(false)}>
   <div className={styles.flow}>
    <div className={styles.bar}><strong>{run.title}</strong><Refresh busy={busy} refresh={()=>void load()}/></div>
    {error&&<p role="alert"><Text message={error}/></p>}
    <RunDetails key={run.id} run={run} shipmentId={shipmentId} fromHome={fromHome} busy={busy}/>
   </div>
  </TrackingDetailDialog>}
 </>;
}

type Props={workspaceId:string;returnToStop?:string;openJob:(id:string)=>void;selection:string;select:(id:string)=>void;page:number;setPage:(page:number)=>void};
export function DeliveryRuns({workspaceId,openJob,selection,select,page,setPage,returnToStop}:Props){
 const {t}=useTranslation();
 const {data,busy,error,load,shield}=useRuns({workspaceId},page);
 const [editing,setEditing]=React.useState(false);
 const [confirm,setConfirm]=React.useState(false);
 const [notice,setNotice]=React.useState('');
 const run=data?.manifests.find(item=>item.id===selection);
 const reload=async(next=page)=>{
  const result=await load({page:next});
  if(result){setPage(result.page);setNotice('');setConfirm(false);}
 };
 const change=async(command:ManifestCommand)=>{
  const result=await load({command});
  if(!result)return;
  setEditing(false);setConfirm(false);setPage(result.page);
  if(command.action==='CREATE'){
   const item=result.manifests.find(row=>row.stops[0].sessionId===command.stops[0].sessionId);
   select(item?.id||'');setNotice('Run saved.');
  }else if(command.action==='DISSOLVE'){select('');setNotice('Shipments kept separately.');}
  else setNotice('Instructions updated.');
 };
 const issue=error&&<p className="alert error" role="alert">{t(error)}</p>;
 if(!data||(shield&&error))return error?<div className={styles.bar}>{issue}<Refresh busy={busy} refresh={()=>void reload()}/></div>:<SurfaceSkeleton label="Loading Tracking"/>;
 if(shield&&!editing)return <SurfaceSkeleton label="Loading Tracking"/>;
 if(editing&&data.canManage)return <div className={styles.flow} data-run-detail="" hidden={shield}>
  {issue}
  <DeliveryRunEditor data={data} busy={busy} onCancel={()=>{setEditing(false);void reload();}}
   onPage={candidatePage=>void load({page:data.page,candidatePage})}
   onSave={(title,items)=>void change({action:'CREATE',workspaceId,title,stops:items.map(({job,recipient})=>({sessionId:job.sessionId,recipient:recipient.trim()}))})}/>
 </div>;
 const refresh=<Refresh busy={busy} refresh={()=>void reload(data.page)}/>;
 return <div className={styles.flow} data-run-detail={run?'':undefined} aria-busy={busy}>
  {issue}
  {notice&&<span className="sr-only" role="status">{t(notice)}</span>}
  {run?<React.Fragment>
   <div className={styles.bar}>
    <button type="button" className="button secondary small" disabled={busy} onClick={()=>{select('');setNotice('');setConfirm(false);}}>
     <ArrowLeft size={16}/><Text message="Delivery runs"/>
    </button>
    <div className={styles.lines}><h3>{run.title}</h3><small>{run.stops[0].vehicleLabel}</small></div>
    {refresh}
   </div>
   <RunDetails key={run.id} run={run} busy={busy} openJob={openJob} returnToStop={returnToStop}
    update={data.canManage?(stop,plan)=>void change({action:'PLAN',workspaceId,manifestId:run.id,revision:run.revision,sessionId:stop.sessionId,plan}):undefined}/>
   {data.canManage&&canDissolve(run.stops)&&<div className={styles.bar}>
    {!confirm?<button className="button secondary small" type="button" disabled={busy} onClick={()=>setConfirm(true)}><Text message="Dissolve run"/></button>:
     <><strong><Text message="Remove this grouping? All shipments and proof will stay in Tracking."/></strong>
      <button type="button" className="button secondary small" disabled={busy} onClick={()=>setConfirm(false)}><Text message="Cancel"/></button>
      <button type="button" className="button" disabled={busy} onClick={()=>void change({action:'DISSOLVE',workspaceId,manifestId:run.id,revision:run.revision})}><Text message="Dissolve run"/></button>
     </>}
   </div>}
  </React.Fragment>:<>
   <div className={styles.bar}>
    <h3><Text message="Delivery runs"/></h3>
    <div className={styles.row}>{refresh}
     {data.canManage&&<button type="button" className="button small" disabled={busy} onClick={()=>{setEditing(true);setNotice('');}}>
      <Plus size={17}/><Text message="New run"/>
     </button>}
    </div>
   </div>
   {!data.manifests.length&&<div className={styles.empty}><Route size={26}/><strong><Text message="No delivery runs yet."/></strong>
    <p><Text message="Runs group shipments on one vehicle. Each delivery keeps its own proof and customer link."/></p></div>}
   {data.manifests.map(item=><button type="button" key={item.id} className={styles.choice} onClick={()=>select(item.id)}>
    <Route size={19}/><span className={styles.lines}><strong>{item.title}</strong>
     <span>{item.stops[0].delivery} → {item.stops.at(-1)?.delivery}</span>
     <small>{item.stops[0].vehicleLabel} · <Text message="Completed"/> {item.stops.filter(s=>s.status==='COMPLETED').length}/{item.stops.length}</small>
    </span><ChevronRight size={18}/>
   </button>)}
   {(data.page>1||data.hasMore)&&<div className={styles.bar}>
    <button type="button" disabled={busy||data.page===1} className="button secondary small" onClick={()=>void reload(data.page-1)}><Text message="Previous"/></button>
    <span>{data.page}</span>
    <button type="button" disabled={busy||!data.hasMore} className="button secondary small" onClick={()=>void reload(data.page+1)}><Text message="Next"/></button>
   </div>}
  </>}
 </div>;
}
