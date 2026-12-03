"use client";
import {DatePicker} from '@/components/date-picker';
import {shiftDate,todayDate} from '@/lib/date-calendar';



import {Text,Localized} from '@/components/localization';
import React from 'react';
import { BadgeCheck, FileCheck2, FileText, ShieldCheck, Upload } from 'lucide-react';

type Subject = {
  subject_type:string;
  subject_id:string;
  name:string;
  type:string;
  allowed_types:string[];
  pending_count?:number;
  vehicles?:Array<{id:string;label:string}>;
};

const labels:Record<string,string>={
  IDENTITY:'National ID',
  BUSINESS_LICENSE:'Business license',
  BUSINESS_ADDRESS:'Business address',
  DRIVER_IDENTITY:'Driver license',
  VEHICLE_OWNERSHIP:'Vehicle ownership',
  VEHICLE_AUTHORIZATION:'Permission to use vehicle',
  VEHICLE_OPERATING_LICENSE:'Vehicle operating licence'
};

export function VerificationForm({subjects,initialTruckId,returnTo}:{subjects:Subject[];initialTruckId?:string;returnTo?:string}) {
  const prefix=React.useId();
  const [ready,setReady]=React.useState(false);
  React.useEffect(()=>setReady(true),[]);
  const availableSubjects=subjects.filter(subject=>subject.allowed_types.length);
  const pendingCount=subjects.reduce((count,subject)=>count+(subject.pending_count||0),0);
  const initial=availableSubjects.find(subject=>subject.subject_type==='VEHICLE'&&subject.subject_id===initialTruckId);
  const [key,setKey]=React.useState(initial?`VEHICLE:${initial.subject_id}`:availableSubjects.length?`${availableSubjects[0].subject_type}:${availableSubjects[0].subject_id}`:'');
  const selected=availableSubjects.find(subject=>`${subject.subject_type}:${subject.subject_id}`===key);
  const [verificationType,setVerificationType]=React.useState(selected?.allowed_types[0]||'');
  React.useEffect(()=>setVerificationType(selected?.allowed_types[0]||''),[key,selected?.allowed_types]);
  if(!availableSubjects.length)return <section className="card verification-complete"><ShieldCheck aria-hidden="true"/><div><h2>{pendingCount?<Text message="Documents in review"/>:<Text message="No documents to submit"/>}</h2><p className="meta">{pendingCount?<Text message="Your submitted documents are awaiting review. Check Request history for updates. Pending documents are not yet approved."/>:subjects.length?<Text message="All available document categories have a current review."/>:<Text message="No eligible profiles or vehicles are available for document submission."/>}</p></div></section>;
  return <form action="/api/verifications" method="post" encType="multipart/form-data" className="form-card stack">
    {returnTo?<input type="hidden" name="returnTo" value={returnTo}/>:null}
    <div className="section-heading-icon"><FileCheck2 aria-hidden="true"/><div><h2><Text message="Submit verification"/></h2><p className="meta"><Text message="Documents are private and reviewed by Loadgistic administrators."/></p></div></div>
    {pendingCount?<p className="meta"><Text message="Documents already awaiting review are excluded from the choices below. Check Request history for updates."/></p>:null}
    <div className="form-grid">
      <div className="form-group full"><label htmlFor={`${prefix}-verification-subject`}><BadgeCheck aria-hidden="true"/><Text message="Profile, driver, or vehicle"/></label><select id={`${prefix}-verification-subject`} disabled={!ready} value={key} onChange={event=>setKey(event.target.value)} required>{availableSubjects.map(subject=><option key={`${subject.subject_type}:${subject.subject_id}`} value={`${subject.subject_type}:${subject.subject_id}`}>{subject.name} · {subject.type}</option>)}</select></div>
      <input type="hidden" name="subjectType" value={selected?.subject_type||''}/>
      <input type="hidden" name="subjectId" value={selected?.subject_id||''}/>
      <div className="form-group"><label htmlFor={`${prefix}-verification-type`}><ShieldCheck aria-hidden="true"/><Text message="Verification type"/></label><select id={`${prefix}-verification-type`} name="verificationType" disabled={!ready} value={verificationType} onChange={event=>setVerificationType(event.target.value)} required>{selected?.allowed_types.map(type=><option value={type} key={type}><Text message={labels[type]||type}/></option>)}</select></div>
      {['VEHICLE_AUTHORIZATION','VEHICLE_OPERATING_LICENSE'].includes(verificationType)?<>{selected?.subject_type==='VEHICLE'?<input type="hidden" name="relatedVehicleId" value={selected.subject_id}/>:<div className="form-group"><label htmlFor={`${prefix}-related-vehicle`}><Text message="Vehicle"/></label><select id={`${prefix}-related-vehicle`} name="relatedVehicleId" required>{selected?.vehicles?.map(vehicle=><option value={vehicle.id} key={vehicle.id}>{vehicle.label}</option>)}</select></div>}<div className="form-group"><label htmlFor={`${prefix}-authorization-expiry`}><Text message={verificationType==='VEHICLE_OPERATING_LICENSE'?'Licence expires':'Permission expires'}/></label><DatePicker id={`${prefix}-authorization-expiry`} name="expiresOn"  min={shiftDate(todayDate(new Date(),'Africa/Addis_Ababa'),1)} timeZone="Africa/Addis_Ababa" required/></div></>:null}
      <div className="form-group"><label htmlFor={`${prefix}-document-name`}><FileText aria-hidden="true"/><Text message="Document name"/></label><Localized as="input" copy={["placeholder"]} id={`${prefix}-document-name`} name="documentName" required placeholder="Example: Business license"/></div>
      <div className="form-group full"><label htmlFor={`${prefix}-verification-file`}><Upload aria-hidden="true"/><Text message=" Verification document"/></label><input id={`${prefix}-verification-file`} name="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required/></div>
    </div>
    <button className="button icon-button-label" type="submit"><Upload aria-hidden="true"/><Text message="Submit for review"/></button>
  </form>;
}
