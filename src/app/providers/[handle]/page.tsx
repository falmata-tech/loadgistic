import {networkVehicleIntent,networkLoginHref,networkProviderIntent,networkWorkspaceHref} from '@/lib/network-return-intent.js';
import {cache} from 'react';
import {matchesProfileVehicle,profileVehicleNumber} from '@/lib/vehicle-number.js';
import type {Metadata} from 'next';
import {privatePageMetadata,publicPageMetadata} from '@/lib/seo.js';

import {Text,Localized} from '@/components/localization';
import {notFound,redirect} from 'next/navigation';
import {ProfileReturnLink} from '@/components/profile-origin-navigation';
import {ExternalLink,FileCheck2,Mail,MapPin,MessageCircle,Network,Phone,Star,Truck} from 'lucide-react';
import {PublicHeader} from '@/components/public-header';
import {ProviderIntroVideo} from '@/components/provider-intro-video';
import {RecordTaskDialog} from '@/components/record-task-dialog';
import profileStyles from '@/components/provider-profile-record.module.css';
import type {TruckDetails} from '@/components/map-truck-details';
import {PublicCapacityFeed} from '@/components/public-capacity-feed';
import {listBusinessCapacity} from '@/lib/business-capacity/supabase';
import {managedBusinessContext} from '@/lib/identity/business-context.js';
import {TransporterDirectory} from '@/components/transporter-directory';
import {VerificationBadges} from '@/components/verification-badges';
import {getPublicProvider} from '@/lib/public-provider.js';
import {coverPosterPath} from '@/lib/provider-cover-video.js';
import {providerStory} from '@/lib/provider-story.js';
import {getCurrentUser,getPrivateCapacityEntryUser} from '@/lib/auth';
import {ContentSafety} from '@/components/content-safety';
import {PublicIdentityImage} from '@/components/public-identity-image';

export const dynamic='force-dynamic';
const publicProfile=cache((handle:string)=>getPublicProvider(handle,{includeVehicleDetails:false}));

export async function generateMetadata({params,searchParams}:{params:Promise<{handle:string}>;searchParams:Promise<Record<string,string|undefined>>}):Promise<Metadata>{
  const {handle}=await params,query=await searchParams;
  if(query.vehicle||query.truck)return privatePageMetadata('Vehicle capacity profile','Vehicle capacity shared privately with your authorized transport network.');
  const normalized=handle.trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(normalized))return privatePageMetadata('Page not found');
  const provider=await publicProfile(normalized);
  if(!provider)return privatePageMetadata('Page not found');
  if(provider.account_is_demo)return privatePageMetadata('Transporter profile','Explore transport providers and their published service coverage on Loadgistic.');
  const area=provider.city?` based in ${provider.city}`:'';
  return publicPageMetadata({path:`/@${provider.handle}`,title:`${provider.account_name} · ${provider.provider_kind_label}`,
    description:`Explore ${provider.account_name}${area} on Loadgistic. See published service coverage, vehicle types and reviewed documents before you connect.`,query});
}

export default async function ProviderPage({params,searchParams}:{params:Promise<{handle:string}>;searchParams:Promise<Record<string,string|undefined>>}){
  const {handle}=await params;
  if(!/^[a-z0-9][a-z0-9_-]{1,63}$/i.test(handle))notFound();
  const query=await searchParams||{};
  const truckId=typeof query.truck==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(query.truck)?query.truck:'';
  const vehicleNumber=profileVehicleNumber(query.vehicle),subject=handle.trim().toLowerCase();
  const vehicleRequested=Boolean(query.vehicle||query.truck);
  const returnIntent=query.vehicle&&query.truck?'':networkVehicleIntent(subject,vehicleNumber,truckId);
  const [provider,viewer]=await Promise.all([
    publicProfile(subject),
    returnIntent&&query.example!=='1'?getPrivateCapacityEntryUser(returnIntent):getCurrentUser({allowLimited:true}),
  ]);
  const workspace=managedBusinessContext(viewer);
  const exampleProfile=provider?.account_is_demo===true;
  const partnerIntent=provider?networkProviderIntent(exampleProfile?null:provider.handle,workspace?.id):'';
  let addToNetwork='';
  if(partnerIntent&&viewer?.username!==subject){
    if(!viewer)addToNetwork=networkLoginHref(partnerIntent);
    else if(workspace?.permissions.capacity&&workspace.permissions.team)addToNetwork=partnerIntent;
    else if(!workspace&&viewer.role==='CUSTOMER')addToNetwork=networkWorkspaceHref(partnerIntent);
  }
  if(!viewer&&returnIntent&&query.example!=='1')redirect(networkLoginHref(returnIntent));
  const marketHref=['DRIVER','TRANSPORTER'].includes(viewer?.role||'')?'/app/home/market':viewer?.role==='CUSTOMER'?'/?view=directory':'/';
  if(vehicleRequested&&workspace?.permissions.capacity&&viewer){
    if((query.vehicle?vehicleNumber:truckId)&&!(query.vehicle&&query.truck)){
      const filters:Record<string,string>={provider:subject,...(vehicleNumber?{vehicle:vehicleNumber}:{truck:truckId})};
      let truck:TruckDetails|undefined,unavailable=false;
      try{
        const result=await listBusinessCapacity(viewer.id,workspace.id,filters);
        truck=result.items.find(row=>matchesProfileVehicle(row,subject,vehicleNumber,false)) as TruckDetails|undefined;
      }catch(error){unavailable=error instanceof Error&&error.message==='BUSINESS_UNAVAILABLE';}
      if(truck||unavailable)return <><PublicHeader user={viewer} documentNavigation/><main className="provider-microsite provider-microsite-v2 provider-map-profile">
        <div className="container provider-site-back"><ProfileReturnLink fallback="/?view=private"/></div>
        <div className="container provider-site-content"><section id="vehicle" className="card vehicle-profile-section">
          <h1><Text message="Vehicle capacity profile"/></h1>
          {truck&&<p>{truck.provider_name} · @{subject}</p>}
          <PublicCapacityFeed trackingAllowed={workspace.permissions.tracking&&workspace.permissions.team} profileMap apiPath={`/api/business-workspaces/${workspace.id}/capacity`} query={filters}
            initial={{items:truck?[truck]:[],loadError:unavailable?'Could not finish loading vehicles. Please try again.':undefined,pageSize:1,hasMore:false,nextCursor:null}}/>
          {provider&&<a className="button secondary small vehicle-fleet-link" href={'/@'+encodeURIComponent(provider.handle)+'#fleet'}><Truck size={16} aria-hidden="true"/><Text message="Transporter profile"/></a>}
        </section></div></main></>;
    }
  }
  if(returnIntent&&viewer&&query.example!=='1'&&(['CUSTOMER','SHIPPER','RECEIVER'].includes(viewer.role)||viewer.business_workspaces?.length)){
    return <><PublicHeader user={viewer} documentNavigation/><main className="page container">
      <ProfileReturnLink fallback={marketHref}/>
      <h1><Text message="Vehicle capacity profile"/></h1>
      <p><Text message="This workspace cannot open this vehicle. Choose a workspace where the transporter has shared its capacity."/></p>
      <div className="provider-profile-actions">
        {addToNetwork&&<a className="button" href={addToNetwork}><Network size={16} aria-hidden="true"/><Text message="Add to Network"/></a>}
        <a className={`button${addToNetwork?' secondary':''}`} href={networkWorkspaceHref(returnIntent)}><Text message="Switch workspace"/></a>
        {provider&&<a className="button secondary" href={'/@'+provider.handle+'#fleet'}><Text message="Transporter profile"/></a>}
      </div>
    </main></>;
  }
  if(!provider){
    if(viewer?.username_chosen&&viewer.username===subject&&['DRIVER','TRANSPORTER','ADMIN','SUPPORT'].includes(viewer.role)){
      if(viewer.role==='ADMIN')redirect('/admin');
      if(viewer.role==='SUPPORT')redirect('/support');
      redirect(viewer.selected_business_workspace?'/app/business/account':'/app/more');
    }
    notFound();
  }
  if(vehicleRequested)redirect('/@'+encodeURIComponent(provider.handle)+'#fleet');
  const isCompany=provider.provider_kind==='FLEET_TRANSPORTER';
  const hasPublicContact=!exampleProfile&&Boolean(provider.contact_phone||isCompany&&(provider.contact_whatsapp||provider.contact_email||provider.contact_website));
  const candidateVideo=provider.cover_video_id===undefined&&isCompany?provider.youtube_video_id:provider.cover_video_id;
  const videoId=candidateVideo&&coverPosterPath(candidateVideo)?candidateVideo:null;
  const story=providerStory(isCompany?provider.about:'');
  // The provider policy belongs to this document. Leaving the profile loads the destination's policy.
  return <><PublicHeader user={viewer} documentNavigation/><ContentSafety handle={provider.handle}><main className={`provider-microsite provider-microsite-v2 provider-map-profile ${profileStyles.page}`}>
    <div className="container provider-site-back"><ProfileReturnLink fallback={marketHref}/></div>
    <section className="container provider-site-hero">
      <div className={['provider-site-hero-grid',videoId?profileStyles.withCover:''].join(' ')}>
        <div className="provider-profile-main">
          <div className="provider-profile-heading">
            <PublicIdentityImage className="provider-site-mark provider-profile-image" path={provider.profile_image_url} kind={isCompany?"company":"person"} label={isCompany?`${provider.name} transporter profile`:provider.name}/>
            <div className="provider-site-identity">
              <span className="provider-handle"><Text message={provider.provider_kind_label}/></span>
              <h1>{provider.account_name||provider.name}</h1>
              <p className="provider-profile-identity-meta"><span>@{provider.handle}</span>{exampleProfile&&<span className="provider-profile-example-label"><Text message="Example profile"/></span>}</p>
            </div>
          </div>
          {isCompany&&provider.headline?<p className="provider-profile-headline">{provider.headline}</p>:null}
          <div className="provider-profile-facts">
            {isCompany&&provider.city?<span><MapPin aria-hidden="true"/>{provider.city}</span>:null}
            <span><Truck aria-hidden="true"/>{provider.fleet_page.total===1?<Text message="{count} listed vehicle" values={{count:1}}/>:<Text message="{count} listed vehicles" values={{count:provider.fleet_page.total}}/>}</span>
            {provider.directory_history?<><span><Text message="Connected logistics providers"/> · {provider.directory_history.brokers}</span><span><Text message="Deliveries completed on Loadgistic"/> · {provider.directory_history.deliveries}</span></>:null}
            {provider.manager_name?<span><Text message="Account manager"/> · {provider.manager_name}</span>:null}
            <span><FileCheck2 aria-hidden="true"/><Text message="{count} reviewed documents" values={{count:(provider.verification_badges||[]).filter((badge:{verified:boolean})=>badge.verified).length}}/></span>
            {provider.review_count>0?<span><Star aria-hidden="true"/> {provider.average_rating} / 5 · <Text message={exampleProfile?(provider.review_count===1?'Based on 1 shipment rating.':'Based on the latest {count} shipment ratings.'):(provider.review_count===1?'Based on 1 verified shipment rating.':'Based on the latest {count} verified shipment ratings.')} values={{count:provider.review_count}}/></span>:null}
          </div>
          {(addToNetwork||provider.fleet_page.total>0&&Boolean(videoId||story.preview))&&<div className="provider-profile-actions">
            {addToNetwork&&<a className="button" href={addToNetwork}><Network size={18} aria-hidden="true"/><Text message="Add to Network"/></a>}
            {provider.fleet_page.total>0&&Boolean(videoId||story.preview)&&<a className="button secondary small" href="#fleet"><Truck size={18} aria-hidden="true"/><Text message="View vehicles"/></a>}
          </div>}
          {hasPublicContact&&<Localized as="div" copy={["aria-label"]} id="provider-contacts" className="provider-public-contacts" aria-label="Public transporter contacts">
            {provider.contact_phone?<a href={`tel:${provider.contact_phone}`}><Phone aria-hidden="true"/><span><small><Text message="Call"/></small><strong>{provider.contact_phone}</strong></span></a>:null}
            {isCompany&&provider.contact_whatsapp?<a href={`https://wa.me/${String(provider.contact_whatsapp).replace(/\D/g,'')}`}><MessageCircle aria-hidden="true"/><span><small><Text message="Message"/></small><strong><Text message="WhatsApp"/></strong></span></a>:null}
            {isCompany&&provider.contact_email?<a href={`mailto:${provider.contact_email}`}><Mail aria-hidden="true"/><span><small><Text message="Write"/></small><strong><Text message="Email"/></strong></span></a>:null}
            {isCompany&&provider.contact_website?<a href={provider.contact_website} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true"/><span><small><Text message="Visit"/></small><strong><Text message="Website"/></strong></span></a>:null}
          </Localized>}
          {story.preview&&<section className={`provider-profile-about ${profileStyles.story}`}>
            <h2><Text message="About this transporter"/></h2>
            <p>{story.preview}</p>
            {story.full&&<RecordTaskDialog title="About this transporter" triggerLabel="Read full story" reference={'@'+provider.handle} returnLabel="Transporter profile" triggerClassName={profileStyles.readStory} keepMounted={false}>
              <p className={profileStyles.about}>{story.full}</p>
            </RecordTaskDialog>}
          </section>}
        </div>
        {videoId&&<div className={profileStyles.cover}><ProviderIntroVideo key={videoId} videoId={videoId}/></div>}
        <div className={profileStyles.tasks}>
          <RecordTaskDialog title="Account documents" reference={'@'+provider.handle} returnLabel="Transporter profile" icon={<FileCheck2 aria-hidden="true"/>}>
            {provider.verification_badges?.length?<VerificationBadges badges={provider.verification_badges} rows/>:<p><Text message="No reviewed account documents yet."/></p>}
          </RecordTaskDialog>
          <RecordTaskDialog title={exampleProfile?'Shipment ratings':'Verified shipment reviews'} triggerLabel="Shipment ratings" reference={'@'+provider.handle} returnLabel="Transporter profile" icon={<Star aria-hidden="true"/>}>
            <section className="provider-profile-reviews">
              {provider.review_count>0?<div className="provider-profile-rating"><strong><Star aria-hidden="true" size={18} fill="currentColor"/> {provider.average_rating} / 5</strong><p><Text message={exampleProfile?(provider.review_count===1?'Based on 1 shipment rating.':'Based on the latest {count} shipment ratings.'):(provider.review_count===1?'Based on 1 verified shipment rating.':'Based on the latest {count} verified shipment ratings.')} values={{count:provider.review_count}}/></p></div>:<p><Text message={exampleProfile?"No shipment ratings yet.":"No verified shipment reviews yet."}/></p>}
            </section>
          </RecordTaskDialog>
        </div>
      </div>
    </section>
    <div className="container provider-site-content">
      <div id="fleet"><TransporterDirectory viewerHandle={viewer?.username} workspaceId={workspace?.permissions.capacity?workspace.id:undefined} handle={provider.handle} business={Boolean(workspace?.permissions.capacity)} canStartTracking={Boolean(workspace?.permissions.tracking&&workspace.permissions.team)} signedIn={Boolean(viewer)}/></div>

    </div>
  </main></ContentSafety></>;
}
