'use client';

import {SurfaceSkeleton} from './loading-state';
import React from 'react';
import {ArrowLeft,CheckCircle2,Clock3,FileCheck2,History,Plus,RefreshCw,X} from 'lucide-react';
import {useRouter} from 'next/navigation';
import type {BusinessDocumentsView,BusinessDocumentType,BusinessDocumentHistory} from '@/lib/business-directory/contracts';
import {businessDocumentLabel,businessDocumentRequestState,businessDocumentRenewal,type BusinessDocumentRenewal,businessVerificationReview,parseBusinessDocumentHistory,parseBusinessDocuments} from '@/lib/business-directory/client-contract.js';
import {BusinessDocumentBadges} from './business-directory';
import {DatePicker} from './date-picker';
import {todayDate,formatWeekdayDate} from '@/lib/date-calendar';
import {browserRequest} from '@/lib/browser-request';
import {Localized,Text,FeedbackText,useTranslation} from './localization';
import styles from './business-directory.module.css';

// The business review queue and renewal checks turn over at midnight UTC.
const businessDocumentTimeZone='UTC';

export function BusinessDocuments({workspaceId,canManage,activation=false,verificationRequired=false}:{workspaceId:string;canManage:boolean;activation?:boolean;verificationRequired?:boolean}){
 const router=useRouter(),{t,locale}=useTranslation(),titleId=React.useId();
 const [data,setData]=React.useState(null as BusinessDocumentsView|null),[open,setOpen]=React.useState(false),[panel,setPanel]=React.useState('overview' as 'overview'|'submit'|'history'),[error,setError]=React.useState(''),[busy,setBusy]=React.useState(false),[committed,setCommitted]=React.useState(false),[notice,setNotice]=React.useState('');
 const [hasDraft,setHasDraft]=React.useState(false);
 const [renewing,setRenewing]:[BusinessDocumentRenewal|null,(value:BusinessDocumentRenewal|null)=>void]=React.useState(null);
 const renewal=hasDraft?renewing:null;
 const [choice,setChoice]=React.useState(''),[revision,setRevision]:[number,(value:number|((previous:number)=>number))=>void]=React.useState(0),[uncertain,setUncertain]=React.useState(false),[reviewed,setReviewed]=React.useState(false);
 const [historyPage,setHistoryPage]=React.useState(1),[historyRefresh,setHistoryRefresh]=React.useState(0);
 const [pageResult,setPageResult]=React.useState(null as BusinessDocumentHistory|null),[historyError,setHistoryError]=React.useState(false);
 const submitting=panel==='submit',history=panel==='history';
 const current=React.useRef('');current.current=`${workspaceId}:${canManage}`;
 const attempt=React.useRef(null as {type:string;acknowledgedId?:string}|null);
 const dialog=React.useRef(null as HTMLDialogElement|null),lock=React.useRef(false);
 const required=verificationRequired||activation;
 const verification=required&&data?businessVerificationReview(data):null;
 const allowedTypes=data?.subjects[0]?.allowedTypes||[];
 const verificationType=renewal?.type||(allowedTypes.includes(choice as BusinessDocumentType)?choice:allowedTypes[0]||'');
 const selectedReview=verification?.requirements.find(item=>item.type===verificationType);
 const ownerNameMissing=verificationType==='IDENTITY'&&!data?.managerName?.trim();
 async function refresh(signal?:AbortSignal){
  const scope=`${workspaceId}:${canManage}`;
  const query=new URLSearchParams({view:'summary'});
  if(attempt.current?.acknowledgedId)query.set('receipt',attempt.current.acknowledgedId);
  const {response,data:value}=await browserRequest<unknown>(`/api/business-workspaces/${workspaceId}/documents?${query}`,{cache:'no-store',signal},20000);
  if(signal?.aborted||current.current!==scope)return null;
  if(!response.ok){if([401,403,404,410].includes(response.status)){setData(null);setRevision(value=>value+1);setOpen(false);setPanel('overview');setHasDraft(false);setCommitted(false);setUncertain(false);attempt.current=null;router.refresh();}throw new Error('Could not load workspace details. Please try again.');}
  const next=parseBusinessDocuments(value,workspaceId,canManage);setData(next);return next;
 }
 React.useEffect(()=>{const controller=new AbortController();setData(null);setError('');void refresh(controller.signal).catch(problem=>{if(!controller.signal.aborted)setError(problem.message);});return()=>controller.abort();},[workspaceId,canManage]);
 React.useEffect(()=>{
  if(!open||!history||!canManage||committed)return;
  const controller=new AbortController();
  const {signal}=controller;
  void browserRequest<unknown>(`/api/business-workspaces/${workspaceId}/documents?view=history&page=${historyPage}`,{cache:'no-store',signal},20000).then(({response,data:value})=>{
   if(signal.aborted)return;
   if([401,403,404,410].includes(response.status)){setPageResult(null);setData(null);setOpen(false);setPanel('overview');router.refresh();return;}
   if(!response.ok)throw new Error();
   setPageResult(parseBusinessDocumentHistory(value,workspaceId,historyPage));
  }).catch(()=>{if(!signal.aborted)setHistoryError(true);});
  return()=>controller.abort();
 },[open,history,canManage,committed,workspaceId,historyPage,historyRefresh]);
 React.useEffect(()=>{const element=dialog.current;if(open&&!element?.open)element?.showModal();else if(!open&&element?.open)element.close();return()=>{if(element?.open)element.close();};},[open]);
 React.useEffect(()=>{if(activation&&verification?.approved)router.refresh();},[activation,verification?.approved,router]);
 async function reload(){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{
  const saved=await refresh();if(!saved)return;
  if(history)loadHistory(1);
  if(committed){if(!attempt.current?.acknowledgedId||!saved.requests.some(request=>request.id===attempt.current?.acknowledgedId&&request.type===attempt.current?.type)){setError('Could not confirm submission. Check your documents before sending it again.');return;}setHasDraft(false);setPanel('overview');setCommitted(false);setUncertain(false);setReviewed(false);setRevision(value=>value+1);attempt.current=null;if(activation||renewal)setOpen(false);else setNotice('Document submitted for review.');}
  else if(uncertain){
   // Another tab can submit different bytes with the same name/type/expiry.
   // The authorized history is evidence of a current request, not our upload's acknowledgement.
   const eligible=saved.subjects[0]?.allowedTypes||[];
   const currentProof=renewal&&businessDocumentRenewal(saved,renewal.type);
   if(attempt.current&&(renewal?(!currentProof||currentProof.pending||currentProof.expiresOn!==renewal.expiresOn):!eligible.includes(attempt.current.type as BusinessDocumentType))){
    setPanel((current:'overview'|'submit'|'history')=>current==='submit'?'overview':current);setHasDraft(false);setUncertain(false);setReviewed(false);setRevision(value=>value+1);attempt.current=null;
    setError('Could not confirm submission. Check your documents before sending it again.');
    if(activation)setOpen(false);
   }else setReviewed(true);
  }
 }catch(problem){setError((problem as Error).message);}finally{lock.current=false;setBusy(false);}}
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();if(lock.current||committed||uncertain||!data?.canManage||ownerNameMissing)return;lock.current=true;setBusy(true);setError('');setNotice('');
  let writeStarted=false;
  try{
   const form=new FormData(event.currentTarget),file=form.get('file');
   if(!(file instanceof File)||!file.size||file.size>4*1024*1024||!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))throw new Error('Choose a supported file smaller than 4 MB.');
   const type=renewal?.type||String(form.get('verificationType')||'');
   const name=renewal?t(businessDocumentLabel(type)):String(form.get('documentName')||'').trim(),expiresOn=String(form.get('expiresOn')||'');
   if(renewal&&expiresOn<renewal.min)throw new Error('Choose a later expiry date.');
   const body=new FormData();
   body.set('command',JSON.stringify({verificationType:type,documentName:name,expiresOn,
    ...(renewal?{renewingExpiresOn:renewal.expiresOn}:{})}));
   body.set('file',file);
   attempt.current={type};writeStarted=true;
   const {response,data:value}=await browserRequest<unknown>(`/api/business-workspaces/${workspaceId}/documents`,{method:'POST',credentials:'same-origin',body},60000);
   if(response.status===409||response.status===408)throw Error();
   if(!response.ok&&response.status<500){
    writeStarted=false;
    if([401,403,404,410].includes(response.status)){setRevision(value=>value+1);setData(null);setOpen(false);setPanel('overview');setHasDraft(false);attempt.current=null;router.refresh();}
    const row=value&&typeof value==='object'?value as {error?:{message?:string}}:null;throw new Error(row?.error?.message||'Could not confirm submission. Refresh documents before trying again.');
   }
   if(!response.ok||!value||typeof value!=='object'||(value as {ok?:unknown}).ok!==true||typeof (value as {id?:unknown}).id!=='string'||!(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i).test(String((value as {id?:unknown}).id)))throw Error();
   attempt.current={type,acknowledgedId:String((value as {id:string}).id)};setCommitted(true);const saved=await refresh();if(!saved?.requests.some(request=>request.id===attempt.current?.acknowledgedId&&request.type===type))throw Error();setCommitted(false);setPanel('overview');setHasDraft(false);if(activation||renewal)setOpen(false);else setNotice('Document submitted for review.');
   setRevision(value=>value+1);attempt.current=null;
  }catch(problem){if(writeStarted){setUncertain(true);setReviewed(false);setError('Could not confirm submission. Check your documents before sending it again.');}else setError((problem as Error).message);}finally{lock.current=false;setBusy(false);}
 }
 function close(){if(!busy&&!committed){dialog.current?.close();setOpen(false);if(history)setPanel('overview');if(!uncertain)setError('');setNotice('');}}
 const reloadLabel=activation?'Check review status':'Refresh documents';
 function beginSubmission(){
  if(!hasDraft){setChoice(allowedTypes[0]||'');setRenewing(null);setHasDraft(true);}
  setPanel('submit');setNotice('');setError('');setOpen(true);
 }
 function beginRenewal(proof:BusinessDocumentRenewal){
  if(busy||committed||uncertain||proof.pending)return;
  if(hasDraft){
   if(renewal?.type===proof.type){setPanel('submit');setOpen(true);}
   return;
  }
  setRenewing(proof);setHasDraft(true);setPanel('submit');setNotice('');setError('');setOpen(true);
 }
 const requirements=verification?<ul className={styles.requirements} aria-label={t('Required business documents')}>
  {verification.requirements.map(item=>{
   const proof=businessDocumentRenewal(data,item.type);
   return <li key={item.type}>
    {item.label==='Approved'?<CheckCircle2 aria-hidden="true"/>:item.label==='Awaiting review'?<Clock3 aria-hidden="true"/>:<FileCheck2 aria-hidden="true"/>}
    <div className={styles.requirementDetails}>
     <strong>{t(businessDocumentLabel(item.type))}</strong>
     <span className={styles.requirementState} data-reviewed={item.label==='Approved'}>{t(!canManage&&item.label==='Required'?'Not reviewed':item.label)}</span>
     {proof?<small>{t('Expires {date}.',{date:formatWeekdayDate(proof.expiresOn,locale)})}</small>:null}
     {proof?.request?<small role="status">{t(proof.pending?'Renewal awaiting review':proof.request.status==='MORE_INFO'?'More information requested':'Renewal declined')}{proof.request.note?' · '+proof.request.note:''}</small>:null}
    </div>
    {proof&&!proof.pending&&!activation?<button type="button" className="button small secondary" disabled={busy||uncertain||committed||(hasDraft&&renewal?.type!==proof.type)} onClick={()=>beginRenewal(proof)}>
     <Text message="Renew"/><span className={styles.renewLabel}> {t(businessDocumentLabel(item.type))}</span>
    </button>:null}
   </li>;
  })}
 </ul>:null;
 function loadHistory(page:number){setPageResult(null);setHistoryError(false);setHistoryPage(page);setHistoryRefresh((value:number)=>value+1);}
 function showHistory(){loadHistory(1);setPanel('history');setOpen(true);}
 function overview(){if(busy||committed)return;setPanel('overview');}
 const historyResult=pageResult?.workspaceId===workspaceId&&pageResult.page===historyPage?pageResult:null;
 return <section className={activation?`card ${styles.activationCard}`:styles.documentCard}>
  <div className={styles.heading}>
   {activation?<h2><Text message="Activate your dispatch network"/></h2>:<h3><Text message="Documents"/></h3>}
   {!activation&&canManage&&data?<button type="button" className={styles.documentLink} onClick={()=>setOpen(true)}><FileCheck2 aria-hidden="true"/><Text message="Manage documents"/></button>:null}
  </div>
  {requirements}
  {activation?<>
   <p className="meta"><Text message="Submit all three business documents for review to activate your network."/></p>
   {allowedTypes.length&&canManage?<button type="button" className="button" onClick={beginSubmission}><FileCheck2 aria-hidden="true"/><Text message="Submit document"/></button>:null}
   {data?.requests.length&&canManage?<button type="button" className="button secondary small" onClick={showHistory}><Text message="Submitted documents"/></button>:null}
  </>:data&&!required?<><BusinessDocumentBadges documents={data.documents}/>{canManage?<p className="meta"><Text message="Optional verification"/></p>:null}</>:null}
  {error&&!open?<p role="alert"><FeedbackText message={error} fallback="Could not load workspace details. Please try again."/></p>:null}
  {data||error?<button type="button" className={activation||error?'button secondary small':styles.documentLink} disabled={busy} onClick={()=>void reload()}>{!activation&&<RefreshCw aria-hidden="true"/>}<Text message={reloadLabel}/></button>:null}
  {!data&&!error?<SurfaceSkeleton compact label="Loading documents…"/>:null}
  {canManage&&data?<dialog ref={dialog} className={`task-surface ${styles.dialog}`} aria-labelledby={titleId} aria-hidden={!open} aria-busy={busy||committed} onCancel={event=>{event.preventDefault();close();}}><div className={styles.heading}><div className={styles.documentTitle}><h2 id={titleId}><Text message={submitting&&renewal?'Renew document':'Business documents'}/></h2>{data?<p className={styles.documentSubject}><strong>{data.name}</strong><span>@{data.handle}</span></p>:null}</div><Localized as="button" copy={['aria-label']} type="button" className="button secondary icon-button" aria-label="Close" disabled={busy||committed} onClick={close}><X aria-hidden="true"/></Localized></div>
   <div className={styles.body}>
   {(submitting&&!renewal)||history?<button type="button" className="button secondary small" disabled={busy||committed} onClick={overview}><ArrowLeft aria-hidden="true"/><Text message="Business documents"/></button>:null}
   {(!renewal||!submitting)&&<p className="meta"><Text message="Documents are private and reviewed by Loadgistic administrators."/></p>}{!required?<p className="meta"><Text message="Optional verification"/></p>:null}{!submitting&&!committed?<button type="button" className="button secondary small" disabled={busy} onClick={()=>void reload()}><Text message="Refresh documents"/></button>:null}{notice?<p role="status" className={styles.feedback}><Text message={notice}/></p>:null}{error?<p role="alert"><FeedbackText message={error} fallback="Could not load workspace details. Please try again."/></p>:null}
   {uncertain&&!committed?<div className={styles.actions}><button type="button" className="button secondary" disabled={busy} onClick={()=>void reload()}><Text message="Refresh documents"/></button>{reviewed&&attempt.current&&(renewal||allowedTypes.includes(attempt.current.type as BusinessDocumentType))?<button type="button" className="button secondary" disabled={busy} onClick={()=>{setUncertain(false);setReviewed(false);setPanel('submit');setError('');}}><Text message="Resume draft"/></button>:null}<button type="button" className="button secondary" disabled={busy} onClick={showHistory}><History aria-hidden="true"/><Text message="Submitted documents"/></button></div>:null}
   {committed?<button className="button secondary" disabled={busy} onClick={()=>void reload()}><Text message={busy?'Refreshing…':'Reload saved change'}/></button>:!submitting&&!history?<div className={styles.actions}>
    {(allowedTypes.length||renewal)&&!uncertain?<button type="button" className="button" onClick={beginSubmission}><Plus aria-hidden="true"/><Text message={hasDraft?'Resume draft':'Submit document'}/></button>:!allowedTypes.length?<p className="meta"><Text message="No documents to submit"/></p>:null}
    {!uncertain?<button type="button" className="button secondary" onClick={showHistory}><History aria-hidden="true"/><Text message="Submitted documents"/></button>:null}
   </div>:null}
   {hasDraft&&!committed?<form hidden={!submitting} onSubmit={event=>void submit(event)} className={styles.body}>
    {renewal?<div className={styles.renewalSummary}>
     <strong>{t(businessDocumentLabel(renewal.type))}</strong>
     <small>{t('Current approval ends on {date} unless the renewal is approved sooner.',{date:formatWeekdayDate(renewal.expiresOn,locale)})}</small>
    </div>:<label><Text message="Document type"/><select name="verificationType" value={verificationType} required disabled={busy||uncertain} onChange={event=>{setChoice(event.target.value);setRevision(value=>value+1);setError('');}}>{allowedTypes.map((type:BusinessDocumentType)=><option key={type} value={type}><Text message={businessDocumentLabel(type)}/></option>)}</select></label>}
    {verificationType==='BUSINESS_LICENSE'&&!renewal?<p className="meta"><Text message="Submit a business licence that covers the freight services you provide."/></p>:null}
    {selectedReview?.request?.note?<p className={styles.feedback}>{selectedReview.request.note}</p>:null}{ownerNameMissing?<div className={styles.feedback}><p><Text message="Add your first name in Account details before submitting your National ID."/></p><a className="button secondary small" href="/app/business/account?edit=personal#business-documents"><Text message="Edit account details"/></a></div>:null}<React.Fragment key={`${workspaceId}:${verificationType}:${revision}`}>{!renewal&&<label><Text message="Document name"/><input name="documentName" defaultValue={required?t(businessDocumentLabel(verificationType)):undefined} required maxLength={150} disabled={busy||uncertain}/></label>}<label><Text message={renewal?'New expiry date':'Expires on (optional)'}/><DatePicker name="expiresOn" required={!!renewal} min={renewal?.min||todayDate(new Date(),businessDocumentTimeZone)} timeZone={businessDocumentTimeZone} disabled={busy||uncertain}/></label><label><Text message="Choose file"/><input type="file" name="file" accept="image/jpeg,image/png,image/webp,application/pdf" required disabled={busy||uncertain||ownerNameMissing}/></label></React.Fragment><p className="meta"><Text message="JPG, PNG, WebP or PDF"/> · <Text message="Up to 4 MB"/></p><div className={styles.actions}><button type="submit" className="button" disabled={busy||uncertain||ownerNameMissing}><Text message={busy?'Saving…':'Send for review'}/></button><button type="button" className="button secondary" disabled={busy} onClick={()=>{setPanel('overview');if(renewal&&!uncertain)setOpen(false);if(!uncertain){setHasDraft(false);setRevision(value=>value+1);attempt.current=null;setError('');}}}><Text message="Cancel"/></button></div></form>:null}
   {history&&!committed?<section className={styles.history} aria-busy={!historyResult&&!historyError}>
    <h3><Text message="Submitted documents"/></h3>
    {(historyPage>1||historyResult?.hasNext||!historyResult&&pageResult?.workspaceId===workspaceId)?<Localized as="nav" copy={['aria-label']} className={styles.pager} aria-label="Submitted documents">
     <button type="button" className="button secondary small" disabled={historyPage===1} onClick={()=>{setHistoryError(false);setHistoryPage(historyPage-1);}}><Text message="Previous"/></button>
     <button type="button" className="button secondary small" disabled={!historyResult?.hasNext} onClick={()=>{setHistoryError(false);setHistoryPage(historyPage+1);}}><Text message="Next"/></button>
    </Localized>:null}
    {historyError?<div role="alert"><p><Text message="Could not load workspace details. Please try again."/></p><button type="button" className="button secondary small" onClick={()=>loadHistory(historyPage)}><Text message="Try again"/></button></div>:!historyResult?<SurfaceSkeleton compact label="Loading documents…"/>:historyResult.requests.length?historyResult.requests.map((request:BusinessDocumentHistory['requests'][number])=><article key={request.id} className={styles.request}><h4>{request.name}</h4><p><Text message={businessDocumentLabel(request.type)}/> · <Text message={businessDocumentRequestState(request)}/></p>{request.note?<p>{request.note}</p>:null}{request.hasFile?<a className="button secondary small" href={`/api/files/verification/${request.id}`} target="_blank" rel="noreferrer"><Text message="Open private document"/></a>:null}</article>):<p className="meta"><Text message="No submitted documents"/></p>}
   </section>:null}
   </div></dialog>:null}
 </section>;
}
