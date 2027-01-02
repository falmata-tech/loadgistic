'use client';

import React from 'react';
import {Copy,Satellite,Smartphone} from 'lucide-react';
import {formatClockTime,formatWeekdayDate} from '@/lib/date-calendar.js';
import {gpsHours,type GPSHours,type AgreementList} from '@/lib/vehicle-agreements';
import {ClockInput} from './date-picker';
import {Text,useTranslation} from './localization';
import styles from './vehicle-agreements.module.css';

type Row=AgreementList['items'][number];
const schedules={WEEKDAYS:'Weekdays',DAILY:'Every day'};
const intervals={30:'30 minutes',60:'60 minutes',120:'120 minutes'};
const statuses={STOPPED:'Work-hour checks stopped',SCHEDULED:'Scheduled',REPORTING:'Reporting',REVIEW:'Under review',RECOVERED:'Signal restored'};
const defaultHours:GPSHours={schedule:'WEEKDAYS',start:'08:00',end:'17:00',minutes:60};

export function AgreementHours({selected,value,change,disabled,report}:{
 selected:Row;value:GPSHours|null;change:(v:GPSHours|null)=>void;disabled:boolean;report:(caseId:string)=>void
}){
 const {locale}=useTranslation();
 const [result,setResult]=React.useState('');
 const agreement=selected.agreement,gps=agreement?.gps,review=agreement?.gpsCase;
 const phone=gps?gps.source==='PHONE':!!selected.phoneReady&&!selected.gpsReady;
 const ready=phone?selected.phoneReady:selected.gpsReady;
 const source=phone?'Driver’s phone':'GPS device';
 const stopped=agreement?.gpsStatus==='STOPPED';
 const unavailable=stopped?'Agree on new terms to restart work-hour checks.':!selected.gpsEnabled?'Work-hour checks unavailable':!ready?
  (gps?'Check the vehicle’s reporting source and try again.':'Connect a GPS device or the driver’s phone first.'):'';
 const recorded=review?.state==='RECORDED';
 if(agreement?!gps:!selected.gpsEnabled)return null;
 if(!agreement&&unavailable)return <small><Text message={unavailable}/></small>;
 const help=<small><Text message="Missed reports are saved privately. Either partner can request a review."/></small>;
 if(gps)return <section className={styles.hours}>
  <strong><Text message="Work-hour checks"/> · <Text message={source}/></strong>
  <span><Text message={schedules[gps.schedule]}/> · {formatClockTime(gps.start,locale)} – {formatClockTime(gps.end,locale)} EAT</span>
  <span><Text message="Reporting interval"/> · <Text message={intervals[gps.minutes]}/></span>
  {agreement?.status==='ACTIVE'&&agreement.gpsStatus&&!(review&&agreement.gpsStatus==='REVIEW')&&<strong><Text message={statuses[agreement.gpsStatus]}/></strong>}
  {!phone&&agreement?.gpsStatus!=='STOPPED'&&<small><Text message="GPS stays assigned during agreed hours."/></small>}
  {!review&&agreement?.status!=='ACTIVE'&&help}
  {stopped&&agreement?.status!=='INCOMING'&&<small><Text message={unavailable}/></small>}
  {unavailable&&agreement?.status==='INCOMING'&&<p role="alert"><Text message={unavailable}/></p>}
  {review&&recorded&&<div className={styles.review}>
   <strong><Text message="Interruption recorded"/></strong>
   {review.deadline&&<span><Text message="Reporting deadline"/> · {formatWeekdayDate(review.deadline,locale,{time:true,timeZone:'Africa/Addis_Ababa'})} EAT</span>}
   {help}
   <button type="button" className="button secondary small" disabled={disabled} onClick={()=>report(review.id)}>
    <Text message="Request review"/>
   </button>
  </div>}
  {review&&!recorded&&<div className={styles.review}>
   <strong><Text message={review.state==='RESOLVED'?'Resolved':review.state==='ESCALATED'?'Escalated':'Under review'}/></strong>
   <span><Text message="Case {id}" values={{id:review.id}}/></span>
   <small><Text message="Share the case reference privately with Support."/></small>
   <div className={styles.actions}>
    <button type="button" className="button secondary small" onClick={async()=>{
     try{await navigator.clipboard.writeText(review.id);setResult('Copied');}catch{setResult('Select the reference to copy it.');}
    }}><Copy size={16} aria-hidden="true"/><Text message="Copy reference"/></button>
    <a className="button secondary small" href="/app/support?new=1&category=LOAD_TRACKING"><Text message="Contact Support"/></a>
   </div>
   {result&&<span role="status"><Text message={result}/></span>}
  </div>}
 </section>;
 return <fieldset className={styles.hours} disabled={disabled}>
  <button className={styles.check} type="button" aria-pressed={!!value} onClick={()=>change(value?null:phone?{...defaultHours,source:'PHONE'}:defaultHours)}>
   {phone?<Smartphone size={18} aria-hidden="true"/>:<Satellite size={18} aria-hidden="true"/>}<Text message="Work-hour checks"/><span aria-hidden="true"/>
  </button>
  {value&&<>
   <small><Text message="Selected source"/> · <Text message={source}/></small>
   <div className={styles.duration}>
    <div className={styles.days}>{(['WEEKDAYS','DAILY'] as const).map(schedule=><button type="button" key={schedule} aria-pressed={value.schedule===schedule}
     onClick={()=>change({...value,schedule})}><Text message={schedules[schedule]}/></button>)}</div>
   </div>
   <small><Text message="Times are in Ethiopia (EAT)."/></small>
   <div className={styles.clocks}>
    <ClockInput required label="Start" value={value.start} onChange={start=>change({...value,start})}/>
    <ClockInput required label="End" value={value.end} onChange={end=>change({...value,end})}/>
   </div>
   <fieldset className={styles.duration}>
    <legend><Text message="Reporting interval"/></legend>
    <div>{([30,60,120] as const).map(minutes=><button type="button" key={minutes} aria-pressed={value.minutes===minutes}
     onClick={()=>change({...value,minutes})}><Text message={intervals[minutes]}/></button>)}</div>
   </fieldset>
   {!gpsHours.safeParse(value).success&&<p role="alert"><Text message="Choose work hours longer than the reporting interval."/></p>}
   {!phone&&<small><Text message="GPS stays assigned during agreed hours."/></small>}
   {help}
  </>}
 </fieldset>;
}
