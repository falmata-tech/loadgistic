'use client';

import {LoadingIndicator,SurfaceSkeleton} from './loading-state';
import {formatClockTime,formatWeekdayDate} from '@/lib/date-calendar.js';
import {dispatchOperationLabels} from '@/lib/business-workspaces/dispatch-groups';
import React from 'react';
import { RouteStops } from './route-stops';
import Link from 'next/link';
import {RefreshCw,Search,Truck} from 'lucide-react';
import {browserRequest} from '@/lib/browser-request';
import {useTrackingRequests,type SendTrackingRequest} from '@/lib/tracking-sessions/request-workflow';
import {Text,useTranslation} from './localization';
import {PartialLoadWarning} from './partial-load-warning';
import {requestStatusMessages} from '@/lib/tracking-sessions/requests';
import type {TrackingRequestStatus} from '@/lib/tracking-sessions/status';
import styles from './connect-tracking.module.css';

const send:SendTrackingRequest=async(command)=>{
 const path=command.action==='INBOX'?'/api/tracking/requests?terms=1':'/api/tracking/requests';
 const {response,data}=await browserRequest<{ok:boolean;data:unknown;error?:{code?:string}}>(path,{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)
 });
 if(!response.ok||!data.ok)throw Object.assign(new Error('TRACKING_REQUEST_FAILED'),{code:data.error?.code});
 return data.data;
};

export function TrackingRequests({sessionId,initialQuery='',initialVehicleId,onRequestStatusChange}:{sessionId?:string;initialQuery?:string;initialVehicleId?:string;onRequestStatusChange?:(status:TrackingRequestStatus|null)=>void}){
 const {locale,t}=useTranslation();
 const w=useTrackingRequests(send,sessionId,initialQuery,initialVehicleId);
 const revision=w.target?.revision,status=w.target?.status;
 React.useEffect(()=>{
  onRequestStatusChange?.(sessionId&&revision!==undefined&&status?{sessionId,revision,status}:null);
 },[onRequestStatusChange,sessionId,revision,status]);
 const pauseNotice='This vehicle can’t accept the request. Check the shipment with your partner.';
 const message=w.target?.acceptancePaused?pauseNotice:w.target?.status?requestStatusMessages[w.target.status]:'';
 const [locationId,setLocationId]=React.useState('');
 React.useEffect(()=>{
  if(locationId&&!w.incoming.some(row=>row.id===locationId&&!row.acceptancePaused))setLocationId('');
 },[locationId,w.incoming]);
 const choices=w.target?.items.map(row=>{
  const divider=row.label.indexOf(' · ');
  return <article key={row.vehicleId} className={styles.result}>
   <div className={styles.vehicle}>
    <Truck aria-hidden="true" size={20}/>
    <div>
     <strong>{divider<0?row.label:row.label.slice(0,divider)}</strong>
     {divider>=0?<span className="meta">{row.label.slice(divider+3)}</span>:null}
    </div>
   </div>
   <PartialLoadWarning value={row.partialLoadOwners}/>
   <button type="button" className={w.suggestedVehicle||w.target?.items.length===1?'button small':'button small secondary'}
    aria-label={t('Request tracking')+' · '+row.label} disabled={w.busy} onClick={()=>void w.select(row)}>
    <Text message="Request tracking"/>
   </button>
  </article>;
 });
 const quietInbox=!sessionId&&!w.error&&!w.incoming.length&&!w.shipment;
 return <section className={`card stack ${styles.panel}`} data-quiet-inbox={quietInbox} aria-busy={w.busy}>
  <h3><Text message={sessionId?'Request a vehicle':'Tracking requests'}/></h3>
  <button className={`button secondary ${styles.refresh}`} type="button" disabled={w.busy}
   onClick={()=>void w.refresh()} aria-label={t('Refresh requests')} title={t('Refresh requests')}><RefreshCw aria-hidden="true" size={17}/></button>
  {w.error?<p role="alert"><Text message={w.error}/></p>:null}
  {sessionId?<>{w.target?.selected?<p><Text message="Requested vehicle"/> · {w.target.selected}</p>:null}
   <PartialLoadWarning value={w.target?.selectedPartialLoadOwners}/>
   {message?<p role="status"><Text message={message}/></p>:null}
   {w.target?.selected?<button type="button" className="button secondary" disabled={w.busy} onClick={()=>void w.withdraw()}><Text message="Withdraw tracking request"/></button>:null}
   {w.target?.status!=='EXPIRED'?<>
   {w.suggestedVehicle?choices:null}
   <form className={styles.search} onSubmit={e=>{e.preventDefault();void w.search();}}>
    <label><Text message="Vehicle number, driver or transporter"/><input value={w.query} disabled={w.busy} onChange={e=>w.setQuery(e.target.value)} minLength={2} maxLength={100} required/></label>
    <button className="button secondary small" disabled={w.busy||w.query.trim().length<2}><Search size={17} aria-hidden="true"/><Text message="Search"/></button>
   </form>
   {!w.suggestedVehicle?choices:null}
   {w.target&&w.target.items.length===0&&w.searched&&!w.busy?<p role="status"><Text message="No shared vehicles match your search. Ask a connected transporter to share a vehicle."/></p>:null}
   </>:null}
  </>:<>
   {!w.busy&&!w.error&&!w.incoming.length?<p><Text message="No pending tracking requests."/></p>:null}
   {w.incoming.map(row=>{
    const proposed=row.continuityTerms?.proposed;
    const sameDay=Boolean(row.pickupDate)&&row.pickupDate===row.deliveryDate;
    // Pending requests name cities only. Keep return trips (A → B → A) intact.
    const cities=row.route.map(point=>point.label).filter((city,index,all)=>city!==all[index-1]);
    const schedule=[
     {label:'Pickup',date:row.pickupDate,window:row.pickupWindow},
     {label:'Delivery',date:row.deliveryDate,window:row.deliveryWindow},
    ].filter(stop=>stop.window||(!sameDay&&stop.date));
    return <article className={styles.offer} key={row.id}>
    <div className={styles.sender}><strong>{row.broker}</strong><small>{row.reference}</small></div>
    <div className={styles.cargo}>
     {row.vehicleUse&&<b><Text message={row.vehicleUse==='EXCLUSIVE'?'Exclusive use':'Shared space'}/> · </b>}
     {!row.vehicleUse&&row.dispatchOperation&&row.dispatchOperation!=='GENERAL'&&<b>{t(dispatchOperationLabels[row.dispatchOperation])} · </b>}{row.cargo}
     {row.vehicleUse&&<small><Text message={row.vehicleUse==='EXCLUSIVE'?'No unrelated cargo on this trip.':'Can travel with other customers’ goods.'}/></small>}
     <small>{row.vehicle}</small>
    </div>
    <RouteStops compact kind="current" labels={cities}/>
    {(sameDay||schedule.length>0)&&<div className={styles.schedule}>
     {sameDay&&<strong>{formatWeekdayDate(row.pickupDate,locale)}</strong>}
     {schedule.length>0&&<dl>
      {schedule.map(stop=><div key={stop.label}>
       <dt><Text message={stop.label}/></dt>
       <dd>{!sameDay&&<span>{stop.date?formatWeekdayDate(stop.date,locale):<Text message="Date not set"/>}</span>}
        {stop.window&&<span>{formatClockTime(stop.window.start)+' – '+formatClockTime(stop.window.end)+' EAT'}</span>}
       </dd>
      </div>)}
     </dl>}
    </div>}
    <PartialLoadWarning value={row.partialLoadOwners} reporter/>
    {row.acceptancePaused?<p role="status"><Text message={pauseNotice}/></p>:proposed?<div className="permission-note stack">
     <strong><Text message="Proposed GPS reporting terms" /></strong>
     <p className="meta"><Text message="Status and approximate location" /> · <Text message="Photos required at loading and unloading" /></p>
     <p>{proposed.reportingWindowMinutes} <Text message="minutes without a GPS update" /></p>
     <p><Text message={proposed.agreementText} /></p>
     {proposed.handlingNote&&<div className="tracking-agreement-note"><strong><Text message="Handling or handover instructions" /></strong><p>{proposed.handlingNote}</p></div>}
     {row.continuityTerms?.continuityAvailable===false&&<p><Text message="GPS reporting agreements are temporarily unavailable." /></p>}
    </div>:<label className={styles.locationToggle}><input type="checkbox" disabled={w.busy} checked={locationId===row.id} onChange={e=>setLocationId(e.target.checked?row.id:'')}/> <Text message="Status and approximate location"/></label>}
    <div className={styles.actions} data-brief={!proposed||undefined}>
    {!row.acceptancePaused&&<button className="button" type="button" aria-label={proposed?undefined:t('Accept tracking request')} disabled={w.busy||Boolean(proposed&&(!row.continuityTerms?.canDecide||row.continuityTerms.continuityAvailable===false))} onClick={()=>void w.accept(row,proposed||locationId===row.id?'LOCATION_AND_STATUS':'STATUS_ONLY')}>
     <span><Text message={proposed?'Agree and accept tracking request':'Accept tracking request'}/></span>
     {!proposed&&<span className={styles.shortAction}><Text message="Accept"/></span>}
    </button>}
    <button className="button secondary" type="button" aria-label={t('Decline tracking request')} disabled={w.busy} onClick={()=>void w.decline(row)}>
     <span><Text message="Decline tracking request"/></span>
     {!proposed&&<span className={styles.shortAction}><Text message="Decline"/></span>}
    </button>
    </div>
   </article>})}
   {w.shipment?<Link className="button" href={'/app/provider-shipments/'+w.shipment}><Text message="Open Tracking"/></Link>:null}
  </>}
  {w.busy?(quietInbox?<LoadingIndicator label="Loading Tracking"/>:<SurfaceSkeleton compact label="Loading Tracking"/>):null}
 </section>;
}
