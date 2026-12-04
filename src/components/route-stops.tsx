import React from 'react';
import {capacityRouteStyle,type CapacityRouteKind} from '@/lib/capacity-route-style.js';

type Props={labels:string[];kind:CapacityRouteKind;routeIndex?:number;compact?:boolean};

export function RouteStops({labels,kind,routeIndex=0,compact=false}:Props){
  const arrow=React.useId();
  const style=capacityRouteStyle(kind,routeIndex);
  if(!labels.length)return null;
  return <ol className="signal-route-stops" style={{'--route-ink':style.color} as React.CSSProperties}>
    {labels.map((label,index)=>{
      const reverse=index%2===1;
      return <li key={index}>
        <div className="route-stop-place">
          <span className="signal-stop-number" aria-hidden="true">{index+1}</span>
          <span className="route-stop-label">{label}</span>
        </div>
        {index<labels.length-1?<svg className="route-stop-connector" aria-hidden="true" focusable="false">
          {index===0?<defs><marker id={arrow} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
            <path d="M1 1 L7 4 L1 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
          </marker></defs>:null}
          <line x1={reverse?'97%':'3%'} x2={reverse?'3%':'97%'} y1="3" y2={compact?'10':'19'} stroke="currentColor" strokeWidth="1.8"
            markerEnd={`url(#${arrow})`} markerStart={kind==='regular'?`url(#${arrow})`:undefined}/>
        </svg>:null}
      </li>;
    })}
  </ol>;
}
