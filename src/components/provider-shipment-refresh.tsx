'use client';
import React from 'react';
import {useRouter} from 'next/navigation';
import {RefreshCw} from 'lucide-react';
import {Text} from './localization';
import {SHIPMENT_APPROVAL_REFRESH_EVENT,shipmentApprovalRefreshMatches} from '@/lib/handover-alerts.js';

/** Refresh only the authorized server projection; never replay a shipment write. */
export function ProviderShipmentRefresh({actorId,shipmentId,compact=false}:{actorId:string;shipmentId:string;compact?:boolean}){
 const router=useRouter(),button=React.useRef(null as HTMLButtonElement|null);
 const [pending,startTransition]=React.useTransition(),[deferred,setDeferred]=React.useState(false);
 const request=React.useRef(((_manual=false)=>{}) as (manual?:boolean)=>void);
 const inFlight=React.useRef(false),flushQueued=React.useRef((()=>{}) as ()=>void);
 React.useEffect(()=>{if(!pending){inFlight.current=false;flushQueued.current();}},[pending]);
 React.useEffect(()=>{
  let disposed=false,queued=false,timer:ReturnType<typeof setTimeout>|undefined;
  setDeferred(false);
  const root=():Element|null=>button.current?.closest('[data-provider-shipment]')||null;
  const blocked=()=>{
   const record=root();
   return Boolean(document.querySelector('dialog[open]'))||Boolean(record?.querySelector('[aria-busy="true"], [data-tracking-write-pending], [data-tracking-write-checkpoint], [data-tracking-proof-staged], .tracking-control-panel button[aria-expanded="true"]'))
    ||Array.from(record?.querySelectorAll<HTMLTextAreaElement>('textarea')||[]).some(field=>field.value!==field.defaultValue)
    ||Array.from(record?.querySelectorAll<HTMLInputElement>('input[type="file"]')||[]).some(field=>Boolean(field.files?.length));
  };
  const refresh=(manual=false)=>{
   if(disposed)return;
   if(document.visibilityState!=='visible'||inFlight.current||Boolean(root()?.querySelector('[aria-busy="true"], [data-tracking-write-pending]'))||(!manual&&blocked())){queued=true;setDeferred(true);return;}
   queued=false;setDeferred(false);inFlight.current=true;
   try{startTransition(()=>router.refresh());}catch{inFlight.current=false;queued=true;setDeferred(true);}
  };
  request.current=refresh;flushQueued.current=()=>{if(queued)refresh();};
  const resume=()=>refresh();
  const approval=(event:Event)=>{if(shipmentApprovalRefreshMatches((event as CustomEvent).detail,actorId,shipmentId))refresh();};
  const settle=()=>{if(!queued||disposed)return;clearTimeout(timer);timer=setTimeout(()=>{if(queued)refresh();},0);};
  const observer=new MutationObserver(settle);
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open','hidden','aria-expanded','aria-busy','data-tracking-write-pending','data-tracking-write-checkpoint','data-tracking-proof-staged']});
  window.addEventListener(SHIPMENT_APPROVAL_REFRESH_EVENT,approval);
  window.addEventListener('focus',resume);document.addEventListener('visibilitychange',resume);
  document.addEventListener('input',settle);document.addEventListener('change',settle);document.addEventListener('click',settle);
  return()=>{disposed=true;queued=false;inFlight.current=false;clearTimeout(timer);observer.disconnect();request.current=()=>{};flushQueued.current=()=>{};
   window.removeEventListener(SHIPMENT_APPROVAL_REFRESH_EVENT,approval);window.removeEventListener('focus',resume);document.removeEventListener('visibilitychange',resume);
   document.removeEventListener('input',settle);document.removeEventListener('change',settle);document.removeEventListener('click',settle);
  };
 },[actorId,shipmentId,router,startTransition]);
 return <button ref={button} type="button" className={`button ${deferred?'':'secondary '}${compact?'icon-button':'small'}`} disabled={pending} onClick={()=>request.current(true)}><RefreshCw size={16} aria-hidden="true"/><span className={compact?'sr-only':undefined}><Text message="Refresh Tracking"/></span></button>;
}
