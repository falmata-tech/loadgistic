import Link from 'next/link';
import {redirect} from 'next/navigation';
import {Text,Localized} from './localization';
import {requireUser} from '@/lib/auth';
import {getWorkspaceAccess} from '@/lib/workspace.js';
import {readCapacityReviews} from '@/lib/capacity-reviews';
import {CapacityWorkspaceRetry} from './capacity-workspace-retry';
import {capacityReadUnavailable,getProviderCapacityWorkspace} from '@/lib/provider-capacity.js';
import {providerHomeTab,providerHomeTabs,providerWorkspaceCapabilities} from '@/lib/provider-workspace.js';
import {DriverCapacityHome} from './driver-capacity-home';
import {FleetWorkspace} from './provider-fleet-workspace';
import {TransporterDirectory} from './transporter-directory';
import {PracticeEntry} from './practice-entry';
import styles from './provider-home.module.css';

type SearchParams=Record<string,string|string[]|undefined>;
const tabPath:Record<string,string>={capacity:'/app/home',vehicles:'/app/home/vehicles',market:'/app/home/market'};

export async function ProviderHome({requested,searchParams}:{requested?:'vehicles'|'market';searchParams:Promise<SearchParams>}){
 const user=await requireUser(undefined,{allowLimited:true});
 if(user.role==='CUSTOMER')redirect(user.selected_business_workspace?.permissions.capacity?'/':'/app/business/tracking');
 if(!['DRIVER','TRANSPORTER'].includes(user.role))redirect('/workspaces');
 const access=await getWorkspaceAccess(user);
 if(!access.granted)redirect('/app/support');
 const capabilities=providerWorkspaceCapabilities(user),tabs=providerHomeTabs(capabilities);
 const selected=providerHomeTab(capabilities,requested);
 if(selected==='network')redirect('/app/network');
 if(requested&&selected!==requested)redirect('/app/home');
 if(!requested&&selected==='vehicles')redirect(tabPath.vehicles);
 const query=await searchParams;
 let body:React.ReactNode;
 if(selected==='capacity'){
  const plain=(value:unknown)=>JSON.parse(JSON.stringify(value));
  const snapshot=await Promise.all([getProviderCapacityWorkspace(user),readCapacityReviews(user.id)])
   .catch((error:unknown)=>capacityReadUnavailable(error));
  if(!snapshot)return <CapacityWorkspaceRetry/>;
  const [workspace,reviews]=snapshot;
  const vehicles=workspace.vehicles.filter((vehicle:any)=>(!capabilities.currentDrivenVehicleId||vehicle.id===capabilities.currentDrivenVehicleId)&&vehicle.assigned_driver?.id===(capabilities.currentDriverId||user.id));
  const ids=new Set(vehicles.map((vehicle:any)=>vehicle.id));
  // The driving pair is a subset of the owner's roster. Drafts count even
  // before the owner chooses a driver, including on a one-vehicle account.
  const setup=!vehicles.length&&capabilities.canManageFleet
   ?workspace.vehicles.length
    ?{action:'assign' as const,href:`/app/home/vehicles?view=drivers&driver=${user.id}`}
    :{action:'add' as const,href:'/app/fleet/new'}
   :undefined;
  // Capacity access intentionally has no tracking grant. A fleet driver
  // may be authorized to update shipments even when only the owner sets space.
  const trackingActorId=capabilities.drivesTruck&&capabilities.currentDriverId===user.id&&
   vehicles.length===1&&vehicles[0].id===capabilities.currentDrivenVehicleId&&
   (capabilities.ownsProviderAccount||user.can_manage_tracking===true)?user.id:undefined;
  body=<DriverCapacityHome trackingActorId={trackingActorId} setup={setup} practice={vehicles.length?null:<PracticeEntry actorId={user.id} source="driver"/>} review={reviews.find(review=>ids.has(review.vehicleId))} vehicles={plain(vehicles)} capacities={plain(workspace.capacities.filter((capacity:any)=>ids.has(capacity.vehicle_id)))} preferredCoverage={plain(workspace.preferredCoverage.filter((signal:any)=>ids.has(signal.vehicle_id)))} access={plain(workspace.access)} ownsFleet={capabilities.canManageFleet} canUploadPhoto={['DRIVER','TRANSPORTER'].includes(user.role)} query={query as Record<string,string|undefined>} renderedAt={Date.now()}/>;
 }else if(selected==='vehicles'){
  body=<FleetWorkspace searchParams={Promise.resolve(query as Record<string,string|undefined>)} basePath={tabPath.vehicles} embedded/>;
 }else{
  const initialQuery=typeof query.q==='string'?query.q.trim().slice(0,100):'';
  body=<TransporterDirectory viewerHandle={user.username} hideExamples={user.hide_examples} key={JSON.stringify([user.id,initialQuery])} initialQuery={initialQuery} signedIn/>;
 }
 return <div className={styles.home} data-view={selected} data-testid="provider-home">
  {selected==='market'&&tabs.length>0?<Localized as="nav" copy={['aria-label']} aria-label="Home views" className={styles.tabs}>{tabs.map(tab=><Link key={tab.id} href={tabPath[tab.id]}><Text message={tab.label}/></Link>)}</Localized>:null}
  <div className={styles.content}>{body}</div>
 </div>;
}
