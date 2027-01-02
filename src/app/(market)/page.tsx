import {dispatchAuthority} from '@/lib/tracking-sessions/dispatch-access';
import {networkPartnersIntent,networkLoginHref,networkWorkspaceHref} from '@/lib/network-return-intent.js';
import {PublicSiteIdentity} from '@/components/public-site-identity';

import {Text,Localized} from '@/components/localization';
import type {Metadata} from 'next';
import {redirect} from 'next/navigation';
import {isDispatchQuery,isPublicLanding,legacyDispatchQuery,publicPageMetadata} from '@/lib/seo.js';
import {marketingMetadataCopy} from '@/lib/i18n/marketing-metadata';
import {PublicWorkspaceHeader} from '@/components/public-workspace-header';
import {PartnerPreview} from '@/components/partner-preview';
import {Search,Truck,Network,X} from 'lucide-react';
import {PublicHeader} from '@/components/public-header';
import {TransporterDirectory} from '@/components/transporter-directory';
import {PublicCapacityFeed} from '@/components/public-capacity-feed';
import Link from 'next/link';
import React from 'react';
import {NavigationLink} from '@/components/navigation-link';
import {SurfaceSkeleton} from '@/components/loading-state';
import {managePartnersHref} from '@/lib/partner-workspace.js';
import {BusinessDocuments} from '@/components/business-documents';
import {PrivateCapacityEntry} from '@/components/private-capacity-entry';
import {listPublicCapacityCursor} from '@/lib/capacity-market.js';
import {capacityIntroduction} from '@/lib/platform-copy.js';
import {CAPACITY_FILTER_CHOICES,capacityFilterRecord,type CapacityFilterGroups} from '@/lib/capacity-filter-values.js';
import {profileVehicleNumber} from '@/lib/vehicle-number.js';
import {getCurrentUser,getPrivateCapacityEntryUser} from '@/lib/auth';
import {getWorkspaceAccess} from '@/lib/workspace.js';
import {listBusinessCapacity} from '@/lib/business-capacity/supabase';
import {privatePhotoFilterValues} from '@/lib/business-capacity/photo-filter.js';
import {BrokerSavedLanes} from '@/components/broker-saved-lanes';
import {PracticeEntry} from '@/components/practice-entry';
import {savedLaneFilters} from '@/lib/broker-saved-lanes.js';

type FeedProps=React.ComponentProps<typeof PublicCapacityFeed>;
type InitialCapacity=Promise<FeedProps['initial']>;

async function CapacityMap({result,...props}:Omit<FeedProps,'initial'>&{result:InitialCapacity}){
  return <PublicCapacityFeed {...props} initial={await result}/>;
}

async function EmptyNetworkActions({result,actorId,showExamples}:{result:InitialCapacity;actorId:string;showExamples:boolean}){
  const initial=await result;
  if(initial.items.length||initial.loadError||initial.filterError)return null;
  return <>
    <PracticeEntry actorId={actorId} source="dispatch"/>
    {showExamples?<NavigationLink href="/?view=example" className="button secondary small"><Text message="View dispatch map"/></NavigationLink>:null}
  </>;
}

export const dynamic='force-dynamic';
export async function generateMetadata({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}):Promise<Metadata>{
  const query=await searchParams;
  const partners=(Array.isArray(query.view)?query.view[0]:query.view)==='partners';
  const privateView=partners||isDispatchQuery(query);
  if(partners){
    const copy=await marketingMetadataCopy('Manage partners',capacityIntroduction.webDescription);
    return publicPageMetadata({path:'/',...copy,title:{absolute:`${copy.title} | Loadgistic`},query,privateView});
  }
  const copy=await marketingMetadataCopy(privateView?capacityIntroduction.privatePreviewTitle:capacityIntroduction.title,
    privateView?capacityIntroduction.privatePreviewDescription:capacityIntroduction.searchDescription);
  return publicPageMetadata({path:'/',...copy,title:{absolute:`${copy.title} | Loadgistic`},query,privateView});
}

export default async function HomePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const {loadType:_legacySpaceNeeded,...input}=await searchParams;
  const raw=Object.fromEntries(Object.entries(input).map(([key,value])=>[key,Array.isArray(value)?value[0]:value])) as Record<string,string|undefined>;
  const legacyPrivateLink=legacyDispatchQuery(raw);
  const partnerIntent=raw.partners?networkPartnersIntent(raw.view,raw.partners,raw.partnerQuery,raw.workspace):'';
  const user=raw.view==='private'||legacyPrivateLink?await getPrivateCapacityEntryUser(partnerIntent):await getCurrentUser({allowLimited:true});
  const partnersView=raw.view==='partners';
  if(partnersView&&user)redirect(['CUSTOMER','DRIVER','TRANSPORTER'].includes(user.role)?managePartnersHref():'/app');
  const exampleView=raw.view==='example';
  if(exampleView&&user?.hide_examples)redirect(user.role==='CUSTOMER'?'/?view=private':'/app');
  const privateView=exampleView||raw.view==='private'||!user&&legacyPrivateLink;
  const signedOutPrivate=privateView&&!user;
  const examplePreview=exampleView||signedOutPrivate;
  // A bookmarked demonstration must never stand in for this team's real
  // dispatch group, including the first page after completing sign-in.
  if(!signedOutPrivate)delete input.exampleGroup;
  if(signedOutPrivate&&partnerIntent)redirect(networkLoginHref(partnerIntent));
  if(partnerIntent==='/?view=private&partners=find'&&user?.role==='CUSTOMER'&&user.selected_business_workspace)redirect('/?view=directory');
  if(partnerIntent)redirect(managePartnersHref(raw.partners==='find'?'find':'connections',raw.partnerQuery,raw.workspace));
  const directoryView=raw.view==='directory'||raw.view==='open';
  if(user?.role==='CUSTOMER'&&!privateView&&!directoryView){
    const target=new URLSearchParams({view:'private'});
    for(const [key,value] of Object.entries(input))if(key!=='view'){
      for(const item of Array.isArray(value)?value:[value])if(typeof item==='string')target.append(key,item);
    }
    redirect('/?'+target);
  }
  if(!exampleView&&user?.active===true&&['DRIVER','TRANSPORTER'].includes(user.role)&&(await getWorkspaceAccess(user)).granted){
    if(directoryView){
      const directoryQuery=new URLSearchParams();
      if(raw.q?.trim())directoryQuery.set('q',raw.q.trim().slice(0,100));
      redirect('/app/home/market'+(directoryQuery.size?'?'+directoryQuery:''));
    }
    const publicQuery=new URLSearchParams();
    for(const [key,value]of Object.entries(input))for(const item of Array.isArray(value)?value:[value]){
      if(typeof item==='string'&&!(key==='view'&&item==='private'))publicQuery.append(key,item);
    }
    const search=publicQuery.toString();
    redirect(search?`/app/home/market?${search}`:'/app/home');
  }
  const canViewShared=!user||user.role==='CUSTOMER';
  if(privateView&&!exampleView&&user&&user.role!=='CUSTOMER')redirect('/');
  let selections:CapacityFilterGroups;let filterError:string|undefined;
  let photoFilters:Partial<ReturnType<typeof privatePhotoFilterValues>>={};
  try{
    selections=capacityFilterRecord(privateView?input:{},{business:privateView&&!exampleView&&user?.role==='CUSTOMER',example:signedOutPrivate});
    if(privateView&&((raw.vehicle&&!profileVehicleNumber(raw.vehicle))||
      (raw.truck&&!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(raw.truck))||
      (raw.provider&&!/^[a-z0-9][a-z0-9_-]{1,63}$/i.test(raw.provider))))throw Error('INVALID_CAPACITY_FILTER');
    if(privateView&&!exampleView&&user?.role==='CUSTOMER')photoFilters=privatePhotoFilterValues(input);
  }catch{
    filterError='Check your search and vehicle filters.';
    selections=Object.fromEntries(Object.keys(CAPACITY_FILTER_CHOICES).map(key=>[key,Array.isArray(input[key])?'INVALID_CAPACITY_FILTER':raw[key]||''])) as CapacityFilterGroups;
    if(Object.values(input).some(Array.isArray)&&!Object.keys(CAPACITY_FILTER_CHOICES).some(key=>Array.isArray(input[key])))selections.status='INVALID_CAPACITY_FILTER';
  }
  const query={ownerDocs:raw.ownerDocs||'',driverDocs:raw.driverDocs||'',truckDocs:raw.truckDocs||'',q:raw.q||'',provider:raw.provider||'',vehicle:profileVehicleNumber(raw.vehicle),truck:raw.truck||'',status:raw.status||'',vehicleCategory:raw.vehicleCategory||'',stopOption:raw.stopOption||'',freshness:raw.freshness||'',locationSource:raw.locationSource||'',truckCityPlaceRef:raw.truckCityPlaceRef||'',truckCity:raw.truckCity||'',truckLocationRadiusKm:raw.truckLocationRadiusKm||'',currentAreaPlaceRef:raw.currentAreaPlaceRef||'',currentArea:raw.currentArea||'',currentAreaRadiusKm:raw.currentAreaRadiusKm||'',originPlaceRef:raw.originPlaceRef||'',origin:raw.origin||'',originRadiusKm:raw.originRadiusKm||'',destinationPlaceRef:raw.destinationPlaceRef||'',destination:raw.destination||'',destinationRadiusKm:raw.destinationRadiusKm||'',directionMode:raw.directionMode||'',nearLat:raw.nearLat||'',nearLng:raw.nearLng||'',nearRadiusKm:raw.nearRadiusKm||''};
  const {loadType:_retiredSelection,...visibleSelections}=selections;
  Object.assign(query,visibleSelections);
  const mapQuery={...query,...photoFilters,q:'',...(privateView?{view:exampleView?'example':'private'}:{})};
  const denied={items:[],hasMore:false,nextCursor:null,pageSize:14,filterError};
  const unavailable={...denied,loadError:'Could not finish loading vehicles. Please try again.'};
  let apiPath='/api/public/capacity',searchApiPath: string|undefined,scope='public';
  // Resolve identity and permissions before streaming any scoped content. The
  // map and empty-network actions share a single request, independent of the tabs.
  let result:InitialCapacity=Promise.resolve(denied);
  let verificationRequired=false,capacityDenied=false;
  if(privateView){
    if(!user||exampleView){scope='private-preview';if(!filterError)result=listPublicCapacityCursor(mapQuery,{pageSize:14}).catch(()=>unavailable);}
    else if(!user.active)redirect('/signup?verified=1');
    else if(user.role==='CUSTOMER'){
      const workspace=user.selected_business_workspace;
      if(!workspace)redirect('/app/business/account');
      if(input.workspace!==undefined&&input.workspace!==workspace.id)return <><PublicHeader user={user}/><main className="page stack"><h1><Text message="Dispatch workflow"/></h1><p><Text message="This selection is no longer available in this workspace."/></p><Link className="button secondary" href={networkWorkspaceHref(partnerIntent)}><Text message="Switch workspace"/></Link></main></>;
      if(!workspace.permissions.capacity){
        verificationRequired=['BROKER','SHIPPER'].includes(workspace.kind)&&workspace.permissions.owner;
        capacityDenied=true;
      }
      scope=`${user.id}:${workspace.id}:${workspace.membershipRevision}:${user.hide_examples===true}`;
      apiPath=`/api/business-workspaces/${workspace.id}/capacity`;
      searchApiPath=`${apiPath}/search`;
      if(!filterError&&!capacityDenied)result=listBusinessCapacity(user.id,workspace.id,mapQuery).catch(()=>({...unavailable,pageSize:100}));
    }else redirect('/');
  }
  const broker=user?.selected_business_workspace;
  const discoveryWorkspace=user?.role==='CUSTOMER'&&user.active&&broker&&broker.kind!=='RECEIVER'
    ?{id:broker.id,membershipRevision:broker.membershipRevision}:undefined;
  let laneFilters={};
  if(privateView&&!exampleView&&broker?.kind==='BROKER'&&broker.permissions.capacity&&!filterError){
    try{laneFilters=savedLaneFilters(mapQuery);}catch{/* Invalid searches cannot become saved lanes. */}
  }
  const heading=privateView?<Text message={capacityIntroduction.privateTitle}/>
    :discoveryWorkspace&&broker?broker.name:<Text message={capacityIntroduction.title}/>;
  const previewReturn=exampleView&&user?(user.role==='CUSTOMER'?'/?view=private':['DRIVER','TRANSPORTER'].includes(user.role)?'/app/network':'/'):undefined;
  // A guest is inspecting a partner's vehicle. Resume their own Dispatch
  // workspace after sign-in, without carrying a demo vehicle into it.
  const previewDispatchHref=!user?networkLoginHref(''):undefined;
  const filtered=Boolean(raw.q)||Object.entries(mapQuery).some(([key,value])=>key!=='view'&&Boolean(value));
  const canOfferSetup=!filtered&&!filterError;
  const canSaveLane=broker?.kind==='BROKER'&&broker.permissions.capacity;
  const partnerFilter=privateView&&!exampleView&&!capacityDenied&&!filterError&&raw.provider;
  const unscoped=new URLSearchParams({view:'private'});
  if(partnerFilter){
    // Remove the partner and any linked vehicle together. Keep the journey filters.
    for(const [key,value] of Object.entries(mapQuery)){
      if(value&&!['provider','providers','vehicle','truck'].includes(key))unscoped.set(key,value);
    }
    if(broker)unscoped.set('workspace',broker.id);
  }
  const partnerPath=partnerFilter?<Localized as="nav" copy={['aria-label']} aria-label="Back" className="private-network-path" data-partner-scope="">
    <NavigationLink prefetch={false} href={broker?managePartnersHref('connections','',broker.id):'/?view=partners'}>
      <Text message="Manage partners"/>
    </NavigationLink>
    <span aria-hidden="true">›</span><bdi aria-current="page">@{partnerFilter}</bdi>
    <Link prefetch={false} href={'/?'+unscoped}><X size={17} aria-hidden="true"/><span className="sr-only"><Text message="Show all transporters"/></span></Link>
  </Localized>:null;
  return <>{!privateView&&!partnersView&&!user&&isPublicLanding('/',input)?<PublicSiteIdentity/>:null}<PublicHeader user={user} signUpHref="/signup?audience=BUSINESS" signInFromCapacity={signedOutPrivate||partnersView}/><main className="public-app-page public-market-workspace public-market-introduced unified-capacity-workspace">
    {!user?<PublicWorkspaceHeader>
      <Localized as="nav" copy={["aria-label"]} aria-label="Capacity views">
        <NavigationLink prefetch={false} href="/" aria-current={!privateView&&!partnersView?'page':undefined}>
          <Search aria-hidden="true"/><span data-task-name=""><Text message="Discover Transporters"/></span><span data-task-short="" aria-hidden="true"><Text message="Discover"/></span>
        </NavigationLink>
        <NavigationLink prefetch={false} href="/?view=partners" aria-current={partnersView?'page':undefined}>
          <Network aria-hidden="true"/><span data-task-name=""><Text message="Manage partners"/></span><span data-task-short="" aria-hidden="true"><Text message="Partners"/></span>
        </NavigationLink>
        <NavigationLink prefetch={false} href="/?view=private" aria-current={privateView?'page':undefined}>
          <Truck aria-hidden="true"/><span data-task-name=""><Text message="Dispatch workflow"/></span><span data-task-short="" aria-hidden="true"><Text message="Dispatch"/></span>
        </NavigationLink>
      </Localized>
    </PublicWorkspaceHeader>:<header className="market-introduction" data-navigation-tabs="">
      <h1>{heading}</h1>
      {canViewShared&&!exampleView?<Localized as="nav" copy={["aria-label"]} className="capacity-view-choice" aria-label="Capacity views">
        <NavigationLink prefetch={false} href="/?view=directory" aria-current={!privateView?'page':undefined}><Text message="Discover Transporters"/></NavigationLink>
        <NavigationLink prefetch={false} href="/?view=private" aria-current={privateView?'page':undefined}><Text message="Dispatch workflow"/></NavigationLink>
      </Localized>:null}
      {privateView&&!exampleView&&broker&&user&&(canSaveLane||canOfferSetup)?<div className="private-network-tools">
        {canSaveLane?<BrokerSavedLanes key={broker.id} workspaceId={broker.id} filters={laneFilters}/>:null}
        {canOfferSetup?<React.Suspense key={scope} fallback={null}>
          <EmptyNetworkActions result={result} actorId={user.id} showExamples={!user.hide_examples}/>
        </React.Suspense>:null}
      </div>:null}
      {partnerPath}
    </header>}
    {partnersView?<PartnerPreview/>:<div className="capacity-view-body">
      {!user&&partnerPath}
      <Localized as="section" copy={["aria-label"]} id="capacity-market" className="container home-market-shell public-market-console" aria-label={privateView?'Dispatch workflow':'Discover Transporters'}>
        <div className="public-capacity-body">
          {!privateView?<TransporterDirectory viewerHandle={user?.username} hideExamples={user?.hide_examples}
            workspaceId={broker?.permissions.capacity?broker.id:undefined} discoveryWorkspace={discoveryWorkspace}
            key={JSON.stringify([raw.q,user?.id,discoveryWorkspace,user?.hide_examples])} initialQuery={raw.q?.trim().slice(0,100)}
            business={Boolean(broker?.permissions.capacity)} signedIn={Boolean(user)} workspaceExample={broker?.example}
            canRequestConnection={Boolean(broker?.permissions.team)}/>
          :capacityDenied?verificationRequired&&broker
            ?<BusinessDocuments key={scope} workspaceId={broker.id} canManage verificationRequired activation/>
            :<div className="card stack"><Text message="Your team access does not include that page. Contact your workspace admin."/>
              <Link className="button secondary small" href="/app/business/account"><Text message="Account"/></Link>
            </div>
          :<React.Suspense key={scope} fallback={<SurfaceSkeleton kind="map" label="Loading map"/>}>
            {examplePreview?<PrivateCapacityEntry returnHref={previewReturn}>
              <CapacityMap key={visibleSelections.exampleGroup||''} result={result} preview showExampleGroups={signedOutPrivate} previewDispatchHref={previewDispatchHref} apiPath="/api/public/capacity" query={{...mapQuery,q:query.q}}/>
            </PrivateCapacityEntry>:<CapacityMap result={result} trackingAllowed={!!user&&!!broker&&(await dispatchAuthority(user.id,broker)).allowed}
              query={{...mapQuery,q:query.q}} apiPath={apiPath} searchApiPath={searchApiPath}/>}
          </React.Suspense>}
        </div>
      </Localized>
    </div>}
  </main></>;
}
