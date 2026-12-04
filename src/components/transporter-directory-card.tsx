'use client';
import React from 'react';
import {ArrowRight,ArrowUpRight,ChevronLeft,ChevronRight,MapPin,Maximize2,Minimize2,Network,Phone,MessageCircle,PackageCheck,Route,ShieldCheck,Users,X} from 'lucide-react';
import {ProfileOriginLink} from './profile-origin-navigation';
import {RouteStops} from './route-stops';
import {DirectoryRowArt} from './directory-marker-art';
import {privatePartnersHref} from '@/lib/partner-workspace.js';
import {directoryContactLinks} from '@/lib/directory-contact.js';
import {directoryEntryArt} from '@/lib/directory-marker-art';
import {Text,useTranslation} from './localization';
import {directoryCorridorLabels,directoryFacts,directoryProviderDocuments,directoryProviderKind,directoryFleet,directoryVehicleRows,type DirectoryProvider,type DirectoryTruck} from '@/lib/transporter-directory';
import s from './transporter-directory.module.css';

const businessSignup='/signup?audience=BUSINESS';

function DirectoryContactActions({handle}:{handle:string}){
 const [contact,setContact]=React.useState(null as {phone?:string;whatsapp?:string}|null);
 React.useEffect(()=>{
  let request:AbortController|null=null;
  const refresh=async()=>{
   if(document.hidden)return;
   request?.abort();const current=new AbortController();request=current;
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
 if(!phoneHref&&!whatsappHref)return null;
 return <div className={s.contacts}>
  {phoneHref&&<a href={phoneHref}><Phone size={17} aria-hidden="true"/><span><small><Text message="Call transporter"/></small><strong dir="ltr">{phone}</strong></span></a>}
  {whatsappHref&&<a href={whatsappHref} target="_blank" rel="noreferrer"><MessageCircle size={17} aria-hidden="true"/><span>{whatsapp!==phone?<><small><Text message="WhatsApp"/></small><strong dir="ltr">{whatsapp}</strong></>:<Text message="WhatsApp"/>}</span></a>}
 </div>;
}

export function DirectoryCard({provider,truck,handle,business,signedIn,canRequestConnection,close,choose,onProfile,initialScroll,onScroll,workspaceId}:{workspaceId?:string;provider:DirectoryProvider;truck?:DirectoryTruck;handle:string;business:boolean;signedIn:boolean;canRequestConnection:boolean;close:()=>void;choose:(id:string)=>void;onProfile:()=>void;initialScroll:number;onScroll:(p:{scroll:number})=>void}){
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
 const documents=directoryProviderDocuments(provider);
 const facts=truck?directoryFacts(truck):[];
 const number=truck?.number;
 const selection=handle&&workspaceId&&number?`${workspaceId}/${provider.handle}/${number}`:'';
 const [sharedSelection,setSharedSelection]=React.useState('');
 React.useEffect(()=>{
  setSharedSelection('');
  if(!selection||!workspaceId||!number)return;
  const controller=new AbortController();
  const params=new URLSearchParams({provider:provider.handle,vehicle:number});
  void fetch('/api/business-workspaces/'+encodeURIComponent(workspaceId)+'/capacity?'+params,{signal:controller.signal,cache:'no-store'})
   .then(response=>response.ok?response.json():null)
   .then(data=>{
     if(!controller.signal.aborted&&Array.isArray(data?.items)&&data.items.some((row:{provider_handle?:string;platform_number?:string})=>row.provider_handle===provider.handle&&row.platform_number===number))setSharedSelection(selection);
   }).catch(()=>{});
  return()=>controller.abort();
 },[selection,workspaceId,number,provider.handle]);
 const privateVehicle=Boolean(selection&&selection===sharedSelection);
 const inspectVehicle=handle&&number&&privateVehicle?'/@'+encodeURIComponent(provider.handle)+'?vehicle='+encodeURIComponent(number)+'#vehicle':null;
 const network=business?(provider.example?'/?view=private':privatePartnersHref('find',provider.handle,workspaceId)):businessSignup;
 const vehicleInDiscovery=Boolean(truck&&!handle);
 const dispatchGuest=Boolean(truck&&!signedIn);
 const requestConnection=vehicleInDiscovery&&signedIn&&business&&canRequestConnection&&!provider.example;
 const showNetworkAction=!signedIn||business&&(!truck||provider.example||requestConnection);
 const actionLabel=dispatchGuest?'Dispatch this vehicle':requestConnection?'Request connection':business&&provider.example?'Your Dispatch Network':'Add to your network';
 const actionCopy=dispatchGuest?'Connect to check availability, space, location, and routes.':requestConnection?'The transporter chooses which vehicles to share.':null;
 const baseCity=provider.city?<div className={s.city}><MapPin size={15} aria-hidden="true"/><span>{t('Based in {city}',{city:provider.city})}</span></div>:null;
 const card=<section className={[s.panel,expanded?s.expanded:''].join(' ')} aria-label={t('Transporter details')} data-testid="directory-provider-card">
  <div className={s.cardHead}>
   <DirectoryRowArt marker={directoryEntryArt(provider)}/>
   <div className={s.identity}><span>{t(directoryProviderKind(provider))}</span><h2>{provider.name}</h2><small className={s.profileHandle}>@{provider.handle}</small></div>
   <button ref={trigger} className={s.expand} type="button" aria-label={t(expanded?'Collapse details':'Expand details')} onClick={()=>setExpanded(!expanded)}>{expanded?<Minimize2 size={17}/>:<Maximize2 size={17}/>}</button>
   {(!handle||truck&&fleet)&&<button type="button" className={s.dismiss} aria-label={t('Close')} onClick={close}><X size={19}/></button>}
  </div>
  <div className={s.cardBody} ref={body} onScroll={e=>onScroll({scroll:e.currentTarget.scrollTop})}>
   {!truck&&baseCity}
   {!provider.example&&<DirectoryContactActions key={provider.handle} handle={provider.handle}/>}
   {truck&&<section className={s.vehicle}>
    <div className={s.vehicleIdentity}>
     <DirectoryRowArt marker={directoryEntryArt(provider,truck)}/>
     <div className={s.vehicleText}><h3>{truck.name}</h3><span className={s.number}>{truck.number}</span>{truck.configuration&&<small>{t(truck.configuration)}</small>}</div>
    </div>
    {fleet&&<button className={s.back} type="button" onClick={()=>choose('')}><ChevronLeft size={15}/><Text message="Fleet vehicles"/></button>}
    <div className={s.vehicleFacts}>{baseCity}{facts.length>0&&<ul className={s.proofs}>{facts.map(f=><li key={f}><ShieldCheck size={14} aria-hidden="true"/>{t(f)}</li>)}</ul>}</div>
    <div className={s.routeSection}>
     <h3 className={s.routeTitle}><Route size={16} aria-hidden="true"/><Text message="Preferred route"/></h3>
     {truck.routes.length?truck.routes.map((route,i)=><div className={s.corridor} key={i}><RouteStops labels={directoryCorridorLabels(route)} kind="regular"/></div>):<p className={s.muted}><Text message="No preferred route published."/></p>}
     {(truck.routes.length>0||provider.base)&&<p className={s.muted}><Text message={truck.routes.length?'The vehicle pin marks its preferred corridor.':'The pin marks the transporter’s base city.'}/></p>}
    </div>
    {inspectVehicle?<a className={s.back} href={inspectVehicle}><Text message="Vehicle capacity profile"/><ChevronRight size={15}/></a>:null}
   </section>}
   {!truck&&<section className={s.fleet} data-testid="directory-fleet-list"><div className={s.fleetHeading}><h3><Text message="Fleet vehicles"/></h3><span>{provider.trucks.length.toLocaleString(locale)}</span></div>
    {directoryVehicleRows(provider.trucks).map(v=><button className={s.vehicleRow} type="button" key={v.id} onClick={()=>choose(v.id)}>
      <DirectoryRowArt marker={directoryEntryArt(provider,v)}/><span className={s.vehicleText}><strong>{v.name}</strong><small>{[v.number,v.configuration&&t(v.configuration)].filter(Boolean).join(' · ')}</small></span>
      {directoryFacts(v).length>0&&<ShieldCheck className={s.reviewedIcon} size={16} aria-label={t('Reviewed documents')}/>}<ChevronRight size={16}/>
    </button>)}
    {!provider.trucks.length&&<p className={s.muted}><Text message="No public vehicles yet."/></p>}
   </section>}
   {documents.length>0&&<section className={s.providerDocuments} aria-label={t('Reviewed provider documents')}>
    <h3 className={s.routeTitle}>{t('Reviewed provider documents')}</h3>
    <ul className={s.proofs}>{documents.map(label=><li key={label}><ShieldCheck size={14} aria-hidden="true"/>{t(label)}</li>)}</ul>
   </section>}
   <dl className={s.metrics}>
    <div><dt><Users size={15}/><Text message="Connected brokers"/></dt><dd>{provider.history.brokers.toLocaleString(locale)}</dd></div>
    <div><dt><PackageCheck size={15}/><Text message="Deliveries completed on Loadgistic"/></dt><dd>{provider.history.deliveries.toLocaleString(locale)}</dd></div>
   </dl>
   {!truck&&!!provider.serviceRoutes?.length&&<details className={s.serviceCoverage}><summary>{t('Service coverage')} ({provider.serviceRoutes.length})</summary>{provider.serviceRoutes.map((route,i)=><div className={s.corridor} key={i}><RouteStops labels={directoryCorridorLabels(route)} kind="regular"/></div>)}</details>}
  </div>
  {(!handle||showNetworkAction)&&<div className={s.cardActions}>
   {actionCopy&&<p id={actionDescription}><Text message={actionCopy}/></p>}
   <div className={s.actionLinks}>
    {!handle&&<ProfileOriginLink origin="directory" onClick={onProfile} className={s.profileAction} aria-label={t('View transporter profile')} href={'/@'+provider.handle}><ArrowUpRight size={16} aria-hidden="true"/><span><Text message="View profile"/></span></ProfileOriginLink>}
    {showNetworkAction&&<a className={s.networkAction} href={dispatchGuest?businessSignup:network} onClick={dispatchGuest||requestConnection?onProfile:undefined} aria-describedby={actionCopy?actionDescription:undefined}>
     {dispatchGuest?<ArrowRight size={16} aria-hidden="true"/>:<Network size={16} aria-hidden="true"/>}<span><Text message={actionLabel}/></span>
    </a>}
   </div>
  </div>}
 </section>;
 return expanded?<dialog ref={dialog} className={s.detailDialog} aria-label={t('Transporter details')} onCancel={e=>{e.preventDefault();setExpanded(false);}} onClick={e=>{if(e.target===dialog.current)setExpanded(false);}}>{card}</dialog>:card;
}
