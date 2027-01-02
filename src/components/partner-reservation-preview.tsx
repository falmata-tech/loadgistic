'use client';

import React from 'react';
import Link from 'next/link';
import {loadCapacityMapWindow} from '@/lib/capacity-map-loading.js';
import {profileVehicleNumber} from '@/lib/vehicle-number.js';
import {networkLoginHref,networkPartnersIntent} from '@/lib/network-return-intent.js';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import {SurfaceSkeleton} from './loading-state';
import {Text} from './localization';
import type {TruckDetails} from './map-truck-details';
import styles from './dispatch-preview.module.css';

const durations={1:'1 day',7:'7 days',30:'30 days'} as const;
type Vehicle=TruckDetails&{id:string};

// The guest roster has no agreement or connection identifiers. Read the
// same managed vehicles as the partner map only after the visitor asks.
export function PartnerReservationPreview({name,handle,onClose}:{name:string;handle:string;onClose:()=>void}){
 const [rows,setRows]:[Vehicle[]|null,(value:Vehicle[]|null)=>void]=React.useState(null);
 const [failed,setFailed]=React.useState(false);
 const [attempt,retry]=React.useReducer((n:number)=>n+1,0);
 const [selected,select]=React.useState('');
 const [days,setDays]=React.useState(7);
 React.useEffect(()=>{
  const controller=new AbortController();
  const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(20000)]);
  setFailed(false);
  void loadCapacityMapWindow({signal,requestPage:async(cursor:string|null)=>{
    const params=new URLSearchParams({provider:handle,exampleLocations:'1'});
    if(cursor)params.set('cursor',cursor);
    const response=await fetch('/api/public/capacity?'+params,{cache:'no-store',signal});
    if(!response.ok)throw Error();
    return response.json();
  },onPage:(items:Vehicle[],state:{complete:boolean})=>{
    if(!state.complete||signal.aborted)return;
    const vehicles=items.filter(item=>item.account_is_demo===true&&item.provider_handle===handle);
    select(vehicles[0]?.id||'');
    setRows(vehicles);
  }}).catch(()=>{if(!controller.signal.aborted)setFailed(true);});
  return ()=>controller.abort();
 },[attempt,handle]);
 const vehicle=rows?.find(item=>item.id===selected);
 return <TrackingDetailDialog title="Dedicated vehicles" closeLabel="Close" onClose={onClose} className={styles.sheet}>
   <div className={styles.body}>
    <strong>{name}</strong>
    {failed?<button type="button" className="button secondary" onClick={retry}><Text message="Retry"/></button>
     :!rows?<SurfaceSkeleton/>:!vehicle?<p><Text message="No shared vehicles yet."/></p>:<>
      <label className={styles.summary}><Text message="Vehicle"/>
        <select value={selected} onChange={event=>select(event.target.value)}>
        {rows.map(row=><option key={row.id} value={row.id}>
          {[profileVehicleNumber(row.platform_number),row.vehicle_make,row.vehicle_model].filter(Boolean).join(' ')}
        </option>)}
        </select>
        {vehicle.assigned_driver_first_name&&<small>{vehicle.assigned_driver_first_name}</small>}
      </label>
      <fieldset className={styles.field}>
        <legend><Text message="Reserve a vehicle"/></legend>
        <div className={styles.days}>{([1,7,30] as const).map(value=><label className={styles.choice} key={value}>
         <input type="radio" name="example-days" onChange={()=>setDays(value)} checked={days===value}/>
         <Text message={durations[value]}/>
        </label>)}</div>
      </fieldset>
      <p><Text message="Starts on acceptance. Offer expires after 48 hours."/></p>
      <Link className="button" href={networkLoginHref(networkPartnersIntent('private','connections'))} prefetch={false}><Text message="Sign in to send request"/></Link>
    </>}
   </div>
 </TrackingDetailDialog>;
}
