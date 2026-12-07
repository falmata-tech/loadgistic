'use client';
import {RouteStops} from './route-stops';
import React from 'react';
import {EthiopiaPlaceInput} from './ethiopia-place-input';
import {Text,useTranslation} from './localization';
import {corridorPath,type ProviderCorridor,type CorridorWorkspace} from '@/lib/provider-corridors';
import {browserRequest} from '@/lib/browser-request';

export function ProviderCorridors({vehicle}:{vehicle?:string}){
 const {t}=useTranslation(),[data,setData]=React.useState(null as CorridorWorkspace|null),[editing,setEditing]=React.useState(null as ProviderCorridor|'new'|null);
 const [points,setPoints]=React.useState(['','']),[ids,setIds]=React.useState(null as string[]|null),[confirm,setConfirm]=React.useState(''),[busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),[checkRequired,setCheckRequired]=React.useState(false);
 const lock=React.useRef(false);
 async function refresh(){
  try{
   const {response,data:value}=await browserRequest<CorridorWorkspace>(corridorPath,{cache:'no-store'});
   if(!response.ok||!Array.isArray(value?.corridors)||!Array.isArray(value?.vehicles))throw Error();
   setData(value);setCheckRequired(false);
  }catch{throw Error('Could not load workspace details. Please try again.');}
 }
 React.useEffect(()=>{void refresh().catch(e=>setError(e.message));},[]);
 function open(record:ProviderCorridor|'new'){
  setEditing(record);setPoints(record==='new'?['','']:record.points.map(p=>p.place_ref));setIds(record==='new'?(vehicle&&(data as CorridorWorkspace|null)?.vehicles.some(v=>v.id===vehicle)?[vehicle]:null):record.vehicles);if(!checkRequired)setError('');setConfirm('');
 }
 async function save(remove?:ProviderCorridor){
  if(lock.current||checkRequired)return;lock.current=true;setBusy(true);setError('');
  const reference=remove||editing;
  const body={action:remove?'REMOVE':editing==='new'?'ADD':'EDIT',...(reference&&reference!=='new'?{id:reference.id,revision:reference.revision}:{}),...(remove?{}:{points:points.map((placeRef:string)=>({placeRef})),vehicles:ids})};
  try{
   const {response,data:result}=await browserRequest<{id?:string;error?:{message?:string}}>(corridorPath,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   if(!response.ok&&response.status<500){setError(result?.error?.message||'Please try again.');return;}
   if(!response.ok||typeof result?.id!=='string'||!result.id)throw Error();
   setEditing(null);setConfirm('');await refresh();
  }catch{setCheckRequired(true);setError('Refresh to check your saved preferred route before trying again.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <section id="preferred-corridors" className="card stack"><h2><Text message="Preferred routes"/></h2>
  {error&&<div role="alert">{t(error)} <button className="button secondary small" disabled={busy} onClick={()=>{if(lock.current)return;lock.current=true;setBusy(true);void refresh().then(()=>{setEditing(null);setError('');}).catch(e=>setError(e.message)).finally(()=>{lock.current=false;setBusy(false);});}}><Text message="Refresh"/></button></div>}
  {!error&&!editing&&(!data||busy)&&<p role="status" className="meta"><Text message="Loading…"/></p>}
  {data&&!editing&&!busy&&<>{(data as CorridorWorkspace).corridors.map(r=><div key={r.id} className="stack"><RouteStops kind="regular" labels={r.points.map(s=>s.label)}/><small>{r.vehicles?r.vehicles.map(id=>data.vehicles.find((v:{id:string})=>v.id===id)?.label||t('Unavailable vehicle')).join(' · '):t('All vehicles')}</small><div><button className="button secondary small" onClick={()=>open(r)}><Text message="Edit"/></button> <button disabled={busy||checkRequired} className="button secondary small" onClick={()=>confirm===r.id?void save(r):setConfirm(r.id)}><Text message={confirm===r.id?'Confirm removal':'Remove'}/></button></div></div>)}<button className="button secondary" onClick={()=>open('new')}><Text message="Add preferred route"/></button></>}
  {editing&&data&&<form className="stack" key={editing==='new'?'new':editing.id} onSubmit={e=>{e.preventDefault();void save();}}><fieldset disabled={busy} className="stack">
   <legend><Text message="Route cities"/></legend>{(points as string[]).map((_p,i)=><label key={i}>{t('Route city')} {i+1}<EthiopiaPlaceInput id={'corridor-city-'+i} required defaultPlaceRef={editing==='new'?'':editing.points[i]?.place_ref} defaultValue={editing==='new'?'':editing.points[i]?.label} onChange={()=>setPoints((old:string[])=>old.map((v,n)=>n===i?'':v))} onPlaceSelect={p=>setPoints((old:string[])=>old.map((v,n)=>n===i?p?.id||'':v))}/></label>)}
   <div>{points.length<5&&<button type="button" className="button secondary small" onClick={()=>setPoints([...points,''])}><Text message="Add city"/></button>} {points.length>2&&<button type="button" className="button secondary small" onClick={()=>setPoints(points.slice(0,-1))}><Text message="Remove last city"/></button>}</div>
   <label><input type="checkbox" checked={ids===null} onChange={e=>setIds(e.target.checked?null:[])}/> <Text message="All vehicles"/></label>
   {ids!==null&&(data as CorridorWorkspace).vehicles.map(v=><label key={v.id}><input type="checkbox" checked={ids.includes(v.id)} onChange={e=>setIds(e.target.checked?[...ids,v.id]:ids.filter((id:string)=>id!==v.id))}/> {v.label}</label>)}
   <div><button className="button" disabled={checkRequired||points.some((p:string)=>!p)||ids?.length===0}><Text message="Save preferred route"/></button> <button type="button" className="button secondary" onClick={()=>setEditing(null)}><Text message="Cancel"/></button></div></fieldset></form>}
 </section>;
}
