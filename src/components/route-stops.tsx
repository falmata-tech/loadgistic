import React from 'react';
import {capacityRouteStyle,type CapacityRouteKind} from '@/lib/capacity-route-style.js';

type Props={labels:string[];kind:CapacityRouteKind;routeIndex?:number;compact?:boolean};

export function RouteStops({labels,kind,routeIndex=0,compact=false}:Props){
  const style=capacityRouteStyle(kind,routeIndex);
  if(!labels.length)return null;
  // Only abbreviate an entirely domestic itinerary. Preserve each complete
  // accessible name, including the country, and never deduplicate return stops.
  const domestic=labels.length>1&&labels.every(label=>/^.+, Ethiopia$/.test(label));
  const twoWay=kind==='regular';
  return <ol className="signal-route-stops" role="list" data-compact={compact||undefined}
    style={{'--route-ink':style.color} as React.CSSProperties}>
    {labels.map((label,index)=>{
      const city=domestic?label.slice(0,-', Ethiopia'.length):label;
      return <li key={index}>
        {index>0&&<svg className="route-stop-connector" viewBox="0 0 20 16"
          aria-hidden="true" focusable="false" fill="none" stroke="currentColor"
          strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 8h16m-5-5 5 5-5 5"/>
          {twoWay&&<path d="M7 3 2 8l5 5"/>}
        </svg>}
        <span className="route-stop-label">{city}{domestic&&<span className="sr-only">{label.slice(city.length)}</span>}</span>
      </li>;
    })}
  </ol>;
}
