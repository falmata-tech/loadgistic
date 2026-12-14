import React from 'react';
import {capacityRouteStyle,type CapacityRouteKind} from '@/lib/capacity-route-style.js';
import {Text} from './localization';

export function CapacityRouteKey({kind,index}:{kind:CapacityRouteKind;index?:number}){
 const {color,dash,label,number}=capacityRouteStyle(kind,index??0);
 return <span className="capacity-route-key">
  <svg width="28" height="12" viewBox="0 0 28 12" aria-hidden="true"><path d="M2 6H26" stroke={color} strokeWidth={3} strokeDasharray={dash.map(n=>n*3).join(' ')||undefined} strokeLinecap="round"/></svg>
  <Text message={label}/>{number&&index!==undefined?' '+number:''}
 </span>;
}
