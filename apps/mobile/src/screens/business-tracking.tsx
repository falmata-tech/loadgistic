import {businessTrackingListQuery,networkTrackingOrigin,resolveNetworkTracking,type NetworkTrackingOrigin,type TrackingSuggestion} from '../../../../src/lib/tracking-sessions/network-origin.js';
import {partnerApiPath,privatePartnersHref,type PartnerWorkspace} from '../../../../src/lib/partner-workspace.js';
import {formatDeviceDate} from '../localization/device-date';
import {useState} from 'react';
import { Pressable, Text, View } from 'react-native';
import {Redirect,router,useLocalSearchParams} from 'expo-router';
import {useAccount} from '../session/provider';
import {useAccountQuery} from '../hooks/account-query';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import {useLanguage} from '../localization/provider';
import { Page, Title, Copy, Field, Button, ErrorText, palette, LoadingSpinner } from '../components/ui';
import {AppIcon} from '../components/app-icon';
import {TrackingWorkspace} from '../components/tracking-workspace';
import {TrackingSharing} from '../components/tracking-sharing';
import {PartialLoadWarning} from '../components/partial-load-warning';
import {BusinessTrackingSessions} from '../components/tracking-session-manager';
import {PrivateFile} from '../components/private-file';
import {Choices} from '../components/choices';
import {AppLink} from '../components/app-link';
import {TrackingDemoLabel} from '../components/tracking-demo-label';
import {isDemoTrackingShipment,demoTrackingLabel} from '../../../../src/lib/demo-tracking-identity.js';
import {statusLabel} from '../api/tracking';
import {hasPersonalTrackingAccount} from '../navigation/destinations';
import {customerLinkUuid,customerTrackingPage} from '../navigation/customer-app-link';
import {parseBusinessTrackingList,parseBusinessTrackingDetail,type BusinessTrackingList,type BusinessTrackingDetail} from '../api/business-workspaces';
export default function BusinessTracking(){
 const params=useLocalSearchParams(),view=params.view,origin=networkTrackingOrigin(params),initialPage=customerTrackingPage(params.page);
 const account=useAccount(),workspace=account.session?.user.selectedBusinessWorkspace;
 if(account.busy)return <Page><LoadingSpinner/></Page>;
 if(!account.session)return <Redirect href="/account"/>;
 if(account.session.user.role!=='CUSTOMER'&&!hasPersonalTrackingAccount(account.session))return <Redirect href="/workspaces"/>;
 if(origin){
  if(!workspace||origin.kind==='invalid'||workspace.id!==origin.workspace||!workspace.permissions.tracking||origin.kind==='route'&&!workspace.permissions.capacity)return <UnavailableOrigin/>;
  return <NetworkTracking key={`${JSON.stringify(origin)}:${initialPage}`} origin={origin} workspace={workspace} initialPage={initialPage}/>;
 }
 if(!workspace||view==='personal')return <Page><Title message="Tracking"/><BusinessTrackingSessions businesses={account.session.user.businessWorkspaces?.filter(item=>item.permissions.tracking&&item.permissions.team)||[]}/></Page>;
 if(!workspace.permissions.tracking)return <Page><Copy message="Your team access does not include that page. Contact your workspace admin."/></Page>;
 return <Shipments key={`${account.session.user.id}:${workspace.id}:${workspace.membershipRevision}:${initialPage}`} workspaceId={workspace.id} canCreate={workspace.permissions.team} initialPage={initialPage}/>;
}
function UnavailableOrigin(){
 return <Page><Title message="Tracking"/><Copy message="This selection is no longer available in this workspace."/><AppLink href="/?view=private" message="Dispatch Vehicles"/></Page>;
}
function NetworkTracking({origin,workspace,initialPage}:{origin:Exclude<NetworkTrackingOrigin,{kind:'invalid'}>;workspace:PartnerWorkspace;initialPage:number}){
 const {t}=useLanguage();
 const partnerBack=origin.kind==='partner'?<Button secondary label={t('Back')+' · '+t('Manage partners')} onPress={()=>{if(router.canGoBack())router.back();else router.replace(privatePartnersHref('connections','',workspace.id));}}/>:null;
 const path=origin.kind==='route'?'/api/business-workspaces/'+workspace.id+'/capacity?'+(origin.vehicle?'vehicle='+encodeURIComponent(origin.vehicle):'truck='+origin.report):partnerApiPath('/api/account-connections',workspace);
 const query=useAccountQuery(path);
 if(query.loading)return <Page>{partnerBack}<LoadingSpinner/></Page>;
 if(query.error)return <Page>{partnerBack}<ErrorText message={query.error}/><Button secondary message="Retry" onPress={()=>void query.reload()}/></Page>;
 const suggestion=resolveNetworkTracking(origin,workspace,query.data);
 if(!suggestion)return <UnavailableOrigin/>;
 return <Shipments workspaceId={workspace.id} canCreate={workspace.permissions.tracking&&workspace.permissions.team} suggestion={suggestion} partnerBack={partnerBack} initialPage={initialPage}/>;
}
function Shipments({workspaceId,canCreate,suggestion,partnerBack,initialPage}:{workspaceId:string;canCreate:boolean;suggestion?:TrackingSuggestion;partnerBack?:React.ReactNode;initialPage:number}){
 const {t}=useLanguage(),[page,setPage]=useState(initialPage),query=useAccountQuery<BusinessTrackingList>(`/api/business-workspaces/${workspaceId}/tracking?page=${page}`);
 let data:BusinessTrackingList|null=null;let invalid='';try{if(query.data)data=parseBusinessTrackingList(query.data,workspaceId);}catch{invalid=t('Could not load shipment updates. Please try again.');}
 return <Page>{partnerBack}<Title message="Tracking"/>{suggestion&&<View style={{gap:4}}><Title>{suggestion.label}</Title>{!!suggestion.stops.length&&<Copy>{suggestion.stops.join(' → ')}</Copy>}</View>}<AppLink href={{pathname:'/business-tracking',params:{view:'personal'}}} message="Shipments shared with my account"/><BusinessTrackingSessions workspaceId={workspaceId} canCreate={canCreate} initialVehicleSearch={suggestion?.query}/>
  <ErrorText message={query.error||invalid}/>{query.loading&&<LoadingSpinner/>}{!!(query.error||invalid)&&<Button secondary message="Refresh updates" onPress={()=>{void query.reload();}}/>}
  {data?.shipments.map(shipment=><Pressable key={shipment.id} accessibilityRole="button" onPress={()=>router.push({pathname:'/business-shipment',params:{id:shipment.id}})} style={{paddingVertical:17,borderBottomWidth:1,borderColor:palette.border,gap:7}}><View style={{flexDirection:'row',gap:10,alignItems:'center'}}><AppIcon name="route" color={palette.blue}/><Text style={{flex:1,fontSize:16,fontWeight:'700',color:palette.ink}}>{shipment.origin} → {shipment.destination}</Text><AppIcon name="next"/></View>{isDemoTrackingShipment(shipment.id)&&<TrackingDemoLabel/>}<Text style={{fontSize:13,fontWeight:'600',color:palette.blue}}>{t(statusLabel(shipment.status))}</Text><Text style={{fontSize:14,lineHeight:20,color:palette.muted}}>{shipment.cargo}</Text></Pressable>)}
  {data&&!data.total&&<><Copy message="No shipments shared yet"/><Copy message="When a shipment owner shares tracking with your workspace, it will appear here."/></>}
  {data&&data.pageCount>1&&<><Copy>{t('Page {page} of {pages}',{page:data.page,pages:data.pageCount})}</Copy><Button secondary message="Previous" disabled={page===1||query.loading} onPress={()=>setPage(value=>value-1)}/><Button secondary message="Next" disabled={page>=data.pageCount||query.loading} onPress={()=>setPage(value=>value+1)}/></>}
 </Page>;
}
export function BusinessShipment(){
 const account=useAccount(),workspace=account.session?.user.selectedBusinessWorkspace,params=useLocalSearchParams(),{id}=params;
 if(account.busy)return <Page><LoadingSpinner/></Page>;
 if(!account.session||account.session.user.role!=='CUSTOMER'||!workspace)return <Redirect href="/workspaces"/>;
 if(typeof id!=='string'||!customerLinkUuid.test(id)||(params.workspace!==undefined&&params.workspace!==workspace.id))return <Redirect href="/link-unavailable"/>;
 if(!workspace.permissions.tracking)return <Page><Copy message="Your team access does not include that page. Contact your workspace admin."/></Page>;
 const backQuery=params.workspace?new URLSearchParams(businessTrackingListQuery(params,workspace.id)).toString():'';
 const returnHref=params.workspace?'/business-tracking'+(backQuery?'?'+backQuery:''):undefined;
 return <Shipment key={`${account.session.user.id}:${workspace.id}:${workspace.membershipRevision}:${id}`} workspaceId={workspace.id} shipmentId={id} returnHref={returnHref}/>;
}
function Shipment({workspaceId,shipmentId,returnHref}:{workspaceId:string;shipmentId:string;returnHref?:string}){
 const {t,locale}=useLanguage(),account=useAccount(),path=`/api/business-workspaces/${workspaceId}/tracking/${encodeURIComponent(shipmentId)}`,query=useAccountQuery<BusinessTrackingDetail>(path);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[rating,setRating]=useState(''),[note,setNote]=useState(''),[termsAccepted,setTermsAccepted]=useState(false);
 async function act(input:{action:'APPROVE'}|{action:'REVIEW';rating:number;note:string;termsAccepted:true}){
  if(busy)return;setBusy(true);setError('');try{await account.request(`${path}/actions`,input);await query.reload();}
  catch(problem){setError(problem instanceof Error?problem.message:'Could not save. Refresh and try again.');}finally{setBusy(false);}
 }
 let data:BusinessTrackingDetail|null=null;let invalid='';try{if(query.data)data=parseBusinessTrackingDetail(query.data,workspaceId,shipmentId);}catch{invalid=t('Could not load shipment updates. Please try again.');}
 useForegroundRefresh(query.refresh,Boolean(data&& !['COMPLETED','CANCELLED'].includes(data.status)));
 const back=returnHref&&<AppLink message="Tracking" href={returnHref} replace style={{paddingVertical:14,color:palette.blue}}/>;
 if(!data)return <Page>{back}<ErrorText message={query.error||invalid}/>{query.loading?<LoadingSpinner/>:<Button secondary message="Refresh updates" onPress={()=>{void query.reload();}}/>}</Page>;
 return <TrackingWorkspace shipmentId={shipmentId} code={data.code} status={data.status} route={data.route} location={data.location} truck={data.publicTruck} canViewLocation={data.canViewLocation} recordedStatuses={data.events.map(event=>event.status)}>
  {back}<ErrorText message={query.error}/><Copy>{data.cargo}</Copy><PartialLoadWarning value={data.partialLoadOwners}/><Button secondary message="Refresh updates" busy={query.refreshing} onPress={()=>{void query.reload();}}/>
  {data.events.map(event=><View key={event.id} style={{gap:4,paddingVertical:9,borderBottomWidth:1,borderColor:palette.border}}><Text style={{fontWeight:'700',color:palette.ink}}>{t(statusLabel(event.status))}</Text>{isDemoTrackingShipment(shipmentId)&&<TrackingDemoLabel kind="event"/>}<Copy>{formatDeviceDate(event.createdAt,locale)}</Copy>{!!event.note&&<Copy>{event.note}</Copy>}{data.isOwner&&event.hasProof?<PrivateFile label={t(isDemoTrackingShipment(shipmentId)?demoTrackingLabel('proof'):'View photo proof')} load={()=>account.request(`${path}/proof/${event.id}?format=base64`)}/>:null}</View>)}
  {data.isOwner&&<TrackingSharing shipmentId={shipmentId} workspaceId={workspaceId}/>}
  {data.isOwner&&data.canApprove?<View style={{gap:9,paddingVertical:14}}><Title message="Approve unloading"/><Copy message="Check the unloading photo and confirm the shipment has arrived. Your approval completes this shipment."/><ErrorText message={error}/><Button message="Approve unloading" busy={busy} onPress={()=>void act({action:'APPROVE'})}/></View>:null}
  {data.isOwner&&data.canReview?<View style={{gap:9,paddingVertical:14}}><Title message="Review your transporter"/><Choices value={rating} options={[5,4,3,2,1].map(value=>({id:String(value),label:`${value} ${value===1?'star':'stars'}`}))} onChange={setRating} disabled={busy}/><Field message="Review comment (optional)" value={note} onChangeText={setNote} maxLength={1000} editable={!busy} multiline/><Pressable accessibilityRole="checkbox" accessibilityState={{checked:termsAccepted}} onPress={()=>setTermsAccepted(value=>!value)} style={{minHeight:48,flexDirection:'row',gap:9,alignItems:'center'}}><Text style={{fontSize:21,color:palette.blue}}>{termsAccepted?'☑':'☐'}</Text><Copy message="I agree to the Terms and content rules."/></Pressable><AppLink href="/terms" message="Terms"/><ErrorText message={error}/><Button message="Publish review" busy={busy} disabled={!rating||!termsAccepted} onPress={()=>void act({action:'REVIEW',rating:Number(rating),note,termsAccepted:true})}/></View>:data.isOwner&&data.review?<View style={{gap:5,paddingVertical:14}}><Title message="Your review"/><Copy>{data.review.rating} / 5</Copy><Copy>{data.review.note||t('No written comment.')}</Copy></View>:null}
 </TrackingWorkspace>;
}
