'use client';
import React from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {Text,useTranslation,FeedbackText} from './localization';
import {WorkspaceTaskDialog} from './workspace-task-dialog';
import {browserRequest} from '@/lib/browser-request';

type Review={rating:number;note:string};
type Props={actorId:string;endpoint:string;canApprove:boolean;canReview:boolean;review:Review|null;compact?:boolean};
type Command={action:'APPROVE'}|{action:'REVIEW';rating:number;note:string;termsAccepted:true};
type Phase='idle'|'saving'|'unknown'|'checking'|'reviewed'|'saved'|'denied';
type Saved={canApprove:boolean;canReview:boolean;review:Review|null};
const unknown='We could not confirm the result. Check your saved Tracking before trying again.';
const failedRead='Could not check your saved details. Try again.';
const deniedStatuses=[401,403,404,410];
const endpointPattern=/^\/api\/business-workspaces\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\/tracking\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\/actions$/i;
function savedOwner(value:unknown,workspaceId:string,shipmentId:string):Saved{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error();
 const row=value as Record<string,unknown>,review=row.review as Record<string,unknown>|null;
 if(row.workspaceId!==workspaceId||row.id!==shipmentId||row.isOwner!==true||typeof row.canApprove!=='boolean'||typeof row.canReview!=='boolean'
  ||!['CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','COMPLETED','CANCELLED','ISSUE'].includes(String(row.status))
  ||review!==null&&(!review||typeof review!=='object'||Array.isArray(review)||!Number.isInteger(review.rating)||Number(review.rating)<1||Number(review.rating)>5||typeof review.note!=='string'||review.note.length>1000))throw Error();
 if(row.canApprove&&row.status!=='UNLOADING'||row.canReview&&(row.status!=='COMPLETED'||review!==null))throw Error();
 return{canApprove:row.canApprove,canReview:row.canReview,review:review as Review|null};
}
export function BusinessTrackingOwnerActions(props:Props){return <OwnerActions key={`${props.actorId}:${props.endpoint}`} {...props}/>;}
function OwnerActions({actorId,endpoint,canApprove,canReview,review,compact=false}:Props){
 const {t}=useTranslation(),router=useRouter(),[phase,setPhase]:[Phase,(value:Phase)=>void]=React.useState('idle');
 const [error,setError]=React.useState(''),[notice,setNotice]=React.useState(''),[rating,setRating]=React.useState(0),[note,setNote]=React.useState(''),[terms,setTerms]=React.useState(false),[saved,setSaved]=React.useState(null as Saved|null);
 const authority=React.useRef({canApprove,canReview}),lock=React.useRef(false),phaseRef=React.useRef('idle' as Phase),scope=actorId+':'+endpoint,current=React.useRef(scope),alive=React.useRef(true),attempt=React.useRef(null as Command|null);current.current=scope;
 const binding=endpointPattern.exec(endpoint),busy=phase==='saving'||phase==='checking',held=phase!=='idle',denied=phase==='denied';
 authority.current=saved||{canApprove,canReview};
 const signature=JSON.stringify({canApprove,canReview,review});
 React.useEffect(()=>{setSaved(null);},[signature]);
 React.useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const currentAttempt=(value:string)=>alive.current&&current.current===value;
 const move=(value:Phase)=>{phaseRef.current=value;setPhase(value);};
 function revoke(){authority.current={canApprove:false,canReview:false};setSaved(null);setRating(0);setNote('');setTerms(false);setNotice('');move('denied');setError('This shipment is not available. Please refresh and try again.');router.refresh();}
 async function readSaved(operationScope:string,confirmed=false){
  if(!binding)return false;
  try{
   const {response,data}=await browserRequest<unknown>(endpoint.slice(0,-8),{cache:'no-store'});
   if(!currentAttempt(operationScope))return false;
   if(deniedStatuses.includes(response.status)){revoke();return false;}
   if(!response.ok)throw Error();
   if(data&&typeof data==='object'&&(data as Record<string,unknown>).isOwner===false){revoke();return false;}
   const row=savedOwner(data,binding[1],binding[2]);authority.current=row;setSaved(row);
   const stillEligible=attempt.current?.action==='APPROVE'?row.canApprove:row.canReview;
   move(confirmed||!stillEligible?'idle':'reviewed');setError(confirmed?'':unknown);router.refresh();return true;
  }catch{if(currentAttempt(operationScope)){move(confirmed?'saved':'unknown');setError(failedRead);}return false;}
 }
 async function check(){
  if(lock.current||!binding||denied)return;lock.current=true;const operationScope=scope,confirmed=phaseRef.current==='saved';move('checking');setError('');
  try{await readSaved(operationScope,confirmed);}finally{if(currentAttempt(operationScope))lock.current=false;}
 }
 async function save(input:Command){
  if(lock.current||phaseRef.current!=='idle'||!binding||!(input.action==='APPROVE'?authority.current.canApprove:authority.current.canReview))return;lock.current=true;const operationScope=scope;attempt.current=input;move('saving');setError('');setNotice('');
  try{
   const {response,data}=await browserRequest<{ok?:unknown;error?:{message?:string}}>(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
   if(!currentAttempt(operationScope))return;
   if(deniedStatuses.includes(response.status)){revoke();return;}
   if(!response.ok&&response.status<500&&![408,409].includes(response.status)){move('idle');setError(data?.error?.message||'Please try again.');return;}
   if(!response.ok||!data||data.ok!==true)throw Error();
   move('saved');setNotice(input.action==='APPROVE'?'Unloading approved. This shipment is complete.':'Your review is published.');await readSaved(operationScope,true);
  }catch{if(currentAttempt(operationScope)){move('unknown');setError(unknown);}}
  finally{if(currentAttempt(operationScope))lock.current=false;}
 }
 const allowedApprove=!denied&&(saved?saved.canApprove:canApprove),allowedReview=!denied&&(saved?saved.canReview:canReview),visibleReview=denied?null:saved?saved.review:review;
 const recovery=!denied&&['unknown','checking','reviewed','saved'].includes(phase)?<div className="stack" role="status"><button type="button" className="button secondary small" disabled={busy} onClick={()=>void check()}><Text message={phase==='saved'?'Reload saved change':'Check saved Tracking'}/></button>{phase==='reviewed'?<button type="button" className="button secondary small" onClick={()=>{move('idle');setError('');}}><Text message="Resume draft"/></button>:null}</div>:null;
 const feedback=error?<p className="alert error" role="alert"><FeedbackText message={error} fallback="Please try again."/></p>:null;
 return <>
  {feedback}{notice?<p className="alert success" role="status">{t(notice)}</p>:null}{recovery}
  {allowedApprove?<section className={compact?'tracking-owner-approval':'card handover-approval'} aria-busy={busy}>{!compact?<h3><Text message="Approve unloading"/></h3>:null}<p><Text message="Check the unloading photo and confirm the shipment has arrived. Your approval completes this shipment."/></p><button type="button" className="button" disabled={held||!binding} onClick={()=>void save({action:'APPROVE'})}><Text message="Approve unloading"/></button></section>:null}
  {allowedReview?<WorkspaceTaskDialog title="Review the provider" triggerLabel="Review the provider"><form className="stack" aria-busy={busy} onSubmit={event=>{event.preventDefault();if(terms&&rating)void save({action:'REVIEW',rating,note,termsAccepted:true});}}><label><Text message="Rating"/><select value={rating||''} onChange={event=>setRating(Number(event.target.value))} required disabled={held}><option value="" disabled><Text message="Choose 1–5 stars"/></option>{[5,4,3,2,1].map(value=><option value={value} key={value}>{value} {t(value===1?'star':'stars')}</option>)}</select></label><label><Text message="Comment "/><span className="meta"><Text message="(optional)"/></span><textarea value={note} onChange={event=>setNote(event.target.value)} maxLength={1000} disabled={held}/></label><label className="checkbox-control"><input type="checkbox" checked={terms} onChange={event=>setTerms(event.target.checked)} required disabled={held}/><span><Text message="I agree to the Terms and content rules."/> <Link href="/terms" target="_blank"><Text message="Terms"/></Link></span></label><button className="button" disabled={held||!terms||!rating||!binding}><Text message="Publish review"/></button>{feedback}{recovery}</form></WorkspaceTaskDialog>:visibleReview?<WorkspaceTaskDialog title="Your review" triggerLabel="Your review"><strong>{visibleReview.rating} / 5</strong><p>{visibleReview.note||t('No written comment.')}</p></WorkspaceTaskDialog>:null}
 </>;
}
