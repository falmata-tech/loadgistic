'use client';

import React from 'react';
import {nextCapacityPrivacyRadius} from '@/lib/location-privacy.js';
import {readDriverLocation,saveDriverLocation,type DriverLocation} from '@/lib/capacity-editor-client';

type Options={
 vehicleId:string;driverId:string;source:'MOBILE'|'GPS'|null;
 canLocate:boolean;available:boolean;paused:boolean;radius?:number|null;
 onSaved:(location:DriverLocation,automatic:boolean)=>void;
 onManualStart?:()=>void;onError?:(message:string)=>void;
};

// One foreground policy for publishing drivers and fleet-managed drivers.
// A normal in-flight server write may finish; only an eligible current pair
// may start another write or apply its result to this workspace.
export function useCapacityPhoneLocation(options:Options){
 const [refreshing,setRefreshing]=React.useState(false);
 const current=React.useRef(options);current.current=options;
 const mounted=React.useRef(false);
 const pending=React.useRef(null as object|null);
 const lastAutomatic=React.useRef({pair:'',at:0,operation:null as object|null});
 const context=React.useRef({key:'',epoch:0});
 const key=JSON.stringify([options.vehicleId,options.driverId,options.source,options.canLocate,options.available,options.paused,options.radius??null]);
 if(context.current.key!==key)context.current={key,epoch:context.current.epoch+1};
 React.useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;context.current.epoch++;};},[]);
 const pair=options.vehicleId+':'+options.driverId;

 function eligible(start:Options,epoch:number){
  const live=current.current;
  return mounted.current&&context.current.epoch===epoch&&Boolean(start.vehicleId&&start.driverId)&&live.vehicleId===start.vehicleId&&live.driverId===start.driverId
   &&live.canLocate&&live.available&&live.source==='MOBILE'&&!live.paused&&document.visibilityState==='visible'
   &&nextCapacityPrivacyRadius(live.radius)===nextCapacityPrivacyRadius(start.radius);
 }
 async function refresh(automatic:boolean){
  const start=current.current;
  const epoch=context.current.epoch;
  if(pending.current||!eligible(start,epoch))return;
  const operation={};let sent=false;pending.current=operation;setRefreshing(true);
  if(automatic)lastAutomatic.current={pair:start.vehicleId+':'+start.driverId,at:Date.now(),operation};
  if(!automatic)start.onManualStart?.();
  try{
   const captured=await readDriverLocation(nextCapacityPrivacyRadius(start.radius));
   // Geolocation cannot be cancelled. Recheck after it resolves, before any
   // obscured fix leaves this component's current assignment/source context.
   if(!eligible(start,epoch))return;
   sent=true;
   const saved=await saveDriverLocation(start.vehicleId,captured);
   if(eligible(start,epoch))current.current.onSaved(saved,automatic);
  }catch(error){
   if(!automatic&&eligible(start,epoch))current.current.onError?.(error instanceof Error?error.message:'Vehicle location could not be saved.');
  }finally{
   // A discarded, never-sent capture must not consume a new context's ten-minute
   // interval. Its existing normal tick can try again; no write is resent.
   if(automatic&&!sent&&context.current.epoch!==epoch&&lastAutomatic.current.operation===operation)lastAutomatic.current={pair:'',at:0,operation:null};
   if(pending.current===operation){pending.current=null;if(mounted.current)setRefreshing(false);}
  }
 }
 const refreshCurrent=React.useRef(refresh);refreshCurrent.current=refresh;
 React.useEffect(()=>{
  if(!options.canLocate||!options.available||options.source!=='MOBILE'||options.paused||!options.vehicleId||!options.driverId)return;
  let stopped=false,visibility=document.visibilityState;
  const refreshWhenDue=()=>{
   if(stopped||!eligible(current.current,context.current.epoch)||pending.current)return;
   const last=lastAutomatic.current;
   if(last.pair===pair&&Date.now()-last.at<600_000)return;
   void refreshCurrent.current(true);
  };
  // React StrictMode cleans its first effect before this microtask. Only the
  // live setup starts its initial geolocation request.
  void Promise.resolve().then(()=>{if(!stopped)refreshWhenDue();});
  const interval=window.setInterval(refreshWhenDue,60_000);
  const visibilityChanged=()=>{if(visibility!==document.visibilityState){visibility=document.visibilityState;context.current.epoch++;}refreshWhenDue();};
  document.addEventListener('visibilitychange',visibilityChanged);
  return()=>{stopped=true;context.current.epoch++;window.clearInterval(interval);document.removeEventListener('visibilitychange',visibilityChanged);};
 },[options.vehicleId,options.driverId,options.canLocate,options.available,options.source,options.paused,options.radius]);
 return {refreshing,refreshLocation:()=>refreshCurrent.current(false)};
}
