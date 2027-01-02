'use client';
import React from 'react';
import {ArrowDown,ArrowUp,Check,ChevronLeft,ChevronRight,Truck} from 'lucide-react';
import {moveStop,runLimit,selectDelivery,type DraftStop} from '@/lib/tracking-sessions/run-draft';
import type {Delivery,ManifestView} from '@/lib/tracking-sessions/manifests';
import {Text,useTranslation} from './localization';
import {DisplayDate} from './display-date';
import {RoutePreview} from './run-route-preview';
import styles from './delivery-runs.module.css';

type Props={
 data:ManifestView;busy:boolean;onCancel:()=>void;onPage:(page:number)=>void;
 onSave:(title:string,items:DraftStop[])=>void;
};

function deliveryName(job:Delivery){return job.brokerReference||job.reference;}

export function DeliveryRunEditor({data,busy,onSave,onPage,onCancel}:Props){
 const {t}=useTranslation();
 const [draft,setDraft]:[DraftStop[],(value:DraftStop[])=>void]=React.useState([] as DraftStop[]);
 const [title,setTitle]=React.useState('');
 const [ordering,setOrdering]=React.useState(false);
 const [focus,setFocus]=React.useState(0);
 const [query,setQuery]=React.useState('');
 const [error,setError]=React.useState('');
 const first=draft[0]?.job;
 const heading=React.useRef(null as HTMLHeadingElement|null);
 const rows=React.useRef(null as HTMLOListElement|null);
 const filtered=data.candidates.filter(job=>(!first||job.vehicleId===first.vehicleId)&&
  [job.reference,job.brokerReference,job.vehicleLabel,job.delivery,job.pickup,job.cargoSummary].some(value=>value.toLowerCase().includes(query.trim().toLowerCase())));
 React.useEffect(()=>{heading.current?.focus();},[ordering]);
 function choose(index:number){
  setFocus(index);
  rows.current?.children[index]?.scrollIntoView({block:'nearest'});
 }
 function reorder(index:number,delta:-1|1){
  setDraft(moveStop(draft,index,delta));setFocus(index+delta);
 }
 const exit=<button type="button" className="button secondary small" disabled={busy} onClick={ordering?()=>setOrdering(false):onCancel}>
   <ChevronLeft size={16} aria-hidden="true"/><Text message={ordering?'Choose deliveries':'Delivery runs'}/>
 </button>;
 if(!ordering)return <div className={styles.flow}>
  <div className={styles.bar}>{exit}<h3 ref={heading} tabIndex={-1}><Text message="Choose deliveries"/></h3></div>
  <p className="meta"><Text message="Select at least two shipments assigned to the same vehicle."/></p>
  {first&&<div className={styles.bar}>
   <strong><Truck size={17} aria-hidden="true"/> {first.vehicleLabel} · {draft.length}/{runLimit}</strong>
   <button type="button" className="button secondary small" disabled={busy} onClick={()=>{setDraft([]);setQuery('');}}><Text message="Clear selection"/></button>
  </div>}
  <input type="search" aria-label={t('Search this page')} placeholder={t('Search this page')} maxLength={120}
   value={query} onChange={e=>setQuery(e.target.value)}/>
  <div className={styles.choices}>
   {filtered.map(job=>{
    const picked=draft.some(s=>s.job.sessionId===job.sessionId);
    return <button key={job.sessionId} type="button" className={styles.choice} aria-pressed={picked}
     disabled={busy||!picked&&draft.length>=runLimit} onClick={()=>setDraft(selectDelivery(draft,job))}>
     <span className={styles.check}>{picked&&<Check size={15} aria-hidden="true"/>}</span>
     <span className={styles.lines}>
      <strong>{deliveryName(job)}</strong>
      <span>{job.pickup} → {job.delivery}</span>
      <small>{job.vehicleLabel}{job.deliveryDate&&<> · <DisplayDate value={job.deliveryDate}/></>}</small>
     </span>
    </button>;
   })}
  </div>
  {!filtered.length&&<p role="status"><Text message="No matching shipments on this page."/></p>}
  {(data.hasMoreCandidates||data.candidatePage>1)&&<div className={styles.bar}>
   <button type="button" className="button secondary small" disabled={busy||data.candidatePage===1} onClick={()=>onPage(data.candidatePage-1)}><Text message="Previous"/></button>
   <span>{data.candidatePage}</span>
   <button type="button" className="button secondary small" disabled={busy||!data.hasMoreCandidates} onClick={()=>onPage(data.candidatePage+1)}><Text message="Next"/></button>
  </div>}
  <div className={styles.save}>
   <button type="button" className="button" disabled={busy||draft.length<2} onClick={()=>{setOrdering(true);setFocus(0);setError('');}}>
    <Text message="Stop order"/> · {draft.length}<ChevronRight size={17} aria-hidden="true"/>
   </button>
  </div>
 </div>;
 return <form className={styles.flow} onSubmit={e=>{
   e.preventDefault();if(busy)return;
   if(!title.trim()){setError('Enter a run name.');return;}
   if(draft.some(stop=>!stop.recipient.trim())){setError('Each delivery needs a recipient.');return;}
   setError('');onSave(title.trim(),draft);
 }}>
  <div className={styles.bar}>{exit}<h3 ref={heading} tabIndex={-1}><Text message="Stop order"/></h3></div>
  <label className={styles.field}><Text message="Run name"/>
   <input maxLength={80} required disabled={busy} value={title} onChange={e=>setTitle(e.target.value)}/>
  </label>
  <div className={styles.board}>
   <RoutePreview stops={draft.map(({job})=>job)} selected={focus} onSelect={choose}/>
   <ol className={styles.stops} ref={rows}>
    {draft.map(({job,recipient},i)=><li className={styles.stop} data-current={i===focus} key={job.sessionId}>
     <div className={styles.row}>
      <button className={styles.focus} type="button" onClick={()=>setFocus(i)} aria-pressed={focus===i}>
       <span className={styles.number}>{i+1}</span>
       <span className={styles.lines}><strong>{job.delivery}</strong><small>{deliveryName(job)}</small></span>
      </button>
      {([-1,1] as const).map(delta=><button key={delta} type="button" className="button secondary icon-button"
       disabled={busy||i+delta<0||i+delta>=draft.length} onClick={()=>reorder(i,delta)}
       aria-label={t(delta<0?'Move earlier':'Move later')+' · '+deliveryName(job)}>
       {delta<0?<ArrowUp size={17}/>:<ArrowDown size={17}/>}
      </button>)}
     </div>
     <label className={styles.field}><Text message="Recipient"/>
      <input required maxLength={80} disabled={busy} autoComplete="off" value={recipient} onFocus={()=>setFocus(i)}
       onChange={e=>setDraft(draft.map((entry,j)=>j===i?{...entry,recipient:e.target.value}:entry))}/>
     </label>
    </li>)}
   </ol>
  </div>
  {error&&<p className="alert error" role="alert">{t(error)}</p>}
  <div className={styles.save}><button type="submit" className="button" disabled={busy}><Check size={17}/><Text message="Save run"/></button></div>
 </form>;
}
