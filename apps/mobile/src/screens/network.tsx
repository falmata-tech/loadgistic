import {BusinessCapacitySharing,type BusinessCapacityGrant} from '../components/business-capacity-sharing';
import {AccountVehicleSharing,type AccountVehicleGrant} from '../components/account-vehicle-sharing';
import {AccountDirectoryNative} from '../components/account-directory';
import {PartnerInviteActions} from '../components/partner-invite-actions';
import {WorkspaceAction,WorkspaceTaskHeader,WorkspaceTabs,WorkspaceTaskPane} from '../components/workspace-task';
import {partnerVehicleAccessLabel} from '../../../../src/lib/capacity-sharing.js';
import {canonicalVehicleNumber} from '../../../../src/lib/vehicle-number.js';
import {useLanguage} from '../localization/provider';
import { ProfileSetup } from '../components/profile-setup';
import {useCallback,useEffect,useRef,useState} from 'react';
import {BackHandler,Pressable,Text,View} from 'react-native';
import {Redirect,router,useFocusEffect,useLocalSearchParams} from 'expo-router';
import {networkPartnersIntent} from '../../../../src/lib/network-return-intent.js';
import {withNetworkReturn} from '../navigation/network-return';
import {BusinessPartners} from '../components/business-partners';
import {LogisticsPartnerDirectory} from '../components/logistics-directory';
import { useAccount } from '../session/provider';
import { useAccountQuery } from '../hooks/account-query';
import { Page, Card, Title, Copy, Field, Button, ErrorText, LoadingSkeleton, palette } from '../components/ui';
type SharingTarget={id:string;name:string};
type Truck = { id: string; label: string; platformNumber?:string; driver: string; sharingMode: string; externallyShareable?:boolean; businessGrants?:BusinessCapacityGrant[]; accountGrants?:AccountVehicleGrant[] };
type SharingInventory={profilePublished:boolean|null;vehicles:Truck[]};
export default function Network() {
 const account=useAccount(),params=useLocalSearchParams<{q?:string;partners?:string;partnerQuery?:string;workspace?:string;view?:string;vehicle?:string}>();
 const view=params.partners==='find'||!params.partners&&params.q?'find':'connections';
 const term=view==='find'?(params.partnerQuery||params.q||''):'';
 const intent=networkPartnersIntent('private',view,term,params.workspace);
 const query=intent&&typeof term==='string'?term.trim():'';
 const target=intent||networkPartnersIntent('private','connections','');
 if (account.busy) return <Page><LoadingSkeleton layout="list" /></Page>;
 if(account.session?.state!=='ACTIVE')return <Redirect href={withNetworkReturn(account.session?'/workspaces?start=business':'/account?from=capacity',target)}/>;
 if(account.session.user.role==='CUSTOMER'){
  const workspace=account.session.user.selectedBusinessWorkspace;
  if(!workspace||params.workspace&&params.workspace!==workspace.id)return <Redirect href={withNetworkReturn('/workspaces',target)}/>;
  if(workspace.kind==='RECEIVER'||!workspace.permissions.capacity&&!workspace.permissions.team)return <Redirect href="/business-account"/>;
  if(view==='find'&&!query&&intent&&workspace.permissions.capacity)return <Redirect href="/?view=directory"/>;
  return <BusinessPartners key={JSON.stringify([workspace.id,workspace.membershipRevision,account.session.user.hideExamples,view,query])} workspace={workspace} initialView={view} initialQuery={query}/>;
 }
 if(!['TRANSPORTER','DRIVER'].includes(account.session.user.role))return <Redirect href={withNetworkReturn('/workspaces',target)}/>;
 const vehicle=params.view==='vehicles'&&typeof params.vehicle==='string'?params.vehicle:'';
 return <ProviderNetwork key={params.view==='vehicles'?`sharing:${vehicle}`:`${view}:${query}`} sharingRequested={params.view==='vehicles'} findRequested={view==='find'} initialQuery={query} vehicle={vehicle}/>;
}
function ProviderNetwork({sharingRequested,findRequested,initialQuery,vehicle}:{sharingRequested:boolean;findRequested:boolean;initialQuery:string;vehicle:string}){
 const account=useAccount();
 const query=useAccountQuery<SharingInventory>('/api/mobile/network');
 if(account.session?.user.operatingModel==='COMPANY_DRIVER'&&!query.data?.vehicles.length){
  if(query.loading)return <Page><Title message="Manage partners"/><LoadingSkeleton layout="list"/></Page>;
  return <Page><Title message="Manage partners"/>
   {query.data&&<Copy message="Ask your fleet owner to assign a vehicle before sharing capacity."/>}
   {!!query.error&&<><ErrorText message={query.error}/><Button compact secondary message="Try again" busy={query.loading||query.refreshing} onPress={()=>void query.reload()}/></>}
   <LogisticsPartnerDirectory initialQuery={initialQuery}/>
  </Page>;
 }
 return <ProviderNetworkWorkspace key={account.session?.user.id} query={query} sharingRequested={sharingRequested} findRequested={findRequested} initialQuery={initialQuery} vehicle={vehicle}/>;
}
function ProviderNetworkWorkspace({query,sharingRequested,findRequested,initialQuery,vehicle}:{query:ReturnType<typeof useAccountQuery<SharingInventory>>;sharingRequested:boolean;findRequested:boolean;initialQuery:string;vehicle:string}){
 const account=useAccount(),{t}=useLanguage();
 const [view,setView]=useState(sharingRequested?'SHARED':findRequested?'FIND':'CONNECTIONS'),[vehicleSearch,setVehicleSearch]=useState(''),[selectedVehicleId,setSelectedVehicleId]=useState(vehicle);
 const [target,setTarget]=useState<SharingTarget|null>(null);
 const sharingLock=useRef(false),[sharingBlocked,setSharingBlocked]=useState(false);
 const lockSharing=(value:boolean)=>{sharingLock.current=value;setSharingBlocked(value);};
 const canInvite=Boolean(account.session?.user.ownsProviderAccount&&!account.session.user.review);
 const vehicles=query.data?.vehicles||[];
 const single=vehicles.length===1;
 const selected=view==='SHARED'?(single&&!selectedVehicleId?vehicles[0]:vehicles.find(vehicle=>vehicle.id===selectedVehicleId||!!selectedVehicleId&&vehicle.platformNumber===canonicalVehicleNumber(selectedVehicleId))):undefined;
 if(!selected&&sharingBlocked)setSharingBlocked(false);
 useEffect(()=>{if(!sharingBlocked)sharingLock.current=false;},[sharingBlocked]);
 const sharingDetailOpen=Boolean(selected);
 // A shortcut from a vehicle goes back to that vehicle, while a choice
 // made here returns to the list. Never infer a match from a stale link.
 const returnToVehicle=Boolean(selected&&vehicle&&selectedVehicleId===vehicle&&router.canGoBack());
 const back=useCallback(()=>{
  if(sharingLock.current)return;
  if(returnToVehicle){router.back();return;}
  setSelectedVehicleId('');
  if(single){setTarget(null);setView('CONNECTIONS');}
 },[returnToVehicle,single]);
 useFocusEffect(useCallback(()=>{
  if(!sharingDetailOpen)return;
  const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{back();return true;});
  return ()=>subscription.remove();
 },[sharingDetailOpen,back]));
 const search=canonicalVehicleNumber(vehicleSearch).toLowerCase();
 const matches=vehicles.filter(vehicle=>`${vehicle.label} ${vehicle.driver||''}`.toLowerCase().includes(search));
 function vehicleDetail(vehicle:Truck){
  // Pending refreshes can retain a previous snapshot. Only describe this
  // partner's access once the latest inventory has been confirmed.
  const driver=vehicle.driver||t('No driver assigned');
  if(!target||query.loading||query.refreshing||query.error||!vehicle.accountGrants)return driver;
  const grant=vehicle.accountGrants.find(item=>item.connectionId===target.id);
  const legacy=vehicle.sharingMode==='EXCLUSIVE'||Boolean(vehicle.businessGrants?.length);
  const status=partnerVehicleAccessLabel(grant,vehicle.externallyShareable,legacy);
  return status?t(status)+' · '+driver:driver;
 }
 function openView(next:string,partner:SharingTarget|null=null){
  if(sharingLock.current)return;
  setTarget(partner);
  setSelectedVehicleId('');
  setVehicleSearch('');
  setView(next);
  if(next==='SHARED'){void query.refresh();}
 }
 if(selected)return <Page compact key={selected.id}>
  <WorkspaceTaskHeader title={selected.label} subtitle={selected.driver||t('No driver assigned')} backMessage={returnToVehicle?'Back':single?'Manage partners':'Back to vehicles'} disabled={sharingBlocked} onBack={back}/>
  <ErrorText message={query.error}/>
  {!!query.error&&<Button compact secondary message="Try again" busy={query.loading||query.refreshing} onPress={()=>{void query.reload();}}/>}
  <Sharing key={selected.id} target={target} clearTarget={()=>setTarget(null)} truck={selected} reload={query.reloadConfirmed} blocked={sharingBlocked} onLock={lockSharing}/>
 </Page>;
 return <Page compact key="network">
  <WorkspaceTaskPane active={view!=='INVITATIONS'}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,paddingHorizontal:5,minHeight:44}}>
   <Text accessibilityRole="header" style={{flexShrink:1,fontSize:20,lineHeight:25,fontWeight:'800',color:palette.ink}}>{t('Manage partners')}</Text>
   {canInvite&&<Pressable accessibilityRole="button" accessibilityLabel={t('Invitations')} onPress={()=>openView('INVITATIONS')} style={{flexShrink:1,minHeight:44,justifyContent:'center'}}>
    <Text style={{fontSize:13,fontWeight:'700',color:palette.bluePressed}}>{t('Invitations')}</Text>
   </Pressable>}
  </View>
  <WorkspaceTabs balanced compact value={view} items={[{id:'CONNECTIONS',message:'Connections'},{id:'SHARED',message:'Vehicle sharing'},{id:'FIND',message:'Discover logistics providers'}]} onChange={openView}/>
  <WorkspaceTaskPane active={view==='CONNECTIONS'}>
   <AccountDirectoryNative view="CONNECTIONS" active={view==='CONNECTIONS'} onShareVehicles={partner=>openView('SHARED',partner)}/>
  </WorkspaceTaskPane>
  <WorkspaceTaskPane active={view==='FIND'}>
   <LogisticsPartnerDirectory active={view==='FIND'} initialQuery={initialQuery}/>
  </WorkspaceTaskPane>
  <WorkspaceTaskPane active={view==='SHARED'}>
   {target&&<Copy>{t('Selected')} · {target.name}</Copy>}
   <ErrorText message={query.error}/>{query.loading&&<LoadingSkeleton layout="list"/>}
   {!!selectedVehicleId&&!!vehicles.length&&!query.loading&&!query.error&&<Copy message="This vehicle is no longer available in your workspace."/>}
   {!!query.error&&<Button compact secondary message="Try again" busy={query.loading||query.refreshing} onPress={()=>void query.reload()}/>}
   {query.data?.profilePublished===false&&<ProfileSetup published={false}/>}
   {query.data&&vehicles.length===0&&<Copy message="No vehicles to share. Add a vehicle or ask your fleet owner for capacity access."/>}
   {!!vehicles.length&&<>
    <Field message="Find a vehicle" value={vehicleSearch} onChangeText={setVehicleSearch} placeholder={t('Number, model or driver')} maxLength={80}/>
    {matches.map(vehicle=><WorkspaceAction key={vehicle.id} icon="truck" label={vehicle.label} detail={vehicleDetail(vehicle)} onPress={()=>setSelectedVehicleId(vehicle.id)}/>)}
    {!matches.length&&<Copy message="No vehicles match this search."/>}
   </>}
  </WorkspaceTaskPane>
  </WorkspaceTaskPane>
  {canInvite&&<WorkspaceTaskPane active={view==='INVITATIONS'}>
   <WorkspaceTaskHeader title={t('Invitations')} backMessage="Manage partners" hardwareBack={view==='INVITATIONS'} onBack={()=>openView('CONNECTIONS')}/>
   <PartnerInviteActions/>
  </WorkspaceTaskPane>}
 </Page>;
}
function Sharing({ truck, target, clearTarget, reload,blocked=false,onLock }: { truck: Truck;target?:SharingTarget|null;clearTarget?:()=>void; reload: () => Promise<boolean>;blocked?:boolean;onLock?:(value:boolean)=>void }) {
 const empty=truck.sharingMode!=='EXCLUSIVE'&&truck.accountGrants?.length===0&&truck.businessGrants?.length===0;
 return <Card>
  <Title message={target?'Vehicle sharing':'Who can see this vehicle'}/>
  {target&&<Copy>{target.name}</Copy>}
  {truck.externallyShareable===false?<Copy message="Sharing is paused until this vehicle is live and its required documents are verified."/>
    :empty&&!target?<Copy message="No private access is active for this vehicle."/>:null}
  <AccountVehicleSharing key={target?.id} targetConnectionId={target?.id} vehicleId={truck.id} legacyEmailSharing={truck.sharingMode==='EXCLUSIVE'} externallyShareable={truck.externallyShareable} grants={truck.accountGrants||[]} reload={reload} blocked={blocked} onLock={onLock}/>
  {target&&clearTarget?<Button compact secondary disabled={blocked} message="Manage vehicle sharing" onPress={clearTarget}/>:<BusinessCapacitySharing grants={truck.businessGrants||[]} reload={reload} blocked={blocked} onLock={onLock}/>}
 </Card>;
}
