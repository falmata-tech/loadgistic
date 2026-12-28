'use client';

import {SurfaceSkeleton} from './loading-state';
import React from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {Text,useTranslation} from './localization';
import {Route} from 'lucide-react';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import {savedLaneFeedback,savedLaneMapParams} from '@/lib/broker-saved-lanes.js';

type Lane={id:string;name:string;filters:Record<string,string>};
type LaneCommand={action:'SAVE';name:string;filters:Record<string,string>;privateMarket:true}|{action:'REMOVE';id:string};
export function BrokerSavedLanes({workspaceId,filters}:{workspaceId:string;filters:Record<string,string>}){
 const router=useRouter();
 const {t}=useTranslation();
 const [open,setOpen]=React.useState(false),[ready,setReady]=React.useState(false);
 const trigger=React.useRef(null as HTMLButtonElement|null);
 React.useEffect(()=>setReady(true),[]);
 const [name,setName]=React.useState(''),[lanes,setLanes]=React.useState(null as Lane[]|null);
 const [busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),[notice,setNotice]=React.useState('');
 const inFlight=React.useRef(null as AbortController|null);
 const path='/api/business-workspaces/'+workspaceId+'/saved-lanes';
 React.useEffect(()=>()=>inFlight.current?.abort(),[]);
 async function submit(command?:LaneCommand){
  if(inFlight.current)return;
  const controller=new AbortController();inFlight.current=controller;
  setBusy(true);setError('');setNotice('');
  try{
   const response=await fetch(path,{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)]),
    ...(command?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)}:{})});
   const value=await response.json();
   if(!response.ok){
    if(response.status===401||response.status===403)setLanes(null);
    setError(savedLaneFeedback(value?.error?.code));return;
   }
   if(!Array.isArray(value))throw Error();
   if(controller.signal.aborted)return;
   setLanes(value);
   if(command?.action==='SAVE'){setName('');setNotice('Saved');}
   if(command?.action==='REMOVE')setNotice('Removed');
  }catch{if(!controller.signal.aborted)setError(savedLaneFeedback(''));}
  finally{if(inFlight.current===controller){inFlight.current=null;if(!controller.signal.aborted)setBusy(false);}}
 }
 return <>
  <button ref={trigger} className="button secondary small saved-lanes-trigger" type="button" disabled={!ready} title={t('Saved lanes')} aria-haspopup="dialog"
   onClick={()=>{setOpen(true);void submit();}}><Route size={17} aria-hidden="true"/><span><Text message="Saved lanes"/></span></button>
  {open&&<TrackingDetailDialog title="Saved lanes" className="broker-saved-lanes" closeLabel="Close"
   returnFocusRef={trigger} closeOnBackground={false} onClose={()=>setOpen(false)}>
  {error?<div><p role="alert"><Text message={error}/></p><button type="button" className="button secondary small" disabled={busy} onClick={()=>void submit()}><Text message="Refresh"/></button></div>:null}
  {lanes===null&&busy?<SurfaceSkeleton compact label="Loading…"/>:null}
  {notice?<p role="status"><Text message={notice}/></p>:null}
  {Object.keys(filters).length?<form onSubmit={event=>{event.preventDefault();void submit({action:'SAVE',name,filters,privateMarket:true});}}>
   <label><Text message="Lane name"/><input value={name} onChange={event=>setName(event.target.value)} name="laneName" maxLength={64} required/></label>
   <button disabled={busy||lanes===null||!name.trim()} className="button secondary small"><Text message="Save this search"/></button>
  </form>:<p className="meta"><Text message="Apply filters to save a lane."/></p>}
  {lanes?.map((lane:Lane)=>{
   const query=new URLSearchParams(savedLaneMapParams(lane.filters,workspaceId));
   const href='/?'+query;
   return <div className="broker-lane-row" key={lane.id}>
    <Link id={`lane-${lane.id}`} href={href} prefetch={false} onClick={(event:React.MouseEvent<HTMLAnchorElement>)=>{
     if(event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
     setOpen(false);
     const current=new URLSearchParams(window.location.search);current.sort();query.sort();
     if(window.location.pathname==='/'&&current.toString()===query.toString()){event.preventDefault();router.refresh();}
    }}>{lane.name}</Link>
    <button type="button" disabled={busy} aria-describedby={`lane-${lane.id}`} className="button secondary small" onClick={()=>void submit({action:'REMOVE',id:lane.id})}><Text message="Remove"/></button>
   </div>;
  })}
  </TrackingDetailDialog>}
 </>;
}
