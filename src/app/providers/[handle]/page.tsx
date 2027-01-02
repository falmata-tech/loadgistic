import {dispatchAuthority} from '@/lib/tracking-sessions/dispatch-access';
import {ExampleBadge} from '@/components/example-badge';
import {networkVehicleIntent,networkLoginHref,networkProviderIntent,networkWorkspaceHref} from '@/lib/network-return-intent.js';
import {matchesProfileVehicle,profileVehicleNumber} from '@/lib/vehicle-number.js';
import type {Metadata} from 'next';
import {privatePageMetadata} from '@/lib/seo.js';

import {Text,Localized} from '@/components/localization';
import {notFound,redirect} from 'next/navigation';
import {ProfileReturnLink} from '@/components/profile-origin-navigation';
import {CheckCircle2,Clock3,ExternalLink,FileCheck2,Mail,MapPin,MessageCircle,Network,Phone,Star,Truck} from 'lucide-react';
import {PublicHeader} from '@/components/public-header';
import {ProviderIntroVideo} from '@/components/provider-intro-video';
import {RecordTaskDialog} from '@/components/record-task-dialog';
import profileStyles from '@/components/provider-profile-record.module.css';
import type {TruckDetails} from '@/components/map-truck-details';
import {PublicCapacityFeed} from '@/components/public-capacity-feed';
import {listBusinessCapacity} from '@/lib/business-capacity/supabase';
import {readDemoDispatchProviders} from '@/lib/server/demo-dispatch-providers';
import {managePartnersHref} from '@/lib/partner-workspace.js';
import {accountDirectoryPort} from '@/lib/account-directory';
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

// Keep profile metadata independent of the submitted handle and membership.
// Neither link unfurling nor HTML metadata should publish account details.
export async function generateMetadata({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}):Promise<Metadata>{
  const query=await searchParams;
  return query.vehicle||query.truck
    ? privatePageMetadata('Vehicle capacity profile','Vehicle capacity shared privately with your authorized transport network.')
    : privatePageMetadata('Transporter profile');
}

export default async function ProviderPage({params,searchParams}:{params:Promise<{handle:string}>;searchParams:Promise<Record<string,string|undefined>>}){
  const {handle}=await params;
  if(!/^[a-z0-9][a-z0-9_-]{1,63}$/i.test(handle))notFound();
  const query=await searchParams||{};
  const truckId=typeof query.truck==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(query.truck)?query.truck:'';
  const vehicleNumber=profileVehicleNumber(query.vehicle),subject=handle.trim().toLowerCase();
  const vehicleRequested=Boolean(query.vehicle||query.truck);
  const returnIntent=query.vehicle&&query.truck?'':networkVehicleIntent(subject,vehicleNumber,truckId);
  const viewer=returnIntent&&query.example!=='1'?await getPrivateCapacityEntryUser(returnIntent):await getCurrentUser({allowLimited:true});
  if(!viewer&&returnIntent&&query.example!=='1')redirect(networkLoginHref(returnIntent));
  const provider=await getPublicProvider(subject,{viewerId:viewer?.id??null,includeVehicleDetails:false});
  const workspace=managedBusinessContext(viewer);
  const exampleProfile=provider?.account_is_demo===true;
  const partnerIntent=provider?networkProviderIntent(!viewer&&exampleProfile?null:provider.handle,workspace?.id):'';
  let addToNetwork='',managePartner='',partnerDispatchHref='';
  let relationship:'NEW'|'ACCEPTED'|'PENDING'|'UNAVAILABLE'='UNAVAILABLE';
  const previewOrigin=!viewer&&exampleProfile&&(query.from==='partners'||query.from==='dispatch')?query.from:null;
  // A URL can request a preview context, never grant access or establish a connection.
  if(previewOrigin){
    const roster=await readDemoDispatchProviders(subject).catch(()=>[]);
    if(roster.some(item=>item.handle===subject))relationship='ACCEPTED';
  }
  if(partnerIntent&&viewer?.username!==subject&&(!viewer||workspace?.example===exampleProfile||(!workspace&&!exampleProfile))){
    if(!viewer){
      if(relationship!=='ACCEPTED'&&!previewOrigin)addToNetwork=networkLoginHref(partnerIntent);
    }else if(workspace?.permissions.capacity){
      relationship=await accountDirectoryPort(undefined,{scope:workspace})
        .transporterRelationship(viewer.id,subject).catch(()=>'UNAVAILABLE' as const);
      if(workspace.permissions.team){
        if(relationship==='NEW')addToNetwork=partnerIntent;
        else if(relationship==='ACCEPTED'||relationship==='PENDING')managePartner=managePartnersHref('connections','',workspace.id);
      }
    }else if(!workspace&&viewer.role==='CUSTOMER')addToNetwork=networkWorkspaceHref(partnerIntent);
  }
  if(relationship==='ACCEPTED'){
    partnerDispatchHref='/?'+new URLSearchParams({view:'private',provider:subject,...(workspace?{workspace:workspace.id}:{})});
  }
  const partnerBadge=relationship==='ACCEPTED'||relationship==='PENDING'
    ?<span className={profileStyles.relationship} data-relationship={relationship}>
      {relationship==='ACCEPTED'?<CheckCircle2 size={14} aria-hidden="true"/>:<Clock3 size={14} aria-hidden="true"/>}
      <Text message={relationship==='ACCEPTED'?'Connected':'Pending'}/>
    </span>:null;
  const marketHref=['DRIVER','TRANSPORTER'].includes(viewer?.role||'')?'/app/home/market':viewer?.role==='CUSTOMER'?'/?view=directory':'/';
  if(vehicleRequested&&workspace?.permissions.capacity&&viewer){
    if((query.vehicle?vehicleNumber:truckId)&&!(query.vehicle&&query.truck)){
      const filters:Record<string,string>={provider:subject,...(vehicleNumber?{vehicle:vehicleNumber}:{truck:truckId})};
      let truck:TruckDetails|undefined,unavailable=false;
      try{
        const result=await listBusinessCapacity(viewer.id,workspace.id,filters);
        truck=result.items.find(row=>matchesProfileVehicle(row,subject,vehicleNumber,false)) as TruckDetails|undefined;
      }catch(error){unavailable=error instanceof Error&&error.message==='BUSINESS_UNAVAILABLE';}
      const dispatchQuery=new URLSearchParams({view:'private',workspace:workspace.id});
      if(truck&&vehicleNumber)dispatchQuery.set('vehicle',vehicleNumber);
      else if(truck&&truckId)dispatchQuery.set('truck',truckId);
      if(truck||unavailable)return <><PublicHeader user={viewer} documentNavigation/><main className={`provider-microsite provider-microsite-v2 provider-map-profile ${profileStyles.capacityPage}`}>
        <div className="container provider-site-content"><section id="vehicle" className={`vehicle-profile-section ${profileStyles.vehicle}`}>
          <div className={profileStyles.vehicleBar}>
            <ProfileReturnLink fallback={'/?'+dispatchQuery} fallbackOrigin="capacity"/>
            <h1><Text message="Vehicle capacity profile"/></h1>
            {provider&&<a className="button secondary small" href={'/@'+encodeURIComponent(provider.handle)+'?from=dispatch'}
              aria-labelledby="vehicle-transporter-name" aria-describedby={partnerBadge?'vehicle-partner-status':undefined}>
              <span className={profileStyles.transporterLink}>
                <span id="vehicle-transporter-name"><Text message="Transporter profile"/></span>
                {partnerBadge&&<span id="vehicle-partner-status">{partnerBadge}</span>}
              </span>
            </a>}
          </div>
          <PublicCapacityFeed trackingAllowed={(await dispatchAuthority(viewer.id,workspace)).allowed} profileMap apiPath={`/api/business-workspaces/${workspace.id}/capacity`} query={filters}
            initial={{items:truck?[truck]:[],loadError:unavailable?'Could not finish loading vehicles. Please try again.':undefined,pageSize:1,hasMore:false,nextCursor:null}}/>
        </section></div></main></>;
    }
  }
  if(returnIntent&&viewer&&query.example!=='1'&&(['CUSTOMER','SHIPPER','RECEIVER'].includes(viewer.role)||viewer.business_workspaces?.length)){
    return <><PublicHeader user={viewer} documentNavigation/><main className="page container">
      <ProfileReturnLink fallback={marketHref}/>
      <h1><Text message="Vehicle capacity profile"/></h1>
      <p><Text message="This workspace cannot open this vehicle. Choose a workspace where the transporter has shared its capacity."/></p>
      <div className="provider-profile-actions">
        {managePartner&&<a className={partnerDispatchHref?'button secondary':'button'} href={managePartner}><Network size={16} aria-hidden="true"/><Text message="Manage partners"/></a>}
        {addToNetwork&&<a className="button" href={addToNetwork}><Network size={16} aria-hidden="true"/><Text message="Add to Network"/></a>}
        <a className={`button${addToNetwork?' secondary':''}`} href={networkWorkspaceHref(returnIntent)}><Text message="Switch workspace"/></a>
        {provider&&<a className="button secondary" href={'/@'+provider.handle+'#fleet'}><Text message="Transporter profile"/></a>}
      </div>
    </main></>;
  }
  if(!provider||(!viewer&&!exampleProfile)||(viewer?.hide_examples&&exampleProfile)){
    // Keep real and unavailable profiles indistinguishable to visitors.
    if(!viewer)return <><PublicHeader user={null} documentNavigation hideSignInAction/>
      <main className="page container">
        <ProfileReturnLink fallback={marketHref}/>
        <section className={`card ${profileStyles.memberEntry}`}>
          <Network size={28} aria-hidden="true"/>
          <h1><Text message="Sign in to view this profile."/></h1>
          <a className="button" href={networkLoginHref('/@'+subject)}><Text message="Sign in"/></a>
        </section>
      </main></>;
    if(viewer?.username_chosen&&viewer.username===subject&&['DRIVER','TRANSPORTER','ADMIN','SUPPORT'].includes(viewer.role)){
      if(viewer.role==='ADMIN')redirect('/admin');
      if(viewer.role==='SUPPORT')redirect('/support');
      redirect(viewer.selected_business_workspace?'/app/business/account':'/app/more');
    }
    notFound();
  }
  if(vehicleRequested)redirect('/@'+encodeURIComponent(provider.handle)+'#fleet');
  const origin=query.from==='partners'&&(previewOrigin||workspace)?'partners':
    query.from==='dispatch'&&(previewOrigin||workspace?.permissions.capacity)?'capacity':'directory';
  const fallback=origin==='partners'?(viewer?managePartnersHref('connections','',workspace?.id):'/?view=partners'):
    origin==='capacity'?partnerDispatchHref||'/?view=private':marketHref;
  const isCompany=provider.provider_kind==='FLEET_TRANSPORTER';
  const hasPublicContact=!exampleProfile&&Boolean(provider.contact_phone||isCompany&&(provider.contact_whatsapp||provider.contact_email||provider.contact_website));
  const candidateVideo=provider.cover_video_id===undefined&&isCompany?provider.youtube_video_id:provider.cover_video_id;
  const videoId=candidateVideo&&coverPosterPath(candidateVideo)?candidateVideo:null;
  const story=providerStory(isCompany?provider.about:'');
  const canJumpToFleet=provider.fleet_page.total>0&&Boolean(videoId||story.preview);
  // The provider policy belongs to this document. Leaving the profile loads the destination's policy.
  return <><PublicHeader user={viewer} documentNavigation/><ContentSafety handle={provider.handle}><main className={`provider-microsite provider-microsite-v2 provider-map-profile ${profileStyles.page}`}>
    <div className="container provider-site-back"><ProfileReturnLink fallback={fallback} fallbackOrigin={origin}/></div>
    <section className="container provider-site-hero">
      <div className={['provider-site-hero-grid',videoId?profileStyles.withCover:''].join(' ')}>
        <div className="provider-profile-main">
          <div className="provider-profile-heading">
            <PublicIdentityImage className="provider-site-mark provider-profile-image" path={provider.profile_image_url} kind={isCompany?"company":"person"} label={isCompany?`${provider.name} transporter profile`:provider.name}/>
            <div className="provider-site-identity">
              <span className="provider-handle"><Text message={provider.provider_kind_label}/></span>
              <h1>{provider.account_name||provider.name}</h1>
              <p className="provider-profile-identity-meta"><span>@{provider.handle}</span>{partnerBadge}{exampleProfile?<ExampleBadge/>:partnerBadge?null:<span className="provider-profile-example-label"><Text message="Directory profile"/></span>}</p>
            </div>
          </div>
          {isCompany&&provider.headline?<p className="provider-profile-headline">{provider.headline}</p>:null}
          <div className="provider-profile-facts">
            {isCompany&&provider.city?<span><MapPin aria-hidden="true"/>{provider.city}</span>:null}
            <span><Truck aria-hidden="true"/>{provider.fleet_page.total===1?<Text message="{count} listed vehicle" values={{count:1}}/>:<Text message="{count} listed vehicles" values={{count:provider.fleet_page.total}}/>}</span>
            {provider.directory_history?<>{!previewOrigin&&<span><Text message="Connected logistics teams"/> · {provider.directory_history.brokers}</span>}<span><Text message="Deliveries completed on Loadgistic"/> · {provider.directory_history.deliveries}</span></>:null}
            {provider.manager_name?<span><Text message="Account manager"/> · {provider.manager_name}</span>:null}
            <span><FileCheck2 aria-hidden="true"/><Text message="{count} reviewed documents" values={{count:(provider.verification_badges||[]).filter((badge:{verified:boolean})=>badge.verified).length}}/></span>
            {provider.review_count>0?<span><Star aria-hidden="true"/> {provider.average_rating} / 5 · <Text message={exampleProfile?(provider.review_count===1?'Based on 1 shipment rating.':'Based on the latest {count} shipment ratings.'):(provider.review_count===1?'Based on 1 verified shipment rating.':'Based on the latest {count} verified shipment ratings.')} values={{count:provider.review_count}}/></span>:null}
          </div>
          {(addToNetwork||managePartner||partnerDispatchHref||canJumpToFleet)&&<div className="provider-profile-actions">
            {partnerDispatchHref&&<a className="button" href={partnerDispatchHref}><Truck size={17} aria-hidden="true"/><Text message="Shared vehicles"/></a>}
            {managePartner&&origin!=='partners'&&<a className={partnerDispatchHref?'button secondary':'button'} href={managePartner}><Network size={16} aria-hidden="true"/><Text message="Manage partners"/></a>}
            {addToNetwork&&<a className="button" href={addToNetwork}><Network size={18} aria-hidden="true"/><Text message="Add to Network"/></a>}
            {canJumpToFleet&&!partnerDispatchHref&&<a className="button secondary small" href="#fleet"><Truck size={18} aria-hidden="true"/><Text message="View vehicles"/></a>}
          </div>}
          {hasPublicContact&&<Localized as="div" copy={["aria-label"]} id="provider-contacts" className="provider-public-contacts" aria-label="Contact details">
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
      <div id="fleet"><TransporterDirectory profilePending={relationship==='PENDING'} profileConnectHref={addToNetwork} partnerDispatchHref={partnerDispatchHref||undefined} viewerHandle={viewer?.username} workspaceId={workspace?.permissions.capacity?workspace.id:undefined} handle={provider.handle} business={Boolean(workspace?.permissions.capacity)} workspaceExample={workspace?.example} canRequestConnection={Boolean(workspace?.permissions.team)} signedIn={Boolean(viewer)}/></div>
    </div>
  </main></ContentSafety></>;
}
