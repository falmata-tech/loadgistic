'use client';

import {SurfaceSkeleton} from './loading-state';
import {formatWeekdayDate} from '@/lib/date-calendar.js';
import React from 'react';
import Link from 'next/link';
import {browserRequest} from '@/lib/browser-request';
import {useTrackingRequests,type SendTrackingRequest} from '@/lib/tracking-sessions/request-workflow';
import {Text,useTranslation} from './localization';
import {PartialLoadWarning} from './partial-load-warning';
import {requestStatusMessages} from '@/lib/tracking-sessions/requests';

const send:SendTrackingRequest=async(command)=>{
 const path=command.action==='INBOX'?'/api/tracking/requests?terms=1':'/api/tracking/requests';
 const {response,data}=await browserRequest<{ok:boolean;data:unknown;error?:{code?:string}}>(path,{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)
 });
 if(!response.ok||!data.ok)throw Object.assign(new Error('TRACKING_REQUEST_FAILED'),{code:data.error?.code});
 return data.data;
};

export function TrackingRequests({sessionId,initialQuery='',initialVehicleId}:{sessionId?:string;initialQuery?:string;initialVehicleId?:string}){
 const {locale}=useTranslation();
 const w=useTrackingRequests(send,sessionId,initialQuery,initialVehicleId);
 const message=w.target?.status?requestStatusMessages[w.target.status]:'';
 const [locationId,setLocationId]=React.useState('');
 const choices=w.target?.items.map(row=><div className="stack" key={row.vehicleId}>
  <PartialLoadWarning value={row.partialLoadOwners}/>
  <button type="button" className={initialVehicleId?'button':'button secondary'} disabled={w.busy} onClick={()=>void w.select(row)}>
   <Text message="Request tracking"/> · {row.label}{row.connected?<> · <Text message="In your network"/></>:null}
  </button>
 </div>);
 return <section className="card stack" aria-busy={w.busy}>
  <h3><Text message={sessionId?'Request a vehicle':'Tracking requests'}/></h3>
  {w.error?<p role="alert"><Text message={w.error}/></p>:null}
  {sessionId?<>{w.target?.selected?<p><Text message="Requested vehicle"/> · {w.target.selected}</p>:null}
   <PartialLoadWarning value={w.target?.selectedPartialLoadOwners}/>
   {message?<p role="status"><Text message={message}/></p>:null}
   {w.target?.selected?<button type="button" className="button secondary" disabled={w.busy} onClick={()=>void w.withdraw()}><Text message="Withdraw tracking request"/></button>:null}
   {w.target?.status!=='EXPIRED'?<>
   {initialVehicleId?choices:null}
   <form className="stack" onSubmit={e=>{e.preventDefault();void w.search();}}>
    <label><Text message="Vehicle number, driver or transporter"/><input value={w.query} disabled={w.busy} onChange={e=>w.setQuery(e.target.value)} minLength={2} maxLength={100} required/></label>
    <button className="button secondary" disabled={w.busy||w.query.trim().length<2}><Text message="Search"/></button>
   </form>
   {!initialVehicleId?choices:null}
   {w.target&&w.target.items.length===0&&w.searched&&!w.busy?<p><Text message="No vehicles match your search."/></p>:null}
   </>:null}
  </>:<>
   {!w.busy&&!w.error&&!w.incoming.length?<p><Text message="No pending tracking requests."/></p>:null}
   {w.incoming.map(row=>{
    const proposed=row.continuityTerms?.proposed;
    return <article className="stack" key={row.id}>
    <strong>{row.broker} · {row.reference}</strong><p>{row.cargo} · {row.vehicle}</p>
    <p>{row.route.map(p=>p.label).join(' → ')}</p><p>{[row.pickupDate,row.deliveryDate].filter(Boolean).map(day=>formatWeekdayDate(day,locale)).join(' → ')}</p>
    <PartialLoadWarning value={row.partialLoadOwners}/>
    {proposed?<div className="permission-note stack">
     <strong><Text message="Proposed GPS reporting terms" /></strong>
     <p className="meta"><Text message="Status and approximate location" /> · <Text message="Photos required at loading and unloading" /></p>
     <p>{proposed.reportingWindowMinutes} <Text message="minutes without a GPS update" /></p>
     <p><Text message={proposed.agreementText} /></p>
     {proposed.handlingNote&&<div className="tracking-agreement-note"><strong><Text message="Handling or handover instructions" /></strong><p>{proposed.handlingNote}</p></div>}
     {row.continuityTerms?.continuityAvailable===false&&<p><Text message="GPS reporting agreements are temporarily unavailable." /></p>}
    </div>:<label><input type="checkbox" checked={locationId===row.id} onChange={e=>setLocationId(e.target.checked?row.id:'')}/> <Text message="Status and approximate location"/></label>}
    <button className="button" type="button" disabled={w.busy||Boolean(proposed&&(!row.continuityTerms?.canDecide||row.continuityTerms.continuityAvailable===false))} onClick={()=>void w.accept(row,proposed||locationId===row.id?'LOCATION_AND_STATUS':'STATUS_ONLY')}>
     <Text message={proposed?'Agree and accept tracking request':'Accept tracking request'}/>
    </button>
    <button className="button secondary" type="button" disabled={w.busy} onClick={()=>void w.decline(row)}><Text message="Decline tracking request"/></button>
   </article>})}
   {w.shipment?<Link className="button" href={'/app/provider-shipments/'+w.shipment}><Text message="Open Tracking"/></Link>:null}
  </>}
  {w.busy?<SurfaceSkeleton compact label="Loading Tracking"/>:null}
  <button className="button secondary" type="button" disabled={w.busy} onClick={()=>void w.refresh()}><Text message="Refresh requests"/></button>
 </section>;
}
