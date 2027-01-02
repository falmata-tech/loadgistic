import {customerLinkChecklist,customerLinkGuide} from '../../../../src/lib/tracking-sessions/customer-links';
import {DispatchVehicleShipments} from './dispatch-vehicle-shipments';
import {missingLockedPickupPin,nextDelivery,vehicleUseLabel,type DeliveryDraft,type FollowUp} from '../../../../src/lib/tracking-sessions/next-delivery';
import {dispatchOperationLabels} from '../../../../src/lib/business-workspaces/dispatch-groups';
import {MapFilterSheet} from './map-filter-sheet';
import {capacityTripSummary} from '../../../../src/lib/capacity-trip-summary.js';
import {TrackingListTools} from './tracking-list-tools';
import {PracticeEntry} from './practice-entry';
import {formatDeviceDate} from '../localization/device-date';
import {trackingLocationCopy} from '../localization/location-copy';
import {PartialLoadWarning} from './partial-load-warning';
import {TrackingRequests} from './connect-tracking';
import {TrackingAgreementFields} from './tracking-agreement-fields';
import {TrackingAgreementDetails,type TrackingAgreementCommand} from './tracking-agreement-details';
import {TrackingContinuityStatus} from './tracking-continuity-status';
import {minimumReportingWindowMinutes,normalizeHandlingNote,reportingWindowFromInput} from '../../../../src/lib/tracking-sessions/agreement-draft';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AppState,Share,ScrollView,Text,View} from 'react-native';
import {router} from 'expo-router';
import {randomUUID} from 'expo-crypto';
import {useAccount} from '../session/provider';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import {statusLabel} from '../api/tracking';
import {ApiError} from '../api/response';
import {trackingNextStatuses} from '../../../../src/lib/tracking-progress.js';
import {trackingData,trackingSessionViewSchema,trackingSessionIssueSchema,trackingSessionListSchema,type TrackingSessionView} from '../api/tracking-sessions';
import {vehicleUse,privateTrackingStop,handoverCommand,handoverResult,trackingSessionCreate,type TrackingSessionCreate,type TrackingSessionIssue} from '../../../../src/lib/tracking-sessions/contracts';
import type {TrackingTripDraft} from '../../../../src/lib/tracking-sessions/network-origin.js';
import {trackingLinkToken} from '../../../../src/lib/tracking-sessions/client';
import {Button,Card,Copy,ErrorText,Field,LoadingSpinner, LoadingSkeleton,Title,palette} from './ui';
import {emptyPlace} from './place-picker';
import {TrackingStopField} from './tracking-stop-field';
import {PrivateTrackingStops,CityStops} from './private-tracking-stops';
import {routeStopError,stopInput,type TrackingStopDraft} from '../api/tracking-stop-draft';
import {DatePicker} from './date-picker';
import {Choices} from './choices';
import {PrivateFile} from './private-file';
import {AppLink} from './app-link';
import {TrackingMap} from './tracking-map';
import {Switch} from './branded-switch';
import {TrackingTeamAccess} from './tracking-team-access';
import {WorkspaceAction,WorkspaceFact,WorkspaceTaskHeader,WorkspaceTaskPane} from './workspace-task';
import {TrackingDetailTask} from './tracking-detail-task';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import {canKeepIssuedTrackingLink,canManageTrackingRequest,TRACKING_REFRESH_INTERVAL_MS,TRACKING_SESSION_REFRESH_INTERVAL_MS,trackingSessionIsActive,trackingSessionRefreshDelay} from '../../../../src/lib/tracking-refresh-policy.js';
import {driverShipmentReference,trackingManagerStatusMessage,type TrackingRequestStatus} from '../../../../src/lib/tracking-sessions/status';
import {TrackingActivityButton} from './tracking-activity';
import {TrackingCustomerAccess} from './tracking-customer-access';
import {useTrackingActivityOpen} from '../hooks/tracking-activity-open';
type Business={id:string;name:string;handle:string};
const emptyHandoverNotes={ISSUE:'',RECEIVED:''};
type ManagerProps={dispatchOrigin?:{vehicleId:string;dispatchGroup?:string};initialVehicleSearch?:string;initialVehicleId?:string;sessionId:string;workspaceId?:string;businesses?:Business[];onSessionRead?:(session:TrackingSessionView)=>void;showSupport?:boolean;sharingOnly?:boolean;agreementOnly?:boolean;directCustomer?:boolean;onBusyChange?:(busy:boolean)=>void;onBack?:()=>void};
export function TrackingSessionManager(props:ManagerProps){
 const account=useAccount();return <TrackingSessionManagerView key={`${account.session?.user.id||''}:${props.sessionId}:${props.workspaceId||''}`} {...props}/>;
}
function TrackingSessionManagerView({sessionId,workspaceId,dispatchOrigin,businesses=[],initialVehicleSearch='',initialVehicleId,onSessionRead,showSupport=true,sharingOnly=false,agreementOnly=false,directCustomer=false,onBusyChange,onBack}:ManagerProps){
 const account=useAccount(),{t,locale}=useLanguage(),path=`/api/tracking/sessions/${sessionId}`,query=useAccountQuery<unknown>(`${path}?view=manager&terms=2&proofCapture=1&activity=1&dispatch=1${directCustomer?'&directLinks=1':'&teamLinks=1'}${workspaceId?`&workspaceId=${workspaceId}`:''}`);
 const [issued,setIssued]=useState<TrackingSessionIssue|null>(null),[days,setDays]=useState('7'),[allowLocation,setAllowLocation]=useState(false),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[error,setError]=useState(''),lock=useRef(false);
 const [rating,setRating]=useState(''),[reviewNote,setReviewNote]=useState(''),[reviewTerms,setReviewTerms]=useState(false);
 const [draft,setDraft]=useState<DeliveryDraft|null>(null);
 const [handover,setHandover]=useState<'ISSUE'|'RECEIVED'>('RECEIVED');
 const [handoverNotes,setHandoverNotes]=useState(emptyHandoverNotes);
 const note=handoverNotes[handover];
 const [requestStatus,setRequestStatus]=useState<TrackingRequestStatus|null>(null);
 // Continue directly to the chosen vehicle. The server capability below
 // still decides whether this session can show the request form.
 const [pane,setPane]=useState(workspaceId&&initialVehicleId?'request':'overview'),[relatedBusy,setRelatedBusy]=useState(false),relatedLock=useRef(false);
 const relatedChanged=useCallback((value:boolean)=>{relatedLock.current=value;setRelatedBusy(value);},[]);
 const [accessEnded,setAccessEnded]=useState(false);
 const customerChange=useCallback((pending:boolean)=>{
  relatedChanged(pending);onBusyChange?.(pending);
  if(pending)setIssued(null);
 },[relatedChanged,onBusyChange]);
 const mounted=useRef(false),[seenData,setSeenData]=useState(query.data);
 const data=useMemo(()=>{
  if(!query.data)return null;
  try{const session=trackingData(query.data,trackingSessionViewSchema);return session.id===sessionId&&(!workspaceId||session.workspaceId===workspaceId)?session:null;}catch{return null;}
 },[query.data,sessionId,workspaceId]);
 const activityRecordError=useTrackingActivityOpen({sessionId,ready:Boolean(data)&&!sharingOnly});
 if(seenData!==query.data){
  setSeenData(query.data);
  if(issued&&!query.loading&&!canKeepIssuedTrackingLink(data,issued))setIssued(null);
  // Another agent may have reported the issue. Their update must never
  // turn our unsent incident description into a receiver's name.
  if(data?.handoverState==='ISSUE'&&handover==='ISSUE'){setHandover('RECEIVED');setHandoverNotes(emptyHandoverNotes);}
 }
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(lock.current)onBusyChange?.(false);};},[onBusyChange]);
 useEffect(()=>{const listener=AppState.addEventListener('change',state=>{if(state!=='active')setIssued(null);});return()=>listener.remove();},[]);
 const refreshFailures=useRef(0),nextRetryAt=useRef(0),refreshQuery=query.refreshConfirmed;
 const autoRefresh=useCallback(async()=>{
  if(lock.current||relatedLock.current||Date.now()<nextRetryAt.current)return;
  const success=await refreshQuery();
  refreshFailures.current=success?0:Math.min(2,refreshFailures.current+1);
  nextRetryAt.current=success?0:Date.now()+trackingSessionRefreshDelay(refreshFailures.current);
 },[refreshQuery]);
 const poll=trackingSessionIsActive(data)||Boolean(issued);
 useForegroundRefresh(autoRefresh,Boolean(data),poll?TRACKING_SESSION_REFRESH_INTERVAL_MS:null);
 useEffect(()=>{if(data)onSessionRead?.(data);},[data,onSessionRead]);
 // A team may request location before the transporter accepts a shipment.
 // A status-only agreement never offers or submits that request.
 const offerLocation=data?.tracking?.trackingMode==='LOCATION_AND_STATUS'||(!directCustomer&&data?.state==='PENDING_PROVIDER'&&!data.tracking);
 const locationLabel=directCustomer?customerLinkGuide.location:'Include approximate location if the transporter shares it.';
 async function change(action:'ISSUE'|'REVOKE'|'APPROVE'|'REVIEW',linkId?:string){if(lock.current||relatedLock.current||uncertain||!data||action==='ISSUE'&&!canIssueCustomerLink||action==='REVOKE'&&!canRevokeCustomerLink||action==='REVIEW'&&(!reviewTerms||!Number.isInteger(Number(rating))||Number(rating)<1||Number(rating)>5))return;lock.current=true;setBusy(true);onBusyChange?.(true);if(action==='REVOKE'&&issued?.link.id===linkId)setIssued(null);setError('');try{
  const endpoint=path+(action==='APPROVE'?'/approve':action==='REVIEW'?'/review':`/links${action==='REVOKE'?`?linkId=${linkId}`:''}`),body=action==='REVIEW'?{rating:Number(rating),note:reviewNote.trim(),termsAccepted:true}:{...workspaceId?{workspaceId}:{},...action==='ISSUE'?{expiresInDays:Number(days),allowLocation:offerLocation&&allowLocation}:{}};
  const raw=await account.request(endpoint,body,action==='REVOKE'?{method:'DELETE'}:undefined);
  if(!mounted.current)return;
  if(action==='ISSUE'){const value=trackingData(raw,trackingSessionIssueSchema);if(!trackingLinkToken(value.link.url,__DEV__))throw Error();setIssued(value);}
  else if(action==='APPROVE'){
   const session=trackingData(raw,trackingSessionViewSchema);if(session.id!==sessionId)throw Error();onSessionRead?.(session);
  }else trackingData(raw,{parse:value=>value});
  if(!await query.reloadConfirmed())setUncertain(true);
 }catch(reason){
  if(!mounted.current)return;
  if(action==='ISSUE'&&reason instanceof ApiError&&reason.status===403&&reason.code==='TRACKING_TEAM_VERIFICATION_REQUIRED'){
   setIssued(null);
   if(!await query.reloadConfirmed()&&mounted.current)setUncertain(true);
   return;
  }
  setUncertain(true);setError('The result could not be confirmed. Refresh to check saved links before making another change.');
 }finally{if(mounted.current){lock.current=false;setBusy(false);onBusyChange?.(false);}}}
 async function shareIssued(){
  if(!issued||!canIssueCustomerLink)return;
  try{
   if(!(Date.parse(issued.link.expiresAt)>Date.now())){setIssued(null);return;}
   const result=await Share.share({message:`${issued.link.url}\n${t('Tracking code')}: ${issued.link.code}`});
   if(result.action===Share.sharedAction)void account.request('/api/tracking/activity',{action:'SHARE',sessionId,linkId:issued.link.id,openId:randomUUID()}).catch(()=>{if(mounted.current)setError('Some tracking activity could not be recorded.');});
  }catch{if(mounted.current)setError('Could not open sharing. Select the link and code to copy them.');}
 }
 async function changeAgreement(command:TrackingAgreementCommand){
  if(lock.current||uncertain||command.sessionId!==sessionId)return false;
  lock.current=true;
  setBusy(true);onBusyChange?.(true);
  setError('');
  try{
   const result=await account.request('/api/tracking/requests',command);
   trackingData(result,trackingSessionViewSchema);
   if(!mounted.current)return false;
   const refreshed=await query.reloadConfirmed();
   if(!refreshed)setUncertain(true);
   return refreshed;
  }catch(problem){
   if(mounted.current){
    setUncertain(true);
    setError(problem instanceof ApiError&&problem.code==='TRACKING_TERMS_UNAVAILABLE'?'Reporting agreements are temporarily unavailable.':
     problem instanceof ApiError&&problem.code==='TRACKING_PHONE_REQUIRED'?
     'Phone reporting requires a recent update from the assigned driver’s phone.':'Refresh Tracking to confirm the reporting terms before trying again.');
   }
   return false;
  }finally{
   if(mounted.current){lock.current=false;setBusy(false);onBusyChange?.(false);}
  }
 }
 async function accessSettled(ended:boolean){if(ended)setAccessEnded(true);setUncertain(true);await refresh();}
 async function refresh(){if(await query.reloadConfirmed()){setUncertain(false);setError('');refreshFailures.current=0;nextRetryAt.current=0;}}
 if(!data)return <View style={{minHeight:240,gap:12}}><ErrorText message={query.error||(!query.loading?'Could not load Tracking. Please refresh and try again.':'')}/>{query.loading?<LoadingSkeleton/>:<Button secondary message="Refresh Tracking" onPress={()=>void refresh()}/>}</View>;
 const reported=data.state==='CONNECTED'&&data.tracking?.trackingMode==='LOCATION_AND_STATUS'?data.tracking.location:null;
 const location=reported?{longitude:reported.coordinate[0],latitude:reported.coordinate[1],radius:reported.radiusKm,area:reported.label,updatedAt:reported.updatedAt,source:reported.source,demo:reported.demo}:null;
 const locationCopy=location?trackingLocationCopy(location,t,locale):null;
 const handoverPending=Boolean(data.handoverFromId||data.handoverState)&&data.handoverState!=='RECEIVED';
 const canRequest=!handoverPending&&canManageTrackingRequest(data);
 const terms=data.continuityTerms;
 const hasAgreement=Boolean(terms&&(terms.accepted||terms.proposed||terms.canPropose||data.state==='CONNECTED'&&terms.reportingSource==='PHONE'));
 const canIssueCustomerLink=!agreementOnly&&!accessEnded&&data.capabilities.canIssueLink;
 const canRevokeCustomerLink=!agreementOnly&&!accessEnded&&data.capabilities.canRevokeLink;
 const customerLinks=agreementOnly?[]:data.links;
 const now=Date.now();
 const liveCustomerLinks=customerLinks.filter(link=>!link.revokedAt&&Date.parse(link.expiresAt)>now);
 const canManageTeam=!agreementOnly&&data.workspaceId===null&&Boolean(data.shipmentId)&&data.capabilities.canManageTeam===true&&businesses.length>0;
 const needsTeamReview=!agreementOnly&&!directCustomer&&!accessEnded&&data.capabilities.teamLinkVerificationRequired;
 const selectedTeam=account.session?.user.selectedBusinessWorkspace;
 const privateTeam=!sharingOnly&&!agreementOnly&&!directCustomer&&!!workspaceId&&workspaceId===data.workspaceId&&selectedTeam?.id===workspaceId&&selectedTeam.permissions.tracking;
 const canDispatch=privateTeam&&!!selectedTeam?.permissions.capacity;
 const recordHandover=privateTeam&&handoverPending&&data.canRecordHandover===true;
 const issueRecorded=data.handoverState==='ISSUE';
 const prior=privateTeam&&data.handoverFromId!==sessionId?data.handoverFromId:undefined;
 const nextLeg=privateTeam&&data.onwardSessionId!==sessionId?data.onwardSessionId:undefined;
 const original=privateTeam&&data.relatedSessionId!==sessionId?data.relatedSessionId:undefined;
 function switchShipment(target:string){
  if(!workspaceId||!privateTeam||lock.current||relatedLock.current||uncertain||query.error)return;
  if(target!==prior&&target!==nextLeg&&target!==original)return;
  // Keep the filtered sessions or delivery run immediately behind this
  // screen. Each new session remounts without draft or driver state.
  router.replace({pathname:'/business-tracking-task',params:{workspace:workspaceId,id:target,...dispatchOrigin}});
 }
 const offerDelivery=canDispatch&&data.canAddDelivery===true;
 const offerHandover=canDispatch&&data.canAddHandover===true;
 const canContinue=draft?.handoverFromId?offerHandover:offerDelivery&&(!draft?.assignedVehicleId||draft.assignedVehicleId===data.assignedVehicleId);
 const handoverStatus=data.handoverState==='RECEIVED'?'Handover recorded':data.handoverState==='ISSUE'?'Handover issue':'Handover pending';
 const canSeeCustomerLinks=needsTeamReview||canIssueCustomerLink||customerLinks.length>0||accessEnded;
 const canReview=Boolean(data.tracking?.review||data.capabilities.canReview);
 const allowed=['overview','details',...(recordHandover?['receipt']:[]),...(draft&&canContinue?['followUp']:[]),...(data.tracking?['progress']:[]),...(canRequest?['request']:[]),...(canSeeCustomerLinks?['links']:[]),...(hasAgreement?['agreement']:[]),...(canReview?['review']:[])];
 const active=allowed.includes(pane)?pane:'overview';
 function openTask(task:string){if(!lock.current&&!relatedLock.current)setPane(task);}
 function overview(){
  if(lock.current||relatedLock.current)return;
  if(pane==='receipt')setHandoverNotes(emptyHandoverNotes);
  setPane('overview');
 }
 async function prepare(kind:FollowUp){
  if(!data||!workspaceId||lock.current||relatedLock.current||uncertain||query.error||!(kind==='handover'?offerHandover:offerDelivery))return;
  lock.current=true;setBusy(true);setError('');
  try{
   const raw=await account.request('/api/tracking/stops?sessionId='+sessionId+'&workspaceId='+workspaceId);
   const result=trackingData(raw,{parse:value=>privateTrackingStop.array().max(3).parse((value as {stops:unknown}).stops)});
   const next=nextDelivery(data,kind,result);
   if(!next)throw Error();
   if(mounted.current){setDraft(next);setPane('followUp');}
  }catch{
   if(mounted.current)setError('Could not load stops.');
  }finally{if(mounted.current){lock.current=false;setBusy(false);}}
 }
 async function recordReceipt(){
  if(!workspaceId||!recordHandover||lock.current||relatedLock.current||uncertain||query.error)return;
  if(issueRecorded&&handover!=='RECEIVED')return;
  const input=handoverCommand.safeParse({workspaceId,sessionId,state:handover,note});
  if(!input.success)return;
  lock.current=true;setBusy(true);setError('');
  try{
   const result=trackingData(await account.request('/api/tracking/handovers',input.data),handoverResult);
   if(!mounted.current)return;
   if(result.state!==input.data.state||result.note!==input.data.note||!await query.reloadConfirmed())throw Error();
   setHandoverNotes(emptyHandoverNotes);setPane('overview');
  }catch(problem){
   if(mounted.current){
    setUncertain(true);
    setError(problem instanceof ApiError&&problem.code==='TRACKING_HANDOVER_CHANGED'?
     'Check the previous leg and handover before continuing.':'Refresh Tracking to check the handover before trying again.');
   }
  }finally{if(mounted.current){lock.current=false;setBusy(false);}}
 }
 const feedback=<><ErrorText message={error||query.error}/>{(uncertain||query.error)&&<Button secondary message="Refresh Tracking" busy={busy||query.refreshing} onPress={()=>void refresh()}/>}</>;
 const latestUnloading=data.tracking?.events.filter(event=>event.status==='UNLOADING'&&event.hasProof).sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt))[0];
 const progress=<View style={{gap:12}}>{data.tracking?.events.map(event=><View key={event.id} style={{gap:5,paddingVertical:10,borderBottomWidth:1,borderColor:palette.borderSoft}}><Text style={{fontWeight:'700',color:palette.ink}}>{t(statusLabel(event.status))}</Text><Copy>{formatDeviceDate(event.createdAt,locale)}</Copy>{!!event.note&&<Copy>{event.note}</Copy>}{data.capabilities.canReadProof&&event.hasProof&&<>{event.proofCaptureVerification==='CAMERA_ONLY'&&<Copy message="Taken in app"/>}<PrivateFile label={t('Open proof')} load={async()=>trackingData(await account.request(`${path}/proof/${event.id}?format=base64`),{parse:value=>value})}/></>}</View>)}</View>;
 const needed=directCustomer?data.capabilities.directLinkRequirements:undefined;
 const links=directCustomer&&!needed?<Copy>{t(customerLinkGuide.unavailable)}</Copy>:accessEnded?<Copy message="Customer access ended"/>:<View style={{gap:14}}>
  {needsTeamReview&&<Card>
   <Copy>{data.workspaceId?t(customerLinkGuide.team):t(customerLinkGuide.partner)}</Copy>
   {selectedTeam?.permissions.owner&&selectedTeam.id===data.workspaceId&&
    <Button compact secondary message="Business documents" onPress={()=>router.push({pathname:'/business-account',params:{workspace:selectedTeam.id,view:'documents'}})}/>}
  </Card>}
  {!!needed?.length&&<Card>
   <Title>{t(customerLinkGuide.missing)}</Title>
   {needed.map(key=><Copy key={key}>{'• '+t(customerLinkChecklist[key])}</Copy>)}
   <Button compact secondary message="Your documents" onPress={()=>router.push('/documents')}/>
  </Card>}
  {canIssueCustomerLink&&issued&&Date.parse(issued.link.expiresAt)>now&&<Card><Title message="Save this link and code"/><Copy message="They are shown once. Share both privately with the intended person."/><Copy message="Tracking link"/><Text selectable style={{color:palette.ink}}>{issued.link.url}</Text><Copy message="Tracking code"/><Text selectable style={{fontSize:22,fontWeight:'700',color:palette.ink}}>{issued.link.code}</Text><Copy>{t('Expires')}: {formatDeviceDate(issued.link.expiresAt,locale)}</Copy><Button secondary message="Share link and code" onPress={()=>void shareIssued()}/></Card>}
  {canIssueCustomerLink&&<View style={{gap:12}}><Copy message="Link expiry"/><Choices compact value={days} options={[1,7,14,30].map(value=>({id:String(value),label:`${value} ${t(value===1?'day':'days')}`}))} onChange={setDays} disabled={busy||relatedBusy||uncertain}/>{offerLocation&&<View style={{flexDirection:'row',alignItems:'center',gap:10}}><Switch accessibilityLabel={t(locationLabel)} value={allowLocation} onValueChange={setAllowLocation} disabled={busy||relatedBusy||uncertain}/><View style={{flex:1}}><Copy>{t(locationLabel)}</Copy></View></View>}<Button message="Create customer link" disabled={relatedBusy||uncertain} busy={busy} onPress={()=>void change('ISSUE')}/></View>}
  {(sharingOnly||active==='links')&&liveCustomerLinks.length>0&&<TrackingCustomerAccess
   key={liveCustomerLinks.map(link=>link.id).join(',')}
   target={{sessionId}} disabled={busy||uncertain} onBusyChange={customerChange} onSettled={accessSettled}/>}
  {canSeeCustomerLinks&&(!needsTeamReview||customerLinks.length>0)&&<><Title message="Shared links"/>
   {!customerLinks.length?<Copy message="No links created yet."/>:customerLinks.map(link=>{
    const live=!link.revokedAt&&Date.parse(link.expiresAt)>now;
    return <View key={link.id} style={{gap:8}}>
     <Copy>{t(link.revokedAt?'Revoked':live?'Expires':'Expired')}: {formatDeviceDate(link.revokedAt||link.expiresAt,locale)}</Copy>
     {canRevokeCustomerLink&&live&&<Button secondary message="Revoke link" busy={busy} disabled={relatedBusy||uncertain} onPress={()=>void change('REVOKE',link.id)}/>}
    </View>;
   })}
  </>}
 </View>;
 const agreement=<TrackingAgreementDetails key={terms?.reportingSource??'GPS'} session={data} disabled={busy||uncertain} onChange={changeAgreement}/>;
 const review=data.tracking?.review?<Card><Title message="Your review"/><Copy>{data.tracking.review.rating} / 5</Copy>{!!data.tracking.review.note&&<Copy>{data.tracking.review.note}</Copy>}</Card>:data.capabilities.canReview?<Card><Title message="Rating"/><Choices compact value={rating} options={[5,4,3,2,1].map(value=>({id:String(value),label:String(value)}))} onChange={setRating} disabled={busy||uncertain}/><Field message="Comment (optional)" value={reviewNote} onChangeText={setReviewNote} maxLength={1000} multiline editable={!busy&&!uncertain}/><View style={{flexDirection:'row',alignItems:'center',gap:10}}><Switch accessibilityLabel={t('I agree to the Terms and content rules.')} value={reviewTerms} onValueChange={setReviewTerms} disabled={busy||uncertain}/><View style={{flex:1}}><Copy message="I agree to the Terms and content rules."/></View></View><AppLink href="https://loadgistic.com/terms" target="_blank" message="Terms"/><Button message="Publish review" busy={busy} disabled={uncertain||!rating||!reviewTerms} onPress={()=>void change('REVIEW')}/></Card>:null;
 if(sharingOnly)return <View style={{gap:14}}>
  {feedback}
  {!uncertain&&!query.error&&<Button compact secondary message="Refresh Tracking" busy={busy||query.refreshing} onPress={()=>void refresh()}/>}
  {agreementOnly&&!!terms?.accepted&&<TrackingContinuityStatus compact session={data}/>}
  {agreementOnly?hasAgreement?agreement:<Copy message="No reporting agreement yet."/>:links}
 </View>;
 const returnToMap=privateTeam&&!!dispatchOrigin&&!!selectedTeam?.permissions.capacity;
 const leave=()=>{
  if(lock.current||relatedLock.current)return;
  if(onBack)onBack();
  else if(returnToMap)router.replace({pathname:'/',params:{view:'private',workspace:workspaceId,
   ...(dispatchOrigin.dispatchGroup?{dispatchGroup:dispatchOrigin.dispatchGroup}:{})}});
  else if(router.canGoBack())router.back();
  else router.replace(workspaceId?'/business-tracking':'/business-tracking?view=personal');
 };
 const blocked=busy||relatedBusy;
 const driverReference=driverShipmentReference(data);
 const current=data.tracking?.status;
 const next=current?trackingNextStatuses(current).find(value=>value!=='ISSUE'):null;
 const nextMessage=data.state!=='CONNECTED'?null:current==='UNLOADING'?'Waiting for shipment owner approval':current==='ISSUE'?'Waiting for a transporter update.':next?statusLabel(next):null;
 return <View style={{flex:1}} testID="tracking-session-detail">
  <WorkspaceTaskPane active={active==='overview'} fill><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,paddingBottom:28,gap:12}}>
   <WorkspaceTaskHeader title={data.reference} subtitle={data.brokerReference?t('Your shipment reference')+' · '+data.brokerReference:undefined} backMessage={returnToMap?'Dispatch workflow':'Tracking'} disabled={blocked} onBack={leave}/>
   <View style={{gap:5,padding:12,borderWidth:1,borderColor:palette.border,borderRadius:12,backgroundColor:palette.surface}}><Text numberOfLines={2} style={{fontSize:14,lineHeight:20,color:palette.ink}}>{data.cargoSummary}</Text><Text style={{fontWeight:'700',color:palette.blue}}>{t('Current')} · {t(trackingManagerStatusMessage(data,canRequest?requestStatus:null))}</Text>{!!nextMessage&&<Copy>{t('Next')} · {t(nextMessage)}</Copy>}</View>
   {feedback}
   {privateTeam&&!!data.handoverFromId&&<View style={{gap:6}}>
    <WorkspaceFact message="Handover" value={[t(handoverStatus),data.priorReference].filter(Boolean).join(' · ')}/>
    {!!data.handoverNote&&<Copy>{data.handoverNote}</Copy>}
    {handoverPending&&!recordHandover&&<Copy message="Record receipt of the previous leg before assigning this shipment."/>}
    {recordHandover&&<Button message="Record handover" disabled={blocked||uncertain||!!query.error} onPress={()=>{setHandoverNotes(emptyHandoverNotes);setHandover('RECEIVED');openTask('receipt');}}/>}
   </View>}
   {canRequest&&<Button message="Tracking requests" busy={busy} onPress={()=>openTask('request')}/>}
   {data.capabilities.canApprove&&<View style={{gap:8}}>{data.capabilities.canReadProof&&latestUnloading&&<PrivateFile label={t('Open proof')} load={async()=>trackingData(await account.request(`${path}/proof/${latestUnloading.id}?format=base64`),{parse:value=>value})}/>}<Button message="Approve unloading" busy={busy} disabled={uncertain} onPress={()=>void change('APPROVE')}/></View>}
   {current==='COMPLETED'&&canReview&&<Button message={data.tracking?.review?'Your review':'Review your transporter'} onPress={()=>openTask('review')}/>}
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    <Button compact secondary message="Shipment details" disabled={blocked} onPress={()=>openTask('details')}/>
    {data.tracking&&<Button compact secondary message="Shipment progress" disabled={blocked} onPress={()=>openTask('progress')}/>}
    {canSeeCustomerLinks&&<Button compact secondary message="Customer links" disabled={blocked} onPress={()=>openTask('links')}/>}
    {!uncertain&&!query.error&&<>
     {!!original&&<Button compact secondary message="Original shipment" disabled={blocked} onPress={()=>switchShipment(original)}/>}
     {!!prior&&<Button compact secondary message="Previous shipment" disabled={blocked} onPress={()=>switchShipment(prior)}/>}
     {!!nextLeg&&<Button compact secondary message="Next shipment" disabled={blocked} onPress={()=>switchShipment(nextLeg)}/>}
    </>}
   </View>
   <TrackingMap compact route={data.route} location={location}/>
   {!uncertain&&!query.error&&<>
    {offerDelivery&&<WorkspaceAction message="Add another delivery" icon="boxes" onPress={()=>void prepare('delivery')}/>}
    {offerHandover&&<WorkspaceAction message="Add a handover" icon="repeat" onPress={()=>void prepare('handover')}/>}
    {busy&&(offerDelivery||offerHandover)&&<LoadingSpinner size="small" accessibilityLabel="Loading Tracking"/>}
   </>}
   {locationCopy&&<View style={{gap:3}}><Text style={{fontSize:13,lineHeight:19,fontWeight:'600',color:palette.ink}}>{locationCopy.headline}</Text><Copy>{locationCopy.details}</Copy></View>}
   {!!data.continuityTerms?.accepted&&<TrackingContinuityStatus compact session={data}/>}
   {!uncertain&&!query.error&&<Button compact secondary message="Refresh Tracking" disabled={blocked} busy={query.refreshing} onPress={()=>void refresh()}/ >}
  </ScrollView></WorkspaceTaskPane>
  <TrackingDetailTask active={active==='details'} title="Shipment details" reference={data.reference} disabled={blocked} onBack={overview}>
   {feedback}<WorkspaceFact message="Cargo" value={data.cargoSummary}/>
   {driverReference&&<WorkspaceFact message="Driver’s shipment reference" value={driverReference}/>}
   {!!data.pickupDate&&<WorkspaceFact message={data.pickupDate===data.deliveryDate?'Pickup and delivery':'Pickup'} value={formatDeviceDate(data.pickupDate,locale,false)}/>}
   {!!data.deliveryDate&&data.pickupDate!==data.deliveryDate&&<WorkspaceFact message="Delivery" value={formatDeviceDate(data.deliveryDate,locale,false)}/>}
   {active==='details'&&workspaceId&&data.workspaceId===workspaceId&&selectedTeam?.id===workspaceId&&selectedTeam.permissions.tracking?<>
    {data.vehicleUse&&<WorkspaceFact message="Vehicle use" value={t(vehicleUseLabel(data.vehicleUse))}/>}
    {!data.vehicleUse&&data.dispatchOperation&&data.dispatchOperation!=='GENERAL'&&<WorkspaceFact message="Shipment type" value={t(dispatchOperationLabels[data.dispatchOperation])}/>}
    <PrivateTrackingStops target={{sessionId,workspaceId}} route={data.route}/>
   </>:<CityStops route={data.route}/>}
   <PartialLoadWarning value={data.partialLoadOwners}/>
   {hasAgreement&&<WorkspaceAction message="Tracking agreement" icon="document" onPress={()=>openTask('agreement')}/>}
   <TrackingActivityButton target={{sessionId}} reference={data.reference} recordError={activityRecordError}/>
   {canManageTeam&&data.shipmentId&&<TrackingTeamAccess shipmentId={data.shipmentId} businesses={businesses} endpoint={`${path}/sharing`}/>}
   {canReview&&current!=='COMPLETED'&&<WorkspaceAction message="Review" icon="check" onPress={()=>openTask('review')}/>}
   {showSupport&&<AppLink message="Ask Support about this shipment" href={{pathname:'/support',params:{category:'LOAD_TRACKING',trackingSession:data.id}}} style={{minHeight:44,paddingVertical:12,color:palette.bluePressed}}/>}
  </TrackingDetailTask>
  {active==='receipt'&&<TrackingDetailTask active title="Record handover" reference={data.reference} disabled={blocked} onBack={overview}>
   {feedback}
   {!!data.priorReference&&<WorkspaceFact message="Handover" value={data.priorReference}/>}
   <WorkspaceFact message="Cargo" value={data.priorCargo||data.cargoSummary}/>
   {issueRecorded?!!data.handoverNote&&<WorkspaceFact message="Handover issue" value={data.handoverNote}/>:
    <Choices value={handover} disabled={blocked||uncertain} options={[{id:'RECEIVED',label:t('Received')},{id:'ISSUE',label:t('Report an issue')}]}
     onChange={value=>{if(value==='RECEIVED'||value==='ISSUE')setHandover(value);}}/>}
   <Field message={handover==='RECEIVED'?'Received by':'What happened?'} value={note}
    onChangeText={text=>setHandoverNotes(previous=>({...previous,[handover]:text}))} maxLength={300} editable={!blocked&&!uncertain}/>
   <Button message={handover==='RECEIVED'?'Confirm receipt':'Report an issue'} busy={busy} disabled={blocked||uncertain||!!query.error||!handoverResult.safeParse({state:handover,note}).success} onPress={()=>void recordReceipt()}/>
  </TrackingDetailTask>}
  {active==='followUp'&&draft&&!!workspaceId&&<TrackingDetailTask active title={draft.handoverFromId?'Add a handover':'Add another delivery'} reference={data.reference} disabled={blocked} onBack={overview}>
   <CreateTrackingSession workspaceId={workspaceId} source={draft} onBusyChange={relatedChanged} onCancel={overview}
    onCreated={saved=>{
     setPane('overview');setDraft(null);
     const destination={pathname:'/business-tracking-task' as const,params:{workspace:workspaceId,id:saved.id,
      ...(draft.assignedVehicleId?{vehicle:draft.assignedVehicleId,search:draft.assignedVehicleNumber||''}:{})}};
     // Only a linked record can navigate directly to this shipment again.
     if(draft.handoverFromId||draft.relatedSessionId)router.replace(destination);
     else router.push(destination);
    }}
    onCheckSaved={()=>router.push('/business-tracking')}/>
  </TrackingDetailTask>}
  <TrackingDetailTask active={active==='progress'} title="Shipment progress" reference={data.reference} disabled={blocked} onBack={overview}>{feedback}{progress}</TrackingDetailTask>
  <TrackingDetailTask active={active==='links'} title="Customer links" reference={data.reference} disabled={blocked} onBack={overview}>{feedback}{!uncertain&&!query.error&&<Button compact secondary message="Refresh Tracking" busy={busy||query.refreshing} onPress={()=>void refresh()}/ >}{canSeeCustomerLinks&&links}</TrackingDetailTask>
  <TrackingDetailTask active={active==='agreement'} title="Tracking agreement" reference={data.reference} backMessage="Shipment details" disabled={blocked} onBack={()=>openTask('details')}>{feedback}{hasAgreement&&agreement}</TrackingDetailTask>
  <TrackingDetailTask active={active==='review'} title={data.tracking?.review?'Your review':'Review your transporter'} reference={data.reference} disabled={blocked} onBack={overview}>{feedback}{canReview&&review}</TrackingDetailTask>
  <TrackingDetailTask active={active==='request'} title="Tracking requests" reference={data.reference} disabled={blocked} onBack={overview}>{feedback}{canRequest&&<TrackingRequests key={data.id} sessionId={data.id} initialQuery={data.assignedVehicleNumber||initialVehicleSearch} initialVehicleId={data.assignedVehicleId||initialVehicleId} onBusyChange={relatedChanged} onRequestStatusChange={setRequestStatus}/>}</TrackingDetailTask>
 </View>;
}

export function TrackingShipmentLinks({shipmentId,workspaceId,agreementOnly=false,directCustomer=false,autoOpen=false,onBusyChange}:{shipmentId:string;workspaceId?:string;agreementOnly?:boolean;directCustomer?:boolean;autoOpen?:boolean;onBusyChange?:(busy:boolean)=>void}){
 const account=useAccount(),request=account.request,[session,setSession]=useState<TrackingSessionView|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),lock=useRef(false),started=useRef(false);
 const open=useCallback(async()=>{
  if(lock.current)return;
  lock.current=true;setBusy(true);onBusyChange?.(true);setError('');
  try{
   const saved=trackingData(await request('/api/tracking/sessions/from-shipment',{shipmentId,...(workspaceId?{workspaceId}:{})}),trackingSessionViewSchema);
   if(saved.shipmentId!==shipmentId||workspaceId&&saved.workspaceId!==workspaceId)throw Error();
   setSession(saved);
  }catch{setError('Could not open Tracking.');}
  finally{lock.current=false;setBusy(false);onBusyChange?.(false);}
 },[onBusyChange,request,shipmentId,workspaceId]);
 useEffect(()=>{if(autoOpen&&!started.current){started.current=true;void open();}},[autoOpen,open]);
 return session?<TrackingSessionManager key={session.id} sessionId={session.id} workspaceId={workspaceId} showSupport={false} sharingOnly directCustomer={directCustomer} agreementOnly={agreementOnly} onBusyChange={onBusyChange}/>:<View style={{gap:12}}><ErrorText message={error}/>{autoOpen&&!error?<LoadingSpinner/>:<Button secondary message={error?'Try again':agreementOnly?'Tracking agreement':'Customer links'} busy={busy} onPress={()=>void open()}/>}</View>;
}
type BusinessTrackingSessionsProps={
 workspaceId?:string;
 onCreate?:()=>void;
 onOpen:(sessionId:string)=>void;
};
export function BusinessTrackingSessions(props:BusinessTrackingSessionsProps){
 const account=useAccount();
 return <BusinessTrackingList key={`${account.session?.user.id||''}:${props.workspaceId||'personal'}`} {...props}/>;
}
function BusinessTrackingList({workspaceId,onCreate,onOpen}:BusinessTrackingSessionsProps){
 const {t}=useLanguage();
 const [page,setPage]=useState(1);
 const [reference,setReference]=useState('');
 const searchBody=useMemo(()=>reference&&workspaceId?{workspaceId,page,reference}:undefined,[workspaceId,page,reference]);
 const path=searchBody?'/api/tracking/sessions/search':`/api/tracking/sessions?page=${page}${workspaceId?`&workspaceId=${workspaceId}`:''}`;
 const query=useAccountQuery<unknown>(path,searchBody);
 function search(next:string){
  const value=next.trim();
  setPage(1);setReference(value);
  if(value===reference&&page===1)void query.reload();
 }
 let data:ReturnType<typeof trackingSessionListSchema.parse>|null=null;
 try{
  if(query.data){
   const list=trackingData(query.data,trackingSessionListSchema);
   if(list.workspaceId===(workspaceId||null))data=list;
  }
 }catch{}
 const error=query.error||(!query.loading&&query.data&&!data?'Could not load Tracking sessions. Please try again.':'');
 useForegroundRefresh(query.refresh,Boolean(data?.sessions.some(trackingSessionIsActive)),TRACKING_REFRESH_INTERVAL_MS);
 return <View style={{gap:12}} testID="tracking-session-list">
  <TrackingListTools collection="sessions" onCreate={onCreate}
    reference={reference} onSearch={workspaceId?search:undefined}
    onRefresh={()=>void query.reload()} busy={query.loading||query.refreshing}/>
  <ErrorText message={error}/>
  {query.loading&&!query.data&&<LoadingSkeleton layout="list"/>}
  {data&&!data.sessions.length&&<><Copy message={reference?'No shipments match that reference.':'No Tracking sessions yet.'}/>{!reference?<PracticeEntry/>:null}</>}
  {data?.sessions.map(session=><Button key={session.id} secondary label={`${session.brokerReference||session.reference} · ${session.cargoSummary} · ${t(trackingManagerStatusMessage(session))}`} onPress={()=>onOpen(session.id)}/>)}
  {data&&data.pageCount>1&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
   <Button compact secondary message="Previous" disabled={page===1||query.loading} onPress={()=>setPage(value=>value-1)}/>
   <Button compact secondary message="Next" disabled={page>=data.pageCount||query.loading} onPress={()=>setPage(value=>value+1)}/>
  </View>}
 </View>;
}
type CreateTrackingProps={
 workspaceId:string;trip?:TrackingTripDraft;source?:DeliveryDraft;
 onCreated:(session:TrackingSessionView)=>void;onCancel:()=>void;onCheckSaved:()=>void;onBusyChange?:(busy:boolean)=>void;
};
export function CreateTrackingSession({workspaceId,trip,source,onCreated,onCancel,onCheckSaved,onBusyChange}:CreateTrackingProps){
 const account=useAccount(),{t,locale}=useLanguage();
 const [pickup,setPickup]=useState<TrackingStopDraft>(()=>source?{label:source.pickup.placeLabel,...source.pickup.input}:trip?.pickup??emptyPlace());
 const [passing,setPassing]=useState<TrackingStopDraft>(()=>trip?.passing??emptyPlace());
 const [delivery,setDelivery]=useState<TrackingStopDraft>(()=>trip?.delivery??emptyPlace());
 const [cargo,setCargo]=useState(source?.cargoDescription??''),[brokerReference,setBrokerReference]=useState('');
 const [pickupDate,setPickupDate]=useState(source?.pickupDate??''),[deliveryDate,setDeliveryDate]=useState(source?.deliveryDate??'');
 const [busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[error,setError]=useState(''),lock=useRef(false);
 const [requestedUse,setRequestedUse]=useState<'EXCLUSIVE'|'SHARED'|undefined>(source?.vehicleUse);
 const [choosingUse,setChoosingUse]=useState(false);
 const bound=!!source?.relatedSessionId;
 const onward=!!source?.handoverFromId;
 const vehicleId=trip?.vehicleId??source?.assignedVehicleId;
 const vehicleNumber=trip?.vehicleNumber??source?.assignedVehicleNumber;
 const [includeTerms,setIncludeTerms]=useState(false);
 const [windowValue,setWindowValue]=useState(String(minimumReportingWindowMinutes));
 const [handlingNote,setHandlingNote]=useState('');
 const team=account.session?.user.selectedBusinessWorkspace;
 const availability=useAccountQuery<{ok:boolean;data:{available:boolean}}>(
  team?.id===workspaceId&&team.permissions.team?'/api/tracking/terms-availability':null
 );
 const canOffer=team?.id===workspaceId&&team.permissions.team&&availability.data?.ok===true&&availability.data.data.available===true;
 const disabled=busy||uncertain;
 const route=[pickup,...(passing.placeRef?[passing]:[]),delivery].map(stopInput);
 const stopError=routeStopError(route,pickupDate,deliveryDate);
 const routeError=stopError==='For stops in the same city, drop a different pin at each stop.'&&missingLockedPickupPin(source,route)
  ?'This pickup was saved without a pin and cannot be changed. Stops in the same city need two pins.'
  :stopError||(requestedUse==='EXCLUSIVE'&&!pickupDate?'Choose a pickup date for exclusive use.':'');
 const [retry,setRetry]=useState<TrackingSessionCreate|null>(null);
 function forgetSavedStop(id:string){
  for(const update of [setPickup,setPassing,setDelivery]){
   update(stop=>stop.saved?.id===id?{...stop,saved:undefined}:stop);
  }
 }
 async function submit(request:TrackingSessionCreate){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');onBusyChange?.(true);
  try{
   const result=await account.request('/api/tracking/sessions',request);
   const session=trackingData(result,trackingSessionViewSchema);
   if(session.workspaceId!==workspaceId)throw Error('Workspace changed');
   setRetry(null);
   onCreated(session);
  }catch(failure){
   const known:Record<string,string>={
    TRACKING_STOP_WINDOW_ORDER:'Choose a later time for the next stop.',
    TRACKING_SAVED_STOP_LIMIT:'The list is full. Turn off “Save this stop” to continue.',
    TRACKING_SAVED_STOP_NOT_FOUND:'This saved stop is no longer available.',
    ROUTE_LOCATIONS_MUST_DIFFER:'Choose different stops.',
    TRACKING_REQUEST_CONFLICT:'Check saved Tracking before starting again.',
    TRACKING_USE_CONFLICT:'This vehicle is unavailable for these dates. Review the trip or choose another vehicle.',
    TRACKING_RELATED_CHANGED:'Check the original vehicle, pickup and dates before adding another delivery.',
    TRACKING_HANDOVER_CHANGED:'Check the previous leg and handover before continuing.',
    TRACKING_HANDOVER_REQUIRED:'Record receipt of the previous leg before assigning this shipment.',
   };
   if(failure instanceof ApiError&&failure.status>=400&&failure.status<500&&failure.status!==408){
    setRetry(null);
    setUncertain(failure.code==='TRACKING_REQUEST_CONFLICT');
    setError(known[failure.code]||failure.message);
   }else{
    // A timeout can mean the server committed. Replay exactly this payload
    // and its UUID, never a subsequently edited form.
    setRetry(request);setUncertain(true);
    setError('We could not confirm the result. Retry or check saved Tracking sessions.');
   }
  }finally{lock.current=false;setBusy(false);onBusyChange?.(false);}
 }

 async function create(){
  if(lock.current||uncertain)return;
  if(passing.label&&!passing.placeRef){setError('Choose the stop from the search results or clear it.');return;}
  if(includeTerms&&!canOffer){
   setIncludeTerms(false);
   setError('GPS reporting agreements are temporarily unavailable.');
   return;
  }
  const reportingWindowMinutes=includeTerms&&canOffer?reportingWindowFromInput(windowValue):null;
  if(includeTerms&&reportingWindowMinutes===null){
   setError('Enter at least 30 whole minutes for the GPS reporting window.');
   return;
  }
  if(routeError)return;
  const input=trackingSessionCreate.safeParse({
   workspaceId,clientRequestId:randomUUID(),cargoDescription:cargo,brokerReference,pickupDate,deliveryDate,route,
   ...(requestedUse?{vehicleUse:requestedUse}:{}),
   ...(source?.relatedSessionId?{relatedSessionId:source.relatedSessionId}:{}),
   ...(source?.handoverFromId?{handoverFromId:source.handoverFromId}:{}),
   ...(reportingWindowMinutes!==null?{continuityTerms:{reportingWindowMinutes,handlingNote:normalizeHandlingNote(handlingNote)}}:{})
  });
  if(!input.success){
   const problem=input.error.issues.find(issue=>['Choose different stops.','Delivery cannot be before pickup.'].includes(issue.message));
   setError(problem?.message||'Check the cities, cargo and delivery date.');
   return;
  }
  await submit(input.data);
 }
 const stopProps={workspaceId,disabled,onRemove:forgetSavedStop};
 const canHandover=team?.id===workspaceId&&team.permissions.capacity&&team.permissions.tracking;
 const routeTime=trip?.timetable&&capacityTripSummary({...trip.timetable,points:[],space:null,locale,t});
 return <Card>
  {!source&&<Title message={trip?'Assign shipment':'Create Tracking session'} />}
  {source&&!bound&&!onward&&<Copy message="Check the pickup and add the next destination."/>}
  {vehicleId&&vehicleNumber?<><Copy>{t('Vehicle')} · {vehicleNumber}</Copy>
   <DispatchVehicleShipments key={trip?.shiftId||trip?.dispatchGroup||'all'} shiftId={trip?.shiftId} groupId={trip?.dispatchGroup} workspaceId={workspaceId} vehicleId={vehicleId} vehicle={vehicleNumber} disabled={disabled} vehicleUse={requestedUse}
    shortcut={!canHandover||bound||onward?undefined:operation=>operation==='LOCAL'?
     <TrackingStopField key="pin" {...stopProps} shortcut="pin" message="Delivery city" kind="DELIVERY" value={delivery} onChange={setDelivery}/>:
     <TrackingStopField key="saved" {...stopProps} shortcut="saved" message="Pickup city" kind="PICKUP" value={pickup} onChange={setPickup}/>}/>
   {trip?.extraStops?<Copy message="Choose one passing-through city for this shipment."/>:null}
  </>:onward?<Copy message="Record receipt of the previous leg before assigning this shipment."/>:<Copy message="Save the route, then choose a vehicle to invite." />}
  <TrackingStopField {...stopProps} disabled={disabled||bound||onward} message="Pickup city" kind="PICKUP" value={pickup} onChange={setPickup}/>
  <TrackingStopField {...stopProps} message="Passing through city (optional)" kind="CONSOLIDATION" value={passing} onChange={setPassing}/>
  {!!passing.placeRef&&canHandover&&
   <Copy message="Changing vehicles here? Set this as the delivery city, then add a handover."/>}
  {Boolean(passing.label)&&<Button secondary message="Remove stop" disabled={disabled} onPress={()=>setPassing(emptyPlace())} />}
  <TrackingStopField {...stopProps} message="Delivery city" kind="DELIVERY" value={delivery} onChange={setDelivery}
   offerHandoverPin={canHandover&&!!pickup.placeRef&&!passing.placeRef&&pickup.placeRef!==delivery.placeRef}/>
  <Field message="Your shipment reference (optional)" value={brokerReference} onChangeText={setBrokerReference} maxLength={80} editable={!disabled} />
  <Field message="Cargo" value={cargo} onChangeText={setCargo} maxLength={500} editable={!disabled} />
  {bound?<WorkspaceFact message="Vehicle use" value={t('Exclusive use for these deliveries')}/>:disabled?
   <WorkspaceFact message="Vehicle use" value={t(vehicleUseLabel(requestedUse))}/>:
   <WorkspaceAction message="Vehicle use" detail={t(vehicleUseLabel(requestedUse))} icon={requestedUse==='EXCLUSIVE'?'exclusive':'boxes'} onPress={()=>setChoosingUse(true)}/>}
  {choosingUse&&!disabled&&!bound&&<MapFilterSheet title="Vehicle use" closeLabel="Close" testID="vehicle-use" icon="boxes" onMap={false} onClose={()=>setChoosingUse(false)}>
   <ScrollView style={{flexShrink:1}} contentContainerStyle={{padding:12}}>
    <Choices value={requestedUse??'ASK'} options={[
     {id:'ASK',label:t('Confirm with transporter')},
     {id:'EXCLUSIVE',label:t('Exclusive use')+' · '+t('No unrelated cargo on this trip.')},
     {id:'SHARED',label:t('Shared space')+' · '+t('Can travel with other customers’ goods.')},
    ]} onChange={value=>{setRequestedUse(value==='ASK'?undefined:vehicleUse.parse(value));setChoosingUse(false);}}/>
   </ScrollView>
  </MapFilterSheet>}
  {routeTime&&<Copy>{routeTime.title} · {routeTime.when}</Copy>}
  <DatePicker message="Expected pickup" value={pickupDate} onChange={setPickupDate} disabled={disabled||bound} required={requestedUse==='EXCLUSIVE'||!!(pickup.windowStart||pickup.windowEnd)} timeZone="Africa/Addis_Ababa" />
  <DatePicker message="Expected delivery" value={deliveryDate} onChange={setDeliveryDate} disabled={disabled} required timeZone="Africa/Addis_Ababa" />
  {canOffer&&<TrackingAgreementFields include={includeTerms} changeInclude={setIncludeTerms}
   windowValue={windowValue} changeWindow={setWindowValue} handlingNote={handlingNote}
   changeHandlingNote={setHandlingNote} disabled={disabled} />}
  {!!vehicleId&&!uncertain&&<Copy message="Tracking starts when the transporter accepts your request."/>}
  <ErrorText message={routeError||error} />
  {uncertain&&retry?<Button message="Retry this shipment" busy={busy} onPress={()=>void submit(retry)}/>:!uncertain?<Button message={onward?'Add a handover':vehicleId||source?'Continue to request':'Create Tracking session'} disabled={!!routeError} busy={busy} onPress={()=>void create()} />:null}
  <Button secondary message={uncertain?'Check saved Tracking':'Cancel'} busy={busy} onPress={uncertain?onCheckSaved:onCancel} />
 </Card>;
}
