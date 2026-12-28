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
import {MAX_UPCOMING_ROUTES,tripPlanPath,startTripCommand,validSpaceEstimate,plannedTripScheduleError,type TripPlan,type TripLeg,type TripPlace} from '@/lib/trip-plan';
import {capacityJourneyInput} from '@/lib/capacity-journey.js';
import {browserRequest} from '@/lib/browser-request';
import {useTripTimeReached} from '@/lib/use-trip-time-reached';

export function TripPlanEditor({vehicle,currentEndsAt,onStart,onOpenChange,embedded=false,onDismiss,onCurrent,onBusyChange}:{vehicle:string;currentEndsAt?:string|null;onStart:()=>void;onOpenChange?:(open:boolean)=>void;embedded?:boolean;onDismiss?:()=>void;onCurrent?:()=>void;onBusyChange?:(value:boolean)=>void}){
 const router=useRouter();
 const {t,locale}=useTranslation(),[open,setOpen]=React.useState(embedded),[data,setData]=React.useState(null as TripPlan|null);
 const [editing,setEditing]=React.useState(false),[points,setPoints]=React.useState([] as Partial<TripPlace>[]),[starts,setStarts]=React.useState(''),[ends,setEnds]=React.useState(''),[inquiries,setInquiries]=React.useState(false);
 const [reserved,setReserved]=React.useState('');
 const [confirmRemoval,setConfirmRemoval]=React.useState(false),[busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),[checkRequired,setCheckRequired]=React.useState(false),lock=React.useRef(false);
 const [starting,setStarting]=React.useState(''),[free,setFree]=React.useState(''),[loadType,setLoadType]=React.useState('');
 const activeEndsAt=data?.current_ends_at===undefined?currentEndsAt:data.current_ends_at;
 const scheduleError=plannedTripScheduleError(starts,ends,activeEndsAt);
 const currentEnded=useTripTimeReached(open?activeEndsAt:null);
 const trigger=React.useRef(null as HTMLButtonElement|null);
 const panel=React.useRef(null as HTMLElement|null);
 const returnFocus=React.useRef(null as 'trigger'|'current'|null);
 const url=tripPlanPath(vehicle);
 const clearDenied=React.useCallback(()=>{setData(null);setEditing(false);setPoints([]);setStarts('');setEnds('');setReserved('');setInquiries(false);setConfirmRemoval(false);setStarting('');setFree('');setLoadType('');setCheckRequired(true);router.refresh();},[router]);
 // One read per open editor. Replayed effects must not race a second
 // response against a pending edit or a newer revision.
 const reading=React.useRef(false);
 const load=React.useCallback(async()=>{
  if(reading.current||lock.current)return;
  reading.current=true;
  setBusy(true);
  setError('');
  try{
   const {response,data:value}=await browserRequest<TripPlan>(url,{cache:'no-store'});
   if([401,403,404,409,410].includes(response.status))clearDenied();
   if(!response.ok||!Array.isArray(value?.legs)||value.legs.length>MAX_UPCOMING_ROUTES||!Array.isArray(value.primary))throw Error();
   setData(value);
   setStarting('');
   setEditing(false);
   setConfirmRemoval(false);
   setCheckRequired(false);
  }catch{
   setError('Could not load the trip plan.');
  }finally{
   reading.current=false;
   setBusy(false);
  }
 },[url,clearDenied]);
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
 // The overview and the form share a scroll container. Reset only when
 // changing tasks so typing, choosing stops and validation keep their position.
 const returnToRoute=React.useRef('');
 React.useLayoutEffect(()=>{
  const body:HTMLElement|null=panel.current;
  if(!open||!body){returnToRoute.current='';return;}
  if(editing||starting){
   returnToRoute.current=starting?'start-'+starting:'edit';
   body.scrollTop=0;
   body.querySelector<HTMLElement>('[data-trip-heading]')?.focus({preventScroll:true});
  }else if(returnToRoute.current){
   const action=Array.from(body.querySelectorAll<HTMLElement>('[data-trip-action]')).find(el=>el.dataset.tripAction===returnToRoute.current);
   returnToRoute.current='';
   if(action)action.focus();
   else body.scrollTop=0;
  }
 },[open,editing,starting]);
 function close(target:'trigger'|'current'){
  if(embedded){if(target==='current')onCurrent?.();else onDismiss?.();return;}
  returnFocus.current=target;
  setEditing(false);setOpen(false);onOpenChange?.(false);
 }
 async function write(command:object){
  try{
   const {response,data:value}=await browserRequest<TripPlan&{error?:{message?:string}}>(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});
   if(response.ok&&Array.isArray(value?.legs)&&value.legs.length<=MAX_UPCOMING_ROUTES)return value;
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
 function edit(){
  const saved=data?.legs[0];
  setEditing(true);setPoints(saved?.route_points||[{},{}]);
  setReserved(saved?.reserved==null?'':String(saved.reserved));setStarts(capacityJourneyInput(saved?.starts));setEnds(capacityJourneyInput(saved?.ends));setInquiries(saved?.inquiries||false);setConfirmRemoval(false);if(!checkRequired)setError('');
 }
 async function save(deleting=false){
  if(!data||!editing||lock.current||checkRequired||(!deleting&&scheduleError))return;lock.current=true;setBusy(true);setError('');
  try{
   const legs=deleting?[]:[{route_id:data.legs[0]?.route_id,reserved:reserved.trim()===''?null:Number(reserved),confirm_estimate:true,points:(points as Partial<TripPlace>[]).map(p=>({placeRef:p.place_ref||''})),starts,ends,inquiries}];
   const value=await write({assignment:data.assignment,revision:data.revision,legs});if(!value)return;
   setData(value);setEditing(false);setConfirmRemoval(false);router.refresh();
  }catch(e){setError(e instanceof Error?e.message:'Could not load the trip plan.');}finally{lock.current=false;setBusy(false);}
 }
 const leg:TripLeg|undefined=data?.legs[0];
 const startingLeg=starting&&leg?.route_id===starting?leg:null;
 if(!open)return <button ref={trigger} type="button" className="button secondary" onClick={()=>{setOpen(true);onOpenChange?.(true);void load();}}><Text message="Planned route"/></button>;
 return <section ref={panel} className="trip-plan-panel capacity-signal-dialog-body">
 {(error||checkRequired)&&<p role="alert">{t(error||'Refresh to check your saved routes before trying again.')} <button type="button" className="button secondary small" disabled={busy} onClick={()=>void load()}><Text message="Refresh"/></button></p>}
 {busy&&!data&&<SurfaceSkeleton compact label="Loading…"/>}
 {data&&!editing&&!starting&&<>
  {data.primary.length>1&&<article className="trip-route-row trip-route-current">
   <small className="trip-route-kind"><MapPin aria-hidden="true"/><Text message="Current route"/></small>
   <strong>{data.primary[0].label} → {data.primary[data.primary.length-1].label}</strong>
   {currentEnded?<p role="status"><Text message="Expected arrival has passed. Update your arrival time if you are still on this route."/></p>:null}
   <button type="button" className="button secondary small" onClick={()=>close('current')}><Text message={currentEnded?'Continue current route':'Edit current route'}/></button>
  </article>}
  {leg?<article className="trip-route-row">
   <small className="trip-route-kind"><Route aria-hidden="true"/><Text message="Planned route"/></small>
   <RouteStops kind="leg" labels={leg.route_points.map(p=>p.label)}/>
   <p className="trip-route-date"><CalendarDays aria-hidden="true"/>{capacityTripSummary({current:false,points:leg.route_points,starts:leg.starts,ends:leg.ends,space:leg.reserved,locale,t}).when}</p>
   <div className="trip-route-estimate">
    <small>{plannedSpaceSummary(leg.reserved,t)}</small>
    {leg.reserved!=null&&<span className="truck-space-track" aria-hidden="true"><span style={{width:(100-leg.reserved)+'%'}}/></span>}
   </div>
   <small>{t(leg.inquiries?'Open to freight inquiries':'Route information only')}</small>
   <div className="trip-route-actions">
    {leg.route_id&&<button type="button" disabled={busy} className="button secondary small" data-trip-action={'start-'+leg.route_id} onClick={()=>{setStarting(leg.route_id!);setFree('');setLoadType('');setError('');}}><Text message="Start planned route"/></button>}
    <button type="button" disabled={busy} className="button secondary small" data-trip-action="edit" onClick={edit}><Text message="Edit"/></button>
   </div>
  </article>:<button type="button" disabled={busy} className="button secondary small" data-trip-action="edit" onClick={edit}><Text message="Add planned route"/></button>}
 </>}
 {data&&starting&&startingLeg&&<fieldset className="stack" disabled={busy}><legend data-trip-heading tabIndex={-1}><Text message="Start planned route"/></legend><strong>{startingLeg.route_points[0].label} → {startingLeg.route_points[startingLeg.route_points.length-1].label}</strong>
 {startingLeg.starts?<p>{t('Scheduled departure: {time} EAT',{time:routeReportTime(startingLeg.starts,locale)})}</p>:null}
 <label><Text message="Space available now (%)"/><input type="number" min="0" max="100" step="1" inputMode="numeric" placeholder="0–100" value={free} onChange={e=>setFree(e.target.value)}/></label><small><Text message="This estimate replaces the current capacity on your network map."/></small>
 {free==='100'&&<fieldset className="capacity-load-choices"><legend><Text message="Shipments accepted"/></legend>{CAPACITY_LOAD_CHOICES.map(([value,label])=><label key={value}><input type="radio" name="startTripLoadType" value={value} checked={loadType===value} onChange={()=>setLoadType(value)}/><Text message={label}/></label>)}</fieldset>}
 <div><button className="button small" type="button" disabled={checkRequired||!validSpaceEstimate(free)||(free==='100'&&!loadType)} onClick={()=>void start()}><Text message="Confirm and start route"/></button> <button className="button secondary small" type="button" onClick={()=>setStarting('')}><Text message="Cancel"/></button></div></fieldset>}
 {data&&editing&&<fieldset className="stack" disabled={busy}><legend data-trip-heading tabIndex={-1}><Text message="Route cities"/></legend>{(points as Partial<TripPlace>[]).map((p,i)=><label key={i}>{t('Route city')} {i+1}<EthiopiaPlaceInput id={'trip-leg-city-'+i} defaultPlaceRef={p.place_ref} defaultValue={p.label} onChange={()=>setPoints((old:TripPlace[])=>old.map((v,n)=>n===i?{}:v))} onPlaceSelect={v=>setPoints((old:TripPlace[])=>old.map((place,n)=>n===i?{place_ref:v.id,label:v.display_name}:place))}/></label>)}
 <div className="trip-route-actions">
  {points.length<5&&<button type="button" className="button secondary small" onClick={()=>setPoints([...points,{}])}><Text message="Add city"/></button>}
  {points.length>2&&<button type="button" className="button secondary small" onClick={()=>setPoints(points.slice(0,-1))}><Text message="Remove last city"/></button>}
 </div>
 <small><Text message="Journey times (optional)"/></small><DateTimePicker label="Departure (EAT)" value={starts} onChange={setStarts}/><DateTimePicker label="Arrival (EAT)" value={ends} onChange={setEnds}/>
 {scheduleError&&<p role="status"><Text message={scheduleError}/></p>}
 <label><Text message="Estimated space taken (%)"/><input type="number" min="0" max="100" step="1" inputMode="numeric" placeholder="0–100" value={reserved} onChange={e=>setReserved(e.target.value)}/><small><Text message="Estimate the space already agreed for this future route. Leave blank if unknown."/></small></label>
 <label><input type="checkbox" checked={inquiries} onChange={e=>setInquiries(e.target.checked)}/> <Text message="Open to freight inquiries"/></label><div><button type="button" className="button small" disabled={checkRequired||(reserved!==''&&!validSpaceEstimate(reserved))||!!scheduleError||points.some((p:Partial<TripPlace>)=>!p.place_ref)} onClick={()=>void save()}><Text message="Save planned route"/></button> <button type="button" className="button secondary small" onClick={()=>setEditing(false)}><Text message="Cancel"/></button></div>
 {leg&&<button type="button" className="button secondary small trip-remove" disabled={checkRequired} onClick={()=>confirmRemoval?void save(true):setConfirmRemoval(true)}><Text message={confirmRemoval?'Confirm removal':'Remove'}/></button>}</fieldset>}
 {!editing&&!starting&&<button type="button" disabled={busy} className="button secondary small" onClick={()=>close('trigger')}><Text message="Close"/></button>}
 </section>;
}
