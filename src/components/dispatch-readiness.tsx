'use client';

import React from 'react';
import {PackagePlus,Warehouse} from 'lucide-react';
import type {ExampleDispatchGroup} from '@/lib/dispatch-examples.js';
import {dispatchSignal,type DispatchSignal,type DispatchSignalRow} from '@/lib/dispatch-signals.js';
import {Text,useTranslation} from './localization';
import styles from './dispatch-readiness.module.css';

// One wake-up per map for all visible vehicles, including an open drawer.
export function useDispatchReadings<T extends DispatchSignalRow>(rows:T[],group:ExampleDispatchGroup,enabled:boolean){
 const [revision,refresh]=React.useReducer((value:number)=>value+1,0);
 const result=React.useMemo(()=>{
   if(!enabled)return {items:rows,deadline:Infinity};
   const now=Date.now();
   let deadline=Infinity;
   const items=rows.map(row=>{
     const reading=dispatchSignal(row,group,now);
     if(!reading)return row;
     if(reading.until)deadline=Math.min(deadline,reading.until);
     if(group&&row.capacity_area_until&&Date.parse(row.capacity_area_until)>now)
       deadline=Math.min(deadline,Date.parse(row.capacity_area_until));
     return {...row,dispatch_reading:reading};
   });
   return {items,deadline};
 },[rows,group,enabled,revision]);
 React.useEffect(()=>{
   if(!Number.isFinite(result.deadline))return;
   const check=()=>{if(Date.now()>=result.deadline)refresh();};
   const timer=setTimeout(refresh,Math.min(2_147_483_647,Math.max(1,result.deadline-Date.now()+1)));
   document.addEventListener('visibilitychange',check);
   return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',check);};
 },[result.deadline]);
 return result.items;
}

export function DispatchReadiness({reading,context=false}:{reading?:DispatchSignal|null;context?:boolean}){
 const {t,locale}=useTranslation();
 if(!reading)return null;
 const Icon=reading.kind==='pickup'?PackagePlus:Warehouse;
 const expiry=reading.until?new Intl.DateTimeFormat(locale,{hour:'numeric',minute:'2-digit',hour12:true,timeZone:'Africa/Addis_Ababa'}).format(reading.until):null;
 return <div className={styles.reading} data-context={context||undefined} data-dispatch-status={reading.code||'unknown'}>
    <Icon size={16} aria-hidden="true"/>
    {context&&<span>{t(reading.kind==='pickup'?'Express parcels':'Depot transfers')}</span>}
    <strong>{t(reading.label,reading.values)}</strong>
    {expiry&&<small><Text message="Until {time} EAT" values={{time:expiry}}/></small>}
 </div>;
}
