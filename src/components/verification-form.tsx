"use client";
import {DatePicker} from '@/components/date-picker';
import {browserRequest} from '@/lib/browser-request';
import {shiftDate,todayDate} from '@/lib/date-calendar';
import {FeedbackText,Text,Localized} from '@/components/localization';
import {useRouter} from 'next/navigation';
import React from 'react';
import { BadgeCheck, FileCheck2, FileText, ShieldCheck, Upload } from 'lucide-react';
import styles from './verification-form.module.css';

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

const subjectKey=(subject:Subject)=>`${subject.subject_type}:${subject.subject_id}`;
const uncertainMessage='Could not confirm submission. Check your documents before sending it again.';

export function VerificationForm({accountId,subjects,initialTruckId,returnTo,embedded=false}:{accountId:string;subjects:Subject[];initialTruckId?:string;returnTo?:string;embedded?:boolean}) {
  const router=useRouter();
  const prefix=React.useId();
  const submitting=React.useRef(false);
  const [ready,setReady]=React.useState(false);
  const [pending,setPending]=React.useState(false);
  const [error,setError]=React.useState('');
  const [outcome,setOutcome]=React.useState('idle' as 'idle'|'saved'|'uncertain'|'reviewed'|'stale');
  React.useEffect(()=>setReady(true),[]);
  const availableSubjects=subjects.filter(subject=>subject.allowed_types.length);
  const pendingCount=subjects.reduce((count,subject)=>count+(subject.pending_count||0),0);
  const initial=availableSubjects.find(subject=>subject.subject_type==='VEHICLE'&&subject.subject_id===initialTruckId);
  const [choice,setChoice]=React.useState(initial?subjectKey(initial):'');
  const [chosenType,setChosenType]=React.useState('');
  const [chosenVehicle,setChosenVehicle]=React.useState('');
  const [revision,setRevision]=React.useState(0);
  const selected=availableSubjects.find(subject=>subjectKey(subject)===choice)||availableSubjects[0];
  const verificationType=selected?.allowed_types.includes(chosenType)?chosenType:selected?.allowed_types[0]||'';
  const usesVehicle=['VEHICLE_AUTHORIZATION','VEHICLE_OPERATING_LICENSE'].includes(verificationType);
  const acceptsExpiry=['ORGANIZATION','PROVIDER_PROFILE'].includes(selected?.subject_type)&&['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'].includes(verificationType);
  const relatedVehicleId=usesVehicle?(selected?.subject_type==='VEHICLE'?selected.subject_id:
    selected?.vehicles?.find(item=>item.id===chosenVehicle)?.id||selected?.vehicles?.[0]?.id||''):'';
  // Remount the staged file, name and date together whenever their target changes.
  const draftKey=`${selected?subjectKey(selected):''}:${verificationType}:${relatedVehicleId}:${revision}`;
  const uncertain=outcome==='uncertain'||outcome==='reviewed';
  const feedbackRef=React.useRef(null as HTMLDivElement|null);
  React.useEffect(()=>{
    if(error||uncertain)feedbackRef.current?.scrollIntoView({block:'nearest'});
  },[error,uncertain]);

  function clearFeedback(){setError('');setOutcome('idle');}

  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(submitting.current||uncertain||outcome==='stale'||!selected)return;
    const fields=new FormData(event.currentTarget);
    submitting.current=true;setPending(true);clearFeedback();
    try{
      const {response,data}=await browserRequest<{ok?:boolean;returnTo?:string;error?:string;staleSubject?:boolean}>('/api/verifications',{
        method:'POST',headers:{Accept:'application/json'},body:fields,
      },30000);
      if(response.ok&&data.ok===true){
        if(data.returnTo){
          const destination=new URL(data.returnTo,window.location.origin);
          if(destination.origin===window.location.origin&&destination.pathname===window.location.pathname&&destination.href!==window.location.href){
            // Retain the canonical subject and tab in the bookmark without closing this task.
            window.history.replaceState(null,'',destination);
          }
        }
        setRevision((value:number)=>value+1);setOutcome('saved');router.refresh();return;
      }
      if(response.ok||response.status>=500)throw Error();
      setError(typeof data.error==='string'?data.error:'Something went wrong. Please try again.');
      if(data.staleSubject||response.status===401||response.status===403){setRevision((value:number)=>value+1);setOutcome('stale');router.refresh();}
    }catch{setOutcome('uncertain');}
    finally{submitting.current=false;setPending(false);}
  }

  const feedback=error||uncertain||outcome==='saved'?<div ref={feedbackRef}>
    {error?<p className="alert error" role="alert"><FeedbackText message={error} fallback="Something went wrong. Please try again."/></p>:null}
    {outcome==='saved'?<p className="alert success" role="status"><Text message="Document submitted for review."/></p>:null}
    {uncertain?<div className="alert error stack" role="status"><Text message={uncertainMessage}/><a href="/app/verification?view=history" target="_blank" rel="noopener" onClick={()=>setOutcome('reviewed')}><Text message="Request history"/></a>{outcome==='reviewed'?<button className="button secondary" type="button" onClick={clearFeedback}><Text message="Resume draft"/></button>:null}</div>:null}
  </div>:null;
  if(!selected)return <>{feedback}<section className="card verification-complete"><ShieldCheck aria-hidden="true"/><div><h2>{pendingCount?<Text message="Documents in review"/>:<Text message="No documents to submit"/>}</h2><p className="meta">{pendingCount?<Text message="Your submitted documents are awaiting review. Check Request history for updates. Pending documents are not yet approved."/>:subjects.length?<Text message="All available document categories have a current review."/>:<Text message="No eligible profiles or vehicles are available for document submission."/>}</p></div></section></>;
  return <form action="/api/verifications" method="post" encType="multipart/form-data" className={embedded?'stack':'form-card stack'} onSubmit={submit} aria-busy={pending}>
    <input type="hidden" name="expectedAccountId" value={accountId}/>
    {returnTo?<input type="hidden" name="returnTo" value={returnTo}/>:null}
    {!embedded?<div className="section-heading-icon"><FileCheck2 aria-hidden="true"/><div><h2><Text message="Submit document"/></h2><p className="meta"><Text message="Documents are private and reviewed by Loadgistic administrators."/></p></div></div>:<p className="meta"><Text message="Documents are private and reviewed by Loadgistic administrators."/></p>}
    {pendingCount?<p className="meta"><Text message="Documents already awaiting review are excluded from the choices below. Check Request history for updates."/></p>:null}
    <fieldset style={{display:'contents'}} disabled={pending||uncertain||outcome==='stale'}>
    <div className="form-grid">
      <div className="form-group full"><label id={`${prefix}-verification-subject-label`} htmlFor={embedded&&availableSubjects.length===1?undefined:`${prefix}-verification-subject`}><BadgeCheck aria-hidden="true"/><Text message="Profile, driver, or vehicle"/></label>{embedded&&availableSubjects.length===1?<div role="group" aria-labelledby={`${prefix}-verification-subject-label`} className={styles.subjectIdentity}><strong>{selected.name}</strong><span className="meta"><Text message={selected.type}/></span></div>:<select id={`${prefix}-verification-subject`} disabled={!ready} value={subjectKey(selected)} onChange={event=>{setChoice(event.target.value);setChosenType('');setChosenVehicle('');clearFeedback();}} required>{availableSubjects.map(subject=><option key={subjectKey(subject)} value={subjectKey(subject)}>{subject.name} · <Text message={subject.type}/></option>)}</select>}</div>
      <input type="hidden" name="subjectType" value={selected.subject_type}/>
      <input type="hidden" name="subjectId" value={selected.subject_id}/>
      {embedded?<fieldset className={`capacity-load-choices ${styles.documentTypes}`}><legend><ShieldCheck aria-hidden="true"/><Text message="Document type"/></legend>{selected.allowed_types.length===1?<><input type="hidden" name="verificationType" value={verificationType}/><p><Text message={labels[verificationType]||verificationType}/></p></>:selected.allowed_types.map(type=><label key={type}><input type="radio" name="verificationType" value={type} disabled={!ready} checked={verificationType===type} onChange={()=>{setChosenType(type);setChosenVehicle('');clearFeedback();}} required/><Text message={labels[type]||type}/></label>)}</fieldset>:<div className="form-group"><label htmlFor={`${prefix}-verification-type`}><ShieldCheck aria-hidden="true"/><Text message="Document type"/></label><select id={`${prefix}-verification-type`} name="verificationType" disabled={!ready} value={verificationType} onChange={event=>{setChosenType(event.target.value);setChosenVehicle('');clearFeedback();}} required>{selected.allowed_types.map(type=><option value={type} key={type}><Text message={labels[type]||type}/></option>)}</select></div>}
      {usesVehicle?(selected.subject_type==='VEHICLE'?<input type="hidden" name="relatedVehicleId" value={relatedVehicleId}/>:<div className="form-group"><label htmlFor={`${prefix}-related-vehicle`}><Text message="Vehicle"/></label><select id={`${prefix}-related-vehicle`} name="relatedVehicleId" value={relatedVehicleId} onChange={event=>{setChosenVehicle(event.target.value);clearFeedback();}} required>{selected.vehicles?.map(vehicle=><option value={vehicle.id} key={vehicle.id}>{vehicle.label}</option>)}</select></div>):null}
      <React.Fragment key={draftKey}>
      {usesVehicle||acceptsExpiry?<div className="form-group"><label htmlFor={`${prefix}-authorization-expiry`}><Text message={!usesVehicle?'Expires on (optional)':verificationType==='VEHICLE_OPERATING_LICENSE'?'Licence expires':'Permission expires'}/></label><DatePicker id={`${prefix}-authorization-expiry`} name="expiresOn" min={shiftDate(todayDate(new Date(),'Africa/Addis_Ababa'),1)} timeZone="Africa/Addis_Ababa" required={usesVehicle}/></div>:null}
      <div className="form-group"><label htmlFor={`${prefix}-document-name`}><FileText aria-hidden="true"/><Text message="Document name"/></label><Localized as="input" copy={["placeholder"]} id={`${prefix}-document-name`} name="documentName" required placeholder="Enter a name for this document"/></div>
      <div className="form-group full"><label htmlFor={`${prefix}-verification-file`}><Upload aria-hidden="true"/><Text message="Document file"/></label><input id={`${prefix}-verification-file`} name="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required/></div>
      </React.Fragment>
    </div>
    </fieldset>
    {feedback}
    <button className="button icon-button-label" type="submit" disabled={pending||uncertain||outcome==='stale'}><Upload aria-hidden="true"/><Text message={pending?'Saving…':'Submit for review'}/></button>
    {outcome==='stale'?<button className="button secondary" type="button" onClick={()=>window.location.reload()}><Text message="Refresh"/></button>:null}
  </form>;
}
