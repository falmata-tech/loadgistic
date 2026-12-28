import React from 'react';
import {capacityRouteStyle,type CapacityRouteKind} from '@/lib/capacity-route-style.js';
import {Text} from './localization';

export function CapacityRouteKey({kind,index}:{kind:CapacityRouteKind;index?:number}){
 const {color,dash,label}=capacityRouteStyle(kind,index??0);
 const strokeWidth=kind==='regular'?3.5:3;
 return <span className="capacity-route-key">
  <svg width="28" height="12" viewBox="0 0 28 12" aria-hidden="true"><path d="M2 6H26" stroke={color} strokeWidth={strokeWidth} strokeDasharray={dash.map(n=>n*strokeWidth).join(' ')||undefined} strokeLinecap="round"/></svg>
  <Text message={label}/>
 </span>;
}
