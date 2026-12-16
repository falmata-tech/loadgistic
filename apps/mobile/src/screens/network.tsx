import {BusinessCapacitySharing,type BusinessCapacityGrant} from '../components/business-capacity-sharing';
import {AccountVehicleSharing,type AccountVehicleGrant} from '../components/account-vehicle-sharing';
import type {AccountConnection} from '../../../../src/lib/account-directory';
import {AccountDirectoryNative} from '../components/account-directory';
import {PartnerInviteActions} from '../components/partner-invite-actions';
import {WorkspaceAction,WorkspaceTaskHeader,WorkspaceTabs,WorkspaceTaskPane} from '../components/workspace-task';
import {canonicalVehicleNumber} from '../../../../src/lib/vehicle-number.js';
import {capacitySharingLabel} from '../../../../src/lib/capacity-sharing';
import {useLanguage} from '../localization/provider';
import { ProfileSetup } from '../components/profile-setup';
import {useCallback,useEffect,useRef,useState} from 'react';
import {BackHandler} from 'react-native';
import {Redirect,useFocusEffect,useLocalSearchParams} from 'expo-router';
import {networkPartnersIntent} from '../../../../src/lib/network-return-intent.js';
import {withNetworkReturn} from '../navigation/network-return';
import {BusinessPartners} from '../components/business-partners';
import {LogisticsPartnerDirectory} from '../components/logistics-directory';
import { useAccount } from '../session/provider';
import { useAccountQuery } from '../hooks/account-query';
import { Page, Card, Title, Copy, Field, Button, ErrorText, LoadingSkeleton } from '../components/ui';
import {AppLink} from '../components/app-link';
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
  if(query.loading)return <Page><LoadingSkeleton layout="list"/></Page>;
  return <Page><Title message="Manage partners"/>
   {query.data&&<Copy message="Ask your fleet owner to assign a vehicle before sharing capacity."/>}
   {!!query.error&&<><ErrorText message={query.error}/><Button compact secondary message="Retry" onPress={()=>void query.reload()}/></>}
   <LogisticsPartnerDirectory initialQuery={initialQuery}/>
   {!account.session.user.hideExamples&&<AppLink href="/?view=example" message="Explore example vehicles"/>}
  </Page>;
 }
 return <ProviderNetworkWorkspace query={query} sharingRequested={sharingRequested} findRequested={findRequested} initialQuery={initialQuery} vehicle={vehicle}/>;
}
function ProviderNetworkWorkspace({query,sharingRequested,findRequested,initialQuery,vehicle}:{query:ReturnType<typeof useAccountQuery<SharingInventory>>;sharingRequested:boolean;findRequested:boolean;initialQuery:string;vehicle:string}){
 const account=useAccount(),{t}=useLanguage();
 const relationships=useAccountQuery<{items:AccountConnection[];total:number}>('/api/account-connections?view=accepted&page=1');
 const [view,setView]=useState(sharingRequested?'SHARED':findRequested?'FIND':'CONNECTIONS'),[vehicleSearch,setVehicleSearch]=useState(''),[selectedVehicleId,setSelectedVehicleId]=useState(vehicle);
 const sharingLock=useRef(false),[sharingBlocked,setSharingBlocked]=useState(false);
 const lockSharing=(value:boolean)=>{sharingLock.current=value;setSharingBlocked(value);};
 const canInvite=Boolean(account.session?.user.ownsProviderAccount&&!account.session.user.review);
 const vehicles=query.data?.vehicles||[];
 const single=vehicles.length===1;
 const selected=view==='SHARED'?(single&&!selectedVehicleId?vehicles[0]:vehicles.find(vehicle=>vehicle.id===selectedVehicleId||!!selectedVehicleId&&vehicle.platformNumber===canonicalVehicleNumber(selectedVehicleId))):undefined;
 if(!selected&&sharingBlocked)setSharingBlocked(false);
 useEffect(()=>{if(!sharingBlocked)sharingLock.current=false;},[sharingBlocked]);
 const sharingDetailOpen=Boolean(selected);
 const back=useCallback(()=>{
  if(sharingLock.current)return;
  setSelectedVehicleId('');
  if(single)setView('CONNECTIONS');
 },[single]);
 useFocusEffect(useCallback(()=>{
  if(!sharingDetailOpen)return;
  const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{back();return true;});
  return ()=>subscription.remove();
 },[sharingDetailOpen,back]));
 const search=canonicalVehicleNumber(vehicleSearch).toLowerCase();
 const matches=vehicles.filter(vehicle=>`${vehicle.label} ${vehicle.driver||''}`.toLowerCase().includes(search));
 function openView(next:string){
  setView(next);
  if(next==='SHARED'){void query.refresh();}
 }
 if(selected)return <Page key={selected.id}>
  <WorkspaceTaskHeader title={selected.label} subtitle={selected.driver||t('No driver assigned')} backMessage={single?'Manage partners':'Back to vehicles'} disabled={sharingBlocked} onBack={back}/>
  <ErrorText message={query.error}/>
  {!!query.error&&<Button compact secondary message="Retry" onPress={()=>{void query.reload();}}/>}
  <Sharing key={selected.id} truck={selected} reload={query.reloadConfirmed} blocked={sharingBlocked} onLock={lockSharing}/>
 </Page>;
 return <Page key="network">
  <WorkspaceTaskPane active={view!=='INVITATIONS'}>
  <Title message="Manage partners"/>
  <WorkspaceTabs balanced compact value={view} items={[{id:'CONNECTIONS',message:'Connections'},{id:'FIND',message:'Business partners'},{id:'SHARED',message:'Vehicle sharing'}]} onChange={openView}/>
  <WorkspaceTaskPane active={view==='CONNECTIONS'}>
   {canInvite&&<WorkspaceAction message="Invitations" icon="users" onPress={()=>openView('INVITATIONS')}/>}
   <AccountDirectoryNative view="CONNECTIONS" active={view==='CONNECTIONS'} onShareVehicles={()=>openView('SHARED')}/>
   {!account.session?.user.hideExamples&&relationships.data?.total===0?<AppLink href="/?view=example" message="Explore example vehicles"/>:null}
  </WorkspaceTaskPane>
  <WorkspaceTaskPane active={view==='FIND'}>
   <LogisticsPartnerDirectory active={view==='FIND'} initialQuery={initialQuery}/>
  </WorkspaceTaskPane>
  <WorkspaceTaskPane active={view==='SHARED'}>
   <ErrorText message={query.error}/>{query.loading&&<LoadingSkeleton layout="list"/>}
   {!!query.error&&<Button compact secondary message="Retry" onPress={()=>void query.reload()}/>}
   {query.data?.profilePublished===false&&<ProfileSetup published={false}/>}
   {query.data&&vehicles.length===0&&<Copy message="No vehicles to share. Add a vehicle or ask your fleet owner for capacity access."/>}
   {!!vehicles.length&&<>
    <Field message="Find a vehicle" value={vehicleSearch} onChangeText={setVehicleSearch} placeholder={t('Number, model or driver')} maxLength={80}/>
    {matches.map(vehicle=><WorkspaceAction key={vehicle.id} icon="truck" label={vehicle.label} detail={vehicle.driver||t('No driver assigned')} onPress={()=>setSelectedVehicleId(vehicle.id)}/>)}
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
function Sharing({ truck, reload,blocked=false,onLock }: { truck: Truck; reload: () => Promise<boolean>;blocked?:boolean;onLock?:(value:boolean)=>void }) {
 const {t}=useLanguage();
 return <Card><Copy>{t(truck.externallyShareable===false?'Private vehicle':capacitySharingLabel(truck.sharingMode))}</Copy>
  {truck.externallyShareable===false&&<Copy message="Sharing is paused until this vehicle is live and its required documents are verified."/>}
  <AccountVehicleSharing vehicleId={truck.id} legacyEmailSharing={truck.sharingMode==='EXCLUSIVE'} externallyShareable={truck.externallyShareable} grants={truck.accountGrants||[]} reload={reload} blocked={blocked} onLock={onLock}/>
  <BusinessCapacitySharing grants={truck.businessGrants||[]} reload={reload} blocked={blocked} onLock={onLock}/>
 </Card>;
}
