
import {Text,Localized} from '@/components/localization';
import type {Metadata} from 'next';
import {redirect} from 'next/navigation';
import {publicPageMetadata} from '@/lib/seo.js';
import {PublicHeader} from '@/components/public-header';
import {TransporterDirectory} from '@/components/transporter-directory';
import {PublicCapacityFeed} from '@/components/public-capacity-feed';
import Link from 'next/link';
import {PrivateCapacityEntry} from '@/components/private-capacity-entry';
import {listPublicCapacityCursor} from '@/lib/capacity-market.js';
import {capacityIntroduction} from '@/lib/platform-copy.js';
import {CAPACITY_FILTER_CHOICES,capacityFilterRecord,type CapacityFilterGroups} from '@/lib/capacity-filter-values.js';
import {getCurrentUser} from '@/lib/auth';
import {getWorkspaceAccess} from '@/lib/workspace.js';
import {listBusinessCapacity} from '@/lib/business-capacity/supabase';
import {privatePhotoFilterValues} from '@/lib/business-capacity/photo-filter.js';
import {BrokerSavedLanes} from '@/components/broker-saved-lanes';
import {savedLaneFilters} from '@/lib/broker-saved-lanes.js';

export const dynamic='force-dynamic';
export async function generateMetadata({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}):Promise<Metadata>{
  const query=await searchParams;
  const privateView=Array.isArray(query.view)?query.view.includes('private'):query.view==='private';
  return publicPageMetadata({path:'/',title:{absolute:'Freight Collaboration and Transport Networks | Loadgistic'},description:capacityIntroduction.webDescription,query,privateView});
}

export default async function HomePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const {loadType:_legacySpaceNeeded,...input}=await searchParams;
  const raw=Object.fromEntries(Object.entries(input).map(([key,value])=>[key,Array.isArray(value)?value[0]:value])) as Record<string,string|undefined>;
  const user=await getCurrentUser({allowLimited:true});
  const privateView=raw.view==='private'||!user&&!raw.view&&Boolean(raw.truck||raw.provider||Object.keys(CAPACITY_FILTER_CHOICES).some(key=>raw[key]));
  const signedOutPrivate=privateView&&!user;
  if(user?.role==='CUSTOMER'&&!privateView&&raw.view!=='directory'){
    const target=new URLSearchParams({view:'private'});
    for(const [key,value] of Object.entries(input))if(key!=='view'){
      for(const item of Array.isArray(value)?value:[value])if(typeof item==='string')target.append(key,item);
    }
    redirect('/?'+target);
  }
  if(user?.active===true&&['DRIVER','TRANSPORTER'].includes(user.role)&&(await getWorkspaceAccess(user)).granted){
    const publicQuery=new URLSearchParams();
    for(const [key,value]of Object.entries(input))for(const item of Array.isArray(value)?value:[value]){
      if(typeof item==='string'&&!(key==='view'&&item==='private'))publicQuery.append(key,item);
    }
    const search=publicQuery.toString();
    redirect(search?`/app/home/market?${search}`:'/app/home');
  }
  const canViewShared=!user||user.role==='CUSTOMER';
  if(privateView&&user&&user.role!=='CUSTOMER')redirect('/');
  let selections:CapacityFilterGroups;let filterError:string|undefined;
  let photoFilters:Partial<ReturnType<typeof privatePhotoFilterValues>>={};
  try{
    selections=capacityFilterRecord(input);
    if(privateView&&user?.role==='CUSTOMER')photoFilters=privatePhotoFilterValues(input);
  }catch{
    filterError='Check your search and vehicle filters.';
    selections=Object.fromEntries(Object.keys(CAPACITY_FILTER_CHOICES).map(key=>[key,Array.isArray(input[key])?'INVALID_CAPACITY_FILTER':raw[key]||''])) as CapacityFilterGroups;
    if(Object.values(input).some(Array.isArray)&&!Object.keys(CAPACITY_FILTER_CHOICES).some(key=>Array.isArray(input[key])))selections.status='INVALID_CAPACITY_FILTER';
  }
  const query={ownerDocs:raw.ownerDocs||'',driverDocs:raw.driverDocs||'',truckDocs:raw.truckDocs||'',q:raw.q||'',provider:raw.provider||'',truck:raw.truck||'',status:raw.status||'',vehicleCategory:raw.vehicleCategory||'',stopOption:raw.stopOption||'',freshness:raw.freshness||'',locationSource:raw.locationSource||'',truckCityPlaceRef:raw.truckCityPlaceRef||'',truckCity:raw.truckCity||'',truckLocationRadiusKm:raw.truckLocationRadiusKm||'',currentAreaPlaceRef:raw.currentAreaPlaceRef||'',currentArea:raw.currentArea||'',currentAreaRadiusKm:raw.currentAreaRadiusKm||'',originPlaceRef:raw.originPlaceRef||'',origin:raw.origin||'',originRadiusKm:raw.originRadiusKm||'',destinationPlaceRef:raw.destinationPlaceRef||'',destination:raw.destination||'',destinationRadiusKm:raw.destinationRadiusKm||'',directionMode:raw.directionMode||'',nearLat:raw.nearLat||'',nearLng:raw.nearLng||'',nearRadiusKm:raw.nearRadiusKm||''};
  const {loadType:_retiredSelection,...visibleSelections}=selections;
  Object.assign(query,visibleSelections);
  const mapQuery={...query,...photoFilters,q:'',...(privateView?{view:'private'}:{})};
  const denied={items:[],hasMore:false,nextCursor:null,pageSize:14,filterError};
  const unavailable={...denied,loadError:'Could not finish loading vehicles. Please try again.'};
  let apiPath='/api/public/capacity',searchApiPath: string|undefined,scope='public';
  let initial;
  let licenceRequired=false;
  if(privateView){
    if(!user){scope='private-preview';initial=filterError?denied:await listPublicCapacityCursor(mapQuery,{pageSize:14}).catch(()=>unavailable);}
    else if(!user.active)redirect('/signup?verified=1');
    else if(user.role==='CUSTOMER'){
      const workspace=user.selected_business_workspace;
      if(!workspace)redirect('/app/business/account');
      if(!workspace.permissions.capacity){
        licenceRequired=workspace.kind==='BROKER';
        if(!licenceRequired)redirect('/app/business/account');
      }
      scope=`${user.id}:${workspace.id}:${workspace.membershipRevision}`;
      apiPath=`/api/business-workspaces/${workspace.id}/capacity`;
      searchApiPath=`${apiPath}/search`;
      initial=filterError||licenceRequired?{...denied,pageSize:100}:await listBusinessCapacity(user.id,workspace.id,mapQuery).catch(()=>({...unavailable,pageSize:100}));
    }else redirect('/');
  }else initial=denied;
  const broker=user?.selected_business_workspace;
  let laneFilters={};
  if(broker?.kind==='BROKER'&&broker.permissions.capacity&&!filterError){
    try{laneFilters=savedLaneFilters(mapQuery);}catch{/* Invalid searches cannot become saved lanes. */}
  }
  return <><PublicHeader user={user}/><main className="public-app-page public-market-workspace public-market-introduced unified-capacity-workspace">
    <header className="market-introduction">
      <h1><Text message={privateView&&user?capacityIntroduction.privateTitle:capacityIntroduction.title}/></h1>
      <p><Text message={privateView&&user?capacityIntroduction.privateDescription:capacityIntroduction.webDescription}/></p>
      {canViewShared?<Localized as="nav" copy={["aria-label"]} className="capacity-view-choice" aria-label="Capacity views">
        <a href={user?'/?view=directory':'/'} aria-current={!privateView?'page':undefined}><Text message="Find Transporters"/></a>
        <a href="/?view=private" aria-current={privateView?'page':undefined}><Text message="Your Private Network"/></a>
      </Localized>:null}
      {broker?.kind==='BROKER'&&broker.permissions.capacity?<BrokerSavedLanes key={broker.id} workspaceId={broker.id} filters={laneFilters} privateMarket={privateView}/>:null}
    </header>
    <div className="capacity-view-body">
      <Localized as="section" copy={["aria-label"]} id="capacity-market" className="container home-market-shell public-market-console" aria-label={privateView?'Your Private Network':'Find Transporters'}><div className="public-capacity-body">{!privateView?<TransporterDirectory key={raw.q} initialQuery={raw.q?.trim().slice(0,100)} business={Boolean(user?.selected_business_workspace?.permissions.capacity)} signedIn={Boolean(user)}/>:signedOutPrivate?<PrivateCapacityEntry><PublicCapacityFeed key={scope} preview apiPath="/api/public/capacity" initial={initial} query={{...mapQuery,q:query.q}}/></PrivateCapacityEntry>:licenceRequired?<div className="card stack"><Text message="Submit your freight broker licence to activate your network."/><Link className="button secondary small" href="/app/business/account"><Text message="Open documents"/></Link></div>:<PublicCapacityFeed key={scope} initial={initial} query={{...mapQuery,q:query.q}} apiPath={apiPath} searchApiPath={searchApiPath}/>}</div></Localized>
    </div>
  </main></>;
}
