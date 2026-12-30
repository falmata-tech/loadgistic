'use client';
import React from 'react';
import {ArrowLeft} from 'lucide-react';
import {Text} from './localization';

type Origin='directory'|'capacity'|'tracking'|'partners';
const names:Record<Origin,string>={partners:'Manage partners',directory:'Discover Transporters',capacity:'Dispatch Vehicles',tracking:'Shipment Tracking'};
const handoffKey='loadgistic.profile-navigation.v1';
const returnKey='loadgistic.profile-return.v1';
const validOrigin=(value:unknown):value is Origin=>value==='partners'||value==='directory'||value==='capacity'||value==='tracking';

export function ProfileOriginLink({origin,recordId,vehicleId,href,children,onClick,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>&{origin:Origin;recordId?:string;vehicleId?:string;href:string}){
 return <a {...props} href={href} referrerPolicy="no-referrer" onClick={event=>{
  onClick?.(event);
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||props.target&&props.target!=='_self')return;
  const url=new URL(href,location.href);
  if(url.origin!==location.origin)return;
  try{
   // Keep source context on its own history entry. Never serialize the Tracking URL or its access code.
   const visit=crypto.randomUUID();
   history.replaceState({...history.state,loadgisticProfileDeparture:{origin,recordId,vehicleId,visit}},'');
   sessionStorage.setItem(handoffKey,JSON.stringify({origin,target:url.pathname+url.search,at:Date.now(),visit}));
  }catch{/* A profile link still works when the browser disables session storage. */}
 }}>{children}</a>;
}

export function returnedFromProfile(origin:Origin){
 if(typeof window==='undefined')return null;
 const departure=history.state?.loadgisticProfileDeparture;
 if(departure?.origin!==origin)return null;
 const entry=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
 let returning=false;
 try{
  const marker=sessionStorage.getItem(returnKey);
  returning=Boolean(marker&&marker===departure.visit);
  if(returning)sessionStorage.removeItem(returnKey);
 }catch{/* Browser Back still works without storage. */}
 if(!returning&&entry?.type!=='back_forward')return null;
 const {loadgisticProfileDeparture,...rest}=history.state;
 history.replaceState(rest,'');
 return loadgisticProfileDeparture as {origin:Origin;recordId?:string;vehicleId?:string};
}

function profileReturnOrigin():Origin|null{
 if(history.length<2)return null;
 const saved=history.state?.loadgisticProfileOrigin;
 if(validOrigin(saved))return saved;
 try{
  const pending=JSON.parse(sessionStorage.getItem(handoffKey)||'null');
  sessionStorage.removeItem(handoffKey);
  if(!pending||!validOrigin(pending.origin)||pending.target!==location.pathname+location.search||Date.now()-pending.at>120000)return null;
  history.replaceState({...history.state,loadgisticProfileOrigin:pending.origin,loadgisticProfileVisit:pending.visit},'');
  return pending.origin;
 }catch{return null;}
}

export function ProfileReturnLink({fallback,fallbackOrigin='directory'}:{fallback:string;fallbackOrigin?:Origin}){
 const [origin,setOrigin]:[Origin|null,(value:Origin|null)=>void]=React.useState(null);
 React.useLayoutEffect(()=>setOrigin(profileReturnOrigin()),[]);
 return <a className="button secondary small" href={fallback} onClick={event=>{
  if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||!(origin||profileReturnOrigin()))return;
  event.preventDefault();
  // The profile's embedded fleet map may have pushed vehicle selections in
  // this document. Its own Back button handles those nested entries.
  const parents=history.state?.loadgisticDirectory?.parents;
  const depth=Array.isArray(parents)?parents.length:0;
  const visit=history.state?.loadgisticProfileVisit;
  try{if(typeof visit==='string')sessionStorage.setItem(returnKey,visit);}catch{/* History still works. */}
  history.go(-Math.min(depth+1,history.length-1));
 }}><ArrowLeft aria-hidden="true"/><Text message={names[origin??fallbackOrigin]}/></a>;
}
