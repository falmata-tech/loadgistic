'use client';

import React from 'react';
import Link from 'next/link';
import {ChevronLeft,ChevronRight,Package,RefreshCw} from 'lucide-react';
import {browserRequest} from '@/lib/browser-request';
import {parseDriverTrackingSummary,type DriverTrackingSummary,type DriverTrackingItem} from '@/lib/driver-tracking-summary';
import {TRACKING_REFRESH_INTERVAL_MS} from '@/lib/tracking-refresh-policy.js';
import {displayStatus} from '@/lib/ui';
import {Text,useTranslation} from './localization';
import {SurfaceSkeleton} from './loading-state';
import {RouteStops} from './route-stops';
import {StatusPill} from './status-pill';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import styles from './driver-active-shipments.module.css';

type Scope={actorId:string;vehicleId:string};
const detail=(id:string)=>'/app/provider-shipments/'+id+'?from=driver-home';

// The capacity report and shipment agreement have independent lifetimes.
// Never infer a shipment from the vehicle's space, planned route or GPS fix.
export function DriverActiveShipments({actorId,vehicleId}:Scope){
 const {t}=useTranslation();
 const [summary,setSummary]=React.useState(null as DriverTrackingSummary|null);
 const [open,setOpen]=React.useState(false);
 const [page,setPage]=React.useState(1);
 const [failed,setFailed]=React.useState(false);
 const [retry,setRetry]=React.useState(0);

 React.useEffect(()=>{
  let stopped=false,request:AbortController|undefined,timer:ReturnType<typeof setTimeout>|undefined;
  function pause(){
   clearTimeout(timer);
   request?.abort();
   request=undefined;
  }
  function clear(){
   setSummary(null);
   setOpen(false);
   setPage(1);
  }
  async function refresh(){
   if(stopped||request||document.visibilityState==='hidden')return;
   clearTimeout(timer);
   const current=new AbortController();
   request=current;
   try{
    const {response,data}=await browserRequest('/api/provider-shipments/active?page='+page,{
     cache:'no-store',signal:current.signal,
    });
    if(current.signal.aborted)return;
    if(response.status===401||response.status===403){clear();setFailed(false);return;}
    if(!response.ok)throw Error('DRIVER_TRACKING_UNAVAILABLE');
    const result=parseDriverTrackingSummary(data,{actorId,vehicleId});
    setFailed(false);
    if(!result.activeCount){clear();return;}
    setSummary(result);
    if(result.page!==page)setPage(result.page);
   }catch{
    if(!current.signal.aborted){
     // Don't leave an actionable reference visible after losing access.
     clear();setFailed(true);
    }
   }finally{
    if(!current.signal.aborted){
     request=undefined;
     timer=setTimeout(refresh,TRACKING_REFRESH_INTERVAL_MS);
    }
   }
  }
  function hide(){pause();clear();setFailed(false);}
  function visibility(){
   if(document.visibilityState==='hidden')hide();
   else void refresh();
  }
  void refresh();
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',hide);
  window.addEventListener('pageshow',visibility);
  window.addEventListener('online',visibility);
  return ()=>{
   stopped=true;pause();
   document.removeEventListener('visibilitychange',visibility);
   window.removeEventListener('pagehide',hide);
   window.removeEventListener('pageshow',visibility);
   window.removeEventListener('online',visibility);
  };
 },[actorId,vehicleId,page,retry]);

 if(failed)return <button type="button" className={styles.shortcut} onClick={()=>{setFailed(false);setRetry((value:number)=>value+1);}}>
  <RefreshCw aria-hidden="true" size={16}/><span><Text message="Refresh Tracking"/></span>
 </button>;
 if(!summary||summary.actorId!==actorId||summary.vehicleId!==vehicleId)return null;
 const first=summary.items[0];
 if(!first)return null;
 if(summary.activeCount===1&&!open)return <Link className={styles.shortcut} prefetch={false} href={detail(first.id)}
   aria-label={[t('Open shipment'),first.code,t(displayStatus(first.status))].join(' · ')}>
  <Package size={18} aria-hidden="true"/><span><b>{first.code}</b><small>{t(displayStatus(first.status))}</small></span>
 </Link>;
 return <>
  <button className={styles.shortcut} type="button" aria-haspopup="dialog" onClick={()=>setOpen(true)}>
   <Package size={18} aria-hidden="true"/><span><Text message="Active shipments"/></span><b>{summary.activeCount}</b>
  </button>
  {open&&<TrackingDetailDialog title="Active shipments" closeLabel="Close" onClose={()=>{setOpen(false);setPage(1);}}>
   <div className={styles.shipments}>
    {summary.page!==page?<SurfaceSkeleton compact/>:summary.items.map((item:DriverTrackingItem)=>
     <Link className={styles.shipment} prefetch={false} key={item.id} href={detail(item.id)}>
      <span><strong>{item.code}</strong><StatusPill status={item.status}/></span>
      <RouteStops kind="current" labels={[item.origin,item.destination]} compact/>
      <ChevronRight aria-hidden="true" size={18}/>
     </Link>)}
    {summary.pageCount>1&&<div className={styles.pager}>
     <button type="button" className="button secondary icon-button" disabled={page===1||page!==summary.page} aria-label={t('Previous page')} onClick={()=>setPage(page-1)}><ChevronLeft aria-hidden="true"/></button>
     <span role="status"><Text message="Page {page} of {pages}" values={{page:summary.page,pages:summary.pageCount}}/></span>
     <button type="button" className="button secondary icon-button" disabled={page>=summary.pageCount||page!==summary.page} aria-label={t('Next page')} onClick={()=>setPage(page+1)}><ChevronRight aria-hidden="true"/></button>
    </div>}
   </div>
  </TrackingDetailDialog>}
 </>;
}
