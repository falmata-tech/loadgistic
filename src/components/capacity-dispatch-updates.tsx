'use client';

import React from 'react';
import {Clock3} from 'lucide-react';
import {DEPOT_STAGE_LABELS,DEPOT_STAGES,MAX_PICKUP_SLOTS,operationSignals,type OperationFields} from '@/lib/capacity-operations.js';
import {routeReportTime} from '@/lib/capacity-space-estimate.js';
import {useTripTimeReached} from '@/lib/use-trip-time-reached';
import {Text,useTranslation} from './localization';
import styles from './capacity-dispatch-updates.module.css';

type Report=OperationFields & {status?:string};

export function SavedDispatchUpdates({current,editing=false}:{current:Report;editing?:boolean}){
 const {locale}=useTranslation();
 const expired=useTripTimeReached(current.operations_until);
 const live=operationSignals(current);
 if(expired||!live)return null;
 const time=routeReportTime(live.operationsUntil,locale);
 return <div className={styles.saved}>
  <div className={styles.facts}>
   {live.pickupSlots!==undefined&&<strong><Text message="Pickup slots: {count}" values={{count:live.pickupSlots}}/></strong>}
   {live.depotStage&&<strong><Text message={DEPOT_STAGE_LABELS[live.depotStage]}/></strong>}
  </div>
  <span><Text message="Expires {date}." values={{date:time+' EAT'}}/></span>
  {editing&&<span><Text message="Leave a field blank to stop sharing that update."/></span>}
 </div>;
}

// Never seed a new draft from a previous time-limited report. Sending the
// same space again does not mean the driver still has the same pickup slots.
export function useDispatchUpdates(status:string,current?:Report|null){
 const {t}=useTranslation();
 const id=React.useId();
 const [pickupSlots,setPickupSlots]=React.useState('');
 const [depotStage,setDepotStage]=React.useState('');
 const available=status==='EMPTY'||status==='PARTIAL';
 const valid=!available||pickupSlots===''||(/^(0|[1-9][0-9]?)$/.test(pickupSlots)&&Number(pickupSlots)<=MAX_PICKUP_SLOTS);
 function clear(){setPickupSlots('');setDepotStage('');}
 const fields=available?<section className={styles.updates} aria-labelledby={id+'-heading'}>
  <h3 id={id+'-heading'}><Clock3 aria-hidden="true"/><Text message="Dispatch updates"/><span><Text message="(optional)"/></span></h3>
  {current?.operations_until&&<SavedDispatchUpdates current={current} editing/>}
  <div className={styles.fields}>
   <div>
    <label htmlFor={id+'-slots'}><Text message="Pickup slots"/></label>
    <input id={id+'-slots'} type="text" inputMode="numeric" autoComplete="off"
      name="pickupSlots" value={pickupSlots} placeholder={t('Not reported')}
      aria-invalid={!valid} aria-describedby={id+'-help'} onChange={event=>setPickupSlots(event.target.value)}/>
    <small id={id+'-help'} role={valid?undefined:'alert'}>
     <Text message={valid?'How many more pickups can you take?':'Enter a whole number from 0 to 50.'}/>
    </small>
   </div>
   <div>
    <label htmlFor={id+'-depot'}><Text message="Depot status"/></label>
    <select id={id+'-depot'} name="depotStage" value={depotStage}
      onChange={event=>setDepotStage(event.target.value)}>
      <option value="">{t('Not reported')}</option>
      {DEPOT_STAGES.map(key=><option key={key} value={key}>{t(DEPOT_STAGE_LABELS[key])}</option>)}
    </select>
   </div>
  </div>
  <small><Text message="Shared for up to 2 hours with your capacity report."/></small>
 </section>:null;
 return {fields,valid,clear,reporting:available&&!!(pickupSlots||depotStage)};
}
