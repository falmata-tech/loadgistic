
import {ProviderCorridors} from './provider-corridors';
import {Text,Localized} from '@/components/localization';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import {getVerificationCenter} from '@/lib/verification.js';
import {SubjectDocuments} from '@/components/subject-documents';
import { getOwnCompanyPage } from '@/lib/provider-profile.js';
import { PageHeader } from '@/components/page-header';
import { Flash } from '@/components/flash';
import { EthiopiaPlaceInput } from '@/components/ethiopia-place-input';
import { AlignLeft, Building2, Eye, ExternalLink, Image as ImageIcon, Mail, MapPin, MessageCircle, MessageSquare, Phone, Save, Trash2, Upload } from 'lucide-react';
import { PROVIDER_REGIONS } from '@/lib/provider-regions.js';
import { privateUploadMaxMebibytes } from '@/lib/upload-policy.js';
import {PublicIdentityImage} from './public-identity-image';
import {WorkspaceTaskDialog} from './workspace-task-dialog';
import {ProviderContactOptions} from './provider-contact-options';
import {PublicHandleInput} from './public-handle-input';
import styles from './account-workspace.module.css';

export async function ProviderProfileWorkspace({user,query={},embedded=false}:{user:Awaited<ReturnType<typeof requireUser>>;query?:Record<string,string|undefined>;embedded?:boolean}){
 if(user.driver_kind==='COMPANY')redirect('/app/home?error=Fleet+owners+manage+the+provider+page');
 const page:any=await getOwnCompanyPage(user);const handle=page?.handle||user.provider_handle||user.organization_handle;
 const accountName=page?.account_name||page?.name||user.provider_business_name||user.organization_name||user.firstName||'';
 const managerName=page?.manager_name||user.firstName||'';
 const isCompany=Boolean(user.organization_id);
 const imageVersion=page?.profile_image_updated_at||'1';
 const imageSource=page?.profile_image_is_custom
   ?`/api/company-page/image?v=${encodeURIComponent(imageVersion)}&preview=${encodeURIComponent(page.id)}`
   :page?.profile_image_url;
 const returnTo=embedded?'/app/more?tab=profile#business':'/app/company-page';
 // Account loads this information separately when Documents is selected.
 const center=embedded?null:await getVerificationCenter(user);
 const ownerEvidence=center?.subjects.find((subject:{subject_type:string})=>subject.subject_type===(user.organization_id?'ORGANIZATION':'PROVIDER_PROFILE'));
 return <section className={styles.surface} id="business">
   {!embedded?<PageHeader icon={Building2} title={<Text message="Transporter profile"/>}/>:null}
   <Flash error={embedded?undefined:query.error} success={embedded?undefined:query.success}/>
   <div className={styles.profileHeading} role="group" aria-labelledby="provider-profile-name">
     <div className={styles.profileIdentity}>
       <PublicIdentityImage key={`${page?.id||'none'}:${imageVersion}`} className={styles.profileAvatar} path={imageSource} kind={isCompany?'company':'person'} size="large" label={accountName}/>
       <div>
         <h2 id="provider-profile-name">{accountName}</h2>
         <p>{handle?`@${handle} · `:''}<Text message={page?.published?'Published':'Not published'}/></p>
         <WorkspaceTaskDialog title="Transporter image" triggerLabel="Change photo" triggerClassName={`button ghost small ${styles.changePhoto}`} icon={<ImageIcon aria-hidden="true"/>}>
           <section className={`provider-image-editor ${styles.photoEditor}`}>
             <div className={styles.photoPreview}>
               <PublicIdentityImage key={`${page?.id||'none'}:${imageVersion}`} className={styles.profileAvatar} path={imageSource} kind={isCompany?'company':'person'} size="large" label={accountName}/>
               <p className="meta"><Text message={isCompany?"Use your business logo or a clear photo of your fleet.":"Your image appears on your published transporter profile."}/></p>
             </div>
             <form action="/api/company-page/image" method="post" encType="multipart/form-data">
               <input type="hidden" name="returnTo" value={returnTo}/>
               <div className="form-group">
                 <label htmlFor="provider-profile-image"><Text message="Choose image"/></label>
                 <input id="provider-profile-image" name="profileImage" type="file" accept="image/jpeg,image/png,image/webp" required/>
                 <small><Text message="JPG, PNG, or WebP. Maximum "/>{privateUploadMaxMebibytes()}<Text message=" MB."/></small>
               </div>
               <button className="button"><Upload aria-hidden="true"/>{page?.profile_image_url?<Text message="Replace image"/>:<Text message="Upload image"/>}</button>
             </form>
             {page?.profile_image_is_custom?<form action="/api/company-page/image" method="post">
               <input type="hidden" name="returnTo" value={returnTo}/>
               <button className="button danger" name="command" value="REMOVE"><Trash2 aria-hidden="true"/><Text message="Remove"/></button>
             </form>:null}
           </section>
         </WorkspaceTaskDialog>
       </div>
     </div>
     <div className={styles.profileActions}>
       <WorkspaceTaskDialog title="Transporter profile" triggerLabel="Edit profile">
         <form action="/api/company-page" method="post" className="stack"><input type="hidden" name="returnTo" value={returnTo}/>
         <section><div className="form-grid">
         <div className="form-group full"><label htmlFor="profile-account-name"><Text message="Account name"/></label><input id="profile-account-name" name="accountName" defaultValue={accountName} autoComplete="nickname" minLength={1} maxLength={140} required/><small><Text message="Use your name or a name for your transport work."/></small></div>
         <div className="form-group full"><label htmlFor="profile-handle"><Text message="Username"/></label><PublicHandleInput id="profile-handle" name="handle" defaultValue={handle||''} required/><small><Text message="Use letters, numbers, underscores or hyphens."/></small></div>
         <div className="form-group full"><label htmlFor="cover-video"><Text message="Cover video"/></label><input id="cover-video" name="coverVideoUrl" type="url" maxLength={500} placeholder="https://www.youtube.com/watch?v=…" defaultValue={page?.cover_video_id?'https://www.youtube.com/watch?v='+page.cover_video_id:''}/></div></div></section>
         <section>
         <div className="section-heading-icon"><Building2 aria-hidden="true"/><div><h2><Text message={isCompany?"Present your transport business":"Registration location"}/></h2>{isCompany?<p className="meta"><Text message="Describe your transport business clearly so customers can assess your services."/></p>:null}</div></div><div className="form-grid">{isCompany?<>
         <div className="form-group full"><label htmlFor="profile-headline"><MessageSquare aria-hidden="true"/><Text message="Headline"/></label><Localized as="input" copy={["placeholder"]} id="profile-headline" name="headline" defaultValue={page?.headline||''} maxLength={120} placeholder="Reliable regional freight with owner-led dispatch"/></div>
         <div className="form-group full"><label htmlFor="profile-about"><AlignLeft aria-hidden="true"/><Text message="About the business"/></label><Localized as="textarea" copy={["placeholder"]} id="profile-about" name="about" defaultValue={page?.about||''} maxLength={2000} placeholder="Explain your experience, operating approach, customers, and what makes your service dependable."/></div></>:null}
         <div className="form-group"><label htmlFor="profile-base-region"><MapPin aria-hidden="true"/><Text message="Region or city administration"/></label><select id="profile-base-region" name="baseRegionCode" defaultValue={page?.base_region_code||''} required><option value="" disabled><Text message="Select one"/></option>{PROVIDER_REGIONS.map(region=><option key={region.code} value={region.code}>{region.label}</option>)}</select><small><Text message={isCompany?"Shown on your directory profile.":"Private registration details."}/></small></div>
         <div className="form-group"><label htmlFor="profile-base-city"><MapPin aria-hidden="true"/><Text message="Base city or town"/></label><EthiopiaPlaceInput id="profile-base-city" name="basePlaceLabel" placeRefName="basePlaceRef" defaultPlaceRef={page?.city_place_ref||''} defaultValue={page?.city||''} required/><small><Text message="General area only—not an exact facility."/></small></div></div></section>{isCompany?
         <ProviderContactOptions selected={[
           page?.show_contact_phone,page?.show_contact_whatsapp,page?.show_contact_email,page?.show_contact_website
         ].filter(Boolean).length}>
           <p className="meta"><Text message="Choose the business phone, WhatsApp, email, or website customers can see. Your sign-in phone and email stay private."/></p>
           <div className="form-grid">
             <div className="form-group">
               <label htmlFor="profile-phone"><Phone aria-hidden="true"/><Text message="Contact phone"/></label>
               <input id="profile-phone" name="contactPhone" maxLength={80} type="tel" defaultValue={page?.contact_phone||''}/>
               <label className="checkbox-control"><input type="checkbox" name="showContactPhone" defaultChecked={Boolean(page?.show_contact_phone)}/><Eye aria-hidden="true"/><Text message="Show phone on profile"/></label>
             </div>
             <div className="form-group">
               <label htmlFor="profile-whatsapp"><MessageCircle aria-hidden="true"/><Text message="WhatsApp"/></label>
               <input id="profile-whatsapp" name="contactWhatsapp" maxLength={80} type="tel" defaultValue={page?.contact_whatsapp||''}/>
               <label className="checkbox-control"><input type="checkbox" name="showContactWhatsapp" defaultChecked={Boolean(page?.show_contact_whatsapp)}/><Eye aria-hidden="true"/><Text message="Show WhatsApp"/></label>
             </div>
             <div className="form-group">
               <label htmlFor="profile-email"><Mail aria-hidden="true"/><Text message="Email"/></label>
               <input id="profile-email" name="contactEmail" maxLength={254} type="email" defaultValue={page?.contact_email||''}/>
               <label className="checkbox-control"><input type="checkbox" name="showContactEmail" defaultChecked={Boolean(page?.show_contact_email)}/><Eye aria-hidden="true"/><Text message="Show email"/></label>
             </div>
             <div className="form-group">
               <label htmlFor="profile-website"><ExternalLink aria-hidden="true"/><Text message="Website"/></label>
               <Localized as="input" copy={["placeholder"]} id="profile-website" name="contactWebsite" maxLength={500} type="url" pattern="https://.*" defaultValue={page?.contact_website||''} placeholder="https://example.com"/>
               <label className="checkbox-control"><input type="checkbox" name="showContactWebsite" defaultChecked={Boolean(page?.show_contact_website)}/><Eye aria-hidden="true"/><Text message="Show website"/></label>
             </div>
           </div>
         </ProviderContactOptions>:null}
         <label className="rich-toggle"><input type="checkbox" name="published" defaultChecked={Boolean(page?.published)}/><span className="toggle-track"/><Eye aria-hidden="true"/><span><strong><Text message="Publish transporter profile"/></strong><small><Text message="Your basic Discover listing stays visible. Publish to share your full profile."/></small></span></label>
         <button className="button"><Save aria-hidden="true"/><Text message="Save transporter information"/></button>
         </form>
         </WorkspaceTaskDialog>
       {page?.published&&handle?<a className="button secondary small" href={`/@${handle}`}><Eye aria-hidden="true"/><Text message="View profile"/></a>:null}
     </div>
   </div>
   {isCompany&&page?.about?<p className={styles.about}>{page.about}</p>:null}
   <dl className={styles.facts}>{managerName?<div className={styles.fact}><dt><Text message="Account manager"/></dt><dd>{managerName}</dd></div>:null}<div className={styles.fact}><dt><Text message="Base city or town"/></dt><dd>{page?.city||<Text message="Not set"/>}</dd></div><div className={styles.fact}><dt><Text message="Contact phone"/></dt><dd>{(isCompany?page?.show_contact_phone&&page?.contact_phone:user.publicCallbackPhone)||<Text message="Not set"/>}</dd></div></dl>
   <ProviderCorridors vehicle={query.vehicle}/>
   {center&&ownerEvidence?<div className={styles.relatedRow}><SubjectDocuments accountId={user.id} readOnly center={center} kind={ownerEvidence.subject_type} id={ownerEvidence.subject_id} returnTo="/app/company-page#documents"/></div>:null}
 </section>;
}
