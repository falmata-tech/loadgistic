import React from 'react';
import {dispatchCohort,type DispatchSignal,type DispatchSignalRow} from '@/lib/dispatch-signals.js';
import type {ExampleDispatchGroup} from '@/lib/dispatch-examples.js';
import {ChevronRight} from 'lucide-react';
import {localOffer} from '@/lib/local-availability.js';
import {dispatchRowTrip} from '@/lib/dispatch-row-trip';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import {profileVehicleNumber} from '@/lib/vehicle-number.js';
import {ExampleBadge} from './example-badge';
import {Text,useTranslation} from './localization';
import styles from './dispatch-vehicle-list.module.css';

type Vehicle = DispatchSignalRow & {
  dispatch_reading?:DispatchSignal;
  id:string; vehicle_id?:string; platform_number?:string; vehicle_make?:string; vehicle_model?:string;
  provider_name:string; cargo_configuration?:string; account_is_demo?:boolean; matched_preferred?:boolean;
  current_signal_geometry_visible?:boolean; map_position_only?:boolean; availability_geometry?:string;
  capacity_area_until?:string|null;
  current_route_points?:{label?:string}[]; matched_routes?:string[];
  planned_legs?:{route_id?:string;route_points?:{label?:string}[];reserved?:number|null}[];
  status?:string; available_percent?:number|null; available_percent_reported_at?:string|null;
};

/** Only the authorized, currently filtered map records. Never request a second directory here. */
export function DispatchVehicleList({items,limit,onMore,onChoose,group=''}:{
  group?:ExampleDispatchGroup;
  items:Vehicle[];limit:number;onMore:()=>void;onChoose:(id:string)=>void;
}){
  const {t}=useTranslation();
  const [filter,setFilter]=React.useState('');
  const cohort=dispatchCohort(items,group);
  const active=cohort?.choices.some(choice=>choice.code===filter)?filter:'';
  const shown=active?items.filter(item=>item.dispatch_reading&&(item.dispatch_reading.code||'unknown')===active):items;
  return <div className={styles.list}>
    {cohort&&<div role="group" aria-label={t('Dispatch updates')} className={styles.facets}>
      <button type="button" aria-pressed={!active} onClick={()=>setFilter('')}>
        <Text message="All vehicles"/> <b>{items.length}</b>
      </button>
      {cohort.choices.map(({code,label,count})=><button type="button" key={code} aria-pressed={active===code}
        onClick={()=>setFilter(active===code?'':code)}>{t(label)} <b>{count}</b></button>)}
    </div>}
    {shown.slice(0,limit).map(item=>{
      const name=[item.vehicle_make,item.vehicle_model].filter(Boolean).join(' ')||t(item.cargo_configuration||'Vehicle');
      const number=profileVehicleNumber(item.platform_number);
      const {kind,percent,points}=dispatchRowTrip({
        currentVisible:!item.map_position_only&&item.current_signal_geometry_visible!==false,
        matchedPreferred:item.matched_preferred,matchedRoutes:item.matched_routes,
        currentPoints:item.availability_geometry==='ROUTE'?item.current_route_points:undefined,
        status:item.status,availablePercent:item.available_percent,availablePercentReportedAt:item.available_percent_reported_at,
        plannedLegs:item.planned_legs?.map(leg=>({routeId:leg.route_id,points:leg.route_points,reserved:leg.reserved}))
      });
      const start=points[0]?.label?.split(',')[0];
      const end=points[points.length-1]?.label?.split(',')[0];
      const area=kind==='current'&&item.capacity_area_until?localOffer(item):null;
      const route=area?area.label+' · '+area.km+t(' km'):start&&end&&start!==end?`${start} → ${end}`:'';
      const space=kind==='preferred'?t('Preferred coverage')
        :kind==='hidden'&&item.planned_legs?.length?t('Planned route')
        :kind==='planned'?(percent===null?t('Future space estimate not reported'):t('Estimated space available: {percent}%',{percent}))
        :percent===null?t('Available space not reported'):t('Available space: {percent}%',{percent});
      return <button type="button" className={styles.row} key={item.id}
        data-dispatch-choice={item.vehicle_id||item.id} onClick={()=>onChoose(item.id)}>
        <img src={vehicleConfigurationImage(item.cargo_configuration)} width={44} height={44} alt=""/>
        <span className={styles.identity}>
          <strong>{name}</strong>
          <span className={styles.status}>
            {number&&<span>{number}</span>}
            {item.account_is_demo&&<ExampleBadge kind="vehicle"/>}
          </span>
          <span>{item.provider_name}</span>
          {(route||kind==='planned')&&<span className={styles.route}>
            {kind==='planned'&&<b>{t('Planned route')}{route?' · ':''}</b>}{route}
          </span>}
          {item.dispatch_reading?<span className={styles.reading}>
            <b className={styles.space}>{t(item.dispatch_reading.label,item.dispatch_reading.values)}</b>
            <span>{space}</span>
          </span>:<span className={styles.space}>{space}</span>}
        </span>
        <ChevronRight size={17} aria-hidden="true"/>
      </button>;
    })}
    {shown.length>limit&&<button type="button" className="button secondary small" onClick={onMore}><Text message="More"/></button>}
  </div>;
}
