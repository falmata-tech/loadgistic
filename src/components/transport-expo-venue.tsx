"use client";
import {DisplayDate} from '@/components/display-date';


import {Localized,Text,useTranslation} from '@/components/localization';
import {FeaturedSponsors} from './featured-sponsors';
import React from 'react';
import Link from 'next/link';
import {Building2,CalendarDays,ChevronDown,Clock3,ExternalLink,MapPin,Play,Radio,Truck,X} from 'lucide-react';
import {buildFeaturedDaySchedule} from '@/lib/expo-broadcast.js';
import {visibleFeaturedProgramme} from '@/lib/featured-visible-programme.js';
import {featuredTikTokPresentation} from '@/lib/featured-tiktok-presentation.js';
import {featuredClock,featuredRangeLabel} from '@/lib/featured-time-presentation.js';
import presentation from './public-truck-presentation.module.css';
import {PublicIdentityImage} from './public-identity-image';

function ProviderIdentity({provider,size='normal'}:{provider:any;size?:'normal'|'large'}){
  return <PublicIdentityImage path={provider.profile_image_url} kind={provider.provider_kind==='FLEET_TRANSPORTER'?"company":"person"} label={provider.name||''} size={size}/>;
}
function AccountPreview({provider,walkthrough,fallbackTime,onClose}:{provider:any;walkthrough:any;fallbackTime:string;onClose:()=>void}){
  const dialogRef=React.useRef(null as HTMLDialogElement|null);
  React.useEffect(()=>{const dialog=dialogRef.current;if(!dialog)return;dialog.showModal();return()=>{if(dialog.open)dialog.close();};},[]);
  return <dialog ref={dialogRef} className="expo-provider-dialog featured-truck-dialog" aria-labelledby="featured-truck-dialog-title" onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===dialogRef.current)onClose();}}>
    <article>
      <Localized as="button" copy={["aria-label"]} type="button" onClick={onClose} aria-label="Close featured account details"><X aria-hidden="true"/></Localized>
      <div className="featured-truck-dialog-visual"><ProviderIdentity provider={provider} size="large"/></div>
      <div className="featured-truck-dialog-copy"><small><Text message={provider.provider_kind_label||'Transporter'}/></small><h3 id="featured-truck-dialog-title">{provider.name}</h3><p>@{provider.handle}</p><p><Truck aria-hidden="true"/>{provider.fleet_size} <Text message={provider.fleet_size===1?'vehicle':'vehicles'}/></p>{provider.base_place?<p><MapPin aria-hidden="true"/>{provider.base_place}</p>:null}</div>
      <div className="featured-truck-dialog-time"><Clock3 aria-hidden="true"/><span><small><Text message="Programme time"/></small><strong>{featuredRangeLabel(walkthrough?.label)||fallbackTime}</strong></span></div>
      <div className="expo-dialog-actions"><a className="button" href={`/@${encodeURIComponent(provider.handle)}`}><Building2 aria-hidden="true"/><Text message="Transporter profile"/></a>{provider.public_capacity_available&&provider.map_href?<Link className="button secondary" href={provider.map_href}><Truck aria-hidden="true"/><Text message="Explore example vehicles"/></Link>:null}</div>
    </article>
  </dialog>;
}

function assignSponsorNames(schedule:any,providers:any[]){
  const names=providers.map(provider=>provider.name).filter(Boolean);let index=0;if(!names.length)return schedule;
  return {...schedule,entries:schedule.entries.map((entry:any)=>entry.type==='PROGRAMME_BREAK'?{...entry,label:`Sponsor · ${names[index++%names.length]}`}:entry)};
}

function scheduleTime(iso:string){return new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Addis_Ababa',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(iso));}

export function TransportExpoVenue({providers,sponsoredProviders=[],featureDate,initialSchedule,preservePublishedTimes=false,week=[],expoGroup,tiktokUrl,tiktokStatus='NOT_SCHEDULED',tiktokStart=''}:{providers:any[];sponsoredProviders?:any[];featureDate:string;initialSchedule:any;preservePublishedTimes?:boolean;week?:any[];expoGroup:any;tiktokUrl?:string|null;tiktokStatus?:string;tiktokStart?:string}){
  const [selectedIndex,setSelectedIndex]=React.useState(null as number|null);const selectedTriggerRef=React.useRef(null as HTMLButtonElement|null);const [now,setNow]=React.useState(()=>Date.now());
  const accountKeys=React.useMemo(()=>providers.map(provider=>provider.provider_key),[providers]);
  const manualSchedule=React.useMemo(()=>initialSchedule?.mode==='MANUAL'?(initialSchedule.walkthroughs||[]).map((item:any)=>({providerKey:item.provider_key,startTime:scheduleTime(item.starts_at),endTime:scheduleTime(item.ends_at)})):[],[initialSchedule]);
  const schedule=React.useMemo(()=>preservePublishedTimes?visibleFeaturedProgramme(initialSchedule,accountKeys,sponsoredProviders,featureDate,now):
    assignSponsorNames(buildFeaturedDaySchedule(featureDate,accountKeys,{mode:initialSchedule?.mode||'AUTO',config:initialSchedule?.config||{},manualSchedule,allowLegacyWindow:true},now),sponsoredProviders),[featureDate,accountKeys,initialSchedule,manualSchedule,now,preservePublishedTimes,sponsoredProviders]);
  const walkthroughs=schedule.walkthroughs as any[];const currentIndex=walkthroughs.findIndex((item:any)=>item.current);const active=schedule.active_entry;
  React.useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),15000);return()=>window.clearInterval(timer);},[]);
  function closePreview(){setSelectedIndex(null);window.requestAnimationFrame(()=>selectedTriggerRef.current?.focus());}
  const {t}=useTranslation();
  const stateLabel=schedule.phase==='live'?'Featured now':schedule.phase==='break'?'Interlude':schedule.phase==='ended'?'Showcase finished':'Scheduled';
  const tiktok=featuredTikTokPresentation(tiktokStatus,tiktokUrl,tiktokStart);
  const displayTime=featuredRangeLabel(schedule.display_label);
  return <div className={`transport-expo-experience featured-truck-experience${sponsoredProviders.length?'':' without-sponsors'}`}>
    <div className="featured-programme-command">
      <span className="featured-programme-current"><CalendarDays aria-hidden="true"/><span><small><DisplayDate value={featureDate}/> · {displayTime}</small><strong>{providers.length} <Text message={providers.length===1?'Transport Provider':'Transport Providers'}/></strong></span></span>
      <details className="expo-schedule-panel" name="featured-programme-panel"><summary className={`expo-live-strip ${schedule.phase}`} aria-label={`${t(stateLabel)}. ${displayTime}. ${t('View schedule')}`}><Clock3 aria-hidden="true"/><span>{t(stateLabel)}</span><ChevronDown aria-hidden="true"/></summary><div className="expo-programme-detail"><strong>{currentIndex>=0?<><Text message="Featured now"/> · {providers[currentIndex]?.name}</>:<Text message={stateLabel}/>}</strong><small>{displayTime}</small><Localized as="div" copy={["aria-label"]} className="expo-programme-strip" role="region" tabIndex={0} aria-label="Featured account programme">{schedule.entries.map((entry:any,index:number)=><span key={`${entry.type}-${entry.starts_at}-${index}`} className={`${entry.type.toLowerCase().replace('_','-')}${active?.starts_at===entry.starts_at&&active?.type===entry.type?' active':''}`}><small>{featuredRangeLabel(entry.time_label)}</small><strong>{entry.type==='PROVIDER'?providers.find(provider=>provider.provider_key===entry.provider_key)?.name:entry.label}</strong></span>)}</Localized></div></details>
      {tiktok.showPublic?<div className={`featured-tiktok-status ${tiktok.state}`} role="status"><Radio aria-hidden="true"/><strong><Text message={tiktok.message} values={{time:featuredClock(tiktokStart)}}/></strong>{tiktok.href&&tiktok.action?<a className="featured-tiktok-link" href={tiktok.href} target="_blank" rel="noreferrer"><Play aria-hidden="true"/><span><Text message={tiktok.action}/></span><ExternalLink aria-hidden="true"/></a>:null}</div>:null}
      <Localized as="link" copy={["aria-label"]} className="featured-programme-action" href="/" aria-label="Find transporters and explore your private network"><Truck aria-hidden="true"/><span><Text message="Transport Network"/></span></Localized>
    </div>
    <div className="transport-expo-venue"><div className="featured-board-stage" aria-label={t('Featured Transport Providers')}><div className="featured-board-surface"><div className="featured-board-grid">{providers.map((provider,index)=>{const walkthrough=walkthroughs.find((item:any)=>item.provider_key===provider.provider_key);const isCurrent=Boolean(walkthrough?.current);return <button key={provider.provider_key} type="button" className={`featured-provider-tile featured-truck-tile ${presentation.tile}${isCurrent?' walkthrough-current':''}${selectedIndex===index?' selected':''}`} onClick={event=>{selectedTriggerRef.current=event.currentTarget;setSelectedIndex(index);}} aria-label={t('Featured account {name}, {count} vehicles',{name:provider.name,count:provider.fleet_size})}><span className="featured-card-number">{String(index+1).padStart(2,'0')}</span>{isCurrent?<span className="featured-card-feature"><Text message="Featured now"/></span>:null}<span className="featured-card-photo"><ProviderIdentity provider={provider} size="large"/></span><span className={`featured-card-details ${presentation.details}`}><small><Text message={provider.provider_kind_label||'Transporter'}/></small><strong>{provider.name}</strong><small>@{provider.handle}</small><small><Truck aria-hidden="true"/>{provider.fleet_size} <Text message={provider.fleet_size===1?'vehicle':'vehicles'}/></small><em>{featuredRangeLabel(walkthrough?.label)}</em></span></button>;})}</div></div></div></div>
    <FeaturedSponsors providers={sponsoredProviders} showEmpty/>
    {selectedIndex!==null?<AccountPreview provider={providers[selectedIndex]} walkthrough={walkthroughs.find((item:any)=>item.provider_key===providers[selectedIndex]?.provider_key)} fallbackTime={displayTime} onClose={closePreview}/>:null}
  </div>;
}
