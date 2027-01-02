import {customerLinkGuide} from '../../../../src/lib/tracking-sessions/customer-links';
import {formatWeekdayDate} from '../../../../src/lib/date-calendar.js';
import {formatDeviceDate} from '../localization/device-date';
import {useLanguage} from '../localization/provider';
import {locationAreaLabel} from '../localization/location-copy';
import { AppLink } from '../components/app-link';
import { foregroundTrackingDue } from '../location/tracking-area';
import { FilePicker, PrivateFile, uploadBody, useFileSelection } from '../components/private-file';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, Pressable, Text, View } from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { trackingLocationResult } from '../../../../src/lib/tracking-location-controls.js';
import { TRACKING_JOURNEY, trackingIssueRecovery } from '../../../../src/lib/tracking-progress.js';
import { useAccount } from '../session/provider';
import { useAccountQuery } from '../hooks/account-query';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import {TRACKING_SESSION_REFRESH_INTERVAL_MS,trackingShipmentActiveStatus} from '../../../../src/lib/tracking-refresh-policy.js';
import { currentTrackingLocation, statusLabel, type TrackingDetail } from '../api/tracking';
import { ApiError } from '../api/response';
import { captureCapacityLocation } from '../location/capture';
import { privacyRadii } from '../location/privacy';
import { Page, Title, Copy, Card, Field, Button, ErrorText, palette, LoadingSkeleton } from '../components/ui';
import { Choices } from '../components/choices';
import {TrackingWorkspace} from '../components/tracking-workspace';
import {TrackingPartnerForm} from '../components/tracking-partner-form';
import {TrackingShipmentLinks} from '../components/tracking-session-manager';
import {TrackingActivityButton} from '../components/tracking-activity';
import {TrackingCustomerAccess} from '../components/tracking-customer-access';
import {useTrackingActivityOpen} from '../hooks/tracking-activity-open';
import {TrackingDemoLabel} from '../components/tracking-demo-label';
import {demoTrackingLabel,isDemoTrackingShipment} from '../../../../src/lib/demo-tracking-identity.js';
import {ShipmentProofCamera,type ShipmentPhotoProof} from '../components/shipment-proof-camera';
import {WorkspaceAction,WorkspaceFact,WorkspaceTaskHeader,WorkspaceTaskPane} from '../components/workspace-task';
import {PrivateTrackingStops,CityStops} from '../components/private-tracking-stops';
import {AssignedDeliveryRun} from '../components/assigned-delivery-run';
import {TrackingDetailTask} from '../components/tracking-detail-task';
type ShipmentPanel='OVERVIEW'|'DETAILS'|'LOCATION'|'OWNER'|'CUSTOMERS'|'AGREEMENT'|'HISTORY'|'COMPLETION';
export default function ShipmentDetail() {
 const {t}=useLanguage();
 const params = useLocalSearchParams<{ id?: string; from?: string }>(), id = typeof params.id === 'string' ? params.id : '';
 const fromHome=params.from==='driver-home';
 const account = useAccount(), query = useAccountQuery<TrackingDetail>(`/api/mobile/shipments/${encodeURIComponent(id)}`);
 if (account.busy) return <Page><LoadingSkeleton layout="detail" /></Page>;
 if (!account.session) return <Redirect href="/account" />;
 return query.data?<View style={{flex:1}}><Shipment key={account.session.user.id+id} fromHome={fromHome&&query.data.canLocate===true} data={query.data} reload={query.reload} confirmRefresh={query.reloadConfirmed} refresh={query.refresh}/><ErrorText message={query.error}/></View>:<Page>
  {fromHome&&<WorkspaceTaskHeader title={t('Tracking')} backMessage="Home" onBack={()=>leaveShipment(true)}/>}
  <ErrorText message={query.error}/>{!query.error&&<LoadingSkeleton accessibilityLabel="Loading shipment"/>}<Button secondary message="Refresh shipment" onPress={()=>void query.reload()} busy={query.loading}/></Page>;
}
function leaveShipment(fromHome:boolean){
 if(router.canGoBack())router.back();
 else router.replace(fromHome?'/account?tab=capacity':'/shipments');
}
function Shipment({ data:receivedData,fromHome,reload,confirmRefresh,refresh }: { data: TrackingDetail;fromHome:boolean; reload: () => Promise<void>;confirmRefresh:()=>Promise<boolean>;refresh:()=>Promise<void> }) {
 const data={...receivedData,location:currentTrackingLocation(receivedData.location)};
 const {t,locale}=useLanguage();
 const issueProof = useFileSelection(),[cameraProof,setCameraProof]=useState<ShipmentPhotoProof|null>(null);
 const account = useAccount(), [choice, setChoice] = useState({stage:data.status,value:''}), [note, setNote] = useState(''),[appealReason,setAppealReason]=useState('');
 const mutation=useRef<{kind:'STATUS'|'APPEAL';state:'COMMITTED'|'UNKNOWN'}|null>(null);
 const [checkpoint,setCheckpoint]=useState<'COMMITTED'|'UNKNOWN'|null>(null),[checked,setChecked]=useState(false);
 const activityRecordError=useTrackingActivityOpen({shipmentId:data.id,ready:true});
 if(choice.stage!==data.status&&!checkpoint){setChoice({stage:data.status,value:''});setNote('');setCameraProof(null);issueProof.setFile(null);}
 const selected=choice.stage===data.status?choice.value:'';
 const setSelected=(value:string)=>{setChoice({stage:data.status,value});setCameraProof(null);issueProof.setFile(null);setError('');};
 const cameraStatus=selected==='LOADING'||selected==='UNLOADING'?selected:null;
 const lock = useRef(false);
 const [showUpdate,setShowUpdate]=useState(false);
 const [panel,setPanel]=useState<ShipmentPanel>('OVERVIEW'),[relatedBusy,setRelatedBusy]=useState(false),relatedLock=useRef(false);
 const relatedChanged=useCallback((value:boolean)=>{relatedLock.current=value;setRelatedBusy(value);},[]);
 const openTask=(value:ShipmentPanel)=>{if(!lock.current&&!relatedLock.current&&!mutation.current)setPanel(value);};
 const editingUpdate=showUpdate&&data.nextStatuses.length>0;
 const [radius, setRadius] = useState(String(Math.min(10,data.location?.radius || 10))), [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState(''), [feedbackAt, setFeedbackAt] = useState('STATUS');
 // Read owner decisions while this record is visible; never interrupt a draft,
 // camera task or related write. This does not send a status/location update.
 useForegroundRefresh(refresh,trackingShipmentActiveStatus(data.status)&&!showUpdate&&!busy&&!relatedBusy&&!checkpoint,TRACKING_SESSION_REFRESH_INTERVAL_MS);
 const active = useRef(false), generation = useRef(0), lastAttempt = useRef(0), autoUpdate = useRef<() => void>(() => undefined);
 const clearIssueProof=issueProof.setFile;
 const closeUpdate=useCallback(()=>{
  if(lock.current||mutation.current)return;
  setShowUpdate(false);setChoice({stage:data.status,value:''});setNote('');setCameraProof(null);clearIssueProof(null);setError('');
 },[data.status,clearIssueProof]);
 useFocusEffect(useCallback(() => { active.current = true; return () => { active.current = false; generation.current++; setCameraProof(null); }; }, [setCameraProof]));
 useEffect(() => { const listener = AppState.addEventListener('change', state => { if (state !== 'active') {generation.current++;setCameraProof(null);} }); return () => listener.remove(); }, []);
 const visible = (version: number) => active.current && generation.current === version && AppState.currentState === 'active';
 const locationMode = data.mode === 'LOCATION_AND_STATUS';
 const usesGps = locationMode && (data.locationSource || data.location?.source) === 'GPS';
 const usesPhone = locationMode && !usesGps;
 const travelStep = locationMode && ['TO_PICKUP', 'IN_TRANSIT'].includes(selected);
 const needsLocation = usesPhone && travelStep;
 const assignedDriverSteps=['LOADING','UNLOADING',...(locationMode?['TO_PICKUP','IN_TRANSIT']:[])];
 const selectable=data.nextStatuses.filter(status=>data.canLocate||!assignedDriverSteps.includes(status));
 const validChoice=selectable.includes(selected);
 const recovery=data.status==='ISSUE'?trackingIssueRecovery(data.events.map(event=>event.status),selectable):null;
 async function save(action: 'STATUS' | 'LOCATION') {
  if (lock.current || mutation.current || (action === 'LOCATION' && (!usesPhone || !data.canLocate)) ||
      (action === 'STATUS' && travelStep && !data.canLocate)) return;
  setFeedbackAt(action);
  if (action === 'STATUS' && (!validChoice || selected === 'ISSUE' && !note.trim())) { setError('Choose an available step. Add a note when reporting an issue.'); return; }
  if(action==='STATUS'&&cameraStatus&&!cameraProof){setError(t('Take a fresh photo to record loading or unloading.'));return;}
  lock.current = true; setFeedbackAt(action); setBusy(true); setError(''); setMessage(''); const version = generation.current;
  try {
   const location = action === 'LOCATION' || action === 'STATUS' && needsLocation ? await captureCapacityLocation(Number(radius)) : undefined;
   // Never submit a late GPS fix after leaving the screen or locking the phone.
   if (!visible(version)) return;
   const body = action === 'STATUS' ? { action, nextStatus: selected, note, ...(location ? { location } : {}), ...(cameraStatus&&cameraProof?{proofCaptureId:cameraProof.id}:{}) } : { action, location };
   const file=action==='STATUS'?(cameraStatus?cameraProof?.file:selected==='ISSUE'?issueProof.file:null):null;
   if(action==='STATUS'){mutation.current={kind:'STATUS',state:'UNKNOWN'};setCheckpoint('UNKNOWN');setChecked(false);}
   const result = await account.request(`/api/mobile/shipments/${data.id}`, file ? uploadBody(body,file) : body) as { ok?:boolean;recorded?: boolean; reason?: string };
   if (!visible(version)) return;
   if(action==='STATUS'){
    if(result?.ok!==true)throw Error('Could not confirm the change. Refresh before retrying.');
    mutation.current={kind:'STATUS',state:'COMMITTED'};setCheckpoint('COMMITTED');await readPending();
   }else{
    setMessage(trackingLocationResult(result)==='waiting'?'Your recent location is still current. You can update it again shortly.':'Approximate location saved.');await reload();
   }
  } catch (error) {
   if(!visible(version))return;
   if(mutation.current?.state!=='COMMITTED'&&error instanceof ApiError&&[400,401,403,404,409,410,422,429].includes(error.status)){mutation.current=null;setCheckpoint(null);}
   if(mutation.current?.state==='COMMITTED')setError('Your change is saved. Refresh to load the updated details.');
   else if(cameraStatus&&error instanceof ApiError&&['TRACKING_PROOF_CAPTURE_REQUIRED','TRACKING_PROOF_CAPTURE_EXPIRED','TRACKING_PROOF_CAPTURE_CHANGED'].includes(error.code)){
    setCameraProof(null);setError(t(error.message));
   }else setError(`${error instanceof Error ? error.message : 'Could not confirm the update.'} Refresh the shipment to check its saved state before trying again.`);
  }
  finally { lock.current = false; setBusy(false); }
 }
 useEffect(() => { autoUpdate.current = () => {
  if (!foregroundTrackingDue({ status: data.status, canLocate: usesPhone && data.canLocate, mode: data.mode, foreground: active.current && AppState.currentState === 'active', busy: lock.current, lastAttempt: lastAttempt.current, lastUpdate: data.location?.updatedAt || '' })) return;
  lastAttempt.current = Date.now(); void save('LOCATION');
 }; });
 useFocusEffect(useCallback(() => {
  autoUpdate.current();
  const interval = setInterval(() => autoUpdate.current(), 10000);
  const listener = AppState.addEventListener('change', state => { if (state === 'active') autoUpdate.current(); });
  return () => { clearInterval(interval); listener.remove(); };
 }, []));
 async function readPending(){
  if(!await confirmRefresh())throw Error('Your change is saved. Refresh to load the updated details.');
  if(!active.current)return;
  if(mutation.current?.state==='COMMITTED'){
   const kind=mutation.current.kind;mutation.current=null;setCheckpoint(null);setChecked(false);
   if(kind==='STATUS'){setSelected('');setNote('');setCameraProof(null);issueProof.setFile(null);setShowUpdate(false);setMessage('Status saved.');}
   else{setAppealReason('');setMessage('Your appeal is saved. The team can review this shipment and its proof.');}
  }else setChecked(true);
 }
 async function refreshPending(){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');
  try{await readPending();}catch{if(active.current)setError(mutation.current?.state==='COMMITTED'?'Your change is saved. Refresh to load the updated details.':'Could not confirm the change. Refresh before retrying.');}
  finally{lock.current=false;setBusy(false);}
 }
 async function appeal(){
  if(lock.current||mutation.current)return;lock.current=true;setBusy(true);setFeedbackAt('APPEAL');setError('');setMessage('');setChecked(false);
  try{
   mutation.current={kind:'APPEAL',state:'UNKNOWN'};setCheckpoint('UNKNOWN');
   const result=await account.request(`/api/mobile/shipments/${data.id}/appeal`,{reason:appealReason}) as {ok?:boolean};
   if(result?.ok!==true)throw Error('Could not confirm the appeal. Refresh before trying again.');
   mutation.current={kind:'APPEAL',state:'COMMITTED'};setCheckpoint('COMMITTED');await readPending();
  }catch(error){
   if(mutation.current?.state!=='COMMITTED'&&error instanceof ApiError&&[400,401,403,404,409,410,422,429].includes(error.status)){mutation.current=null;setCheckpoint(null);}
   if(active.current)setError(mutation.current?.state==='COMMITTED'?'Your change is saved. Refresh to load the updated details.':error instanceof Error?error.message:'Could not confirm the appeal. Refresh before trying again.');
  }finally{lock.current=false;setBusy(false);}
 }

 const feedback = <><ErrorText message={error} />{!!message && <Copy>{t(message)}</Copy>}{checkpoint&&<Button secondary message="Refresh shipment" busy={busy} onPress={()=>void refreshPending()}/>}{checkpoint==='UNKNOWN'&&checked&&<Button secondary message="Resume draft" disabled={busy} onPress={()=>{mutation.current=null;setCheckpoint(null);setChecked(false);setError('');}}/>}</>;
 const updateTask=editingUpdate&&<Modal visible animationType="slide" onRequestClose={closeUpdate}><SafeAreaView accessibilityViewIsModal style={{flex:1,backgroundColor:palette.canvas}}><Page><WorkspaceTaskHeader title={t(validChoice?statusLabel(selected):'Tracking update')} subtitle={data.code} backMessage={validChoice?'Tracking update':'Overview'} disabled={busy||Boolean(checkpoint)} onBack={()=>{if(lock.current||mutation.current)return;if(validChoice)setSelected('');else closeUpdate();}}/><Card>
   {data.route.length>2&&<Copy message="Loading and unloading proof apply to the whole shipment."/>}
   {!data.canLocate&&data.nextStatuses.some(status=>status==='LOADING'||status==='UNLOADING')&&<Copy message="The assigned driver takes the photo and saves the step."/>}
   {!validChoice&&TRACKING_JOURNEY.filter(status=>data.nextStatuses.includes(status)).map(status => {
    const hint=!selectable.includes(status)?'Assigned Driver only':recovery?.last===status?'Last confirmed':recovery?.recommended===status?'Next':null;
    const label=t(statusLabel(status)),disabled=busy||Boolean(checkpoint)||!selectable.includes(status);
    return <Pressable key={status} accessibilityRole="radio" accessibilityLabel={hint?`${label}. ${t(hint)}`:label} accessibilityState={{ checked: selected === status, disabled }} disabled={disabled} onPress={() => setSelected(status)} style={{ padding: 14, minHeight: 60, gap:4, borderWidth: 1, borderRadius: 12, borderColor: selected === status ? palette.blue : palette.border, backgroundColor: selected === status ? '#eaf1ff' : '#fff' }}><Text style={{ color: palette.ink, fontSize: 16, fontWeight: '600' }}>{selected === status ? '● ' : ''}{label}</Text>{hint&&<Copy>{t(hint)}</Copy>}</Pressable>;
   })}
   {!validChoice&&data.nextStatuses.includes('ISSUE') && <Button secondary message="Report an issue" busy={busy} disabled={Boolean(checkpoint)} onPress={() => setSelected('ISSUE')} />}
   {validChoice && <><Field label={t(selected === 'ISSUE' ? 'What happened? (required)' : 'Update note (optional)')} value={note} onChangeText={setNote} maxLength={1000} multiline editable={!busy&&!checkpoint} />
    {travelStep && !usesPhone && !data.canLocate && <Copy message="Assigned Driver only"/>}
    {needsLocation && <Copy>{t(data.canLocate ? 'Saving this travel step also shares your approximate phone location.' : 'The assigned driver must save this travel step from their phone.')}</Copy>}
    {cameraStatus&&<><Copy message={cameraProof?'Photo ready':'Fresh photo required'}/><ShipmentProofCamera key={cameraStatus} shipmentId={data.id} status={cameraStatus} proof={cameraProof} onChange={setCameraProof} disabled={busy||Boolean(checkpoint)}/></>}
    {selected==='ISSUE'&&<><Copy message="Photo proof (optional)"/><FilePicker imagesOnly file={issueProof.file} onChange={issueProof.setFile} disabled={busy||Boolean(checkpoint)}/></>}
    <Button label={t('Save: {status}',{status:t(statusLabel(selected))})} busy={busy} disabled={Boolean(checkpoint)||travelStep&&!data.canLocate||Boolean(cameraStatus&&!cameraProof)} onPress={() => { void save('STATUS'); }} /></>}
   {feedbackAt === 'STATUS' && feedback}
  </Card></Page></SafeAreaView></Modal>;
 const blocked=busy||relatedBusy||Boolean(checkpoint);
 const leave=()=>{if(lock.current||relatedLock.current||mutation.current)return;leaveShipment(fromHome);};
 const overview=()=>openTask('OVERVIEW');
 const direct=data.canAddPartner&&account.session?.user.ownsProviderAccount;
 const fleet=account.session?.user.operatingModel==='FLEET_TRANSPORTER';
 const completion=data.status==='UNLOADING'||['COMPLETED','CANCELLED'].includes(data.status)||Boolean(data.appeals?.length)||data.deliveries.some(item=>item.status!=='SENT');
 const controls=<View style={{gap:10}}>
  <WorkspaceTaskHeader title={data.code} backMessage={fromHome?"Home":"Tracking"} disabled={blocked} onBack={leave}/>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{data.nextStatuses.length>0&&<Button compact message="Tracking update" busy={busy} onPress={()=>{if(lock.current||mutation.current)return;setError('');setMessage('');setFeedbackAt('STATUS');setShowUpdate(true);}}/>}<Button compact secondary message="Refresh shipment" onPress={()=>void(checkpoint?refreshPending():reload())} busy={busy}/></View>
  {feedbackAt==='STATUS'&&!!message&&<Copy>{t(message)}</Copy>}
 </View>;
 const actions=<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{panel==='OVERVIEW'&&!['COMPLETED','CANCELLED'].includes(data.status)&&<AssignedDeliveryRun key={data.id+':'+data.status} shipmentId={data.id} fromHome={fromHome} disabled={blocked}/>}
   {direct&&<Button compact secondary message="Customer links" disabled={blocked} onPress={()=>openTask('CUSTOMERS')}/>}<Button compact secondary message="Shipment details" disabled={blocked} onPress={()=>openTask('DETAILS')}/><Button compact secondary message="Shipment progress" disabled={blocked} onPress={()=>openTask('HISTORY')}/>{completion&&<Button compact secondary message="Completion record" disabled={blocked} onPress={()=>openTask('COMPLETION')}/>}</View>;
 return <View style={{flex:1}}>
  <WorkspaceTaskPane active={panel==='OVERVIEW'} fill><TrackingWorkspace presentation="provider" shipmentId={data.id} code={data.code} showReference={false} cargo={data.cargo} status={data.status} route={data.route} location={data.location} truck={data.publicTruck} recoveryNext={recovery?.recommended||undefined} providerControls={controls} overviewActions={actions}>
   {data.status==='UNLOADING'&&data.canLocate&&!data.appeals?.some(item=>item.status==='OPEN')&&<Button compact secondary message="Ask the team to review" onPress={()=>openTask('COMPLETION')}/>}
  </TrackingWorkspace></WorkspaceTaskPane>
  <TrackingDetailTask active={panel==='DETAILS'} title="Shipment details" reference={data.code} disabled={blocked} onBack={overview}>
   <WorkspaceFact message="Cargo" value={data.cargo}/>
   {!!data.pickupDate&&<WorkspaceFact message={data.pickupDate===data.deliveryDate?'Pickup and delivery':'Pickup'} value={formatWeekdayDate(data.pickupDate,locale)}/>}
   {!!data.deliveryDate&&data.pickupDate!==data.deliveryDate&&<WorkspaceFact message="Delivery" value={formatWeekdayDate(data.deliveryDate,locale)}/>}
   {panel==='DETAILS'&&data.status!=='CANCELLED'&&data.status!=='COMPLETED'?
    <PrivateTrackingStops target={{shipmentId:data.id}} route={data.route}/>:<CityStops route={data.route}/>}
   {locationMode&&<WorkspaceAction message="Approximate location" icon="pin" onPress={()=>openTask('LOCATION')}/>}
   <WorkspaceAction message="Shipment owner" icon="user" onPress={()=>openTask('OWNER')}/>
   <WorkspaceAction message="Tracking agreement" icon="document" onPress={()=>openTask('AGREEMENT')}/>
   <TrackingActivityButton target={{shipmentId:data.id}} reference={data.code} recordError={activityRecordError}/>
   {panel==='DETAILS'&&!data.canAddPartner&&<TrackingCustomerAccess target={{shipmentId:data.id}} disabled={blocked} onBusyChange={relatedChanged}/>}
   <AppLink message="Ask Support about this shipment" href={{pathname:'/support',params:{category:'LOAD_TRACKING',trackingShipment:data.id}}}/>
   {data.canRecover&&<AppLink href={{pathname:'/shipment-manage',params:{id:data.id}}} style={{paddingVertical:14,color:palette.blue}} message="Manage shipment"/>}
  </TrackingDetailTask>
  <TrackingDetailTask active={panel==='LOCATION'} title="Approximate location" reference={data.code} backMessage="Shipment details" disabled={blocked} onBack={()=>openTask('DETAILS')}>
   {usesGps&&(data.status==='COMPLETED'||data.status==='CANCELLED'?
    <WorkspaceFact message="Location source" value={t('GPS device')}/>:<>
     <Copy message="This shipment uses the vehicle’s GPS device for location."/>
     <Copy message="This GPS device stays assigned until every shipment using it ends."/>
    </>)}
   <Copy>{data.location?`${locationAreaLabel(data.location.area,t)} · ${t('{radius} km radius',{radius:data.location.radius})}\n${t('Location updated {date}',{date:formatDeviceDate(data.location.updatedAt,locale)})}`:t('No location shared yet.')}</Copy>
   {usesPhone&&data.canLocate&&data.nextStatuses.length>0&&<><Copy message="Location privacy"/><Choices compact value={radius} options={privacyRadii.filter(value=>value<=10).map(value=>({id:String(value),label:`${value} km radius`}))} onChange={setRadius} disabled={busy}/><Copy message="The assigned driver shares an approximate location until unloading is approved. This choice stays with the shipment."/><Button message="Share current location" busy={busy} onPress={()=>void save('LOCATION')}/></>}
   {feedbackAt==='LOCATION'&&feedback}
  </TrackingDetailTask>
  <TrackingDetailTask active={panel==='CUSTOMERS'} title="Customer links" reference={data.code} disabled={blocked} onBack={overview}>
   {direct&&fleet?<TrackingShipmentLinks shipmentId={data.id} directCustomer autoOpen={panel==='CUSTOMERS'} onBusyChange={relatedChanged}/>:direct?<Card>
    <Title>{t(customerLinkGuide.individual)}</Title>
    <Copy>{t(customerLinkGuide.requirements)}</Copy>
    <Copy>{t(customerLinkGuide.partner)}</Copy>
    <Button message="Add partner" onPress={()=>openTask('OWNER')}/>
   </Card>:<Copy>{t(customerLinkGuide.unavailable)}</Copy>}
  </TrackingDetailTask>
  <TrackingDetailTask active={panel==='OWNER'} title="Shipment owner" reference={data.code} backMessage="Shipment details" disabled={blocked} onBack={()=>openTask('DETAILS')}>
   {data.canAddPartner?<TrackingPartnerForm shipmentId={data.id} reload={reload} onBusyChange={relatedChanged}/>:<><Copy message="The shipment owner manages who can follow this shipment."/>{data.recipients.filter(person=>person.owner).map(person=><Copy key={person.id}>{person.email}</Copy>)}{data.deliveries.some(item=>item.status!=='SENT')&&<Copy message="The shipment owner's email is still awaiting delivery."/>}</>}
  </TrackingDetailTask>
  <TrackingDetailTask active={panel==='AGREEMENT'} title="Tracking agreement" reference={data.code} backMessage="Shipment details" disabled={blocked} onBack={()=>openTask('DETAILS')}><TrackingShipmentLinks shipmentId={data.id} agreementOnly autoOpen={panel==='AGREEMENT'} onBusyChange={relatedChanged}/></TrackingDetailTask>
  <TrackingDetailTask active={panel==='HISTORY'} title="Shipment progress" reference={data.code} disabled={blocked} onBack={overview}>
   {data.events.map(event=><View key={event.id} style={{gap:5,paddingVertical:10,borderBottomWidth:1,borderColor:palette.borderSoft}}><Text style={{fontWeight:'700',color:palette.ink}}>{t(statusLabel(event.status))}</Text><Copy>{formatDeviceDate(event.createdAt,locale)}</Copy>{isDemoTrackingShipment(data.id)&&<TrackingDemoLabel kind="event"/>}{!!event.note&&<Copy>{event.note}</Copy>}{event.hasProof&&<>{event.proofCaptureVerification==='CAMERA_ONLY'&&<Copy message="Taken in app"/>}<PrivateFile label={t(isDemoTrackingShipment(data.id)?demoTrackingLabel('proof'):'View photo proof')} load={()=>account.request(`/api/mobile/shipments/${data.id}/proof/${event.id}`)}/></>}</View>)}
  </TrackingDetailTask>
  <TrackingDetailTask active={panel==='COMPLETION'} title="Completion record" reference={data.code} disabled={blocked} onBack={overview}>
   {data.status==='UNLOADING'&&<><Title message={data.canAddPartner?'Ask the team to review':'Waiting for shipment owner approval'}/>{isDemoTrackingShipment(data.id)&&<TrackingDemoLabel kind="approval"/>}<Copy>{t(data.canAddPartner?customerLinkGuide.unloading:'The shipment owner can approve unloading in Tracking. Ask Support about delays or disputes.')}</Copy>{data.canLocate&&!data.appeals?.some(item=>item.status==='OPEN')&&<><Field message="Explain the approval problem" value={appealReason} onChangeText={setAppealReason} multiline maxLength={1000} editable={!busy&&!checkpoint}/><Button message="Ask the team to review" busy={busy} disabled={Boolean(checkpoint)||appealReason.trim().length<5} onPress={()=>void appeal()}/></>}</>}
   {data.appeals?.map(item=><View key={item.id} style={{gap:6}}><Copy>{item.reason} · {t(item.status)}</Copy>{!!item.resolutionNote&&<Copy>{item.resolutionNote}</Copy>}</View>)}
   {data.deliveries.length>0&&<WorkspaceFact message="Email updates" value={t(data.deliveries.some(item=>item.status==='FAILED')?'Delivery failed':data.deliveries.some(item=>item.status!=='SENT')?'Pending':'Sent')}/>}
   {feedbackAt==='APPEAL'&&feedback}
   <AppLink message="Ask Support about this shipment" href={{pathname:'/support',params:{category:'LOAD_TRACKING',trackingShipment:data.id}}}/>
  </TrackingDetailTask>
  {updateTask}
 </View>;
}
