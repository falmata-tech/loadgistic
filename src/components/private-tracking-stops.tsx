'use client';

import React from 'react';
import {MapPin,ChevronDown,ChevronUp} from 'lucide-react';
import {z} from 'zod';
import {privateTrackingStop,trackingStopsQuery} from '@/lib/tracking-sessions/contracts';
import {browserRequest} from '@/lib/browser-request';
import {formatClockTime} from '@/lib/date-calendar';
import {TrackingStopMap,StopPlaceholder} from './tracking-stop-map';
import {Text} from './localization';
import styles from './tracking-stops.module.css';

type PrivateScope={sessionId:string;workspaceId:string}|{shipmentId:string};
const resultSchema=z.object({ok:z.literal(true),data:z.object({stops:z.array(privateTrackingStop).max(3)}).strict()}).strict();
type Stop=z.infer<typeof privateTrackingStop>;

export function PrivateTrackingStops({placeRefs,...scope}:PrivateScope&{placeRefs?:string[]}){
  // A manager without a session ID must never fall through to the team's saved stop list.
  const query=trackingStopsQuery.safeParse(scope);
  if(!query.success||!('shipmentId' in query.data||query.data.sessionId))return null;
  const search=new URLSearchParams(scope).toString();
  const expected=placeRefs?JSON.stringify(placeRefs):'';
  return <ShipmentStops key={search+expected} search={search} expected={expected} count={placeRefs?.length===3?3:2}/>;
}

function ShipmentStops({search,expected,count}:{search:string;expected:string;count:number}){
  const host=React.useRef(null as HTMLDivElement|null);
  const [rows,setRows]:[Stop[]|null,(next:Stop[]|null)=>void]=React.useState(null);
  const [failed,setFailed]=React.useState(false);
  const [pending,setPending]=React.useState(true);
  const [attempt,setAttempt]=React.useState(0);
  const [selected,setSelected]=React.useState(null as number|null);
  const activeMap=React.useRef(null as HTMLDivElement|null);
  React.useEffect(()=>{
    if(selected!==null)activeMap.current?.scrollIntoView({block:'nearest'});
  },[selected]);

  React.useEffect(()=>{
    // RecordTaskDialog retains its child tree. Drop private directions and check
    // access again whenever the task or tab is reopened.
    const dialog=host.current?.closest('dialog');
    let pending:AbortController|undefined;
    function reconcile(){
      pending?.abort();
      setRows(null);setFailed(false);setSelected(null);
      const visible=document.visibilityState==='visible'&&(!dialog||dialog.open);
      setPending(true);
      if(!visible)return;
      pending=new AbortController();
      const {signal}=pending;
      void browserRequest('/api/tracking/stops?'+search,{cache:'no-store',signal}).then(({response,data})=>{
        if(signal.aborted)return;
        if(!response.ok)throw Error();
        const stops=resultSchema.parse(data).data.stops;
        if(stops.length===1||stops.length&&expected&&JSON.stringify(stops.map(stop=>stop.placeRef))!==expected)throw Error();
        setRows(stops);
      }).catch(()=>{if(!signal.aborted)setFailed(true);})
        .finally(()=>{if(!signal.aborted)setPending(false);});
    }
    const observer=new MutationObserver(reconcile);
    if(dialog)observer.observe(dialog,{attributes:true,attributeFilter:['open']});
    document.addEventListener('visibilitychange',reconcile);
    reconcile();
    return ()=>{
      observer.disconnect();pending?.abort();
      document.removeEventListener('visibilitychange',reconcile);
    };
  },[search,expected,attempt]);

  return <div ref={host} className={styles.privateStops}>
    {pending&&<StopPlaceholder count={count}/>}
    {failed&&<div className={styles.feedback} role="alert">
      <Text message="Could not load stops."/>
      <button type="button" className="button secondary small" onClick={()=>setAttempt((value:number)=>value+1)}><Text message="Try again"/></button>
    </div>}
    {!!rows?.length&&<>
      <h3><MapPin size={17} aria-hidden="true"/><Text message="Driver stops"/></h3>
      <ol>{rows.map((row,index)=>{
        const point=row.latitude!==null&&row.longitude!==null?{lat:row.latitude,lng:row.longitude}:null;
        return <li key={index}>
          <div className={styles.summary}>
            <div>
              <small><Text message={index===0?'Pickup':index===rows.length-1?'Delivery':'Passing through city'}/></small>
              <strong>{row.label||row.placeLabel}</strong>
              {row.label&&<span>{row.placeLabel}</span>}
            </div>
            {point&&<button className="button secondary small" type="button" aria-expanded={selected===index} onClick={()=>setSelected(selected===index?null:index)}>
              <Text message="View on map"/>{selected===index?<ChevronUp size={15} aria-hidden="true"/>:<ChevronDown size={15} aria-hidden="true"/>}
            </button>}
          </div>
          {row.windowStart&&row.windowEnd&&<span className={styles.window}>{formatWindow(row.windowStart,row.windowEnd)}</span>}
          {row.instructions&&<p>{row.instructions}</p>}
          {point&&index===selected&&<div ref={activeMap}><TrackingStopMap center={point} pin={point}/></div>}
        </li>;
      })}</ol>
    </>}
  </div>;
}

export function formatWindow(start:string,end:string){
  return formatClockTime(start)+' – '+formatClockTime(end)+' EAT';
}
