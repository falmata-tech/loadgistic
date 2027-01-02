'use client';

import React from 'react';
import {ArrowLeft,Check,ChevronRight,Clock3,Truck} from 'lucide-react';
import {AgreementHours} from './vehicle-agreement-hours';
import {agreementList,gpsHours,type GPSHours,type AgreementChange,type AgreementList} from '@/lib/vehicle-agreements';
import {partnerApiPath,type PartnerWorkspace} from '@/lib/partner-workspace.js';
import {formatWeekdayDate} from '@/lib/date-calendar.js';
import {browserRequest} from '@/lib/browser-request';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import {Text,useTranslation} from './localization';
import {LoadingIndicator} from './loading-state';
import styles from './vehicle-agreements.module.css';

type Days=1|7|30;
const durations={1:'1 day',7:'7 days',30:'30 days'};
const labels={INCOMING:'Review proposal',ACTIVE:'Active agreement',OUTGOING:'Awaiting reply'};
const saved={REPORT:'Review requested',PROPOSE:'Proposal sent',ACCEPT:'Agreement accepted',CANCEL:'Proposal withdrawn',DECLINE:'Proposal declined',END:'Agreement ended'};

export function VehicleAgreements({connectionId,name,workspace,onClose}:{
 connectionId:string;name:string;workspace?:PartnerWorkspace;onClose:(refresh:boolean)=>void
}){
 const {locale}=useTranslation();
 const [page,setPage]=React.useState(1),[refresh,setRefresh]=React.useState(0);
 const [list,setList]:[AgreementList|null,(v:AgreementList|null)=>void]=React.useState(null);
 const [vehicle,setVehicle]=React.useState(''),[days,setDays]:[Days,(v:Days)=>void]=React.useState(7);
 const [error,setError]=React.useState(''),[message,setMessage]=React.useState('');
 const [hours,setHours]:[GPSHours|null,(value:GPSHours|null)=>void]=React.useState(null);
 const [busy,setBusy]=React.useState(false),[ending,setEnding]=React.useState(false);
 const lock=React.useRef(false),changed=React.useRef(false);
 const url=partnerApiPath('/api/vehicle-agreements?'+new URLSearchParams({connectionId,page:String(page)}),workspace);
 const selected=list?.items.find(row=>row.vehicleId===vehicle),agreement=selected?.agreement;

 React.useEffect(()=>{
  const abort=new AbortController();
  setList(null);setError('');
  const timer=setTimeout(()=>{
   void browserRequest(url,{cache:'no-store',signal:abort.signal}).then(({data,response})=>{
    if(abort.signal.aborted)return;
    if(!response.ok){setError(response.status===403?'You cannot manage this agreement.':'Could not load agreements. Try again.');return;}
    setList(agreementList.parse(data));
   }).catch(()=>{if(!abort.signal.aborted)setError('Could not load agreements. Try again.');});
  },0);
  return()=>{clearTimeout(timer);abort.abort();};
 },[url,refresh]);

 async function submit(command:AgreementChange){
  if(lock.current)return;
  lock.current=true;changed.current=true;setBusy(true);setMessage('');
  try{
   const {data,response}=await browserRequest<{error?:{code?:string}}>(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});
   if(!response.ok){
    setList(null);
    const code=data.error?.code;
    setError(code==='AGREEMENT_GPS_DISABLED'?'Work-hour checks unavailable':code==='AGREEMENT_GPS_REQUIRED'?'Check the vehicle’s reporting source and try again.':
     response.status===409?'Vehicle unavailable. Check current shipments and agreements.':
     response.status===403?'You cannot manage this agreement.':'Refresh to check whether the agreement changed.');
    return;
   }
   const next=agreementList.parse(data);
   setList(next);setMessage(saved[command.action]);
  }catch{
   setList(null);setError('Refresh to check whether the agreement changed.');
  }finally{if(command.action!=='REPORT')setVehicle('');setEnding(false);lock.current=false;setBusy(false);}
 }
 return <TrackingDetailDialog title="Dedicated vehicles" closeLabel="Close" busy={busy} onClose={()=>onClose(changed.current)}>
  <div className={styles.content} aria-busy={busy}>
   <div className={styles.breadcrumb}>
    {selected?<button type="button" onClick={()=>{setVehicle('');setEnding(false);}} disabled={busy}>
     <ArrowLeft size={16} aria-hidden="true"/><bdi>{name}</bdi></button>:<strong><bdi>{name}</bdi></strong>}
   </div>
   {message&&<strong className={styles.notice} role="status"><Check size={17} aria-hidden="true"/><Text message={message}/></strong>}
   {error?<><p role="alert"><Text message={error}/></p><button type="button" className="button secondary" onClick={()=>setRefresh(refresh+1)}><Text message="Refresh"/></button></>
    :!list?<LoadingIndicator/>:selected?<section className={styles.terms}>
      <h3><Truck size={20} aria-hidden="true"/>{selected.number||<Text message="Vehicle"/>}</h3>
      <p><Text message="Only {team} can plan shifts and assign new shipments during the reservation. Capacity sharing stays the same."
       values={{team:workspace?.name??name}}/></p>
      {agreement?<div className={styles.timeline}>
       <strong><Text message={labels[agreement.status]}/> · <Text message={durations[agreement.days]}/></strong>
       <span><Clock3 size={16} aria-hidden="true"/><Text message={agreement.status==='ACTIVE'?'Ends {date}':agreement.status==='OUTGOING'?'Offer expires {date}':'Reply by {date}'}
         values={{date:formatWeekdayDate(agreement.expiresAt,locale,{time:true,timeZone:'Africa/Addis_Ababa'})+' EAT'}}/></span>
       {agreement.status!=='ACTIVE'&&<small><Text message="Starts on acceptance."/></small>}
      </div>:<>
       <fieldset disabled={busy} className={styles.duration}><legend><Text message="Duration"/></legend>
        <div>{([1,7,30] as const).map(value=><button key={value} type="button" aria-pressed={days===value} onClick={()=>setDays(value)}>
         <Text message={durations[value]}/></button>)}</div>
       </fieldset>
       <small><Text message="Starts on acceptance. Offer expires after 48 hours."/></small>
      </>}
      <small><Text message="Either partner can end it early. It also ends if you disconnect or the transporter stops sharing this vehicle with the team."/></small>
      <AgreementHours selected={selected} value={hours} change={setHours} disabled={busy}
       report={caseId=>{if(agreement)void submit({action:'REPORT',agreementId:agreement.id,caseId});}}/>
      <div className={styles.actions}>
       {!agreement?<button type="button" disabled={busy||!!hours&&!gpsHours.safeParse(hours).success} className="button" onClick={()=>void submit({action:'PROPOSE',vehicleId:vehicle,days,...(hours?{gps:hours}:{})})}><Text message="Propose agreement"/></button>
       :agreement.status==='INCOMING'?<>
        <button type="button" disabled={busy} className="button secondary" onClick={()=>void submit({action:'DECLINE',agreementId:agreement.id})}><Text message="Decline"/></button>
        <button type="button" disabled={busy||!!agreement.gps&&(!selected.gpsEnabled||!(agreement.gps.source==='PHONE'?selected.phoneReady:selected.gpsReady))} className="button" onClick={()=>void submit({action:'ACCEPT',agreementId:agreement.id,...(agreement.gps?{gps:agreement.gps}:{})})}><Text message="Accept"/></button></>
       :agreement.status==='OUTGOING'?<button type="button" className="button secondary" disabled={busy} onClick={()=>void submit({action:'CANCEL',agreementId:agreement.id})}><Text message="Withdraw proposal"/></button>
       :ending?<>
        <p><Text message="Scheduled shifts end. Accepted shipments continue."/></p>
        <button type="button" className="button secondary" disabled={busy} onClick={()=>setEnding(false)}><Text message="Keep agreement"/></button>
        <button type="button" className="button" disabled={busy} onClick={()=>void submit({action:'END',agreementId:agreement.id})}><Text message="End agreement"/></button>
       </>:<button type="button" className="button secondary" onClick={()=>setEnding(true)}><Text message="End agreement"/></button>}
      </div>
     </section>
    :list.items.length===0?<p><Text message="No shared vehicles yet."/></p>
    :<>
     <span className={styles.caption}><Text message="Choose a vehicle"/></span>
     <div className={styles.rows}>{list.items.map(row=>
      <button type="button" key={row.vehicleId} onClick={()=>{setHours(null);setDays(7);setVehicle(row.vehicleId);setMessage('');}}>
       <Truck size={18} aria-hidden="true"/>
       <span><strong>{row.number||<Text message="Vehicle"/>}</strong>
        {row.agreement&&<span className={styles.status}><Text message={row.agreement.gpsCase?.state==='RECORDED'?'Interruption recorded':row.agreement.gpsCase&&row.agreement.gpsCase.state!=='RESOLVED'?'Under review':labels[row.agreement.status]}/> · <Text message={durations[row.agreement.days]}/></span>}
       </span><ChevronRight size={18} aria-hidden="true"/>
      </button>)}</div>
     {list.pageCount>1&&<div className={styles.pager}>
      <button type="button" className="button secondary small" disabled={list.page===1} onClick={()=>setPage(list.page-1)}><Text message="Previous"/></button>
      {list.page} / {list.pageCount}
      <button type="button" className="button secondary small" disabled={list.page===list.pageCount} onClick={()=>setPage(list.page+1)}><Text message="Next"/></button>
     </div>}
    </>}
  </div>
 </TrackingDetailDialog>;
}
