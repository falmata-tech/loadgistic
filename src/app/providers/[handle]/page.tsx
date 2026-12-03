import {networkVehicleIntent,networkLoginHref,networkWorkspaceHref} from '@/lib/network-return-intent.js';
import {cache} from 'react';
import {matchesProfileVehicle,profileVehicleNumber} from '@/lib/vehicle-number.js';
import type {Metadata} from 'next';
import {privatePageMetadata,publicPageMetadata} from '@/lib/seo.js';

import {Text,Localized} from '@/components/localization';
import {notFound,redirect} from 'next/navigation';
import {ProfileReturnLink} from '@/components/profile-origin-navigation';
import {ExternalLink,FileCheck2,Mail,MapPin,MessageCircle,Phone,Star,Truck} from 'lucide-react';
import {PublicHeader} from '@/components/public-header';
import {ProviderIntroVideo} from '@/components/provider-intro-video';
import type {TruckDetails} from '@/components/map-truck-details';
import {PublicCapacityFeed} from '@/components/public-capacity-feed';
import {listBusinessCapacity} from '@/lib/business-capacity/supabase';
import {managedBusinessContext} from '@/lib/identity/business-context.js';
import {TransporterDirectory} from '@/components/transporter-directory';
import {VerificationBadges} from '@/components/verification-badges';
import {getPublicProvider} from '@/lib/public-provider.js';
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
  return publicPageMetadata({path:`/@${provider.handle}`,title:`${provider.account_name} (@${provider.handle}) · Transport Provider`,description:`Explore ${provider.account_name} on Loadgistic. See published service coverage, vehicle types and reviewed account information, then connect to build your transport network.`,query,excluded:provider.account_is_demo===true});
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
          <PublicCapacityFeed trackingAllowed={workspace.permissions.tracking} profileMap apiPath={`/api/business-workspaces/${workspace.id}/capacity`} query={filters}
            initial={{items:truck?[truck]:[],loadError:unavailable?'Could not finish loading vehicles. Please try again.':undefined,pageSize:1,hasMore:false,nextCursor:null}}/>
          {provider&&<a className="button secondary small vehicle-fleet-link" href={'/@'+encodeURIComponent(provider.handle)+'#fleet'}><Truck size={16} aria-hidden="true"/><Text message="Transporter profile"/></a>}
        </section></div></main></>;
    }
  }
  if(returnIntent&&viewer&&query.example!=='1'&&(['CUSTOMER','SHIPPER','RECEIVER'].includes(viewer.role)||viewer.business_workspaces?.length)){
    return <><PublicHeader user={viewer} documentNavigation/><main className="page container">
      <h1><Text message="Vehicle capacity profile"/></h1>
      <p><Text message="This workspace cannot open this vehicle. Choose a workspace where the transporter has shared its capacity."/></p>
      <a className="button" href={networkWorkspaceHref(returnIntent)}><Text message="Switch workspace"/></a>
      {provider&&<a className="button secondary" href={'/@'+provider.handle+'#fleet'}><Text message="Transporter profile"/></a>}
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
  const exampleProfile=provider.account_is_demo===true;
  const previewNotice=exampleProfile?<p className="profile-example-disclosure"><Text message="Explore this sample transporter’s vehicles and shipment history to see how a partner profile works."/></p>:null;
  const isCompany=provider.provider_kind==='FLEET_TRANSPORTER';
  const videoId=provider.cover_video_id===undefined&&isCompany?provider.youtube_video_id:provider.cover_video_id;
  // The provider policy belongs to this document. Leaving the profile loads the destination's policy.
  return <><PublicHeader user={viewer} documentNavigation/><ContentSafety handle={provider.handle}><main className="provider-microsite provider-microsite-v2 provider-map-profile">
    <div className="container provider-site-back"><ProfileReturnLink fallback={marketHref}/></div>
    {previewNotice&&<div className="container">{previewNotice}</div>}
    <section className="container provider-site-hero">
      <div className="provider-site-hero-grid">
        <div className="provider-profile-main">
          <div className="provider-profile-heading">
            <PublicIdentityImage className="provider-site-mark provider-profile-image" path={provider.profile_image_url} kind={isCompany?"company":"person"} label={isCompany?`${provider.name} transporter profile`:provider.name}/>
            <div className="provider-site-identity">
              <span className="provider-handle"><Text message="Transport Provider"/></span>
              <h1>{provider.account_name||provider.name}</h1>
              <p>@{provider.handle}</p>
            </div>
          </div>
          {isCompany&&provider.headline?<p className="provider-profile-headline">{provider.headline}</p>:null}
          <div className="provider-profile-facts">
            {isCompany&&provider.city?<span><MapPin aria-hidden="true"/>{provider.city}</span>:null}
            <span><Truck aria-hidden="true"/>{provider.fleet_page.total===1?<Text message="{count} active vehicle" values={{count:1}}/>:<Text message="{count} active vehicles" values={{count:provider.fleet_page.total}}/>}</span>
            {provider.directory_history?<><span><Text message="Connected brokers"/> · {provider.directory_history.brokers}</span><span><Text message="Deliveries completed on Loadgistic"/> · {provider.directory_history.deliveries}</span></>:null}
            {provider.manager_name?<span><Text message="Account manager"/> · {provider.manager_name}</span>:null}
          </div>
          <Localized as="div" copy={["aria-label"]} id="provider-contacts" className="provider-public-contacts" aria-label="Public transporter contacts">
            {exampleProfile?<a href="/signup?audience=BUSINESS"><Phone aria-hidden="true"/><strong><Text message="Contact transporter"/></strong></a>:provider.contact_phone?<a href={`tel:${provider.contact_phone}`}><Phone aria-hidden="true"/><span><small><Text message="Call"/></small><strong>{provider.contact_phone}</strong></span></a>:null}
            {isCompany&&!exampleProfile&&provider.contact_whatsapp?<a href={`https://wa.me/${String(provider.contact_whatsapp).replace(/\D/g,'')}`}><MessageCircle aria-hidden="true"/><span><small><Text message="Message"/></small><strong><Text message="WhatsApp"/></strong></span></a>:null}
            {isCompany&&!exampleProfile&&provider.contact_email?<a href={`mailto:${provider.contact_email}`}><Mail aria-hidden="true"/><span><small><Text message="Write"/></small><strong><Text message="Email"/></strong></span></a>:null}
            {isCompany&&!exampleProfile&&provider.contact_website?<a href={provider.contact_website} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true"/><span><small><Text message="Visit"/></small><strong><Text message="Website"/></strong></span></a>:null}
          </Localized>
        </div>
        {videoId?<ProviderIntroVideo key={videoId} videoId={videoId}/>:null}
        <section className="provider-profile-documents">
          <h2><FileCheck2 aria-hidden="true"/><Text message="Account documents"/></h2>
          {provider.verification_badges?.length?<VerificationBadges badges={provider.verification_badges} rows/>:<p><Text message="No reviewed account documents yet."/></p>}
        </section>
      </div>
    </section>
    <div className="container provider-site-content">
      <div className="profile-map-information">
        {isCompany&&provider.about?<section className="provider-profile-about">
          <h2><Text message="About this transporter"/></h2><p>{provider.about}</p>
        </section>:null}
        <section className="provider-profile-reviews">
          <h2><Text message={exampleProfile?"Shipment ratings":"Verified shipment reviews"}/></h2>
          {provider.review_count>0?<div className="provider-profile-rating"><strong><Star aria-hidden="true" size={18} fill="currentColor"/> {provider.average_rating} / 5</strong><p><Text message={exampleProfile?(provider.review_count===1?'Based on 1 shipment rating.':'Based on the latest {count} shipment ratings.'):(provider.review_count===1?'Based on 1 verified shipment rating.':'Based on the latest {count} verified shipment ratings.')} values={{count:provider.review_count}}/></p></div>:<p><Text message={exampleProfile?"No shipment ratings yet.":"No verified shipment reviews yet."}/></p>}
        </section>
      </div>
      <div id="fleet"><TransporterDirectory workspaceId={workspace?.permissions.capacity?workspace.id:undefined} handle={provider.handle} business={Boolean(workspace?.permissions.capacity)} signedIn={Boolean(viewer)}/></div>

    </div>
  </main></ContentSafety></>;
}
