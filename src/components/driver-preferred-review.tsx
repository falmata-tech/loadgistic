import {ArrowLeft, ChevronRight, Map, Route} from 'lucide-react';
import type {driverPreferredCoverage} from '@/lib/trip-plan';
import {Text} from './localization';
import {RouteStops} from './route-stops';
import styles from './driver-capacity-home.module.css';

type Coverage = ReturnType<typeof driverPreferredCoverage>;

export function DriverPreferredReview({items, selected, onSelect}:{
  items:Coverage; selected?:Coverage[number]; onSelect:(id:string|null)=>void;
}){
  if(!items.length)return <p><Text message="No preferred route or area published."/></p>;
  if(!selected)return <div className={styles.coverageChoices}>{items.map(item=>{
    const area=item.geometry==='RADIUS';
    const points=area?item.area_boundary:item.route_points;
    const Icon=area?Map:Route;
    return <button key={item.id} type="button" onClick={()=>onSelect(item.id)}>
      <Icon aria-hidden="true"/>
      <span><strong><Text message={area?'Preferred area':'Preferred route'}/></strong>
        {points.map(point=>point.label).join(area?', ':' ↔ ')}</span>
      <ChevronRight aria-hidden="true"/>
    </button>;
  })}</div>;
  return <>
    {items.length>1&&<button type="button" className={styles.coverageBack} onClick={()=>onSelect(null)}>
      <ArrowLeft aria-hidden="true"/><Text message="Back"/>
    </button>}
    {selected.geometry==='RADIUS'
      ?<ul>{selected.area_boundary.map((point,index)=><li key={index}>{point.label}</li>)}</ul>
      :<RouteStops kind="regular" compact labels={selected.route_points.map(point=>point.label)}/>}
  </>;
}
