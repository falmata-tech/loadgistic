'use client';
import React from 'react';
import {ArrowUpRight,CalendarDays,ChevronLeft,ChevronRight,Info,LocateFixed,MapPin,Maximize2,Minimize2,Network,Phone,MessageCircle,PackageCheck,Route,ShieldCheck,Users} from 'lucide-react';
import {ProfileOriginLink} from './profile-origin-navigation';
import {RouteStops} from './route-stops';
import {DirectoryRowArt} from './directory-marker-art';
import {networkLoginHref,networkProviderIntent,networkVehicleIntent} from '@/lib/network-return-intent.js';
import {directoryContactLinks} from '@/lib/directory-contact.js';
import {directoryEntryArt} from '@/lib/directory-marker-art';
import {Text,useTranslation} from './localization';
import {directoryCorridorLabels,directoryFacts,directoryPreferredCoverage,directoryProviderDocuments,directoryProviderKind,directoryFleet,directoryVehicleHasCoverage,directoryVehicleRows,type DirectoryProvider,type DirectoryTruck} from '@/lib/transporter-directory';
import s from './transporter-directory.module.css';

function DirectoryContactActions({handle,compact=false}:{handle:string;compact?:boolean}){
 const {t}=useTranslation();
 const [contact,setContact]=React.useState(null as {phone?:string;whatsapp?:string}|null);
 React.useEffect(()=>{
  let request:AbortController|null=null;
  const refresh=async()=>{
   if(document.hidden)return;
   request?.abort();const current=new AbortController();request=current;
   setContact(null);
   try{
    const response=await fetch('/api/public/transporter-directory/contact?'+new URLSearchParams({handle}),{cache:'no-store',signal:current.signal});
    const next=response.ok?await response.json():null;
    if(!current.signal.aborted)setContact(next);
   }catch{if(!current.signal.aborted)setContact(null);}
  };
  void refresh();document.addEventListener('visibilitychange',refresh);window.addEventListener('focus',refresh);
  return()=>{request?.abort();document.removeEventListener('visibilitychange',refresh);window.removeEventListener('focus',refresh);};
 },[handle]);
 const {phone,phoneHref,whatsapp,whatsappHref}=directoryContactLinks(contact);
 if(compact)return phoneHref
  ?<a href={phoneHref} className={s.profileAction}><Phone size={16} aria-hidden="true"/><span><Text message="Call transporter"/></span></a>
  :<button type="button" disabled title={t('Phone not published')} aria-description={t('Phone not published')} className={s.profileAction}><Phone size={16} aria-hidden="true"/><span><Text message="Call transporter"/></span></button>;
 if(!phoneHref&&!whatsappHref)return null;
 return <div className={s.contacts}>
  {phoneHref&&<a href={phoneHref}><Phone size={17} aria-hidden="true"/><span><small><Text message="Call transporter"/></small><strong dir="ltr">{phone}</strong></span></a>}
  {whatsappHref&&<a href={whatsappHref} target="_blank" rel="noreferrer"><MessageCircle size={17} aria-hidden="true"/><span>{whatsapp!==phone?<><small><Text message="WhatsApp"/></small><strong dir="ltr">{whatsapp}</strong></>:<Text message="WhatsApp"/>}</span></a>}
 </div>;
}

export function DirectoryCard({provider,truck,handle,viewerHandle,business,signedIn,canRequestConnection,canStartTracking,backTrail,close,returnToSearch,choose,onProfile,initialScroll,onScroll,workspaceId}:{workspaceId?:string;provider:DirectoryProvider;truck?:DirectoryTruck;handle:string;viewerHandle?:string|null;business:boolean;signedIn:boolean;canRequestConnection:boolean;canStartTracking:boolean;backTrail:{destination:string;search:boolean}|null;close:()=>void;returnToSearch:()=>void;choose:(id:string)=>void;onProfile:()=>void;initialScroll:number;onScroll:(p:{scroll:number})=>void}){
 const {t,locale}=useTranslation();
 const actionDescription=React.useId();
 const [expanded,setExpanded]=React.useState(false);
 const dialog=React.useRef(null as HTMLDialogElement|null),trigger=React.useRef(null as HTMLButtonElement|null),wasExpanded=React.useRef(false);
 React.useEffect(()=>{
  if(expanded){if(dialog.current&&!dialog.current.open)dialog.current.showModal();wasExpanded.current=true;}
  else if(wasExpanded.current){trigger.current?.focus();wasExpanded.current=false;}
 },[expanded]);
 const body=React.useRef(null as HTMLDivElement|null);
 React.useLayoutEffect(()=>{if(body.current)body.current.scrollTop=initialScroll;},[initialScroll,truck?.id,expanded]);
 const fleet=directoryFleet(provider);
 const publicProfile=provider.hasPublicProfile!==false;
 const documents=directoryProviderDocuments(provider);
 const facts=truck?directoryFacts(truck):[];
 const {routes,areas}=directoryPreferredCoverage(provider,truck);
 const actionLabel=truck?signedIn?(provider.example?'Dispatch Vehicles':'Start Tracking'):'Dispatch Vehicle':'Add to Network';
 const ActionIcon=truck?Route:Network;
 const target=truck?networkVehicleIntent(provider.handle,truck.number,null):networkProviderIntent(provider.example?null:provider.handle,workspaceId);
 let actionHref='';
 if(truck||!handle){
  if(!signedIn&&(provider.example||target))actionHref=networkLoginHref(truck&&provider.example?'':target);
  else if(signedIn&&business&&workspaceId&&viewerHandle?.toLowerCase()!==provider.handle.toLowerCase()&&(truck?(provider.example||canStartTracking):canRequestConnection)){
   actionHref=truck&&provider.example?'/?view=private&workspace='+encodeURIComponent(workspaceId):target;
  }
 }
 const viewProfile=!handle&&publicProfile;
 const callInFooter=truck&&signedIn&&publicProfile&&!provider.example;
 const profileLink=viewProfile?<ProfileOriginLink origin="directory" onClick={onProfile} className={callInFooter?s.profileShortcut:s.profileAction} aria-label={t('View transporter profile')} href={'/@'+provider.handle+(truck?'#fleet':'')}><ArrowUpRight size={16} aria-hidden="true"/><span><Text message="View profile"/></span></ProfileOriginLink>:null;
 const signalNotice='Capacity, routes and reported locations are shared privately with selected partners.';
 const baseCity=provider.city?<div className={s.city}><MapPin size={15} aria-hidden="true"/><span>{t('Based in {city}',{city:provider.city})}</span></div>:null;
 function returnTo(action:()=>void){
  setExpanded(false);
  action();
 }
 const providerFacts=!handle&&!truck&&(baseCity||documents.length>0||publicProfile)&&<div className={s.providerFacts} data-testid="directory-provider-facts">
    {baseCity}
    {documents.length>0&&<section aria-label={t('Reviewed transporter documents')}>
     <h3 className={s.routeTitle}>{t('Reviewed transporter documents')}</h3>
     <ul className={s.proofs}>{documents.map(label=><li key={label}><ShieldCheck size={14} aria-hidden="true"/>{t(label)}</li>)}</ul>
    </section>}
    {publicProfile&&<dl className={s.metrics}>
     <div><dt><Users size={15} aria-hidden="true"/><Text message="Connected logistics providers"/></dt><dd>{provider.history.brokers.toLocaleString(locale)}</dd></div>
     <div><dt><PackageCheck size={15} aria-hidden="true"/><Text message="Deliveries completed on Loadgistic"/></dt><dd>{provider.history.deliveries.toLocaleString(locale)}</dd></div>
    </dl>}
   </div>;
 const fleetSection=(!truck&&publicProfile&&Boolean(fleet||provider.trucks.length))&&<section className={s.fleet} data-testid="directory-fleet-list"><div className={s.fleetHeading}><h3><Text message={fleet?'Fleet vehicles':'Vehicle'}/></h3>{fleet&&<span>{provider.trucks.length.toLocaleString(locale)}</span>}</div>
    {directoryVehicleRows(provider.trucks).map(v=><button className={s.vehicleRow} type="button" key={v.id} onClick={()=>{if(typeof window.matchMedia==='function'&&window.matchMedia('(max-width: 760px)').matches)setExpanded(false);choose(v.id);}}>
      <DirectoryRowArt marker={directoryEntryArt(provider,v)}/><span className={s.vehicleText}><strong>{v.name}</strong><small>{[v.number,v.configuration&&t(v.configuration)].filter(Boolean).join(' · ')}</small>{!directoryVehicleHasCoverage(v)&&<small><Text message="No preferred route or area published."/></small>}</span>
      {directoryFacts(v).length>0&&<ShieldCheck className={s.reviewedIcon} size={16} aria-label={t('Reviewed documents')}/>}<ChevronRight size={16}/>
    </button>)}
    {!provider.trucks.length&&<p className={s.muted}><Text message="No public vehicles yet."/></p>}
   </section>;
 const card=<section className={[s.panel,expanded?s.expanded:''].join(' ')} aria-label={t('Transporter details')} data-testid="directory-provider-card">
  {(backTrail||truck)&&<nav className={s.backTrail} aria-label={t('Transporter search')}>
   {backTrail?.search&&<><button className={s.back} type="button" onClick={()=>returnTo(returnToSearch)}><Text message="Find transporters"/></button><ChevronRight size={14} aria-hidden="true"/></>}
   <button className={s.back} type="button" onClick={()=>returnTo(truck?()=>choose(''):close)}>{!backTrail?.search&&<ChevronLeft size={17} aria-hidden="true"/>}{truck?provider.name:backTrail&&<Text message={backTrail.destination}/>}</button>
  </nav>}
  <div className={s.cardHead}>
   <DirectoryRowArt marker={directoryEntryArt(provider,truck)}/>
   <div className={s.identity}>{!truck&&<span>{t(directoryProviderKind(provider))}</span>}<h2>{truck?.name||provider.name}</h2>{(truck||provider.name!=='@'+provider.handle)&&<small className={s.profileHandle}>{truck?<><span>{truck.number}</span>{truck.configuration&&' · '+t(truck.configuration)}</>:'@'+provider.handle}</small>}</div>
   <button ref={trigger} className={s.expand} type="button" aria-label={t(expanded?'Collapse details':'Expand details')} onClick={()=>setExpanded(!expanded)}>{expanded?<Minimize2 size={17}/>:<Maximize2 size={17}/>}<span className={s.phoneOnly}><Text message={expanded?'Collapse details':'Details'}/></span></button>
  </div>
  <div className={s.cardBody} ref={body} onScroll={e=>onScroll({scroll:e.currentTarget.scrollTop})}>
   {handle&&!truck?fleetSection:null}
   {truck&&<section className={s.vehicle}>
    <ul className={s.previewActions}>{([[LocateFixed,'Current Location'],[Route,'Current route'],[CalendarDays,'Planned route']] as const).map(([Signal,label])=><li key={label}><Signal size={16} aria-hidden="true"/><Text message={label}/></li>)}</ul>
    <div className={s.connectNotice} id={actionDescription} data-testid="directory-connect-notice"><Info size={16} aria-hidden="true"/><Text message={signalNotice}/></div>
    {callInFooter&&profileLink}
   </section>}
   {providerFacts}
   {facts.length>0&&<ul className={s.proofs}>{facts.map(f=><li key={f}><ShieldCheck size={14} aria-hidden="true"/>{t(f)}</li>)}</ul>}
   {(routes.length>0||areas.length>0)&&<section className={s.routeSection}>
    {routes.length>0&&<><h3 className={s.routeTitle}><Route size={16} aria-hidden="true"/><Text message={routes.length===1?'Preferred route':'Preferred routes'}/></h3>
     {routes.map((route,i)=><div className={s.corridor} key={i}><RouteStops labels={directoryCorridorLabels(route)} kind="regular" compact/></div>)}</>}
    {areas.length>0&&<><h3 className={s.routeTitle}><MapPin size={16} aria-hidden="true"/><Text message="Preferred area"/></h3>
     {areas.map((area,i)=><p className={s.corridor} key={i}>{[...new Set(directoryCorridorLabels(area))].join(' · ')}</p>)}</>}
   </section>}
   {truck&&!routes.length&&!areas.length&&<p className={s.muted}><Text message="No preferred route or area published."/></p>}
   {!handle&&fleetSection}
   {publicProfile&&!provider.example&&!callInFooter&&<DirectoryContactActions key={provider.handle} handle={provider.handle}/>}
  </div>
  {(viewProfile||actionHref||callInFooter)&&<div className={s.cardActions}>
   <div className={s.actionLinks}>
    {callInFooter?<DirectoryContactActions key={provider.handle} handle={provider.handle} compact/>:profileLink}
    {actionHref&&<a className={s.networkAction} href={actionHref} onClick={onProfile} aria-describedby={truck?actionDescription:undefined}>
     <ActionIcon size={16} aria-hidden="true"/><span><Text message={actionLabel}/></span>
    </a>}
   </div>
  </div>}
 </section>;
 return expanded?<dialog ref={dialog} className={s.detailDialog} aria-label={t('Transporter details')} onCancel={e=>{e.preventDefault();setExpanded(false);}} onClick={e=>{if(e.target===dialog.current)setExpanded(false);}}>{card}</dialog>:card;
}
