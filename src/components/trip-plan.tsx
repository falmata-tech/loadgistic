'use client';

import {SurfaceSkeleton} from './loading-state';
import React from 'react';
import {CalendarDays, MapPin, Route} from 'lucide-react';
import {useRouter} from 'next/navigation';
import {Text,useTranslation} from './localization';
import {EthiopiaPlaceInput} from './ethiopia-place-input';
import {RouteStops} from './route-stops';
import {plannedSpaceSummary,routeReportTime} from '@/lib/capacity-space-estimate.js';
import {capacityTripSummary} from '@/lib/capacity-trip-summary.js';
import {CAPACITY_LOAD_CHOICES} from '@/lib/capacity-load-preferences.js';
import {DateTimePicker} from './date-picker';
import {MAX_UPCOMING_ROUTES,ROUTE_LIMIT_MESSAGE,tripLegInput,tripPlanPath,startTripCommand,validSpaceEstimate,plannedTripScheduleError,type TripPlan,type TripPlace,type TripLeg} from '@/lib/trip-plan';
import {capacityJourneyInput} from '@/lib/capacity-journey.js';
import {browserRequest} from '@/lib/browser-request';
import {useTripTimeReached} from '@/lib/use-trip-time-reached';

export function TripPlanEditor({vehicle,currentEndsAt,onStart,onOpenChange,embedded=false,onDismiss,onCurrent,onBusyChange}:{vehicle:string;currentEndsAt?:string|null;onStart:()=>void;onOpenChange?:(open:boolean)=>void;embedded?:boolean;onDismiss?:()=>void;onCurrent?:()=>void;onBusyChange?:(value:boolean)=>void}){
 const router=useRouter();
 const {t,locale}=useTranslation(),[open,setOpen]=React.useState(embedded),[data,setData]=React.useState(null as TripPlan|null);
 const [index,setIndex]=React.useState(null as number|null),[points,setPoints]=React.useState([] as Partial<TripPlace>[]),[starts,setStarts]=React.useState(''),[ends,setEnds]=React.useState(''),[inquiries,setInquiries]=React.useState(false);
 const [reserved,setReserved]=React.useState('');
 const [remove,setRemove]=React.useState(-1),[busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),[checkRequired,setCheckRequired]=React.useState(false),lock=React.useRef(false);
 const [starting,setStarting]=React.useState(''),[free,setFree]=React.useState(''),[loadType,setLoadType]=React.useState('');
 const activeEndsAt=data?.current_ends_at===undefined?currentEndsAt:data.current_ends_at;
 const scheduleError=plannedTripScheduleError(starts,ends,activeEndsAt);
 const currentEnded=useTripTimeReached(open?activeEndsAt:null);
 const trigger=React.useRef(null as HTMLButtonElement|null);
 const panel=React.useRef(null as HTMLElement|null);
 const returnFocus=React.useRef(null as 'trigger'|'current'|null);
 const url=tripPlanPath(vehicle);
 const clearDenied=React.useCallback(()=>{setData(null);setIndex(null);setPoints([]);setStarts('');setEnds('');setReserved('');setInquiries(false);setRemove(-1);setStarting('');setFree('');setLoadType('');setCheckRequired(true);router.refresh();},[router]);
 const load=React.useCallback(async()=>{setBusy(true);setError('');try{const {response,data:value}=await browserRequest<TripPlan>(url,{cache:'no-store'});if([401,403,404,409,410].includes(response.status))clearDenied();if(!response.ok||!Array.isArray(value?.legs))throw Error();setData(value);setStarting('');setIndex(null);setCheckRequired(false);}catch{setError('Could not load the trip plan.');}finally{setBusy(false);}},[url,clearDenied]);
 React.useEffect(()=>{if(embedded)void load();},[embedded,load]);
 React.useEffect(()=>{onBusyChange?.(busy&&lock.current);},[busy,onBusyChange]);
 React.useEffect(()=>()=>onBusyChange?.(false),[onBusyChange]);
 React.useLayoutEffect(()=>{
  if(open){
   const content:HTMLElement|null=panel.current;
   content?.closest('dialog')?.querySelector('h2')?.focus();
   return;
  }
  if(!returnFocus.current)return;
  const opener:HTMLButtonElement|null=trigger.current;
  const current=returnFocus.current==='current'?opener?.closest('dialog')?.querySelector<HTMLElement>('[data-current-capacity-route-heading]'):null;
  (current||opener)?.focus();
  returnFocus.current=null;
 },[open]);
 function close(target:'trigger'|'current'){
  if(embedded){if(target==='current')onCurrent?.();else onDismiss?.();return;}
  returnFocus.current=target;
  setIndex(null);setOpen(false);onOpenChange?.(false);
 }
 async function write(command:object){
  try{
   const {response,data:value}=await browserRequest<TripPlan&{error?:{message?:string}}>(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});
   if(response.ok&&Array.isArray(value?.legs))return value;
   if([401,403,404,410].includes(response.status))clearDenied();
   if(response.status<500&&response.status!==408&&!response.ok){
    const message=value?.error?.message||'Check the route cities and times.';
    if(message==='The vehicle or trip plan changed. Refresh and try again.')setCheckRequired(true);
    setError(message);return null;
   }
  }catch{}
  setCheckRequired(true);setError('Refresh to check your saved routes before trying again.');return null;
 }
 async function start(){
  if(!data||lock.current||checkRequired||!validSpaceEstimate(free)||(free==='100'&&!loadType))return;
  lock.current=true;setBusy(true);setError('');
  try{
   const value=await write(startTripCommand(data,starting,free,loadType));if(!value)return;
   setData(value);setStarting('');onStart();
  }catch(e){setError(e instanceof Error?e.message:'Could not load the trip plan.');}finally{lock.current=false;setBusy(false);}
 }
 function edit(i:number){
  const plan=data as TripPlan,saved=plan.legs[i];
  setIndex(i);setPoints(saved?.route_points||[{},{}]);
  setReserved(saved?.reserved==null?'':String(saved.reserved));setStarts(capacityJourneyInput(saved?.starts));setEnds(capacityJourneyInput(saved?.ends));setInquiries(saved?.inquiries||false);setRemove(-1);if(!checkRequired)setError('');
 }
 async function save(del?:number){
  if(!data||lock.current||checkRequired||del===undefined&&scheduleError)return;lock.current=true;setBusy(true);setError('');
  try{const legs=(data as TripPlan).legs.map(tripLegInput);
   if(del!==undefined)legs.splice(del,1);else legs.splice(index,index<legs.length?1:0,{route_id:legs[index]?.route_id,reserved:reserved.trim()===''?null:Number(reserved),confirm_estimate:true,points:(points as Partial<TripPlace>[]).map(p=>({placeRef:p.place_ref||''})),starts,ends,inquiries});
   const value=await write({assignment:data.assignment,revision:data.revision,legs});if(!value)return;
   setData(value);setIndex(null);setRemove(-1);router.refresh();
  }catch(e){setError(e instanceof Error?e.message:'Could not load the trip plan.');}finally{lock.current=false;setBusy(false);}
 }
 const startingIndex=data?.legs.findIndex((leg:TripLeg)=>leg.route_id===starting)??-1;
 const startingLeg=data?.legs[startingIndex];
 if(!open)return <button ref={trigger} type="button" className="button secondary" onClick={()=>{setOpen(true);onOpenChange?.(true);void load();}}><Text message="Manage planned routes"/></button>;
 return <section ref={panel} className="trip-plan-panel capacity-signal-dialog-body">
 {(error||checkRequired)&&<p role="alert">{t(error||'Refresh to check your saved routes before trying again.')} <button type="button" className="button secondary small" disabled={busy} onClick={()=>void load()}><Text message="Refresh"/></button></p>}
 {busy&&!data&&<SurfaceSkeleton compact label="Loading…"/>}
 {data&&index===null&&!starting&&<>
  {data.primary.length>1&&<article className="trip-route-row trip-route-current">
   <small className="trip-route-kind"><MapPin aria-hidden="true"/><Text message="Current route"/></small>
   <strong>{data.primary[0].label} → {data.primary[data.primary.length-1].label}</strong>
   {currentEnded?<p role="status"><Text message="Expected arrival has passed. Update your arrival time if you are still on this route."/></p>:null}
   <button type="button" className="button secondary small" onClick={()=>close('current')}><Text message={currentEnded?'Continue current route':'Edit current route'}/></button>
  </article>}
  {data.legs.map((leg:TripLeg,i:number)=><article key={leg.route_id||i} className="trip-route-row">
   <small className="trip-route-kind"><Route aria-hidden="true"/><Text message="Planned route"/></small>
   <RouteStops kind="leg" routeIndex={i} labels={leg.route_points.map(p=>p.label)}/>
   <p className="trip-route-date"><CalendarDays aria-hidden="true"/>{capacityTripSummary({current:false,number:i+1,points:leg.route_points,starts:leg.starts,ends:leg.ends,space:leg.reserved,locale,t}).when}</p>
   <div className="trip-route-estimate">
    <small>{plannedSpaceSummary(leg.reserved,t)}</small>
    {leg.reserved!=null&&<span className="truck-space-track" aria-hidden="true"><span style={{width:(100-leg.reserved)+'%'}}/></span>}
   </div>
   <small>{t(leg.inquiries?'Open to freight inquiries':'Route information only')}</small>
   <div className="trip-route-actions">
    {leg.route_id&&<button type="button" disabled={busy} className="button secondary small" onClick={()=>{setStarting(leg.route_id!);setFree('');setLoadType('');setError('');}}><Text message="Start planned route"/></button>}
    {data.needsPlanReview?<button type="button" disabled={busy||checkRequired} className="button secondary small" onClick={()=>remove===i?void save(i):setRemove(i)}><Text message={remove===i?'Confirm removal':'Remove'}/></button>
      :<button type="button" disabled={busy} className="button secondary small" onClick={()=>edit(i)}><Text message="Edit"/></button>}
   </div>
  </article>)}
  {data.legs.length<MAX_UPCOMING_ROUTES?<button type="button" disabled={busy} className="button secondary small" onClick={()=>edit(data.legs.length)}><Text message="Add planned route"/></button>:<small>{t(data.needsPlanReview?'Review saved routes and remove one to keep a single planned route.':ROUTE_LIMIT_MESSAGE)}</small>}
 </>}
 {data&&starting&&startingLeg&&<fieldset className="stack" disabled={busy}><legend><Text message="Start planned route"/></legend><strong>{startingLeg.route_points[0].label} → {startingLeg.route_points[startingLeg.route_points.length-1].label}</strong>
 {startingLeg.starts?<p>{t('Scheduled departure: {time} EAT',{time:routeReportTime(startingLeg.starts,locale)})}</p>:null}
 <label><Text message="Space available now (%)"/><input type="number" min="0" max="100" step="1" inputMode="numeric" placeholder="0–100" value={free} onChange={e=>setFree(e.target.value)}/></label><small><Text message="This estimate replaces the current capacity on your network map."/></small>
 {free==='100'&&<fieldset className="capacity-load-choices"><legend><Text message="Shipments accepted"/></legend>{CAPACITY_LOAD_CHOICES.map(([value,label])=><label key={value}><input type="radio" name="startTripLoadType" value={value} checked={loadType===value} onChange={()=>setLoadType(value)}/><Text message={label}/></label>)}</fieldset>}
 <div><button className="button small" type="button" disabled={checkRequired||!validSpaceEstimate(free)||(free==='100'&&!loadType)} onClick={()=>void start()}><Text message="Confirm and start route"/></button> <button className="button secondary small" type="button" onClick={()=>setStarting('')}><Text message="Cancel"/></button></div></fieldset>}
 {data&&index!==null&&<fieldset className="stack" disabled={busy}><legend><Text message="Planned route"/></legend>{(points as Partial<TripPlace>[]).map((p,i)=><label key={i}>{t('Route city')} {i+1}<EthiopiaPlaceInput id={'trip-leg-city-'+i} defaultPlaceRef={p.place_ref} defaultValue={p.label} onChange={()=>setPoints((old:TripPlace[])=>old.map((v,n)=>n===i?{}:v))} onPlaceSelect={v=>setPoints((old:TripPlace[])=>old.map((place,n)=>n===i?{place_ref:v.id,label:v.display_name}:place))}/></label>)}
 {points.length<5&&<button type="button" onClick={()=>setPoints([...points,{}])}><Text message="Add city"/></button>}{points.length>2&&<button type="button" onClick={()=>setPoints(points.slice(0,-1))}><Text message="Remove last city"/></button>}
 <small><Text message="Journey times (optional)"/></small><DateTimePicker label="Departure (EAT)" value={starts} onChange={setStarts}/><DateTimePicker label="Arrival (EAT)" value={ends} onChange={setEnds}/>
 {scheduleError&&<p role="status"><Text message={scheduleError}/></p>}
 <label><Text message="Estimated space taken (%)"/><input type="number" min="0" max="100" step="1" inputMode="numeric" placeholder="0–100" value={reserved} onChange={e=>setReserved(e.target.value)}/><small><Text message="Estimate the space already agreed for this future route. Leave blank if unknown."/></small></label>
 <label><input type="checkbox" checked={inquiries} onChange={e=>setInquiries(e.target.checked)}/> <Text message="Open to freight inquiries"/></label><div><button type="button" className="button small" disabled={checkRequired||(reserved!==''&&!validSpaceEstimate(reserved))||!!scheduleError||points.some((p:Partial<TripPlace>)=>!p.place_ref)} onClick={()=>void save()}><Text message="Save planned route"/></button> <button type="button" className="button secondary small" onClick={()=>setIndex(null)}><Text message="Cancel"/></button></div>
 {index<data.legs.length&&<button type="button" className="button secondary small trip-remove" disabled={checkRequired} onClick={()=>remove===index?void save(index):setRemove(index)}><Text message={remove===index?'Confirm removal':'Remove'}/></button>}</fieldset>}
 <button type="button" disabled={busy} className="button secondary small" onClick={()=>close('trigger')}><Text message="Close"/></button></section>;
}
