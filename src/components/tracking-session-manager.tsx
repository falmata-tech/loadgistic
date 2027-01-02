'use client';
import {DisplayDate} from '@/components/display-date';
import {PartialLoadWarning} from './partial-load-warning';
import {TrackingRequests} from './connect-tracking';
import {trackingStatusLabels} from './tracking-progress-panel';
import React from 'react';
import {trackingSessionViewSchema,trackingSessionIssueSchema,trackingSessionListSchema,trackingSessionCreate,type TrackingSessionView,type TrackingSessionIssue} from '@/lib/tracking-sessions/contracts';
import {customerLinkChecklist,customerLinkGuide} from '@/lib/tracking-sessions/customer-links';
import {trackingLinkToken} from '@/lib/tracking-sessions/client';
import {browserRequest} from '@/lib/browser-request';
import {DatePicker} from './date-picker';
import {capacityTripSummary} from '@/lib/capacity-trip-summary.js';
import {TrackingStopEditor,TrackingStopField,type StopDraft} from './tracking-stop-field';
import {DeliveryRuns} from './delivery-runs';
import {PrivateTrackingStops} from './private-tracking-stops';
import stopStyles from './tracking-stops.module.css';
import {Text,useTranslation} from './localization';
import {TrackingProofLink} from './tracking-proof-link';
import {TrackingLocationMap} from './tracking-location-map';
import {TrackingSharing} from './tracking-sharing';
import {SurfaceSkeleton} from './loading-state';
import {TrackingAgreementFields} from './tracking-agreement-fields';
import {hasReportingDetails} from '@/lib/tracking-sessions/continuity-view';
import {TrackingAgreementDetails,type TrackingAgreementCommand} from './tracking-agreement-details';
import {TrackingContinuityStatus} from './tracking-continuity-status';
import {normalizeHandlingNote,reportingWindowFromInput} from '@/lib/tracking-sessions/agreement-draft';
import {DispatchVehicleWork} from './dispatch-vehicle-work';
import {DeliveryFollowUp,HandoverStatus,ShipmentLink} from './delivery-follow-up';
import {missingLockedPickupPin,vehicleUseLabel,type DeliveryDraft} from '@/lib/tracking-sessions/next-delivery';
import {dispatchOperationLabels} from '@/lib/business-workspaces/dispatch-groups';
import {canManageTrackingRequest,canKeepIssuedTrackingLink,trackingRefreshDelay,trackingSessionIsActive,trackingSessionRefreshDelay} from '@/lib/tracking-refresh-policy.js';
import {driverShipmentReference,newestTrackingSession,trackingManagerStatusMessage,type TrackingRequestStatus} from '@/lib/tracking-sessions/status';
import {supportForTrackingHref} from '@/lib/support/tracking-context';
import type {TrackingTripDraft} from '@/lib/tracking-sessions/network-origin.js';
import {ArrowLeft,ArrowRight,FileText,Link2,ListChecks,MessageSquare,RefreshCw,Search,Star} from 'lucide-react';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import {RecordTaskDialog} from './record-task-dialog';
import {CustomerTrackingAccess} from './customer-tracking-access';
import {TrackingActivity} from './tracking-activity';
import styles from './tracking-record.module.css';
type Business={id:string;name:string;handle:string};

type Reply={ok?:boolean;data?:unknown;error?:{code?:string}};
export function TrackingSessionManager({sessionId,workspaceId,businesses=[],initialVehicleSearch='',initialVehicleId,onSessionRead,openShipment,sharingOnly=false,providerOnly=false,directCustomer=false,active=true,onTaskBusyChange}:{initialVehicleSearch?:string;initialVehicleId?:string;sessionId:string;workspaceId?:string;businesses?:Business[];openShipment?:(id:string)=>void;onSessionRead?:(session:TrackingSessionView)=>void;sharingOnly?:boolean;providerOnly?:boolean;directCustomer?:boolean;active?:boolean;onTaskBusyChange?:(busy:boolean)=>void}){
 const [requestStatus,setRequestStatus]:[TrackingRequestStatus|null,(value:TrackingRequestStatus|null)=>void]=React.useState(null);
 const [task,setTask]=React.useState(null as 'progress'|'links'|'review'|null);
 const expirySelectId=React.useId(),ratingSelectId=React.useId();
 const {t}=useTranslation(),lock=React.useRef(false);
 const [saved,setSaved]:[TrackingSessionView|null,(value:TrackingSessionView|null)=>void]=React.useState(null);
 const [issued,setIssued]:[TrackingSessionIssue|null,(value:TrackingSessionIssue|null|((current:TrackingSessionIssue|null)=>TrackingSessionIssue|null))=>void]=React.useState(null);
 const [days,setDays]=React.useState(7),[allowLocation,setAllowLocation]=React.useState(false),[busy,setBusy]=React.useState(false),[refreshing,setRefreshing]=React.useState(false),[uncertain,setUncertain]=React.useState(false),[error,setError]=React.useState(''),[copied,setCopied]=React.useState(''),[loadedScope,setLoadedScope]=React.useState('');
 const [rating,setRating]=React.useState(5),[reviewNote,setReviewNote]=React.useState(''),[reviewTerms,setReviewTerms]=React.useState(false);
 const scopeKey=`${sessionId}:${workspaceId||''}:${directCustomer}`,scopeRef=React.useRef(scopeKey),loadSequence=React.useRef(0);scopeRef.current=scopeKey;
 const data:TrackingSessionView|null=loadedScope===scopeKey&&saved?.id===sessionId?saved:null,path=`/api/tracking/sessions/${encodeURIComponent(sessionId)}`;
 const load=React.useCallback(async(signal?:AbortSignal,quiet=false)=>{
  const version=++loadSequence.current;if(!quiet)setRefreshing(true);
  const current=()=>!signal?.aborted&&version===loadSequence.current&&scopeRef.current===scopeKey;
  try{
   const {response,data:body}=await browserRequest<Reply>(path+`?view=manager&terms=2&dispatch=1&proofCapture=1&activity=1${directCustomer?'&directLinks=1':'&teamLinks=1'}${workspaceId?`&workspaceId=${encodeURIComponent(workspaceId)}`:''}`,{headers:{accept:'application/json'},cache:'no-store',signal});
   if(!response.ok||body.ok!==true){
    if(current()&&[401,403,404,410].includes(response.status)){
     setIssued(null);setSaved(null);setLoadedScope('');setUncertain(true);
     setError('Could not load Tracking. Please refresh and try again.');
    }
    throw Error();
   }
   const result=trackingSessionViewSchema.parse(body.data);
   if(result.id!==sessionId||workspaceId&&result.workspaceId!==workspaceId)throw Error();
   if(!current())return false;
   setLoadedScope(scopeKey);setSaved(result);onSessionRead?.(result);
   setIssued(current=>current&&canKeepIssuedTrackingLink(result,current)?current:null);
   if(!quiet){setError('');setUncertain(false);}
   return true;
  }catch{if(current()&&!quiet){setUncertain(true);setError('Could not load Tracking. Please refresh and try again.');}return false;}
  finally{if(current())setRefreshing(false);}
 },[path,workspaceId,sessionId,scopeKey,onSessionRead,directCustomer]);
 React.useEffect(()=>{const abort=new AbortController();setSaved(null);setIssued(null);setTask(null);setRequestStatus(null);setReviewNote('');setReviewTerms(false);setRating(5);setDays(7);setAllowLocation(false);setCopied('');setBusy(false);setUncertain(false);lock.current=false;void load(abort.signal);return()=>{abort.abort();loadSequence.current++;};},[load]);
 const activeBefore=React.useRef(active);
 React.useEffect(()=>{onTaskBusyChange?.(busy||refreshing);},[busy,refreshing,onTaskBusyChange]);
 React.useEffect(()=>{const previous=activeBefore.current;activeBefore.current=active;if(active&&!previous)void load();},[active,load]);
 const hasData=Boolean(data),poll=trackingSessionIsActive(data)||Boolean(issued);
 const refreshingRef=React.useRef(refreshing);refreshingRef.current=refreshing;
 React.useEffect(()=>{
  if(!hasData||!active)return;const abort=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined,reading=false,failures=0;
  const schedule=()=>{if(timer)clearTimeout(timer);timer=undefined;if(poll&&!abort.signal.aborted&&document.visibilityState==='visible')timer=setTimeout(()=>void refresh(),trackingSessionRefreshDelay(failures));};
  const refresh=async()=>{if(abort.signal.aborted||document.visibilityState!=='visible')return;if(reading||lock.current||refreshingRef.current){schedule();return;}reading=true;const success=await load(abort.signal,true);reading=false;failures=success?0:Math.min(2,failures+1);schedule();};
  const visible=()=>{if(timer)clearTimeout(timer);if(document.visibilityState==='visible')void refresh();};
  schedule();document.addEventListener('visibilitychange',visible);window.addEventListener('focus',visible);
  return()=>{abort.abort();if(timer)clearTimeout(timer);document.removeEventListener('visibilitychange',visible);window.removeEventListener('focus',visible);};
 },[load,hasData,poll,active]);
 // A team may request location before the transporter accepts a shipment.
 // A status-only agreement never offers or submits that request.
 const offerLocation=data?.tracking?.trackingMode==='LOCATION_AND_STATUS'||(!directCustomer&&data?.state==='PENDING_PROVIDER'&&!data.tracking);
 const locationLabel=directCustomer?customerLinkGuide.location:'Include approximate location if the transporter shares it.';
 async function change(action:'ISSUE'|'REVOKE'|'APPROVE'|'REVIEW',linkId?:string){
  if(!active||refreshing||lock.current||uncertain||!data||action==='REVIEW'&&(!reviewTerms||!Number.isInteger(rating)||rating<1||rating>5))return;const operationScope=scopeKey;lock.current=true;setBusy(true);setError('');if(action==='REVOKE'&&issued?.link.id===linkId)setIssued(null);
  try{
   const suffix=action==='APPROVE'?'/approve':action==='REVIEW'?'/review':`/links${action==='REVOKE'?`?linkId=${encodeURIComponent(linkId||'')}`:''}`;
   const bodyInput=action==='REVIEW'?{rating,note:reviewNote.trim(),termsAccepted:true}:{...workspaceId?{workspaceId}:{},...action==='ISSUE'?{expiresInDays:days,allowLocation:offerLocation&&allowLocation}:{}};
   const {response,data:body}=await browserRequest<Reply>(path+suffix,{method:action==='REVOKE'?'DELETE':'POST',headers:{'Content-Type':'application/json',accept:'application/json'},body:JSON.stringify(bodyInput)});
   if(action==='ISSUE'&&response.status===403&&body?.error?.code==='TRACKING_TEAM_VERIFICATION_REQUIRED'){
    if(scopeRef.current===operationScope){
     setIssued(null);setCopied('');
     await load();
    }
    return;
   }
   if(!response.ok||body.ok!==true){if(scopeRef.current===operationScope&&[401,403,404,410].includes(response.status)){setSaved(null);setIssued(null);setLoadedScope('');}throw Error();}
   if(scopeRef.current!==operationScope)return;
   if(action==='ISSUE'){const value=trackingSessionIssueSchema.parse(body.data);if(!trackingLinkToken(value.link.url,process.env.NODE_ENV==='development'||process.env.NODE_ENV==='test'))throw Error();setIssued(value);}
   if(action==='APPROVE'){const result=trackingSessionViewSchema.parse(body.data);if(result.id!==sessionId||workspaceId&&result.workspaceId!==workspaceId)throw Error();setSaved(result);onSessionRead?.(result);}
   await load();
  }catch{if(scopeRef.current===operationScope){setUncertain(true);setError('The result could not be confirmed. Refresh to check saved links before making another change.');}}
  finally{if(scopeRef.current===operationScope){lock.current=false;setBusy(false);}}
 }
 async function changeAgreement(command:TrackingAgreementCommand){
  if(!active||refreshing||lock.current||uncertain||command.sessionId!==sessionId)return false;
  lock.current=true;
  setBusy(true);
  setError('');
  try{
   const {response,data:reply}=await browserRequest<Reply>('/api/tracking/requests',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command),
   });
   if(scopeRef.current!==scopeKey)return false;
   if(!response.ok||reply.ok!==true){
    if(reply.error?.code==='TRACKING_PHONE_REQUIRED'||reply.error?.code==='TRACKING_TERMS_UNAVAILABLE'){
     setUncertain(true);
     setError(reply.error.code==='TRACKING_PHONE_REQUIRED'?'Phone reporting requires a recent update from the assigned driver’s phone.':'Reporting agreements are temporarily unavailable.');
     return false;
    }
    throw new Error('TRACKING_AGREEMENT_NOT_SAVED');
   }
   return await load();
  }catch{
   if(scopeRef.current===scopeKey){setUncertain(true);setError('Refresh Tracking to confirm the reporting terms before trying again.');}
   return false;
  }finally{
   if(scopeRef.current===scopeKey){lock.current=false;setBusy(false);}
  }
 }
 async function copy(value:string,recordShare=true){
  try{await navigator.clipboard.writeText(value);setCopied('Copied');}
  catch{setCopied('Copy is unavailable. Select the link or code to copy it.');return;}
  if(!issued||!recordShare)return;
  try{const {response,data:reply}=await browserRequest<Reply>('/api/tracking/activity',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'SHARE',sessionId,linkId:issued.link.id,openId:crypto.randomUUID()})});if(!response.ok||reply.ok!==true)throw Error();}
  catch{setCopied('Copied. Sharing activity could not be recorded.');}
 }
 const [accessEnded,setAccessEnded]=React.useState('');
 function ended(){
  if(scopeRef.current!==scopeKey)return;
  setIssued(null);setCopied('');setAccessEnded(scopeKey);setTask(null);
  void load();
 }
 const needsTeamReview=!directCustomer&&accessEnded!==scopeKey&&data?.capabilities.teamLinkVerificationRequired;
 const canManageLinks=Boolean(!providerOnly&&data&&(needsTeamReview||data.capabilities.canIssueLink||data.capabilities.canRevokeLink||issued
  ||data.workspaceId===null&&data.shipmentId&&data.capabilities.canManageTeam&&businesses.length));
 const reviewTitle=data?.tracking?.review?'Your review':'Review transporter';
 const unloadingProof=data?.tracking?.events.slice().reverse().find(event=>event.status==='UNLOADING'&&event.hasProof);
 const refresh=<button type="button" className="button secondary small" disabled={busy||refreshing} onClick={()=>void load()}><Text message="Refresh Tracking"/></button>;
 const needed=directCustomer?data?.capabilities.directLinkRequirements:undefined;
 const linkDetails=data?directCustomer&&!needed?<p role="status"><Text message={customerLinkGuide.unavailable}/></p>:<div className="stack">
   {needsTeamReview?<section className={styles.linkPanel}>
    <p role="status"><Text message={data.workspaceId?customerLinkGuide.team:customerLinkGuide.partner}/></p>
    {workspaceId&&data.workspaceId===workspaceId?
     <a className="button secondary small" href="/app/business/account#business-documents"><Text message="Business documents"/></a>:null}
   </section>:null}
   {needed?.length?<section className={styles.linkPanel}>
    <h3><Text message={customerLinkGuide.missing}/></h3>
    <ul>{needed.map(key=><li key={key}><Text message={customerLinkChecklist[key]}/></li>)}</ul>
    <a className="button secondary small" href="/app/verification"><Text message="Your documents"/></a>
   </section>:null}
   {issued&&data.capabilities.canIssueLink?<section className={styles.linkPanel}><h4><Text message="Save this link and code"/></h4><p><Text message="They are shown once. Share both privately with the intended person."/></p><label><Text message="Tracking link"/><input readOnly value={issued.link.url}/></label><button type="button" className="button secondary" onClick={()=>void copy(issued.link.url)}><Text message="Copy link"/></button><label><Text message="Tracking code"/><input readOnly value={issued.link.code}/></label><button type="button" className="button secondary" onClick={()=>void copy(issued.link.code,false)}><Text message="Copy code"/></button><p><Text message="Expires"/>: <DisplayDate value={issued.link.expiresAt} time/></p>{copied?<p role="status">{t(copied)}</p>:null}</section>:null}
   {data.capabilities.canIssueLink&&accessEnded!==scopeKey?<form method="post" action={`${path}/links`} className="stack" onSubmit={event=>{event.preventDefault();void change('ISSUE');}}><label htmlFor={expirySelectId}><Text message="Link expiry"/></label><select id={expirySelectId} value={days} disabled={busy||uncertain} onChange={event=>setDays(Number(event.target.value))}>{[1,7,14,30].map(day=><option key={day} value={day}>{day} {t(day===1?'day':'days')}</option>)}</select>{offerLocation&&<label className="checkbox-control"><input type="checkbox" checked={allowLocation} disabled={busy||uncertain} onChange={event=>setAllowLocation(event.target.checked)}/><span><Text message={locationLabel}/></span></label>}<button className="button" disabled={busy||uncertain}><Text message="Create customer link"/></button></form>:null}
   {(!needed?.length&&!needsTeamReview)||data.links.length?<section className="stack">
    <h3><Text message="Shared links"/></h3>
    {!data.links.length?<p className="meta"><Text message="No links created yet."/></p>:data.links.map(link=>{
     const expired=Date.parse(link.expiresAt)<=Date.now();
     return <div key={link.id}>
      <p><Text message={link.revokedAt?'Revoked':expired?'Expired':'Expires'}/>: <DisplayDate value={link.revokedAt||link.expiresAt} time/></p>
      {data.capabilities.canRevokeLink&&!link.revokedAt&&!expired?
       <button type="button" className="button secondary" disabled={busy||uncertain} onClick={()=>void change('REVOKE',link.id)}><Text message="Revoke link"/></button>:null}
     </div>;
    })}
   </section>:null}
   {active&&data.capabilities.canRevokeLink&&data.links.some(link=>!link.revokedAt&&Date.parse(link.expiresAt)>Date.now())&&accessEnded!==scopeKey?
    <CustomerTrackingAccess key={scopeKey} sessionId={data.id} disabled={refreshing||busy||uncertain}
     onPending={pending=>{
      if(scopeRef.current!==scopeKey)return;
      lock.current=pending;
      setBusy(pending);
      if(pending){setIssued(null);setCopied('');}
     }} onEnded={ended}/>:null}
   {data.workspaceId===null&&data.shipmentId&&data.capabilities.canManageTeam===true&&businesses.length?<TrackingSharing shipmentId={data.shipmentId} businesses={businesses} endpoint={`${path}/sharing`}/>:null}
 </div>:null;
 const driverReference=data?driverShipmentReference(data):null;
 const reviewDetails=data?(data.tracking?.review?<section className="stack"><p>{data.tracking.review.rating} / 5</p>{data.tracking.review.note?<p>{data.tracking.review.note}</p>:null}</section>:data.capabilities.canReview?<form method="post" action={`${path}/review`} className="stack" onSubmit={event=>{event.preventDefault();void change('REVIEW');}}><label htmlFor={ratingSelectId}><Text message="Rating"/></label><select id={ratingSelectId} value={rating} disabled={busy||uncertain} onChange={event=>setRating(Number(event.target.value))}>{[5,4,3,2,1].map(value=><option key={value} value={value}>{value}</option>)}</select><label><Text message="Comment (optional)"/><textarea maxLength={1000} value={reviewNote} disabled={busy||uncertain} onChange={event=>setReviewNote(event.target.value)}/></label><label className="checkbox-control"><input type="checkbox" required checked={reviewTerms} disabled={busy||uncertain} onChange={event=>setReviewTerms(event.target.checked)}/><span><Text message="I agree to the Terms and content rules."/></span></label><button className="button" disabled={busy||uncertain||!reviewTerms}><Text message="Publish review"/></button></form>:null):null;
 const progressDetails=data?(data.tracking?<ol className={styles.timeline}>{data.tracking.events.map(event=><li key={event.id}><div>
    <strong><Text message={trackingStatusLabels[event.status]||'Tracking update'}/></strong>
    <p><DisplayDate value={event.createdAt} time/></p>{event.note?<p>{event.note}</p>:null}
    {data.capabilities.canReadProof&&event.hasProof?<TrackingProofLink shipmentId={data.shipmentId||data.id} eventId={event.id} endpoint={`${path}/proof/${event.id}`} captureVerification={event.proofCaptureVerification}/>:null}
   </div></li>)}</ol>:null):null;
 const visibleTask=task==='links'&&canManageLinks||task==='progress'&&data?.tracking||task==='review'&&(data?.tracking?.review||data?.capabilities.canReview);
 return <section className={`${styles.taskView} ${!sharingOnly?styles.ownerRecord:''}`} data-testid={!sharingOnly?'tracking-session-record':undefined} aria-busy={busy||refreshing}>
  {!sharingOnly&&!data?<h1 className={styles.emptyTitle}><Text message="Tracking"/></h1>:null}
  {sharingOnly||!data?<div className={styles.actions}>{refresh}</div>:null}
  {error?<p role="alert" className="alert error">{t(error)}</p>:null}
  {accessEnded===scopeKey?<p role="status"><Text message="Customer access ended"/></p>:null}
  {!data&&!error?<SurfaceSkeleton kind={sharingOnly?'records':'map'} label="Loading Tracking"/>:null}
  {data?sharingOnly?<>
   {!providerOnly?linkDetails:null}
   {!directCustomer&&<TrackingAgreementDetails key={`agreement:${data.id}`} standalone={providerOnly} session={data} disabled={busy||uncertain} onChange={changeAgreement}/>}
   {providerOnly&&!hasReportingDetails(data)?<p className="meta"><Text message="No reporting agreement yet."/></p>:null}
  </>:<>
   <header className={styles.sessionHeader}>
    <div className={styles.sessionTitle}>
     <h1>{data.reference}</h1>
     {data.brokerReference?<p className="meta"><Text message="Your shipment reference"/> · {data.brokerReference}</p>:null}
     <p className={styles.cargoPreview} title={data.cargoSummary}>{data.cargoSummary}</p>
    </div>
    <div className={styles.sessionStatus}>
     <span className="status" role="status"><Text message={trackingManagerStatusMessage(data,canManageTrackingRequest(data)?requestStatus:null)}/></span>
     <button type="button" className="button secondary icon-button" aria-label={t('Refresh Tracking')} title={t('Refresh Tracking')} disabled={busy||refreshing} onClick={()=>void load()}><RefreshCw size={17} aria-hidden="true"/></button>
    </div>
   </header>
   <div className={`${styles.recordActions} ${styles.ownerActions}`}>
    <RecordTaskDialog title="Shipment details" reference={data.reference} icon={<FileText size={17} aria-hidden="true"/>}>
     <div className={styles.ownerDetails} aria-busy={busy||refreshing}>
      <dl className={styles.facts}>
       <div><dt><Text message="Cargo"/></dt><dd>{data.cargoSummary}</dd></div>
       {data.vehicleUse&&<div><dt><Text message="Vehicle use"/></dt><dd>{t(vehicleUseLabel(data.vehicleUse))}</dd></div>}
       {!data.vehicleUse&&data.dispatchOperation&&<div><dt><Text message="Shipment type"/></dt><dd>{t(dispatchOperationLabels[data.dispatchOperation])}</dd></div>}
       {data.brokerReference?<div><dt><Text message="Your shipment reference"/></dt><dd>{data.brokerReference}</dd></div>:null}
       {driverReference&&<div><dt><Text message="Driver’s shipment reference"/></dt><dd>{driverReference}</dd></div>}
       {data.pickupDate?<div><dt><Text message="Pickup"/></dt><dd><DisplayDate value={data.pickupDate}/></dd></div>:null}
       {data.deliveryDate?<div><dt><Text message="Delivery"/></dt><dd><DisplayDate value={data.deliveryDate}/></dd></div>:null}
      </dl>
      {data.tracking?<p className="meta"><Text message={data.tracking.trackingMode==='LOCATION_AND_STATUS'?'Location and status updates':'Status updates'}/></p>:null}
      {data.workspaceId&&(!workspaceId||workspaceId===data.workspaceId)&&<PrivateTrackingStops sessionId={data.id} workspaceId={data.workspaceId} placeRefs={data.route.map(stop=>stop.placeRef)}/>}
      <PartialLoadWarning value={data.partialLoadOwners}/>
      <div className={styles.actions}>
       {hasReportingDetails(data)?<RecordTaskDialog title="Tracking agreement" reference={data.reference} returnLabel="Shipment details">
        <div aria-busy={busy||refreshing}><TrackingAgreementDetails key={`agreement:${data.id}`} standalone session={data} disabled={busy||uncertain} onChange={changeAgreement}/>{error?<p role="alert" className="alert error">{t(error)}</p>:null}{uncertain?refresh:null}</div>
       </RecordTaskDialog>:null}
       <TrackingActivity sessionId={data.id}/>
       <a className="button secondary small" aria-label={t('Ask Support about this shipment')} href={supportForTrackingHref({sessionId:data.id})}><MessageSquare size={16} aria-hidden="true"/><Text message="Support"/></a>
      </div>
     </div>
    </RecordTaskDialog>
    {data.workspaceId&&data.workspaceId===workspaceId&&data.onwardSessionId&&<ShipmentLink className="button secondary small" id={data.onwardSessionId} openShipment={openShipment}><ArrowRight size={17} aria-hidden="true"/><Text message="Next shipment"/></ShipmentLink>}
    {data.workspaceId&&data.workspaceId===workspaceId&&data.relatedSessionId&&<ShipmentLink className="button secondary small" id={data.relatedSessionId} openShipment={openShipment}><ArrowLeft size={17} aria-hidden="true"/><Text message="Original shipment"/></ShipmentLink>}
    {data.workspaceId&&data.workspaceId===workspaceId&&(data.canAddDelivery||data.canAddHandover)&&
     <DeliveryFollowUp openShipment={openShipment} key={scopeKey} session={data} disabled={busy||uncertain}
      form={({draft,close,onBusy,created})=>
       <CreateTrackingSession workspaceId={data.workspaceId!} canManageTeam={!!data.capabilities.canManageTeam}
        followUp={draft} onBusy={onBusy} onCreated={created} onCancel={close}/>}/>}
    {data.tracking?<button type="button" className="button secondary small" aria-haspopup="dialog" onClick={()=>setTask('progress')}><ListChecks size={17} aria-hidden="true"/><Text message="Shipment progress"/></button>:null}
    {canManageLinks?<button type="button" className="button secondary small" aria-haspopup="dialog" onClick={()=>setTask('links')}><Link2 size={17} aria-hidden="true"/><Text message="Customer links"/></button>:null}
    {data.tracking?.review||data.capabilities.canReview?<button type="button" className="button secondary small" aria-haspopup="dialog" onClick={()=>setTask('review')}><Star size={16} aria-hidden="true"/><Text message={reviewTitle}/></button>:null}
   </div>
   {refreshing?<p role="status" className="sr-only"><Text message="Refreshing…"/></p>:null}
   {data.continuityTerms?.accepted?<div className={styles.ownerContinuity}><TrackingContinuityStatus key={`continuity:${data.id}`} session={data} compact/></div>:null}
   {data.capabilities.canApprove?<section className={styles.approvalPrompt} aria-label={t('Approve unloading')}><p><Text message="Check the unloading proof before approving. Your approval completes the shipment."/></p><div className={styles.actions}>{data.capabilities.canReadProof&&unloadingProof?<TrackingProofLink shipmentId={data.shipmentId||data.id} eventId={unloadingProof.id} endpoint={`${path}/proof/${unloadingProof.id}`} captureVerification={unloadingProof.proofCaptureVerification}/>:null}<button className="button" disabled={busy||uncertain} onClick={()=>void change('APPROVE')}><Text message="Approve unloading"/></button></div></section>:null}
   {data.handoverState&&data.workspaceId===workspaceId&&<HandoverStatus openShipment={openShipment} key={scopeKey+':'+data.handoverState} session={data} refresh={()=>load()} disabled={busy||uncertain}/>}
   {canManageTrackingRequest(data)&&(!data.handoverState||data.handoverState==='RECEIVED')?<TrackingRequests key={`request:${data.id}`} sessionId={data.id} initialQuery={data.assignedVehicleNumber||initialVehicleSearch} initialVehicleId={data.assignedVehicleId||initialVehicleId} onRequestStatusChange={setRequestStatus}/>:null}
   <div className={styles.sessionMap}><TrackingLocationMap compact showProgress={false} shipment={{route:data.route,location:data.tracking?.location||null,truck:null,status:data.tracking?.status||'CREATED',trackingMode:data.tracking?.trackingMode||'STATUS_ONLY',recordedStatuses:data.tracking?.events.map(event=>event.status)||[]}}/></div>
   {visibleTask?<TrackingDetailDialog title={task==='links'?'Customer links':task==='progress'?'Shipment progress':reviewTitle} closeLabel="Close" onClose={()=>setTask(null)} className={styles.taskDialog} closeOnBackground={false} busy={busy||refreshing}>
    {error?<p role="alert" className="alert error">{t(error)}</p>:null}
    {task==='links'?linkDetails:task==='progress'?progressDetails:reviewDetails}
    {uncertain&&task!=='progress'?refresh:null}
   </TrackingDetailDialog>:null}
  </>:null}
 </section>;
}
const stopFields=[
 {name:'pickup',label:'Pickup city',defaultType:'PICKUP'},
 {name:'passing',label:'Passing through city',defaultType:'CONSOLIDATION'},
 {name:'delivery',label:'Delivery city',defaultType:'DELIVERY'}
] as const;
const stopFailures:Record<string,string>={
 TRACKING_STOP_WINDOW_ORDER:'Choose a later time for the next stop.',
 TRACKING_SAVED_STOP_LIMIT:'The list is full. Turn off “Save this stop” to continue.',
 TRACKING_SAVED_STOP_NOT_FOUND:'This saved stop is no longer available.',
 TRACKING_REQUEST_CONFLICT:'Check saved Tracking before starting again.',
 ROUTE_LOCATIONS_MUST_DIFFER:'Choose different stops.',
 TRACKING_SESSION_FORBIDDEN:'This action is not available for this account and shipment.',
 TRACKING_TERMS_UNAVAILABLE:'Reporting agreements are temporarily unavailable.',
 TRACKING_USE_CONFLICT:'This vehicle is unavailable for these dates. Review the trip or choose another vehicle.',
 TRACKING_RELATED_CHANGED:'Check the original vehicle, pickup and dates before adding another delivery.',
 TRACKING_HANDOVER_CHANGED:'Check the previous leg and handover before continuing.',
 TRACKING_HANDOVER_REQUIRED:'Record receipt of the previous leg before assigning this shipment.',
 INVALID_TRACKING_SESSION:'Check the shipment details and try again.'
};
export function CreateTrackingSession({workspaceId,canManageTeam=true,trip,onCreated,onCancel,followUp,onBusy}:{workspaceId:string;followUp?:DeliveryDraft;onBusy?:(busy:boolean)=>void;canManageTeam?:boolean;trip?:TrackingTripDraft;onCreated?:(session:TrackingSessionView)=>void;onCancel?:()=>void}){
 const {t,locale}=useTranslation(),lock=React.useRef(false);
 const [busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
 const [retry,setRetry]=React.useState('');
 const [conflict,setConflict]=React.useState(false);
 const routeTime=trip?.timetable&&capacityTripSummary({...trip.timetable,points:[],space:null,locale,t});
 const [use,setUse]=React.useState(followUp?.vehicleUse||'');
 const samePickup=!!followUp?.relatedSessionId;
 React.useEffect(()=>{onBusy?.(busy);},[busy,onBusy]);
 type StopEdit={index:number;startWithPin?:boolean;startSaved?:boolean}|null;
 const [editing,setEditing]:[StopEdit,(editor:StopEdit)=>void]=React.useState(null);
 const [stops,setStops]:[StopDraft[],(update:(current:StopDraft[])=>StopDraft[])=>void]=React.useState(()=>stopFields.map(({name})=>name==="pickup"&&followUp?followUp.pickup:({
  input:{placeRef:trip?.[name]?.placeRef||''},placeLabel:trip?.[name]?.label||''
 })));
 function change(index:number,value:StopDraft){
  setStops(current=>current.map((row,i)=>i===index?value:row));
  setError('');
 }
 function dateChanged(){
  if(['Choose a pickup date for exclusive use.','Choose a pickup date for the pickup window.','Choose a later time for the next stop.','Delivery cannot be before pickup.'].includes(error))setError('');
 }
 function removed(id:string){
  // Removing a favorite leaves this unsent shipment's chosen pin in place.
  setStops(current=>current.map(row=>{
   if(row.saved?.id!==id)return row;
   const {label,latitude,longitude}=row.saved;
   const {savedStopId,...details}=row.input;
   return {placeLabel:row.placeLabel,input:{...details,pin:{label,latitude,longitude}}};
  }));
 }
 async function submit(body:string){
  if(lock.current||conflict)return;
  lock.current=true;setBusy(true);setError('');
  try{
   const {response,data}=await browserRequest<Reply>('/api/tracking/sessions',{method:'POST',headers:{'Content-Type':'application/json',accept:'application/json'},body});
   if(!response.ok||data.ok!==true){
    const code=data?.error?.code;
    if(code&&Object.hasOwn(stopFailures,code)&&response.status>=400&&response.status<500){
     setError(stopFailures[code]);setRetry('');setConflict(code==='TRACKING_REQUEST_CONFLICT');return;
    }
    if(response.status===429){setError('Please wait before trying again.');setRetry(body);return;}
    if(response.status===401){setError('Sign in to continue.');setRetry(body);return;}
    throw Error();
   }
   const created=trackingSessionViewSchema.parse(data.data);
   if(created.workspaceId!==workspaceId||created.state==='CANCELLED')throw Error();
   setRetry('');onCreated?.(created);
  }catch{
   // Only replay this exact serialized request, with its original idempotency key.
   setRetry(body);setError('We could not confirm the result. Retry or check saved Tracking sessions.');
  }finally{lock.current=false;setBusy(false);}
 }
 async function create(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(lock.current||retry||conflict||editing!==null)return;
  const fields=new FormData(event.currentTarget);
  if(!stops[1].input.placeRef&&stops[1].placeLabel.trim()){
   setError('Choose the stop from the search results or clear it.');return;
  }
  const route=stops.filter((row,i)=>i!==1||row.input.placeRef).map(row=>row.input);
  const windowValue=fields.get('reportingWindowMinutes');
  const vehicleUse=samePickup?'EXCLUSIVE':fields.get('vehicleUse');
  if(vehicleUse==='EXCLUSIVE'&&!fields.get('pickup')&&!samePickup){setError('Choose a pickup date for exclusive use.');return;}
  const reportingWindowMinutes=typeof windowValue==='string'?reportingWindowFromInput(windowValue):null;
  if(windowValue!==null&&reportingWindowMinutes===null){
   setError('Enter at least 30 whole minutes for the GPS reporting window.');return;
  }
  const parsed=trackingSessionCreate.safeParse({
   workspaceId,clientRequestId:crypto.randomUUID(),route,brokerReference:String(fields.get('brokerReference')||''),
   ...(vehicleUse?{vehicleUse}:{}),
   ...(samePickup?{relatedSessionId:followUp.relatedSessionId}:{}),
   ...(followUp?.handoverFromId?{handoverFromId:followUp.handoverFromId}:{}),
   cargoDescription:fields.get('cargo'),pickupDate:samePickup?followUp.pickupDate:fields.get('pickup')||'',deliveryDate:fields.get('delivery')||'',
   ...(reportingWindowMinutes!==null?{continuityTerms:{reportingWindowMinutes,handlingNote:normalizeHandlingNote(String(fields.get('handlingNote')||''))}}:{})
  });
  if(!parsed.success){
   const problem=parsed.error.issues.find(issue=>['Choose different stops.','Choose a pickup date for the pickup window.','Choose a later time for the next stop.','Delivery cannot be before pickup.'].includes(issue.message));
   if(problem?.message==='Choose different stops.'&&route.some((row,i)=>{
    const prev=route[i-1];
    return prev&&prev.placeRef===row.placeRef&&(!(row.pin||row.savedStopId)||!(prev.pin||prev.savedStopId));
   })){
    setError(missingLockedPickupPin(followUp,route)
     ?'This pickup was saved without a pin and cannot be changed. Stops in the same city need two pins.'
     :'For stops in the same city, drop a different pin at each stop.');return;
   }
   setError(problem?.message||'Check the cities, cargo and delivery date.');return;
  }
  await submit(JSON.stringify(parsed.data));
 }
 return <>
  <form method="post" action="/api/tracking/sessions" className={stopStyles.create} onSubmit={create} aria-busy={busy}>
   <header>
    {followUp?<p className="meta">{followUp.assignedVehicleNumber&&<strong>{followUp.assignedVehicleNumber} · </strong>}
     <Text message={followUp.handoverFromId?'Record receipt of the previous leg before assigning this shipment.':samePickup?'Exclusive use for these deliveries':'Check the pickup and add the next destination.'}/></p>:<>
     {trip?<h2><Text message="Assign shipment"/> · {trip.vehicleNumber}</h2>:<h3><Text message="Create Tracking session"/></h3>}
     <p className="meta"><Text message={trip?'Tracking starts when the transporter accepts your request.':'Save the route, then choose a vehicle to invite.'}/></p>
    </>}
    {trip?.vehicleId&&<DispatchVehicleWork workspaceId={workspaceId} vehicleId={trip.vehicleId} groupId={trip.dispatchGroup} shiftId={trip.shiftId} inDraft
      onStop={busy||retry||conflict||followUp?undefined:mode=>setEditing(mode==='pin'?{index:2,startWithPin:true}:{index:0,startSaved:true})}
      vehicleUse={use==='EXCLUSIVE'||use==='SHARED'?use:undefined}/>}
    {trip?.extraStops&&<p><Text message="Choose one passing-through city for this shipment."/></p>}
   </header>
   <fieldset disabled={busy||Boolean(retry)||conflict} className={stopStyles.body}>
    <div className={stopStyles.route}>
     {stopFields.map((field,index)=>index===0&&followUp&&(samePickup||followUp.handoverFromId)?
      <div key={field.name} className={stopStyles.preserved}><b><Text message="Pickup"/></b>
       <span>{followUp.pickup.input.pin?.label||followUp.pickup.placeLabel}</span></div>:<TrackingStopField key={field.name} name={field.name} label={field.label}
       optional={index===1} value={stops[index]} onChange={value=>change(index,value)} onEdit={()=>setEditing({index})}
       onPinHandover={field.name==='delivery'&&stops[0].input.placeRef&&!stops[1].input.placeRef&&stops[0].input.placeRef!==stops[index].input.placeRef
        ?()=>setEditing({index,startWithPin:true}):undefined}/>)}
    </div>
    <div className={`${stopStyles.pair} ${stopStyles.shipmentFields}`}>
     <label><Text message="Cargo"/><input name="cargo" required minLength={3} maxLength={500} defaultValue={followUp?.cargoDescription}/></label>
     <label><Text message="Vehicle use"/>
      <select name="vehicleUse" value={use} disabled={samePickup} onChange={e=>{setUse(e.target.value);setError('');}}>
       <option value="">{t('Confirm with transporter')}</option>
       <option value="SHARED">{t('Shared space')}</option>
       <option value="EXCLUSIVE">{t('Exclusive use')}</option>
      </select>
     </label>
     <label><Text message="Your shipment reference (optional)"/><input name="brokerReference" maxLength={80}/></label>
    </div>
    {use&&<p className="meta" role="status"><Text message={use==='EXCLUSIVE'?'No unrelated cargo on this trip.':'Can travel with other customers’ goods.'}/></p>}
    {routeTime&&<p className="meta"><strong>{routeTime.title}</strong> · {routeTime.when}</p>}
    <div className={stopStyles.pair}>
     <DatePicker name="pickup" label="Expected pickup" defaultValue={followUp?.pickupDate} disabled={samePickup} required={use==="EXCLUSIVE"||!!stops[0].input.windowStart} keepLabel onChange={dateChanged} timeZone="Africa/Addis_Ababa"/>
     <DatePicker name="delivery" label="Expected delivery" defaultValue={followUp?.deliveryDate} keepLabel onChange={dateChanged} timeZone="Africa/Addis_Ababa" required/>
    </div>
    {canManageTeam&&<TrackingAgreementFields/>}
   </fieldset>
   {error&&<p role="alert" className="alert error">{t(error)}</p>}
   <div className={stopStyles.actions}>
    {onCancel&&<button type="button" className="button secondary" disabled={busy} onClick={onCancel}><Text message={retry||conflict?'Check saved Tracking':'Cancel'}/></button>}
    {retry?<button type="button" className="button" disabled={busy} onClick={()=>submit(retry)}><Text message="Retry this shipment"/></button>:
     !conflict&&<button type="submit" className="button" disabled={busy}><Text message={followUp?.handoverFromId?'Add a handover':trip||followUp?'Continue to request':'Create Tracking session'}/></button>}
   </div>
  </form>
  {editing!==null&&<TrackingStopEditor allowRemove={canManageTeam} key={editing.index} startWithPin={editing.startWithPin} startSaved={editing.startSaved}
    workspaceId={workspaceId} label={stopFields[editing.index].label} defaultType={stopFields[editing.index].defaultType}
    value={stops[editing.index]} onRemove={removed} onClose={()=>setEditing(null)} onApply={value=>{change(editing.index,value);setEditing(null);}}/>}
 </>;
}

export function TrackingShipmentLinks({shipmentId,workspaceId,businesses=[],providerOnly=false,directCustomer=false}:{shipmentId:string;workspaceId?:string;businesses?:Business[];providerOnly?:boolean;directCustomer?:boolean}){
 const trigger=React.useRef(null as HTMLButtonElement|null);
 const [saved,setSaved]:[{scope:string;session:TrackingSessionView}|null,(value:{scope:string;session:TrackingSessionView}|null)=>void]=React.useState(null);
 const [busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),[sharing,setSharing]=React.useState(false),lock=React.useRef(false);
 const scope=`${shipmentId}:${workspaceId||''}`,currentScope=React.useRef(scope);currentScope.current=scope;
 const [managerBusy,setManagerBusy]=React.useState(false);
 const taskBusy=React.useCallback((value:boolean)=>{if(currentScope.current===scope)setManagerBusy(value);},[scope]);
 const session=saved?.scope===scope?saved.session:null;
 React.useEffect(()=>{lock.current=false;setBusy(false);setError('');setSharing(false);setManagerBusy(false);},[scope]);
 async function open(){
  if(lock.current)return;
  if(session){setSharing(true);return;}
  const requestedScope=scope;lock.current=true;setBusy(true);setError('');
  try{
   // Binding is serialized per shipment in PostgreSQL. Retrying this exact
   // request returns the existing session even if the first response was lost.
   const {response,data}=await browserRequest<Reply>('/api/tracking/sessions/from-shipment',{method:'POST',headers:{'Content-Type':'application/json',accept:'application/json'},body:JSON.stringify({shipmentId,...workspaceId?{workspaceId}:{}})});
   if(!response.ok||data.ok!==true)throw Error();
   const result=trackingSessionViewSchema.parse(data.data);
   if(result.shipmentId!==shipmentId||workspaceId&&result.workspaceId!==workspaceId)throw Error();
   if(currentScope.current!==requestedScope)return;
   setSaved({scope:requestedScope,session:result});setSharing(true);
  }catch{if(currentScope.current===requestedScope)setError('Could not open Tracking.');}
  finally{if(currentScope.current===requestedScope){lock.current=false;setBusy(false);}}
 }
 return <section className="stack" aria-busy={busy}><button ref={trigger} type="button" className="button secondary" disabled={busy} onClick={()=>void open()}>{directCustomer&&<Link2 size={17} aria-hidden="true"/>}<Text message={busy?'Loading…':error?'Try again':providerOnly?'Tracking agreement':'Customer links'}/></button>{error?<p role="alert"><Text message={error}/></p>:null}
  {session?<TrackingDetailDialog open={sharing} busy={managerBusy} title={providerOnly?'Tracking agreement':'Customer links'} closeLabel="Close" onClose={()=>{if(!managerBusy)setSharing(false);}} className={styles.taskDialog} closeOnBackground={false} returnFocusRef={trigger}>
   <TrackingSessionManager key={session.id} sessionId={session.id} workspaceId={workspaceId} businesses={businesses} sharingOnly providerOnly={providerOnly} directCustomer={directCustomer} active={sharing} onTaskBusyChange={taskBusy}/>
  </TrackingDetailDialog>:null}
 </section>;
}

type SessionListProps={initialVehicleSearch?:string;initialTrip?:TrackingTripDraft;workspaceId?:string;canCreate?:boolean;canManageTeam?:boolean;businesses?:Business[];sharedShipments?:React.ReactNode;initialShared?:boolean;};
type SessionRows=TrackingSessionView[]|null;

export function BusinessTrackingSessions(props:SessionListProps){
 return <SessionList key={props.workspaceId||'personal'} {...props}/>;
}

export function SessionList({workspaceId,canCreate=false,canManageTeam=true,businesses=[],initialVehicleSearch='',initialTrip,sharedShipments,initialShared=false}:SessionListProps){
 const {t:tForList}=useTranslation();
 const [sessions,setSessions]:[SessionRows,(update:SessionRows|((previous:SessionRows)=>SessionRows))=>void]=React.useState(null);
 const [selected,setSelected]=React.useState('');
 // A Dispatch handoff is for one shipment. Cancel or completion returns
 // to a neutral list where a new shipment starts without the old trip.
 type CreationMode='trip'|'new'|null;
 const [creating,setCreating]:[CreationMode,(mode:CreationMode)=>void]=React.useState((workspaceId&&canCreate&&initialTrip&&!initialShared?'trip':null) as CreationMode);
 // A partner suggests a vehicle search for a new request. The two shipment
 // lists and records opened from them are always workspace-wide.
 const [handoffSession,setHandoffSession]=React.useState('');
 const [interactive,setInteractive]=React.useState(false);
 const [error,setError]=React.useState(''),[loading,setLoading]=React.useState(true);
 const [page,setPage]=React.useState(1),[pageCount,setPageCount]=React.useState(1);
 const [draftReference,setDraftReference]=React.useState(''),[reference,setReference]=React.useState('');
 const [collection,setCollection]=React.useState(initialShared?'shared':'sessions');
 const [currentRun,setCurrentRun]=React.useState('');
 const [runStop,setRunStop]=React.useState('');
 const [runsPage,setRunsPage]=React.useState(1);
 const createHeading=React.useRef(null as HTMLDivElement|null);
 const listHeading=React.useRef(null as HTMLHeadingElement|null);
 const createButton=React.useRef(null as HTMLButtonElement|null);
 const sessionRows=React.useRef(null as HTMLDivElement|null);
 const returnFocus=React.useRef('');
 const backControl=React.useRef(null as HTMLButtonElement|null);
 const requestSequence=React.useRef(0);
 const listReading=React.useRef(false);
 const readSelectedSession=React.useCallback((session:TrackingSessionView)=>{
  setSessions(previous=>previous?.map(row=>row.id===session.id?newestTrackingSession(row,session):row)??null);
 },[]);
 const load=React.useCallback(async(quiet=false)=>{
  if(quiet&&listReading.current)return true;
  const sequence=++requestSequence.current;
  listReading.current=true;if(!quiet)setLoading(true);
  try{
   const params=new URLSearchParams({page:String(page)});
   if(workspaceId)params.set('workspaceId',workspaceId);
   const {response,data}=reference&&workspaceId
    ?await browserRequest<Reply>('/api/tracking/sessions/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({workspaceId,page,reference})})
    :await browserRequest<Reply>(`/api/tracking/sessions?${params}`,{cache:'no-store'});
   if(sequence!==requestSequence.current)return false;
   if(!response.ok||data.ok!==true){
    if([401,403,404,410].includes(response.status)){
     setSessions(null);setSelected('');setPageCount(1);setError('Could not load Tracking sessions. Please try again.');
    }
    throw Error();
   }
   const value=trackingSessionListSchema.parse(data.data);
   if(value.workspaceId!==(workspaceId||null))throw Error();
   setSessions(previous=>value.sessions.map(row=>{
    const displayed=previous?.find(session=>session.id===row.id);
    return displayed?newestTrackingSession(displayed,row):row;
   }));
   setPageCount(value.pageCount);setError('');return true;
  }catch{
   if(sequence===requestSequence.current&&!quiet)setError('Could not load Tracking sessions. Please try again.');return false;
  }finally{
   if(sequence===requestSequence.current){listReading.current=false;setLoading(false);}
  }
 },[workspaceId,page,reference]);
 React.useEffect(()=>{setInteractive(true);},[]);
 React.useEffect(()=>{void load();return()=>{requestSequence.current++;};},[load]);
 React.useEffect(()=>{
  if(selected||creating){
   const start=selected?backControl.current:createHeading.current;
   // Focusing the entire form can center its middle behind the site header.
   // Move to the start only when entering a task, never while editing it.
   start?.focus({preventScroll:true});
   if(start)window.scrollTo({top:0,behavior:'instant'});
   return;
  }
  if(!returnFocus.current)return;
  const key=returnFocus.current;
  returnFocus.current='';
  const rows=sessionRows.current?.querySelectorAll('[data-tracking-session]') as NodeListOf<HTMLButtonElement>|undefined;
  const row=Array.from(rows||[]).find(button=>button.dataset.trackingSession===key);
  const target=key==='create'?createButton.current:row;
  (target||listHeading.current)?.focus();
 },[selected,creating]);
 const activeRows=Boolean(sessions?.some(trackingSessionIsActive));
 React.useEffect(()=>{
  if(!activeRows||creating||selected||collection!=='sessions')return;
  let stopped=false,timer:ReturnType<typeof setTimeout>|undefined,failures=0;
  function schedule(){
   clearTimeout(timer);
   if(!stopped&&document.visibilityState==='visible')timer=setTimeout(()=>void refresh(),trackingRefreshDelay(failures));
  }
  async function refresh(){
   if(stopped||document.visibilityState!=='visible')return;
   failures=await load(true)?0:Math.min(2,failures+1);
   schedule();
  }
  function visibility(){if(document.visibilityState==='visible')void refresh();else clearTimeout(timer);}
  schedule();document.addEventListener('visibilitychange',visibility);
  return()=>{stopped=true;clearTimeout(timer);document.removeEventListener('visibilitychange',visibility);};
 },[activeRows,creating,load,selected,collection]);
 function openLinkedShipment(id:string){
  if(!workspaceId||id===selected)return;
  returnFocus.current ||= selected;
  setHandoffSession('');
  setSelected(id);
 }
 function closeDetails(){
  returnFocus.current ||= selected;
  setHandoffSession('');
  setSelected('');
  void load(true);
 }
 function changePage(next:number){
  requestSequence.current++;setSessions(null);setSelected('');setError('');setLoading(true);setPage(next);
 }
 function search(next:string){
  const value=next.trim();
  if(value===reference&&page===1){void load();return;}
  requestSequence.current++;setSessions(null);setSelected('');setError('');setLoading(true);setPage(1);setReference(value);
 }
 if(selected)return <section className={styles.taskView} data-testid="tracking-record-view">
  <div className={styles.actions}><button ref={backControl} type="button" className="button secondary small" onClick={closeDetails}><ArrowLeft size={16} aria-hidden="true"/><Text message={collection==='runs'?'Delivery run':'Back'}/></button></div>
  <TrackingSessionManager key={selected} sessionId={selected} openShipment={openLinkedShipment} workspaceId={workspaceId} businesses={businesses} initialVehicleSearch={selected===handoffSession?initialVehicleSearch:undefined} initialVehicleId={selected===handoffSession?initialTrip?.vehicleId:undefined} onSessionRead={readSelectedSession}/>
 </section>;
 if(creating&&workspaceId&&canCreate)return <section className={styles.taskView} data-testid="tracking-create-view">
  <div ref={createHeading} tabIndex={-1} className={styles.taskFocus}>
   <CreateTrackingSession key={workspaceId} workspaceId={workspaceId} canManageTeam={canManageTeam} trip={creating==='trip'?initialTrip:undefined}
    onCancel={()=>{returnFocus.current='create';setCreating(null);void load();}}
    onCreated={session=>{
     setHandoffSession(creating==='trip'||(!initialTrip&&initialVehicleSearch)?session.id:'');
     setCreating(null);setSelected(session.id);void load();
    }}/>
  </div>
 </section>;
 return <section className={styles.taskView} data-testid="tracking-list-view">
  <div className={styles.listToolbar}>
   {sharedShipments?<div className={styles.collectionChoice} role="group" aria-label={tForList('Tracking')}>
    <button type="button" aria-pressed={collection==='sessions'} onClick={()=>setCollection('sessions')}><Text message="Tracking sessions"/></button>
    {workspaceId&&<button type="button" aria-pressed={collection==='runs'} onClick={()=>setCollection('runs')}><Text message="Delivery runs"/></button>}
    <button type="button" aria-pressed={collection==='shared'} onClick={()=>setCollection('shared')}><Text message="Shared shipments"/></button>
   </div>:<h2 ref={listHeading} tabIndex={-1}><Text message="Tracking sessions"/></h2>}
   {collection==='sessions'&&workspaceId&&canCreate?<button ref={createButton} type="button" className="button" disabled={!interactive} onClick={()=>setCreating('new')}><Text message="Create Tracking session"/></button>:null}
  </div>
  {collection==='shared'?sharedShipments:collection==='runs'&&workspaceId?
    <DeliveryRuns workspaceId={workspaceId} selection={currentRun} select={id=>{setCurrentRun(id);setRunStop('');}}
      page={runsPage} setPage={setRunsPage} returnToStop={runStop}
      openJob={id=>{setRunStop(id);setSelected(id);}}/>:<>
   {sharedShipments?<h2 ref={listHeading} className="sr-only" tabIndex={-1}><Text message="Tracking sessions"/></h2>:null}
   <div className={styles.listControls}>
    {workspaceId?<form className={styles.referenceSearch} onSubmit={event=>{event.preventDefault();search(draftReference);}}>
     <label><Text message="Search by your shipment reference"/><input type="search" maxLength={80} value={draftReference} onChange={event=>setDraftReference(event.target.value)}/></label>
     <button type="submit" className="button secondary" aria-label={tForList('Search')} title={tForList('Search')}><Search size={18} aria-hidden="true"/><span><Text message="Search"/></span></button>
     {reference?<button type="button" className="button secondary" onClick={()=>{setDraftReference('');search('');}}><Text message="Clear"/></button>:null}
    </form>:null}
    {error?<p className={styles.retryMessage} role="alert"><Text message={error}/></p>:null}
    <button type="button" className={error?'button secondary small':'button secondary icon-button'} aria-label={tForList('Refresh Tracking')} title={tForList('Refresh Tracking')} disabled={loading} onClick={()=>void load()}><RefreshCw size={17} aria-hidden="true"/>{error?<Text message="Refresh Tracking"/>:null}</button>
   </div>
   {sessions===null&&loading?<SurfaceSkeleton label="Loading Tracking"/>:null}
   {sessions?.length===0&&!error?<p><Text message={reference?"No shipments match that reference.":"No Tracking sessions yet."}/></p>:null}
   <div ref={sessionRows} className={styles.sessionRows}>{sessions?.map(session=><button key={session.id} data-tracking-session={session.id} type="button" className={`card ${styles.sessionRow}`} onClick={()=>setSelected(session.id)}>
    <span className={styles.sessionIdentity}><strong>{session.brokerReference||session.reference}</strong>{session.brokerReference?<small>{session.reference}</small>:null}<span>{session.cargoSummary}</span></span>
    <span className={styles.rowEnd}><span className="status"><Text message={trackingManagerStatusMessage(session)}/></span><ArrowRight size={17} aria-hidden="true"/></span>
   </button>)}</div>
   {pageCount>1?<div className={styles.actions}>
    <button className="button secondary" disabled={loading||page===1} onClick={()=>changePage(page-1)}><Text message="Previous"/></button>
    <button className="button secondary" disabled={loading||page>=pageCount} onClick={()=>changePage(page+1)}><Text message="Next"/></button>
   </div>:null}
  </>}
 </section>;
}
