import {cache} from 'react';
import {matchesProfileVehicle,profileVehicleNumber} from '@/lib/vehicle-number.js';
import {DisplayDate} from '@/components/display-date';
import type {Metadata} from 'next';
import {publicPageMetadata} from '@/lib/seo.js';

import {Text,Localized} from '@/components/localization';
import {notFound,redirect} from 'next/navigation';
import {ProfileReturnLink} from '@/components/profile-origin-navigation';
import {ExternalLink,FileCheck2,Mail,MapPin,MessageCircle,Phone,Truck} from 'lucide-react';
import {PublicHeader} from '@/components/public-header';
import {ProviderIntroVideo} from '@/components/provider-intro-video';
import type {TruckDetails} from '@/components/map-truck-details';
import {PublicCapacityFeed} from '@/components/public-capacity-feed';
import {listBusinessCapacity} from '@/lib/business-capacity/supabase';
import {listPublicCapacityCursor} from '@/lib/capacity-market.js';
import {TransporterDirectory} from '@/components/transporter-directory';
import {VerificationBadges} from '@/components/verification-badges';
import {getPublicProvider} from '@/lib/public-provider.js';
import {getCurrentUser} from '@/lib/auth';
import {ContentSafety} from '@/components/content-safety';
import {PublicIdentityImage} from '@/components/public-identity-image';

export const dynamic='force-dynamic';
const publicProfile=cache((handle:string)=>getPublicProvider(handle,{includeVehicleDetails:false}));

export async function generateMetadata({params,searchParams}:{params:Promise<{handle:string}>;searchParams:Promise<Record<string,string|undefined>>}):Promise<Metadata>{
  const {handle}=await params,query=await searchParams;
  const normalized=handle.trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(normalized))return {robots:{index:false,follow:false}};
  const provider=await publicProfile(normalized);
  if(!provider)return {title:'Page not found',robots:{index:false,follow:false}};
  return publicPageMetadata({path:`/@${provider.handle}`,title:`@${provider.handle} · Transport Provider`,description:`View @${provider.handle} on Loadgistic: public transporter information, reviewed documents and available vehicles.`,query});
}

export default async function ProviderPage({params,searchParams}:{params:Promise<{handle:string}>;searchParams:Promise<Record<string,string|undefined>>}){
  const {handle}=await params;
  const [provider,viewer]=await Promise.all([
    publicProfile(handle.trim().toLowerCase()),
    getCurrentUser(),
  ]);
  if(!provider){
    if(viewer?.username_chosen&&viewer.username===handle.toLowerCase()){
      if(viewer.role==='ADMIN')redirect('/admin');
      if(viewer.role==='SUPPORT')redirect('/support');
      redirect(viewer.selected_business_workspace?'/app/business/account':'/app/more');
    }
    notFound();
  }
  const query=await searchParams||{},workspace=viewer?.selected_business_workspace;
  const truckId=typeof query.truck==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(query.truck)?query.truck:'';
  const vehicleNumber=profileVehicleNumber(query.vehicle);
  const vehicleRequested=Boolean(query.vehicle||query.truck);
  const example=query.example==='1';
  let truck:TruckDetails|undefined,unavailable=false;
  const canRead=example||Boolean(workspace?.permissions.capacity);
  const filters:Record<string,string>={provider:provider.handle,...(vehicleNumber?{vehicle:vehicleNumber}:{truck:truckId})};
  if(canRead&&(query.vehicle?vehicleNumber:truckId)){
    try{
      const result=example?await listPublicCapacityCursor(filters,{pageSize:12}):await listBusinessCapacity(viewer!.id,workspace!.id,filters);
      const row=result.items.find((item:any)=>matchesProfileVehicle(item,provider.handle,vehicleNumber,example));
      if(row)truck=row as TruckDetails;
    }catch(error){
      // Retry transient reads through the same scoped endpoint. Missing records
      // and a workspace that lost access remain unavailable.
      unavailable=example||(error instanceof Error&&error.message==='BUSINESS_UNAVAILABLE');
    }
  }
  const marketHref=['DRIVER','TRANSPORTER'].includes(viewer?.role||'')?'/app/home/market':viewer?.role==='CUSTOMER'?'/?view=directory':'/';
  const exampleProfile=provider.account_is_demo===true;
  const previewNotice=exampleProfile?<p className="profile-example-disclosure"><Text message="See how your private network can work. Explore sample vehicle updates, then create an account to connect with transporters and plan freight with your partners."/></p>:null;
  const isCompany=provider.provider_kind==='FLEET_TRANSPORTER';
  const videoId=provider.cover_video_id===undefined&&isCompany?provider.youtube_video_id:provider.cover_video_id;
  // The provider policy belongs to this document. Leaving the profile loads the destination's policy.
  return <><PublicHeader user={viewer} documentNavigation/><ContentSafety handle={provider.handle}><main className="provider-microsite provider-microsite-v2 provider-map-profile">
    <div className="container provider-site-back"><ProfileReturnLink fallback={marketHref}/></div>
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
          <h2><Text message="Verified shipment reviews"/></h2>
          {provider.review_count?<p className="provider-profile-rating"><Text message="{rating} / 5 · {count} reviews" values={{rating:provider.average_rating??'—',count:provider.review_count}}/></p>:null}
          {provider.reviews.length?provider.reviews.map((review:any)=><article key={review.id} className="provider-profile-review">
            <strong>{review.rating} / 5</strong><p>{review.note}</p><small><DisplayDate value={review.created_at}/></small>
            {review.dispute_status==='PENDING'?<p><Text message="Provider dispute under review · rating remains published and counted"/></p>:null}<ContentSafety handle={provider.handle} reviewId={review.id}/>
          </article>):<p><Text message="No verified shipment reviews yet."/></p>}
        </section>
      </div>
      {!vehicleRequested&&previewNotice}
      {vehicleRequested?<section id="vehicle" className="card vehicle-profile-section">
        {previewNotice}<h2><Text message="Vehicle details"/></h2>
        {truck||unavailable?<PublicCapacityFeed profileMap preview={example} apiPath={example?'/api/public/capacity':`/api/business-workspaces/${workspace!.id}/capacity`}
          query={truck?{provider:provider.handle,...(truck.platform_number?{vehicle:truck.platform_number}:{truck:truck.id!})}:filters}
          initial={{items:truck?[truck]:[],loadError:unavailable?'Could not finish loading vehicles. Please try again.':undefined,pageSize:1,hasMore:false,nextCursor:null}}/>:<p><Text message="This vehicle is no longer available here."/></p>}
        <a className="button secondary small vehicle-fleet-link" href={'/@'+encodeURIComponent(provider.handle)+'#fleet'}><Truck size={16} aria-hidden="true"/><Text message="Fleet vehicles"/></a>
      </section>:<div id="fleet"><TransporterDirectory workspaceId={workspace?.permissions.capacity?workspace.id:undefined} handle={provider.handle} business={Boolean(viewer?.selected_business_workspace?.permissions.capacity)} signedIn={Boolean(viewer)}/></div>}

    </div>
  </main></ContentSafety></>;
}
