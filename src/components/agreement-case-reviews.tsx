'use client';

import React from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {browserRequest} from '@/lib/browser-request';
import {shiftReview,type ShiftCase} from '@/lib/tracking-sessions/shift-reviews';
import {DisplayDate} from './display-date';
import {Text} from './localization';
import {WorkspaceTaskDialog} from './workspace-task-dialog';
import styles from '@/app/admin/admin-presentation.module.css';

const labels={OPEN:'Needs review',ESCALATED:'Under investigation',RESOLVED:'Resolved'};
const workPath='/admin/reviews/tracking?kind=work';

function Decision({item}:{item:ShiftCase}){
 const router=useRouter();
 const lock=React.useRef(false);
 const [busy,setBusy]=React.useState(false);
 const [feedback,setFeedback]=React.useState('');
 const reasonId=React.useId();
 const decisionId=React.useId();
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(lock.current)return;
  const form=new FormData(event.currentTarget);
  const command=shiftReview.safeParse({
   caseId:item.id,version:item.version,outcome:form.get('outcome'),
   explanation:String(form.get('explanation')??'').replace(/\s+/gu,' ')
  });
  if(!command.success)return setFeedback('Choose a decision and explain the evidence you reviewed.');
  lock.current=true;
  setBusy(true);setFeedback('');
  try{
   const {response,data}=await browserRequest<{ok:boolean}>('/api/admin/agreement-interruptions',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command.data)
   });
   if(!response.ok||!data.ok)throw Error('REVIEW_UNCONFIRMED');
   setFeedback('Decision saved.');
  }catch{
   setFeedback('Refresh the case to confirm its current status before retrying.');
  }finally{
   router.refresh();lock.current=false;setBusy(false);
  }
 }
 return <WorkspaceTaskDialog title="Review tracking interruption" triggerLabel="Review tracking interruption">
  <form className="stack" onSubmit={submit}>
   <strong>{item.vehicle} · <Text message={labels[item.state]}/></strong>
   <p><Text message="Check with both partners. A missed report alone does not prove a breach."/></p>
   <div className="form-group">
    <label htmlFor={decisionId}><Text message="Decision"/></label>
    <select name="outcome" required defaultValue="" id={decisionId} disabled={busy}>
     <option value="" disabled><Text message="Choose a decision"/></option>
     {item.state!=='ESCALATED'&&<option value="ESCALATED"><Text message={item.state==='RESOLVED'?'Reopen investigation':'Investigate'}/></option>}
     {item.state!=='RESOLVED'&&<option value="RESOLVED"><Text message="Resolve case"/></option>}
    </select>
   </div>
   <div className="form-group">
    <label htmlFor={reasonId}><Text message="Private staff note"/></label>
    <textarea required minLength={8} maxLength={1000} disabled={busy} name="explanation" id={reasonId}/>
   </div>
   {feedback&&<p role="status"><Text message={feedback}/></p>}
   <button type="submit" className="button" disabled={busy}><Text message="Save decision"/></button>
  </form>
 </WorkspaceTaskDialog>;
}

function Stamp({value}:{value:string}){
 return <DisplayDate value={value} time timeZone="Africa/Addis_Ababa"/>;
}

export function AgreementCaseReviews({rows,page}:{rows:ShiftCase[];page:number}){
 return <>
  {rows.length===0&&<p className="empty-state"><Text message="No tracking interruption reviews on this page."/></p>}
  {rows.slice(0,20).map(row=><article className={`admin-review-row ${styles.reviewRow} ${styles.continuityReview}`} key={row.id+':'+row.version}>
   <header>
    <h2>{row.vehicle||row.id.slice(0,8)}</h2>
    <span className={row.state==='RESOLVED'?'status':'status orange'}><Text message={labels[row.state]}/></span>
   </header>
   <div className="admin-review-body">
    <p><Text message={row.source==='PHONE'?'Driver’s phone':'GPS device'}/> · <Text message="Agreed reporting interval"/> · <Text message={row.minutes===30?'30 minutes':row.minutes===60?'60 minutes':'120 minutes'}/></p>
    <dl>
     {row.requestedAt&&<div><dt><Text message="Review requested"/></dt><dd><Stamp value={row.requestedAt}/></dd></div>}
     <div><dt><Text message="Agreed hours · EAT"/></dt><dd><Stamp value={row.shiftStart}/> – <Stamp value={row.shiftEnd}/></dd></div>
     <div><dt><Text message="Gap started"/></dt><dd><Stamp value={row.gapStarted}/></dd></div>
     <div><dt><Text message="Reporting deadline"/></dt><dd><Stamp value={row.deadline}/></dd></div>
     {row.recovered&&<div><dt><Text message="Signal restored"/></dt><dd><Stamp value={row.recovered}/></dd></div>}
     {row.ended&&<div><dt><Text message="Monitoring ended"/></dt><dd><Stamp value={row.ended}/></dd></div>}
    </dl>
    {row.reason&&<p><strong><Text message="Private staff note"/></strong> · {row.reason}</p>}
    <small><Text message="Support case reference"/> · <code>{row.id}</code></small>
    <Decision item={row}/>
   </div>
  </article>)}
  <div className="actions">
   {page>1&&<Link className="button secondary" href={workPath+'&page='+(page-1)}><Text message="Previous"/></Link>}
   {rows.length>20&&<Link className="button secondary" href={workPath+'&page='+(page+1)}><Text message="Next"/></Link>}
  </div>
 </>;
}
