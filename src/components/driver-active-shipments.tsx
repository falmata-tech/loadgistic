'use client';

import React from 'react';
import Link from 'next/link';
import {ChevronLeft,ChevronRight,Package,RefreshCw} from 'lucide-react';
import {browserRequest} from '@/lib/browser-request';
import {dispatchOperationLabels} from '@/lib/business-workspaces/dispatch-groups';
import {driverSchedule,parseDriverTrackingSummary,type DriverTrackingSummary,type DriverTrackingItem} from '@/lib/driver-tracking-summary';
import {TRACKING_REFRESH_INTERVAL_MS} from '@/lib/tracking-refresh-policy.js';
import {formatClockTime,formatWeekdayDate} from '@/lib/date-calendar.js';
import {isDemoTrackingShipment} from '@/lib/demo-tracking-identity.js';
import {displayStatus} from '@/lib/ui';
import {Text,useTranslation} from './localization';
import {SurfaceSkeleton} from './loading-state';
import {RouteStops} from './route-stops';
import {DemoTrackingLabel} from './demo-tracking-label';
import {StatusPill} from './status-pill';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import styles from './driver-active-shipments.module.css';

type Scope={actorId:string;vehicleId:string};
const detail=(id:string)=>'/app/provider-shipments/'+id+'?from=driver-home';

function stopTimeRange(expected:ReturnType<typeof driverSchedule>[number]){
 const window=expected?.window;
 return window?formatClockTime(window.start)+' – '+formatClockTime(window.end)+' EAT':null;
}

function typeLabel(item:DriverTrackingItem){
 if(item.vehicleUse)return item.vehicleUse==='EXCLUSIVE'?'Exclusive use':'Shared space';
 return item.dispatchOperation&&item.dispatchOperation!=='GENERAL'?dispatchOperationLabels[item.dispatchOperation]:null;
}

// The capacity report and shipment agreement have independent lifetimes.
// Never infer a shipment from the vehicle's space, planned route or GPS fix.
export function DriverActiveShipments({actorId,vehicleId}:Scope){
 const {t,locale}=useTranslation();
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
    const {response,data}=await browserRequest('/api/provider-shipments/active?page='+page+'&brief=2',{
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
  <RefreshCw aria-hidden="true" size={16}/><span><Text message="Refresh shipments"/></span>
 </button>;
 if(!summary||summary.actorId!==actorId||summary.vehicleId!==vehicleId)return null;
 const first=summary.items[0];
 if(!first)return null;
 if(summary.activeCount===1&&!open){
  const schedule=driverSchedule(first),operation=typeLabel(first);
  const times=schedule.map(stop=>[t(stop.label),stop.date?formatWeekdayDate(stop.date,locale):t('Date not set'),stopTimeRange(stop)].filter(Boolean).join(' · '));
  const status=t(displayStatus(first.status));
  const label=[t('Open shipment'),first.code,status,first.origin,first.destination,
   ...times,operation&&t(operation),
   isDemoTrackingShipment(first.id)&&t('Example shipment')].filter(Boolean).join(' · ');
  return <Link className={styles.shortcut+' '+styles.single} prefetch={false} href={detail(first.id)}
    aria-label={label} title={label}>
   <Package size={18} aria-hidden="true"/>
   <div className={styles.summary}>
    <div className={styles.identity}><strong>{first.code}</strong><small>{status}</small></div>
    <RouteStops kind="current" labels={[first.origin,first.destination]} compact/>
    {operation&&<small className={styles.brief}><Text message={operation}/></small>}
    {times.length===1&&schedule[0].window&&<small className={styles.shortcutTime}>{times[0]}</small>}
   </div>
   <ChevronRight aria-hidden="true" size={16}/>
  </Link>;
 }
 return <>
  <button className={styles.shortcut} type="button" aria-haspopup="dialog" onClick={()=>setOpen(true)}>
   <Package size={18} aria-hidden="true"/><span><Text message="Active shipments"/></span><b>{summary.activeCount}</b>
  </button>
  {open&&<TrackingDetailDialog title="Active shipments" closeLabel="Close" onClose={()=>{setOpen(false);setPage(1);}}>
   <div className={styles.shipments} aria-busy={summary.page!==page}>
    {summary.page!==page?<SurfaceSkeleton compact/>:summary.items.map((item:DriverTrackingItem)=>{
     const schedule=driverSchedule(item),operation=typeLabel(item);
     const commonDay=schedule.length===2&&schedule[0].date===schedule[1].date?schedule[0].date:null;
     return <Link className={styles.shipment} prefetch={false} key={item.id} href={detail(item.id)}>
      <div>
       <div className={styles.identity}><strong>{item.code}</strong><StatusPill status={item.status}/></div>
       <RouteStops kind="current" labels={[item.origin,item.destination]} compact/>
       {operation&&<b className={styles.brief}><Text message={operation}/></b>}
       {commonDay&&<div className={styles.schedule}>
        <span><Text message="Pickup and delivery"/></span>
        <time dateTime={commonDay}>{formatWeekdayDate(commonDay,locale)}</time>
       </div>}
       {schedule.map(stop=>(!commonDay||stop.window)&&<div className={styles.schedule} key={stop.label}>
        <span><Text message={stop.label}/></span>
        {!commonDay&&(stop.date?<time dateTime={stop.date}>{formatWeekdayDate(stop.date,locale)}</time>:<span><Text message="Date not set"/></span>)}
        {stop.window&&<span>{stopTimeRange(stop)}</span>}
       </div>)}
       {isDemoTrackingShipment(item.id)&&<DemoTrackingLabel/>}
      </div>
      <ChevronRight aria-hidden="true" size={18}/>
     </Link>;
    })}
    {summary.pageCount>1&&<div className={styles.pager}>
     <button type="button" className="button secondary icon-button" disabled={page===1||page!==summary.page} aria-label={t('Previous page')} onClick={()=>setPage(page-1)}><ChevronLeft aria-hidden="true"/></button>
     <span role="status"><Text message="Page {page} of {pages}" values={{page:summary.page,pages:summary.pageCount}}/></span>
     <button type="button" className="button secondary icon-button" disabled={page>=summary.pageCount||page!==summary.page} aria-label={t('Next page')} onClick={()=>setPage(page+1)}><ChevronRight aria-hidden="true"/></button>
    </div>}
   </div>
  </TrackingDetailDialog>}
 </>;
}
