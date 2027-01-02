import {useDispatchPermission} from '../hooks/dispatch-permission';
import {businessTrackingListQuery,networkTrackingOrigin,resolveNetworkTracking,type NetworkTrackingOrigin,type TrackingTripDraft} from '../../../../src/lib/tracking-sessions/network-origin.js';
import {partnerApiPath,type PartnerWorkspace} from '../../../../src/lib/partner-workspace.js';
import {nativePartnersHref} from '../navigation/network-return';
import {formatDeviceDate} from '../localization/device-date';
import {useCallback,useRef,useState} from 'react';
import { Pressable, Text, View } from 'react-native';
import {Redirect,router,useLocalSearchParams} from 'expo-router';
import {useAccount} from '../session/provider';
import {useAccountQuery} from '../hooks/account-query';
import {ApiError} from '../api/response';
import {parseConnectionsPage} from '../api/connections';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import {useLanguage} from '../localization/provider';
import { Page, Title, Copy, Field, Button, ErrorText, palette, LoadingSkeleton } from '../components/ui';
import {AppIcon} from '../components/app-icon';
import {TrackingWorkspace} from '../components/tracking-workspace';
import {TrackingSharing} from '../components/tracking-sharing';
import {TrackingActivityButton} from '../components/tracking-activity';
import {useTrackingActivityOpen} from '../hooks/tracking-activity-open';
import {PartialLoadWarning} from '../components/partial-load-warning';
import {BusinessTrackingSessions,CreateTrackingSession,TrackingSessionManager,TrackingShipmentLinks} from '../components/tracking-session-manager';
import {WorkspaceTab,WorkspaceTabs,WorkspaceTaskPane,WorkspaceTaskHeader,WorkspaceFact} from '../components/workspace-task';
import {TrackingDetailTask} from '../components/tracking-detail-task';
import {DeliveryRuns} from '../components/delivery-runs';
import {PrivateFile} from '../components/private-file';
import {Choices} from '../components/choices';
import {AppLink} from '../components/app-link';
import {TrackingDemoLabel} from '../components/tracking-demo-label';
import {isDemoTrackingShipment,demoTrackingLabel} from '../../../../src/lib/demo-tracking-identity.js';
import {statusLabel} from '../api/tracking';
import {hasPersonalTrackingAccount} from '../navigation/destinations';
import {customerLinkUuid,customerTrackingPage} from '../navigation/customer-app-link';
import {trackingSessionId} from '../../../../src/lib/tracking-sessions/contracts';
import {parseBusinessTrackingList,parseBusinessTrackingDetail,type BusinessTrackingList,type BusinessTrackingDetail} from '../api/business-workspaces';
export default function BusinessTracking(){
 const params=useLocalSearchParams(),view=params.view,origin=networkTrackingOrigin(params),initialPage=customerTrackingPage(params.page),initialShared=view==='shared'||initialPage>1;
 const account=useAccount(),workspace=account.session?.user.selectedBusinessWorkspace;
 const dispatch=useDispatchPermission(view!=='personal'?workspace:null);
 if(account.busy)return <Page><LoadingSkeleton layout="list"/></Page>;
 if(!account.session)return <Redirect href="/account"/>;
 if(account.session.user.role!=='CUSTOMER'&&!hasPersonalTrackingAccount(account.session))return <Redirect href="/workspaces"/>;
 if(origin){
  const partnerWorkspace=origin.kind==='partner'&&workspace?.id===origin.workspace&&workspace.kind!=='RECEIVER'&&(workspace.permissions.team||workspace.permissions.capacity)?workspace.id:undefined;
  if(!workspace||origin.kind==='invalid'||workspace.id!==origin.workspace||!workspace.permissions.tracking||origin.kind!=='partner'&&!workspace.permissions.capacity){
   const switchWorkspace=!workspace||(origin.kind!=='invalid'&&workspace.id!==origin.workspace)
    ||(!partnerWorkspace&&!workspace.permissions.tracking&&!workspace.permissions.capacity);
   return <UnavailableOrigin partnerWorkspace={partnerWorkspace} switchWorkspace={switchWorkspace} canDispatch={workspace?.permissions.capacity}/>;
  }
  if(dispatch.loading)return <Page><LoadingSkeleton/></Page>;
  if(dispatch.unavailable)return <DispatchAccessRetry reload={dispatch.reload}/>;
  return <NetworkTracking canCreate={dispatch.allowed} key={JSON.stringify([account.session.user.id,workspace.membershipRevision,origin,initialPage])} origin={origin} workspace={workspace} partnerWorkspace={partnerWorkspace} initialPage={initialPage} initialShared={initialShared}/>;
 }
 if(!workspace||view==='personal')return <Page><Title message="Tracking"/><BusinessTrackingSessions onOpen={id=>router.push(trackingTaskHref({id}))}/></Page>;
 if(!workspace.permissions.tracking)return <Page><Copy message="Your team access does not include that page. Contact your workspace admin."/></Page>;
 return <Shipments key={`${account.session.user.id}:${workspace.id}:${workspace.membershipRevision}:${initialPage}:${initialShared}`} workspaceId={workspace.id} canCreate={dispatch.allowed} retryAccess={dispatch.unavailable?dispatch.reload:undefined} initialPage={initialPage} initialShared={initialShared}/>;
}

function trackingTaskHref({id,workspace,vehicle,search}:{id?:string;workspace?:string;vehicle?:string;search?:string}){
 return {pathname:'/business-tracking-task' as const,params:{...id?{id}:{},...workspace?{workspace}:{},...vehicle?{vehicle}:{},...search?{search}:{}}};
}

function UnavailableOrigin({partnerWorkspace,switchWorkspace=false,canDispatch=false}:{partnerWorkspace?:string;switchWorkspace?:boolean;canDispatch?:boolean}){
 return <Page><Title message="Tracking"/><Copy message="This selection is no longer available in this workspace."/>
  {switchWorkspace?<AppLink href="/workspaces" message="Switch workspace"/>:partnerWorkspace?
   <AppLink href={nativePartnersHref('connections','',partnerWorkspace)} message="Manage partners"/>:canDispatch?
   <AppLink href="/?view=private" message="Dispatch workflow"/>:<AppLink href="/business-tracking" message="Tracking"/>}
 </Page>;
}

function DispatchAccessRetry({reload}:{reload:()=>Promise<void>}){
 return <Page><ErrorText message="Could not load dispatch access."/><Button secondary message="Retry" onPress={()=>void reload()}/></Page>;
}

function NetworkTracking({origin,workspace,canCreate,partnerWorkspace,initialPage,initialShared}:{canCreate:boolean;origin:Exclude<NetworkTrackingOrigin,{kind:'invalid'}>;workspace:PartnerWorkspace;partnerWorkspace?:string;initialPage:number;initialShared:boolean}){
 const {t}=useLanguage();
 const [partnerPage,setPartnerPage]=useState(1);
 // The map filter is a hint. A deleted group should not hide a vehicle still
 // shared with this team, but a denied read must never trigger a second lookup.
 const [removedGroup,setRemovedGroup]=useState(false);
 const group=origin.kind==='partner'||removedGroup?undefined:origin.dispatchGroup;
 const partnerBack=partnerWorkspace?<Button compact secondary label={t('Back')+' · '+t('Manage partners')} onPress={()=>{if(router.canGoBack())router.back();else router.replace(nativePartnersHref('connections','',partnerWorkspace));}}/>:null;
 const path=origin.kind==='partner'?partnerApiPath('/api/account-connections?view=accepted&page='+partnerPage,workspace):'/api/business-workspaces/'+workspace.id+'/capacity?'+(origin.vehicle?'vehicle='+encodeURIComponent(origin.vehicle):'truck='+('report' in origin?origin.report:''));
 const query=useAccountQuery<{items?:unknown[];filterError?:unknown}>(path+(group?'&dispatchGroup='+encodeURIComponent(group):''));
 const retry=<Button compact secondary message="Retry" onPress={()=>void query.reload()}/>;
 if(query.loading||query.error)return <Page>{partnerBack}<Title message="Tracking"/>
  {query.loading?<LoadingSkeleton layout="list"/>:<><ErrorText message={query.error}/>{retry}</>}
 </Page>;
 // The unpaged connections endpoint only returns the newest 100 records,
 // including declined requests. Stop as soon as this exact active partner is found.
 let connections:ReturnType<typeof parseConnectionsPage>|undefined;
 if(origin.kind==='partner'){
  try{connections=parseConnectionsPage(query.data,partnerPage,100);}
  catch{return <Page>{partnerBack}<ErrorText message="Could not load connections. Try again."/>{retry}</Page>;}
 }
 if(group&&Array.isArray(query.data?.items)&&!query.data.items.length&&!query.data.filterError){
  setRemovedGroup(true);
  return <Page><LoadingSkeleton/></Page>;
 }
 const source=removedGroup&&origin.kind!=='partner'?{...origin,dispatchGroup:undefined}:origin;
 const suggestion=resolveNetworkTracking(source,workspace,connections??query.data);
 if(!suggestion&&connections&&connections.page===partnerPage&&partnerPage<connections.pageCount&&partnerPage<10000){
  // Don't let a stale link walk an entire large roster in the background.
  if(partnerPage%3===0)return <Page>{partnerBack}<Title message="Manage partners"/>
   <Copy>{t('Page {page} of {pages}',{page:partnerPage,pages:connections.pageCount})}</Copy>
   <Button message="Next page" onPress={()=>setPartnerPage(partnerPage+1)}/>
  </Page>;
  setPartnerPage(partnerPage+1);
  return <Page><LoadingSkeleton layout="list"/></Page>;
 }
 if(!suggestion)return <UnavailableOrigin partnerWorkspace={partnerWorkspace} canDispatch={workspace.permissions.capacity}/>;
 if(suggestion.trip&&canCreate)return <TrackingCreation workspaceId={workspace.id} trip={suggestion.trip} removedGroup={removedGroup}/>;
 return <Shipments workspaceId={workspace.id} canCreate={canCreate} initialVehicleSearch={suggestion.query} partnerBack={partnerBack} initialPage={initialPage} initialShared={initialShared}/>;
}

const trackingTabs:WorkspaceTab[]=[
 {id:'sessions',message:'Tracking sessions'},
 {id:'runs',message:'Delivery runs'},
 {id:'shared',message:'Shared shipments'},
];

function Shipments({workspaceId,canCreate,initialVehicleSearch,partnerBack,initialPage,initialShared,retryAccess}:{retryAccess?:()=>Promise<void>;workspaceId:string;canCreate:boolean;initialVehicleSearch?:string;partnerBack?:React.ReactNode;initialPage:number;initialShared:boolean}){
 const [pane,setPane]=useState(initialShared?'shared':'sessions');
 return <Page>{partnerBack}<Title message="Tracking"/>
  <WorkspaceTabs balanced compact value={pane} items={trackingTabs} onChange={setPane}/>
  <WorkspaceTaskPane active={pane==='sessions'}>
   {retryAccess?<><ErrorText message="Could not load dispatch access."/><Button secondary compact message="Retry" onPress={()=>void retryAccess()}/></>:null}
   <BusinessTrackingSessions workspaceId={workspaceId} onCreate={canCreate?()=>router.push(trackingTaskHref({workspace:workspaceId,search:initialVehicleSearch})):undefined}
    onOpen={id=>router.push(trackingTaskHref({id,workspace:workspaceId}))}/>
  </WorkspaceTaskPane>
  <WorkspaceTaskPane active={pane==='runs'}>
   <DeliveryRuns workspaceId={workspaceId} active={pane==='runs'} onOpen={id=>router.push(trackingTaskHref({id,workspace:workspaceId}))}/>
  </WorkspaceTaskPane>
  <WorkspaceTaskPane active={pane==='shared'}>
   <SharedShipments workspaceId={workspaceId} initialPage={initialPage}/>
   <AppLink href={{pathname:'/business-tracking',params:{view:'personal'}}} message="Shipments shared with my account"/>
  </WorkspaceTaskPane>
 </Page>;
}

function SharedShipments({workspaceId,initialPage}:{workspaceId:string;initialPage:number}){
 const {t}=useLanguage(),[page,setPage]=useState(initialPage),query=useAccountQuery<BusinessTrackingList>(`/api/business-workspaces/${workspaceId}/tracking?page=${page}`);
 let data:BusinessTrackingList|null=null;let invalid='';try{if(query.data)data=parseBusinessTrackingList(query.data,workspaceId);}catch{invalid=t('Could not load shipment updates. Please try again.');}
 return <View style={{gap:12}} testID="shared-tracking-list">
  <ErrorText message={query.error||invalid}/>{query.loading&&!query.data&&<LoadingSkeleton layout="list"/>}{!!(query.error||invalid)&&<Button compact secondary message="Refresh updates" onPress={()=>{void query.reload();}}/>}
  {data?.shipments.map(shipment=><Pressable key={shipment.id} accessibilityRole="button" onPress={()=>router.push({pathname:'/business-shipment',params:{id:shipment.id,workspace:workspaceId,page:String(page)}})} style={{paddingVertical:17,borderBottomWidth:1,borderColor:palette.border,gap:7}}><View style={{flexDirection:'row',gap:10,alignItems:'center'}}><AppIcon name="route" color={palette.blue}/><Text style={{flex:1,fontSize:16,fontWeight:'700',color:palette.ink}}>{shipment.origin} → {shipment.destination}</Text><AppIcon name="next"/></View>{isDemoTrackingShipment(shipment.id)&&<TrackingDemoLabel/>}<Text style={{fontSize:13,fontWeight:'600',color:palette.blue}}>{t(statusLabel(shipment.status))}</Text><Text style={{fontSize:14,lineHeight:20,color:palette.muted}}>{shipment.cargo}</Text></Pressable>)}
  {data&&!data.total&&<><Copy message="No shipments shared yet"/><Copy message="When a shipment owner shares tracking with your workspace, it will appear here."/></>}
  {data&&data.pageCount>1&&<><Copy>{t('Page {page} of {pages}',{page:data.page,pages:data.pageCount})}</Copy><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Button compact secondary message="Previous" disabled={page===1||query.loading} onPress={()=>setPage(value=>value-1)}/><Button compact secondary message="Next" disabled={page>=data.pageCount||query.loading} onPress={()=>setPage(value=>value+1)}/></View></>}
 </View>;
}

function TrackingCreation({workspaceId,trip,search,removedGroup}:{workspaceId:string;trip?:TrackingTripDraft;search?:string;removedGroup?:boolean}){
 function dismiss(){
  if(!removedGroup&&router.canGoBack())router.back();
  else if(trip)router.replace({pathname:'/',params:{view:'private',workspace:workspaceId,...(trip.dispatchGroup?{dispatchGroup:trip.dispatchGroup}:{})}});
  else router.replace('/business-tracking');
 }
 return <Page>{removedGroup&&<Copy message="The group filter no longer applies to this vehicle."/>}<View testID="tracking-create-task"><CreateTrackingSession workspaceId={workspaceId} trip={trip}
  onCancel={dismiss} onCheckSaved={()=>router.replace('/business-tracking')}
  onCreated={session=>router.replace(trackingTaskHref({id:session.id,workspace:workspaceId,vehicle:trip?.vehicleId,search:trip?.vehicleNumber||search}))}/></View></Page>;
}

export function BusinessTrackingTask(){
 const params=useLocalSearchParams(),account=useAccount(),user=account.session?.user,workspace=user?.selectedBusinessWorkspace;
 const dispatch=useDispatchPermission(params.id===undefined&&workspace?.id===params.workspace?workspace:null);
 if(account.busy)return <Page><LoadingSkeleton layout="list"/></Page>;
 if(!user)return <Redirect href="/account"/>;
 if(user.role!=='CUSTOMER'&&!hasPersonalTrackingAccount(account.session))return <Redirect href="/workspaces"/>;
 if(params.workspace!==undefined&&(!workspace||workspace.id!==params.workspace))return <Redirect href="/link-unavailable"/>;
 const workspaceId=params.workspace===undefined?undefined:workspace?.id;
 if(workspaceId&&!workspace?.permissions.tracking)return <Page><Copy message="Your team access does not include that page. Contact your workspace admin."/></Page>;
 let dispatchOrigin;
 if(params.vehicleId!==undefined||params.dispatchGroup!==undefined){
  const source=trackingSessionId.safeParse(params.vehicleId);
  const group=trackingSessionId.safeParse(params.dispatchGroup);
  if(!workspaceId||!workspace?.permissions.capacity||params.id===undefined||!source.success||
     params.dispatchGroup!==undefined&&!group.success||params.vehicle!==undefined||params.search!==undefined)return <Redirect href="/link-unavailable"/>;
  dispatchOrigin={vehicleId:source.data,...(group.success?{dispatchGroup:group.data}:{})};
 }
 const search=typeof params.search==='string'?params.search.trim().slice(0,80):undefined;
 if(params.id===undefined){
  if(dispatch.loading)return <Page><LoadingSkeleton/></Page>;
  if(dispatch.unavailable)return <DispatchAccessRetry reload={dispatch.reload}/>;
  if(!workspaceId||!dispatch.allowed)return <Redirect href="/business-tracking"/>;
  return <TrackingCreation workspaceId={workspaceId} search={search}/>;
 }
 const id=trackingSessionId.safeParse(params.id);
 if(!id.success)return <Redirect href="/link-unavailable"/>;
 const vehicle=trackingSessionId.safeParse(params.vehicle);
 const businesses=!workspaceId?user.businessWorkspaces?.filter(item=>item.permissions.tracking&&item.permissions.team):undefined;
 return <View style={{flex:1}}><TrackingSessionManager sessionId={id.data} workspaceId={workspaceId} businesses={businesses} dispatchOrigin={dispatchOrigin} initialVehicleId={vehicle.success?vehicle.data:undefined} initialVehicleSearch={search}/></View>;
}
export function BusinessShipment(){
 const account=useAccount(),workspace=account.session?.user.selectedBusinessWorkspace,params=useLocalSearchParams(),{id}=params;
 if(account.busy)return <Page><LoadingSkeleton layout="list"/></Page>;
 if(!account.session||account.session.user.role!=='CUSTOMER'||!workspace)return <Redirect href="/workspaces"/>;
 if(typeof id!=='string'||!customerLinkUuid.test(id)||(params.workspace!==undefined&&params.workspace!==workspace.id))return <Redirect href="/link-unavailable"/>;
 if(!workspace.permissions.tracking)return <Page><Copy message="Your team access does not include that page. Contact your workspace admin."/></Page>;
 const backQuery=new URLSearchParams({...businessTrackingListQuery(params,workspace.id),view:'shared'});
 const returnHref=router.canGoBack()?undefined:'/business-tracking?'+backQuery;
 return <Shipment key={`${account.session.user.id}:${workspace.id}:${workspace.membershipRevision}:${id}`} workspaceId={workspace.id} shipmentId={id} returnHref={returnHref}/>;
}
function Shipment({workspaceId,shipmentId,returnHref}:{workspaceId:string;shipmentId:string;returnHref?:string}){
 const {t,locale}=useLanguage(),account=useAccount(),path=`/api/business-workspaces/${workspaceId}/tracking/${encodeURIComponent(shipmentId)}`,query=useAccountQuery<BusinessTrackingDetail>(path);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[rating,setRating]=useState(''),[note,setNote]=useState(''),[termsAccepted,setTermsAccepted]=useState(false);
 const [readback,setReadback]=useState<''|'SAVED'|'UNKNOWN'>(''),lock=useRef(false);
 const [task,setTask]=useState('overview'),[relatedBusy,setRelatedBusy]=useState(false),relatedLock=useRef(false);
 const relatedChanged=useCallback((value:boolean)=>{relatedLock.current=value;setRelatedBusy(value);},[]);
 const openTask=(value:string)=>{if(!lock.current&&!relatedLock.current)setTask(value);};
 async function refresh(){
  if(lock.current)return;lock.current=true;setBusy(true);
  try{if(await query.reloadConfirmed()){setReadback('');setError('');}}
  finally{lock.current=false;setBusy(false);}
 }
 async function act(input:{action:'APPROVE'}|{action:'REVIEW';rating:number;note:string;termsAccepted:true}){
  if(lock.current||readback)return;lock.current=true;setBusy(true);setError('');
  try{
   const saved=await account.request(`${path}/actions`,input) as {ok?:boolean};
   if(saved?.ok!==true)throw TypeError();
   if(!await query.reloadConfirmed()){setReadback('SAVED');setError(t('Your change was saved. Reload to see the latest details.'));}
  }catch(problem){
   const uncertain=!(problem instanceof ApiError)||[0,408,409].includes(problem.status)||problem.status>=500;
   if(uncertain||problem instanceof ApiError&&[401,403,404,410].includes(problem.status))setReadback('UNKNOWN');
   setError(uncertain?t('Could not confirm this change. Refresh before retrying.'):problem.message);
  }finally{lock.current=false;setBusy(false);}
 }
 let data:BusinessTrackingDetail|null=null;let invalid='';try{if(query.data)data=parseBusinessTrackingDetail(query.data,workspaceId,shipmentId);}catch{invalid=t('Could not load shipment updates. Please try again.');}
 const activityRecordError=useTrackingActivityOpen({shipmentId,ready:data?.isOwner===true});
 useForegroundRefresh(query.refresh,Boolean(data&& !['COMPLETED','CANCELLED'].includes(data.status)));
 const leave=()=>{if(lock.current||relatedLock.current)return;if(returnHref)router.replace(returnHref);else if(router.canGoBack())router.back();else router.replace('/business-tracking?view=shared');};
 if(!data)return <Page><Button secondary message="Tracking" onPress={leave}/><ErrorText message={query.error||invalid}/>{query.loading?<LoadingSkeleton/>:<Button secondary message="Refresh updates" onPress={()=>{void query.reload();}}/>}</Page>;
 const allowed=['overview','details','progress',...(data.isOwner?['links','agreement']:[]),...(data.isOwner&&(data.canReview||data.review)?['review']:[])],active=allowed.includes(task)?task:'overview';
 const blocked=busy||relatedBusy,overview=()=>openTask('overview');
 const feedback=<><ErrorText message={query.error}/><ErrorText message={error}/>{readback&&<Button secondary message="Refresh updates" busy={busy} onPress={()=>void refresh()}/>}</>;
 const latestUnloading=data.events.filter(event=>event.status==='UNLOADING'&&event.hasProof).sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt))[0];
 const controls=<WorkspaceTaskHeader title={data.code} backMessage="Tracking" disabled={blocked} onBack={leave}/>;
 const primary=<View style={{gap:10}}>{feedback}
  {data.isOwner&&data.canApprove&&<>{latestUnloading&&<PrivateFile label={t('View photo proof')} load={()=>account.request(`${path}/proof/${latestUnloading.id}?format=base64`)}/>}<Button message="Approve unloading" disabled={!!readback} busy={busy} onPress={()=>void act({action:'APPROVE'})}/></>}
  {data.isOwner&&(data.canReview||data.review)&&<Button compact message={data.review?'Your review':'Review your transporter'} onPress={()=>openTask('review')}/>}
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Button compact secondary message="Shipment details" disabled={blocked} onPress={()=>openTask('details')}/><Button compact secondary message="Shipment progress" disabled={blocked} onPress={()=>openTask('progress')}/>{data.isOwner&&<Button compact secondary message="Customer links" disabled={blocked} onPress={()=>openTask('links')}/>}</View>
 </View>;
 return <View style={{flex:1}}>
  <WorkspaceTaskPane active={active==='overview'} fill><TrackingWorkspace presentation="owner" shipmentId={shipmentId} code={data.code} showReference={false} cargo={data.cargo} status={data.status} route={data.route} location={data.location} truck={data.publicTruck} canViewLocation={data.canViewLocation} providerControls={controls} overviewActions={primary}>
   {!readback&&<Button compact secondary message="Refresh updates" busy={query.refreshing} disabled={blocked} onPress={()=>void refresh()}/>}
  </TrackingWorkspace></WorkspaceTaskPane>
  <TrackingDetailTask active={active==='details'} title="Shipment details" reference={data.code} disabled={blocked} onBack={overview}>
   {feedback}<WorkspaceFact message="Cargo" value={data.cargo}/>{data.route.map((point,index)=><WorkspaceFact key={point.placeRef+index} message={index===0?'Pickup city':index===data.route.length-1?'Delivery city':'Passing through city'} value={point.label}/>)}
   <PartialLoadWarning value={data.partialLoadOwners}/>
   {data.isOwner&&<><Button secondary message="Tracking agreement" onPress={()=>openTask('agreement')}/><TrackingActivityButton target={{shipmentId}} reference={data.code} recordError={activityRecordError}/></>}
   <AppLink message="Ask Support about this shipment" href={{pathname:'/support',params:{category:'LOAD_TRACKING',trackingShipment:shipmentId}}}/>
  </TrackingDetailTask>
  <TrackingDetailTask active={active==='progress'} title="Shipment progress" reference={data.code} disabled={blocked} onBack={overview}>
   {feedback}{data.events.map(event=><View key={event.id} style={{gap:4,paddingVertical:10,borderBottomWidth:1,borderColor:palette.border}}><Text style={{fontWeight:'700',color:palette.ink}}>{t(statusLabel(event.status))}</Text>{isDemoTrackingShipment(shipmentId)&&<TrackingDemoLabel kind="event"/>}<Copy>{formatDeviceDate(event.createdAt,locale)}</Copy>{!!event.note&&<Copy>{event.note}</Copy>}{data.isOwner&&event.hasProof?<>{event.proofCaptureVerification==='CAMERA_ONLY'&&<Copy message="Taken in app"/>}<PrivateFile label={t(isDemoTrackingShipment(shipmentId)?demoTrackingLabel('proof'):'View photo proof')} load={()=>account.request(`${path}/proof/${event.id}?format=base64`)}/></>:null}</View>)}
  </TrackingDetailTask>
  <TrackingDetailTask active={active==='links'} title="Customer links" reference={data.code} disabled={blocked} onBack={overview}>{data.isOwner&&<TrackingSharing shipmentId={shipmentId} workspaceId={workspaceId} autoOpen={active==='links'} onBusyChange={relatedChanged}/>}</TrackingDetailTask>
  <TrackingDetailTask active={active==='agreement'} title="Tracking agreement" reference={data.code} backMessage="Shipment details" disabled={blocked} onBack={()=>openTask('details')}>{data.isOwner&&<TrackingShipmentLinks shipmentId={shipmentId} workspaceId={workspaceId} agreementOnly autoOpen={active==='agreement'} onBusyChange={relatedChanged}/>}</TrackingDetailTask>
  <TrackingDetailTask active={active==='review'} title={data.review?'Your review':'Review your transporter'} reference={data.code} disabled={blocked} onBack={overview}>
   {feedback}{data.isOwner&&data.canReview?<View style={{gap:12}}><Copy message="Choose 1–5 stars"/><Choices compact value={rating} options={[5,4,3,2,1].map(value=>({id:String(value),label:String(value)}))} onChange={setRating} disabled={busy||!!readback}/><Field message="Review comment (optional)" value={note} onChangeText={setNote} maxLength={1000} editable={!busy&&!readback} multiline/><Pressable accessibilityRole="checkbox" accessibilityState={{checked:termsAccepted,disabled:busy||!!readback}} disabled={busy||!!readback} onPress={()=>setTermsAccepted(value=>!value)} style={{minHeight:48,flexDirection:'row',gap:9,alignItems:'center'}}><Text style={{fontSize:21,color:palette.blue}}>{termsAccepted?'☑':'☐'}</Text><Copy message="I agree to the Terms and content rules."/></Pressable><AppLink href="https://loadgistic.com/terms" target="_blank" message="Terms"/>{!readback&&<Button message="Publish review" busy={busy} disabled={!rating||!termsAccepted} onPress={()=>void act({action:'REVIEW',rating:Number(rating),note,termsAccepted:true})}/>}</View>:data.isOwner&&data.review?<View style={{gap:5}}><Copy>{data.review.rating} / 5</Copy><Copy>{data.review.note||t('No written comment.')}</Copy></View>:null}
  </TrackingDetailTask>
 </View>;
}
