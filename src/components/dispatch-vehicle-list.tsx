import {ChevronRight} from 'lucide-react';
import {dispatchRowTrip} from '@/lib/dispatch-row-trip';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import {profileVehicleNumber} from '@/lib/vehicle-number.js';
import {ExampleBadge} from './example-badge';
import {Text,useTranslation} from './localization';
import styles from './dispatch-vehicle-list.module.css';

type Vehicle = {
  id:string; vehicle_id?:string; platform_number?:string; vehicle_make?:string; vehicle_model?:string;
  provider_name:string; cargo_configuration?:string; account_is_demo?:boolean; matched_preferred?:boolean;
  current_signal_geometry_visible?:boolean; map_position_only?:boolean; availability_geometry?:string;
  current_route_points?:{label?:string}[]; matched_routes?:string[];
  planned_legs?:{route_id?:string;route_points?:{label?:string}[];reserved?:number|null}[];
  status?:string; available_percent?:number|null; available_percent_reported_at?:string|null;
};

/** Only the authorized, currently filtered map records. Never request a second directory here. */
export function DispatchVehicleList({items,limit,onMore,onChoose}:{
  items:Vehicle[];limit:number;onMore:()=>void;onChoose:(id:string)=>void;
}){
  const {t}=useTranslation();
  return <div className={styles.list}>
    {items.slice(0,limit).map(item=>{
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
      const route=start&&end&&start!==end?`${start} → ${end}`:'';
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
          <span className={styles.space}>{space}</span>
        </span>
        <ChevronRight size={17} aria-hidden="true"/>
      </button>;
    })}
    {items.length>limit&&<button type="button" className="button secondary small" onClick={onMore}><Text message="More"/></button>}
  </div>;
}
