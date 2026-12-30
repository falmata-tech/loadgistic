'use client';
import {RouteStops} from './route-stops';
import React from 'react';
import {EthiopiaPlaceInput} from './ethiopia-place-input';
import {Text,useTranslation} from './localization';
import {corridorPath,type ProviderCorridor,type CorridorWorkspace} from '@/lib/provider-corridors';
import {browserRequest} from '@/lib/browser-request';
import {LoadingIndicator,SurfaceSkeleton} from './loading-state';

export function ProviderCorridors({vehicle}:{vehicle?:string}){
 const {t}=useTranslation(),[data,setData]=React.useState(null as CorridorWorkspace|null),[editing,setEditing]=React.useState(null as ProviderCorridor|'new'|null);
 const [points,setPoints]=React.useState(['','']),[ids,setIds]=React.useState(null as string[]|null),[confirm,setConfirm]=React.useState(''),[busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),[checkRequired,setCheckRequired]=React.useState(false);
 const lock=React.useRef(false),acknowledged=React.useRef(null as {id:string;remove:boolean}|null);
 const [checked,setChecked]=React.useState(false);
 const guidance='Refresh to check your saved preferred route before trying again.';
 function vehicleScope(record:ProviderCorridor){
  return record.vehicles?record.vehicles.map(id=>data?.vehicles.find((vehicle:CorridorWorkspace["vehicles"][number])=>vehicle.id===id)?.label||t('Unavailable vehicle')).join(' · '):t('All vehicles');
 }
 async function refresh(){
  try{
   const {response,data:value}=await browserRequest<CorridorWorkspace>(corridorPath,{cache:'no-store'});
   if(!response.ok||!Array.isArray(value?.corridors)||!Array.isArray(value?.vehicles))throw Error();
   setData(value);return value;
  }catch{throw Error('Could not load workspace details. Please try again.');}
 }
 React.useEffect(()=>{void refresh().catch(e=>setError(e.message));},[]);
 function open(record:ProviderCorridor|'new'){
  if(lock.current||checkRequired)return;
  setEditing(record);setPoints(record==='new'?['','']:record.points.map(p=>p.place_ref));setIds(record==='new'?(vehicle&&(data as CorridorWorkspace|null)?.vehicles.some(v=>v.id===vehicle)?[vehicle]:null):record.vehicles);if(!checkRequired)setError('');setConfirm('');
 }
 async function readback(){
  const value=await refresh(),receipt=acknowledged.current;
  if(receipt&&value.corridors.some(record=>record.id===receipt.id)===receipt.remove)throw Error(guidance);
 }
 async function checkSaved(){
  await readback();
  if(acknowledged.current){acknowledged.current=null;setCheckRequired(false);setChecked(false);setEditing(null);setConfirm('');setError('');}
  else if(checkRequired){setChecked(true);setError('');}
  else setError('');
 }
 async function save(remove?:ProviderCorridor){
  if(lock.current||checkRequired)return;lock.current=true;setBusy(true);setError('');setChecked(false);
  const reference=remove||editing;
  const body={action:remove?'REMOVE':editing==='new'?'ADD':'EDIT',...(reference&&reference!=='new'?{id:reference.id,revision:reference.revision}:{}),...(remove?{}:{points:points.map((placeRef:string)=>({placeRef})),vehicles:ids})};
  try{
   const {response,data:result}=await browserRequest<{id?:string;error?:{message?:string}}>(corridorPath,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   if(!response.ok&&response.status<500&&response.status!==408){setError(result?.error?.message||'Please try again.');return;}
   if(!response.ok||typeof result?.id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(result.id)||reference&&reference!=='new'&&result.id!==reference.id)throw Error();
   acknowledged.current={id:result.id,remove:Boolean(remove)};setCheckRequired(true);await readback();
   acknowledged.current=null;setCheckRequired(false);setEditing(null);setConfirm('');
  }catch{setCheckRequired(true);setError(acknowledged.current?'Your change is saved. Refresh to load the updated details.':guidance);}
  finally{lock.current=false;setBusy(false);}
 }
 return <section id="preferred-corridors" className="stack" style={{marginBlockStart:16,paddingBlockStart:16,borderBlockStart:"1px solid var(--line)"}}><h2><Text message="Preferred routes"/></h2>
  {error&&<div className="alert error stack" role="alert"><span>{t(error)}</span><div><button className="button secondary small" disabled={busy} onClick={()=>{if(lock.current)return;lock.current=true;setBusy(true);void checkSaved().catch(e=>setError(e.message)).finally(()=>{lock.current=false;setBusy(false);});}}><Text message="Refresh"/></button></div></div>}
  {checked&&<div className="alert stack">
   <span role="status"><Text message="The latest preferred routes are loaded."/></span>
   {data?.corridors.length?<ul aria-label={t('Preferred routes')} style={{margin:0,paddingInlineStart:20}}>{data.corridors.map((record:ProviderCorridor)=><li key={record.id}><span>{record.points.map((point:ProviderCorridor["points"][number])=>point.label).join(' → ')}</span><br/><small className="meta">{vehicleScope(record)}</small></li>)}</ul>:<span><Text message="None"/></span>}
   <div><button type="button" className="button secondary small" disabled={busy} onClick={()=>{setCheckRequired(false);setChecked(false);}}><Text message={editing?'Resume draft':'Continue'}/></button></div>
  </div>}
  {!error&&!editing&&!data?<SurfaceSkeleton compact label="Loading…"/>:null}
  {!error&&!editing&&data&&busy?<LoadingIndicator/>:null}
  {data&&!editing&&!busy&&<>{(data as CorridorWorkspace).corridors.map(r=><div key={r.id} className="stack"><RouteStops kind="regular" labels={r.points.map(s=>s.label)}/><small>{vehicleScope(r)}</small><div><button className="button secondary small" onClick={()=>open(r)}><Text message="Edit"/></button> <button disabled={busy||checkRequired} className="button secondary small" onClick={()=>confirm===r.id?void save(r):setConfirm(r.id)}><Text message={confirm===r.id?'Confirm removal':'Remove'}/></button></div></div>)}<button className="button secondary" onClick={()=>open('new')}><Text message="Add preferred route"/></button></>}
  {editing&&data&&<form className="stack" key={editing==='new'?'new':editing.id} onSubmit={e=>{e.preventDefault();void save();}}><fieldset disabled={busy||checkRequired} className="stack">
   <legend><Text message="Route cities"/></legend>{(points as string[]).map((_p,i)=><label key={i}>{t('Route city')} {i+1}<EthiopiaPlaceInput id={'corridor-city-'+i} required defaultPlaceRef={editing==='new'?'':editing.points[i]?.place_ref} defaultValue={editing==='new'?'':editing.points[i]?.label} onChange={()=>setPoints((old:string[])=>old.map((v,n)=>n===i?'':v))} onPlaceSelect={p=>setPoints((old:string[])=>old.map((v,n)=>n===i?p?.id||'':v))}/></label>)}
   <div>{points.length<5&&<button type="button" className="button secondary small" onClick={()=>setPoints([...points,''])}><Text message="Add city"/></button>} {points.length>2&&<button type="button" className="button secondary small" onClick={()=>setPoints(points.slice(0,-1))}><Text message="Remove last city"/></button>}</div>
   <label className="checkbox-control"><input type="checkbox" checked={ids===null} onChange={e=>setIds(e.target.checked?null:[])}/><span><Text message="All vehicles"/></span></label>
   {ids!==null&&(data as CorridorWorkspace).vehicles.map(v=><label key={v.id} className="checkbox-control"><input type="checkbox" checked={ids.includes(v.id)} onChange={e=>setIds(e.target.checked?[...ids,v.id]:ids.filter((id:string)=>id!==v.id))}/><span>{v.label}</span></label>)}
   <div><button className="button" disabled={checkRequired||points.some((p:string)=>!p)||ids?.length===0}><Text message="Save preferred route"/></button> <button type="button" className="button secondary" onClick={()=>setEditing(null)}><Text message="Cancel"/></button></div></fieldset></form>}
 </section>;
}
