'use client';
import {ExampleBadge} from '@/components/example-badge';
import React from 'react';
import {ArrowLeft,ArrowUpRight,ChevronLeft,ChevronRight,CalendarClock,ChevronDown,LocateFixed,LockKeyhole,Truck,MapPin,Maximize2,Minimize2,Network,Phone,MessageCircle,PackageCheck,Route,ShieldCheck,Users} from 'lucide-react';
import {ProfileOriginLink} from './profile-origin-navigation';
import {RouteStops} from './route-stops';
import {DirectoryRowArt} from './directory-marker-art';
import {managePartnersHref} from '@/lib/partner-workspace.js';
import {networkLoginHref,networkProviderIntent} from '@/lib/network-return-intent.js';
import {directoryContactLinks} from '@/lib/directory-contact.js';
import {directoryEntryArt} from '@/lib/directory-marker-art';
import {Text,useTranslation} from './localization';
import {directoryCorridorLabels,directoryFacts,directoryPreferredCoverage,directoryProviderDocuments,directoryProviderKind,directoryFleet,directoryVehicleHasCoverage,directoryVehicleRows,type DirectoryProvider,type DirectoryTruck} from '@/lib/transporter-directory';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import {MapVehicleSummary} from './map-vehicle-summary';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import card from './dispatch-vehicle-card.module.css';
import s from './transporter-directory.module.css';

function DirectoryContactActions({handle,vehicle=false,compact=false}:{handle:string;vehicle?:boolean;compact?:boolean}){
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
 if(vehicle){
  const label=t('Call transporter');
  const content=<><Phone size={17} aria-hidden="true"/>{!compact&&label}</>;
  return phoneHref
   ?<a href={phoneHref} className={card.call} aria-label={label} title={label}>{content}</a>
   :<button type="button" disabled className={card.call} title={t('Phone not published')} aria-label={label} aria-description={t('Phone not published')}>{content}</button>;
 }
 if(!phoneHref&&!whatsappHref)return null;
 return <div className={s.contacts}>
  {phoneHref&&<a href={phoneHref}><Phone size={17} aria-hidden="true"/><span><small><Text message="Call transporter"/></small><strong dir="ltr">{phone}</strong></span></a>}
  {whatsappHref&&<a href={whatsappHref} target="_blank" rel="noreferrer"><MessageCircle size={17} aria-hidden="true"/><span>{whatsapp!==phone?<><small><Text message="WhatsApp"/></small><strong dir="ltr">{whatsapp}</strong></>:<Text message="WhatsApp"/>}</span></a>}
 </div>;
}

type DirectoryCardProps={
 provider:DirectoryProvider; truck?:DirectoryTruck; compact:boolean; handle:string;
 viewerHandle?:string|null; business:boolean; signedIn:boolean; canRequestConnection:boolean;
 workspaceExample?:boolean; workspaceId?:string; partnerDispatchHref?:string; profileConnectHref?:string; profilePending?:boolean;
 backTrail:{destination:string;search:boolean}|null;
 close:()=>void; returnToSearch:()=>void; choose:(id:string)=>void; onProfile:()=>void;
 initialScroll:number; onScroll:(p:{scroll:number})=>void;
};

function preferredCoverage(provider:DirectoryProvider,truck?:DirectoryTruck,showTitles=true){
 const {routes,areas}=directoryPreferredCoverage(provider,truck);
 if(!routes.length&&!areas.length)return truck?<p className={s.muted}><Text message="No preferred route or area published."/></p>:null;
 return <section className={s.routeSection}>
   {routes.length>0&&<>{showTitles&&<h3 className={s.routeTitle}><Route size={16} aria-hidden="true"/><Text message={routes.length===1?'Preferred route':'Preferred routes'}/></h3>}
    {routes.map((route,i)=><div className={s.corridor} key={i}><RouteStops labels={directoryCorridorLabels(route)} kind="regular" routeIndex={i} compact/></div>)}</>}
   {areas.length>0&&<>{showTitles&&<h3 className={s.routeTitle}><MapPin size={16} aria-hidden="true"/><Text message="Preferred area"/></h3>}
    {areas.map((area,i)=><p className={s.corridor} key={i}>{[...new Set(directoryCorridorLabels(area))].join(' · ')}</p>)}</>}
 </section>;
}

// Use the Dispatch card and sheet, but only the public directory projection.
// An approved partner link opens the shared roster. A listed vehicle never
// implies the transporter has shared this specific vehicle or its location.
function DirectoryVehicle({provider,truck,compact,handle,backTrail,choose,returnToSearch,onProfile,
 signedIn,partnerDispatchHref,connectHref,pendingHref,initialScroll,onScroll}:DirectoryCardProps & {truck:DirectoryTruck;connectHref:string;pendingHref:string}){
 const {t}=useTranslation();
 const [open,setOpen]=React.useState(false);
 const body=React.useRef(null as HTMLDivElement|null);
 React.useEffect(()=>{if(!compact)setOpen(false);},[compact]);
 React.useLayoutEffect(()=>{if(body.current)body.current.scrollTop=initialScroll;},[initialScroll,compact]);
 const dispatchHref=handle&&handle===provider.handle&&(signedIn||provider.example)?partnerDispatchHref:undefined;
 const publicProfile=provider.hasPublicProfile!==false;
 const facts=directoryFacts(truck);
 const unverified=!facts.length&&<span className={card.unverified}><Text message="Unverified vehicle"/></span>;
 const image=<img className={card.thumbnail} src={vehicleConfigurationImage(truck.configuration)} alt=""/>;
 const badge=provider.example?<ExampleBadge kind="vehicle"/>:null;
 const notice='Capacity, routes and reported locations are shared privately with selected partners.';
 const [signal,setSignal]=React.useState('preferred' as string|null);
 const signalId=React.useId();
 const {routes,areas}=directoryPreferredCoverage(provider,truck);
 const coverage=(routes.length>0)===(areas.length>0)?'Preferred coverage':areas.length?'Preferred area':routes.length>1?'Preferred routes':'Preferred route';
 const rows=[
  {id:'location',label:'Current Location',Icon:LocateFixed},
  {id:'current',label:'Current route',Icon:Route},
  {id:'planned',label:'Planned route',Icon:CalendarClock},
  {id:'preferred',label:coverage,Icon:areas.length&&!routes.length?MapPin:Route}
 ];
 const action=dispatchHref?<a className={card.tracking} href={dispatchHref} onClick={onProfile}><Truck size={17} aria-hidden="true"/><Text message="Shared vehicles"/></a>
  :pendingHref?<a className={card.tracking} href={pendingHref} onClick={onProfile} aria-description={t('Connection pending')}><Network size={17} aria-hidden="true"/><Text message="Manage partners"/></a>
  :connectHref?<a className={card.tracking} href={connectHref} onClick={onProfile} aria-description={t(notice)}><Network size={17} aria-hidden="true"/><Text message="Connect with Transporter"/></a>:null;
 const identity=<div className={card.full}>
   {image}
   <div className={card.facts}>
    <h3>{truck.name} {badge}</h3>
    <small><span>{truck.number}</span>{truck.configuration&&truck.configuration!==truck.name&&' · '+t(truck.configuration)}</small>
    {compact&&<span>{provider.name}</span>}
    {unverified}
   </div>
 </div>;
 const details=<>
   {!handle&&publicProfile&&<div className={card.references}>
    <ProfileOriginLink origin="directory" onClick={onProfile} aria-label={t('View transporter profile')} href={'/@'+provider.handle+'#fleet'}>
     <ArrowUpRight size={16} aria-hidden="true"/><Text message="Transporter profile"/>
    </ProfileOriginLink>
   </div>}
   {facts.length>0&&<ul className={s.proofs}>{facts.map(f=><li key={f}><ShieldCheck size={14} aria-hidden="true"/>{t(f)}</li>)}</ul>}
   <div className={s.signalGroup} data-testid="directory-signals">
    {rows.map(({id,label,Icon})=>{
     const expanded=signal===id, preferred=id==='preferred';
     const heading=signalId+'-'+id, panel=heading+'-panel';
     return <section key={id}>
      <h3><button type="button" id={heading} aria-expanded={expanded} aria-controls={expanded?panel:undefined}
       aria-description={preferred?undefined:t('Private signal')} onClick={()=>setSignal(expanded?null:id)} data-testid={'directory-signal-'+id}>
       <Icon size={17} aria-hidden="true"/><span>{t(label)}</span>
       {!preferred&&<LockKeyhole size={14} aria-hidden="true"/>}<ChevronDown size={16} aria-hidden="true"/>
      </button></h3>
      {expanded&&<div role="region" id={panel} aria-labelledby={heading} className={s.signalBody}>
       {preferred?preferredCoverage(provider,truck,Boolean(routes.length&&areas.length)):<>
        <p data-testid="directory-connect-notice"><Text message={pendingHref?'Connection pending':connectHref&&!dispatchHref?'Connect first. The transporter chooses which vehicles to share.':'The transporter chooses which vehicles to share.'}/></p>
        {action&&<div className={card.actions}>{action}</div>}
       </>}
      </div>}
     </section>;
    })}
   </div>
 </>;
 return <section className={s.panel+' '+s.vehiclePane} aria-label={t('Vehicle details')} data-testid="directory-provider-card">
   {!compact&&<nav className={s.backTrail} aria-label={t('Transporter search')}>
    {backTrail?.search&&<><button className={s.back} type="button" onClick={returnToSearch}><Text message="Find transporters"/></button><ChevronRight size={14} aria-hidden="true"/></>}
    <button className={s.back} type="button" onClick={()=>choose('')}>{!backTrail?.search&&<ChevronLeft size={17} aria-hidden="true"/>}{provider.name}</button>
   </nav>}
   <header className={card.header+' '+s.vehicleHeader}>
    <div className={card.top}>
     {compact&&<nav aria-label={t('Transporter search')}>
      <button className={card.exit} type="button" title={provider.name} aria-label={provider.name} onClick={()=>choose('')}><ArrowLeft aria-hidden="true"/></button>
     </nav>}
     {compact?<MapVehicleSummary model={truck.name} configuration={truck.configuration} example={Boolean(provider.example)}
       summary={<><span>{truck.number}</span>{!handle&&' · '+provider.name}</>} onOpen={()=>setOpen(true)}>{unverified}</MapVehicleSummary>:identity}
    </div>
    <div className={card.actions}>
     {signedIn&&publicProfile&&!provider.example&&<DirectoryContactActions key={provider.handle} handle={provider.handle} vehicle compact={compact}/>}
     {(!signal||signal==='preferred')&&action}
    </div>
   </header>
   {!compact&&<div className={s.cardBody} ref={body} onScroll={e=>onScroll({scroll:e.currentTarget.scrollTop})}>{details}</div>}
   {compact&&open&&<TrackingDetailDialog title="Vehicle details" closeLabel="Close" onClose={()=>{setSignal('preferred');setOpen(false);}}>
    <div className={s.vehicleDetails}>{identity}{details}</div>
   </TrackingDetailDialog>}
 </section>;
}

export function DirectoryCard(props:DirectoryCardProps){
 const {provider,truck,compact,handle,viewerHandle,business,signedIn,canRequestConnection,workspaceExample,backTrail,close,returnToSearch,choose,onProfile,initialScroll,onScroll,workspaceId}=props;
 const {t,locale}=useTranslation();
 const [expanded,setExpanded]=React.useState(false);
 React.useEffect(()=>{if(!compact||truck)setExpanded(false);},[compact,truck?.id]);
 const dialog=React.useRef(null as HTMLDialogElement|null),trigger=React.useRef(null as HTMLButtonElement|null),wasExpanded=React.useRef(false);
 React.useEffect(()=>{
  if(expanded){if(dialog.current&&!dialog.current.open)dialog.current.showModal();wasExpanded.current=true;}
  else if(wasExpanded.current){trigger.current?.focus();wasExpanded.current=false;}
 },[expanded]);
 const body=React.useRef(null as HTMLDivElement|null);
 React.useLayoutEffect(()=>{if(body.current)body.current.scrollTop=initialScroll;},[initialScroll,truck?.id,expanded]);
 const target=networkProviderIntent(!signedIn&&provider.example?null:provider.handle,workspaceId);
 const mayConnect=business&&workspaceId&&canRequestConnection
  &&typeof workspaceExample==='boolean'&&workspaceExample===provider.example
  &&viewerHandle?.toLowerCase()!==provider.handle.toLowerCase();
 // The profile route already resolved pending, accepted, and unavailable
 // relationships. Only ordinary discovery calculates its own connection intent.
 const pending=signedIn&&(handle?handle===provider.handle&&props.profilePending:provider.pendingConnection);
 const pendingHref=pending&&business&&canRequestConnection&&workspaceId?managePartnersHref('connections','',workspaceId):'';
 const actionHref=!pending&&!handle&&target?(!signedIn?networkLoginHref(target):mayConnect?target:''):'';
 if(truck){
  const connectHref=!pending&&handle&&handle===provider.handle?props.profileConnectHref||'':actionHref;
  return <DirectoryVehicle key={truck.id} {...props} truck={truck} connectHref={connectHref} pendingHref={pendingHref}/>;
 }
 const fleet=directoryFleet(provider);
 const publicProfile=provider.hasPublicProfile!==false;
 const documents=directoryProviderDocuments(provider);
 const viewProfile=!handle&&publicProfile;
 const profileLink=viewProfile?<ProfileOriginLink origin="directory" onClick={onProfile} className={s.profileAction} aria-label={t('View transporter profile')} href={'/@'+provider.handle}><ArrowUpRight size={16} aria-hidden="true"/><span><Text message="View profile"/></span></ProfileOriginLink>:null;
 const baseCity=provider.city?<div className={s.city}><MapPin size={15} aria-hidden="true"/><span>{t('Based in {city}',{city:provider.city})}</span></div>:null;
 function returnTo(action:()=>void){
  setExpanded(false);
  action();
 }
 const providerFacts=!handle&&(baseCity||documents.length>0||publicProfile)&&<div className={s.providerFacts} data-testid="directory-provider-facts">
    {baseCity}
    {documents.length>0&&<section aria-label={t('Reviewed transporter documents')}>
     <h3 className={s.routeTitle}>{t('Reviewed transporter documents')}</h3>
     <ul className={s.proofs}>{documents.map(label=><li key={label}><ShieldCheck size={14} aria-hidden="true"/>{t(label)}</li>)}</ul>
    </section>}
    {publicProfile&&<dl className={s.metrics}>
     <div><dt><Users size={15} aria-hidden="true"/><Text message="Connected logistics teams"/></dt><dd>{provider.history.brokers.toLocaleString(locale)}</dd></div>
     <div><dt><PackageCheck size={15} aria-hidden="true"/><Text message="Deliveries completed on Loadgistic"/></dt><dd>{provider.history.deliveries.toLocaleString(locale)}</dd></div>
    </dl>}
   </div>;
 const fleetSection=(publicProfile&&Boolean(fleet||provider.trucks.length))&&<section className={s.fleet} data-testid="directory-fleet-list"><div className={s.fleetHeading}><h3><Text message={fleet?'Fleet vehicles':'Vehicle'}/></h3>{fleet&&<span>{provider.trucks.length.toLocaleString(locale)}</span>}</div>
    {directoryVehicleRows(provider.trucks).map(v=><button className={s.vehicleRow} type="button" key={v.id} onClick={()=>returnTo(()=>choose(v.id))}>
      <DirectoryRowArt marker={directoryEntryArt(provider,v)}/><span className={s.vehicleText}>
       <strong>{v.name}</strong>{provider.example&&<ExampleBadge kind="vehicle"/>}<small>{[v.number,v.configuration&&t(v.configuration)].filter(Boolean).join(' · ')}</small>
       {!directoryFacts(v).length&&<small><Text message="Unverified vehicle"/></small>}
       {!directoryVehicleHasCoverage(v)&&<small><Text message="No preferred route or area published."/></small>}</span>
      {directoryFacts(v).length>0&&<ShieldCheck className={s.reviewedIcon} size={16} aria-label={t('Reviewed documents')}/>}<ChevronRight size={16}/>
    </button>)}
    {!provider.trucks.length&&<p className={s.muted}><Text message="No listed vehicles yet."/></p>}
   </section>;
 const actions=(viewProfile||actionHref||pendingHref)&&<div className={s.cardActions}>
   <div className={s.actionLinks}>
    {profileLink}
    {pendingHref&&<a className={s.networkAction} href={pendingHref} aria-description={t('Connection pending')} onClick={onProfile}>
     <Network size={16} aria-hidden="true"/><span><Text message="Manage partners"/></span>
    </a>}
    {actionHref&&<a className={s.networkAction} href={actionHref} onClick={onProfile}>
     <Network size={16} aria-hidden="true"/><span><Text message="Add to Network"/></span>
    </a>}
   </div>
  </div>;
 const label=t(directoryProviderKind(provider));
 if(compact&&!expanded)return <section className={s.panel+' '+s.vehiclePane} aria-label={t('Transporter details')} data-testid="directory-provider-card">
   <div className={card.header+' '+s.vehicleHeader}>
    <div className={card.top}>
     {backTrail&&<nav aria-label={t('Transporter search')}>
      <button type="button" className={card.exit} aria-label={t(backTrail.destination)} title={t(backTrail.destination)} onClick={close}><ArrowLeft aria-hidden="true"/></button>
     </nav>}
     <h2 className={s.providerSummary} aria-label={provider.name}>
      <button ref={trigger} type="button" className={card.identity} aria-label={t('Expand details')} aria-description={provider.name+' · '+label} aria-haspopup="dialog" onClick={()=>setExpanded(true)}>
       {!backTrail&&<DirectoryRowArt marker={directoryEntryArt(provider)}/>}
       <span className={card.summary}>
        <span className={card.title}><strong>{provider.name}</strong></span>
        <span className={s.providerMeta}>{label}{provider.example&&<ExampleBadge kind="profile"/>}</span>
        {provider.name!=='@'+provider.handle&&<span className="sr-only">@{provider.handle}</span>}
       </span>
       <ChevronRight size={18} aria-hidden="true"/>
      </button>
     </h2>
    </div>
   </div>
   {actions}
  </section>;
 const panel=<section className={[s.panel,expanded?s.expanded:''].join(' ')} aria-label={t('Transporter details')} data-testid="directory-provider-card">
  {backTrail&&<nav className={s.backTrail} aria-label={t('Transporter search')}>
   {backTrail?.search&&<><button className={s.back} type="button" onClick={()=>returnTo(returnToSearch)}><Text message="Find transporters"/></button><ChevronRight size={14} aria-hidden="true"/></>}
   <button className={s.back} type="button" onClick={()=>returnTo(close)}>{!backTrail?.search&&<ChevronLeft size={17} aria-hidden="true"/>}<Text message={backTrail.destination}/></button>
  </nav>}
  <div className={s.cardHead}>
   <DirectoryRowArt marker={directoryEntryArt(provider)}/>
   <div className={s.identity}><span>{label}</span><h2>{provider.name}</h2>{provider.example&&<ExampleBadge kind="profile"/>}{provider.name!=='@'+provider.handle&&<small className={s.profileHandle}>@{provider.handle}</small>}</div>
   <button ref={trigger} className={s.expand} type="button" aria-label={t(expanded?'Collapse details':'Expand details')} onClick={()=>setExpanded(!expanded)}>{expanded?<Minimize2 size={17}/>:<Maximize2 size={17}/>}<span className={s.phoneOnly}><Text message={expanded?'Collapse details':'Details'}/></span></button>
  </div>
  <div className={s.cardBody} ref={body} onScroll={e=>onScroll({scroll:e.currentTarget.scrollTop})}>
   {handle&&fleetSection}
   {providerFacts}
   {preferredCoverage(provider)}
   {!handle&&fleetSection}
   {publicProfile&&!provider.example&&<DirectoryContactActions key={provider.handle} handle={provider.handle}/>}
  </div>
  {actions}
 </section>;
 return expanded?<dialog ref={dialog} className={`task-surface ${s.detailDialog}`} aria-label={t('Transporter details')} onCancel={e=>{e.preventDefault();setExpanded(false);}} onClick={e=>{if(e.target===dialog.current)setExpanded(false);}}>{panel}</dialog>:panel;
}
