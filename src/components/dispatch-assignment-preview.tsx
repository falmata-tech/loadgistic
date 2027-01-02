'use client';

import React from 'react';
import {ArrowRight,Check,ChevronDown,MapPin,Package,Warehouse} from 'lucide-react';
import Link from 'next/link';
import {previewAssignmentCheck,previewStopChoices,type ExampleDispatchGroup} from '@/lib/dispatch-examples.js';
import {localOffer} from '@/lib/local-availability.js';
import type {TruckDetails} from './map-truck-details';
import {availableSpacePercent} from '@/lib/capacity-space-estimate.js';
import {useTripTimeReached} from '@/lib/use-trip-time-reached';
import {DispatchReadiness} from './dispatch-readiness';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import {Text,useTranslation} from './localization';
import {TrackingStopMap,type StopPoint} from './tracking-stop-map';
import {distanceKm} from '@/lib/pstl.js';
import {isValidCoordinate} from '@/lib/location-privacy.js';
import styles from './dispatch-preview.module.css';

const uses={ASK:'Confirm with transporter',SHARED:'Shared space',EXCLUSIVE:'Exclusive use'} as const;
type Use=keyof typeof uses;

function stopName(stop:unknown){
  if(!stop||typeof stop!=='object'||!('label' in stop)||typeof stop.label!=='string')return '';
  return stop.label.trim();
}

function visibleCenter(point:unknown):StopPoint|undefined {
  if (!point || typeof point!=='object' || !('lat' in point) || !('lng' in point)) return;
  const {lat,lng}=point;
  if(typeof lat==='number' && typeof lng==='number' && isValidCoordinate(lat,lng))return {lat,lng};
}

function PreviewStop({group,center,origin,destination}:{
 group:'express'|'depot';center?:StopPoint;origin:string;destination:string;
}){
 const {t}=useTranslation();
 const [choice,setChoice]=React.useState('');
 const [pin,setPin]=React.useState(undefined as StopPoint|undefined);
 const [outside,setOutside]=React.useState(false);
 const parcel=group==='express';
 const Icon=parcel?Package:Warehouse;
 const title=parcel?'Delivery stop':'Pickup depot';
 const choose=(value:string)=>{setChoice(value);setPin(undefined);setOutside(false);};
 return <section className={styles.stops} aria-label={t(title)}>
   <div className={styles.stopTitle}><Icon size={18} aria-hidden="true"/>
    <strong>{t(title)}</strong><span>{parcel?destination:origin}</span>
   </div>
   <div className={styles.landmarks}>
    {previewStopChoices(group).map(key=><button type="button" key={key} aria-pressed={choice===key}
      onClick={()=>choose(key)}>{choice===key&&<Check size={15} aria-hidden="true"/>}{t(key)}</button>)}
   </div>
   {parcel&&center&&<>
    <button type="button" className={styles.pin} aria-expanded={choice==='pin'} onClick={()=>choose(choice==='pin'?'':'pin')}>
      <MapPin size={16} aria-hidden="true"/>{t('Pin delivery stop')}<ChevronDown size={16} aria-hidden="true"/>
    </button>
    {choice==='pin'&&<>
     <TrackingStopMap center={center} pin={pin} onPick={point=>{
       const far=distanceKm(center,point)>50;
       setOutside(far);setPin(far?undefined:point);
     }}/>
     <small role="status">{t(outside?'Choose a point within 50 km of the selected city.':pin?'Pin selected':'Tap the map to place the pin.')}</small>
    </>}
   </>}
   {!parcel&&destination&&<div className={styles.handover} aria-live="polite">
     <span>{choice?t(choice):origin}</span>
     <ArrowRight size={16} aria-hidden="true"/>
     <span><small>{t('Handover')}</small>{destination}</span>
   </div>}
 </section>;
}

// Reuse only the public vehicle already visible on the map. This dialog
// has no team, request endpoint, saved draft or assignment return parameters.
export function DispatchAssignmentPreview({truck,model,group,href,onClose}:{
 truck:TruckDetails;model:string;group:ExampleDispatchGroup;href:string;onClose:()=>void;
}){
 const [use,setUse]:[Use,(value:Use)=>void]=React.useState('ASK');

 const specialized=group==='express'||group==='depot';
 const [showUse,setShowUse]=React.useState(false);
 const current=truck.current_signal_geometry_visible!==false;
 const area=current?localOffer(truck):null;
 const ended=useTripTimeReached(area?.until);
 if(!truck.account_is_demo)return null;
 const percent=current&&!ended?availableSpacePercent(truck.status,truck.available_percent,truck.available_percent_reported_at):null;
 const points=current&&!area?truck.current_route_points:undefined;
 const first=stopName(points?.[0]),last=stopName(points?.at(-1));
 const city=(value:string)=>value.replace(/, Ethiopia$/,'');
 const center=!ended&&area?area:visibleCenter(points?.at(-1));
 const advice=previewAssignmentCheck(group,use==='ASK'?undefined:use,truck.status==='PARTIAL');
 return <TrackingDetailDialog title="Assign shipment" closeLabel="Close" onClose={onClose} className={styles.sheet}>
  <div className={styles.body}>
    <header className={styles.summary}>
      <strong>{model}</strong>
      <small>{[truck.provider_name,truck.assigned_driver_first_name!==truck.provider_name&&truck.assigned_driver_first_name].filter(Boolean).join(' · ')}</small>
      {!specialized&&percent!==null&&<span><Text message="Available space: {percent}%" values={{percent}}/></span>}
      {!ended&&truck.dispatch_reading&&<DispatchReadiness reading={truck.dispatch_reading}/>}
    </header>
    {specialized?<PreviewStop key={group+':'+(truck.id??'')} group={group} center={center}
      origin={city(first||(!ended&&area?.label)||'')} destination={city(last||(!ended&&area?.label)||'')}/>:
     area&&Date.parse(area.until)>Date.now()?<div className={styles.route}><span>{area.label} · {area.km} km</span></div>:
     first&&last&&points&&points.length>=2?<div className={styles.route}><span>{first}</span><ArrowRight size={17} aria-hidden="true"/><span>{last}</span></div>:null}
    {specialized&&<button type="button" className={styles.useToggle} aria-expanded={showUse} onClick={()=>setShowUse(!showUse)}>
      <Text message="Vehicle use"/><span><Text message={uses[use]}/></span><ChevronDown size={16} aria-hidden="true"/>
    </button>}
    {(!specialized||showUse)&&<fieldset className={styles.field}>
      <legend><Text message="Vehicle use"/></legend>
      <div className={styles.options}>
       {(Object.keys(uses) as Use[]).map(value=><label className={styles.choice} key={value}>
         <input type="radio" name="example-use" checked={use===value} onChange={()=>setUse(value)}/><Text message={uses[value]}/>
       </label>)}
      </div>
    </fieldset>}
    <p aria-live="polite"><Text message={advice}/></p>
    <Link href={href} prefetch={false} className="button"><Text message="Sign in to send request"/></Link>
  </div>
 </TrackingDetailDialog>;
}
