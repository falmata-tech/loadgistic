'use client';
import dynamic from 'next/dynamic';
import {MapPin} from 'lucide-react';
import {SurfaceSkeleton} from './loading-state';
import {Text} from './localization';
import type {Delivery} from '@/lib/tracking-sessions/manifests';
import styles from './delivery-runs.module.css';

const RunMap=dynamic(()=>import('./run-map-leaflet'),{ssr:false,loading:()=> <SurfaceSkeleton kind="map" label="Loading map"/>});
type RouteStop=Pick<Delivery,'delivery'|'point'>;
export function RoutePreview({stops,selected,onSelect,compact=false}:{compact?:boolean;stops:RouteStop[];selected:number;onSelect:(i:number)=>void}){
 const focused=stops[selected];
 if(!stops.some(s=>s.point))return null;
 return <div className={styles.preview} data-compact={compact}>
  <div className={styles.mapBox}><RunMap stops={stops.map(s=>({label:s.delivery,point:s.point}))} selected={selected} onSelect={onSelect}/></div>
  {focused&&!compact&&<div className={styles.caption} aria-live="polite">
   <MapPin size={16} aria-hidden="true"/>
   <span><strong>{selected+1} · {focused.delivery}</strong> · <Text message={focused.point?.kind==='PIN'?'Map pin':focused.point?'City centre':'No pin'}/></span>
  </div>}
 </div>;
}
