'use client';
import React from 'react';
import Link from 'next/link';
import {Text} from './localization';

type Lane={id:string;name:string;privateMarket:boolean;filters:Record<string,string>};
export function BrokerSavedLanes({workspaceId,filters,privateMarket}:{workspaceId:string;filters:Record<string,string>;privateMarket:boolean}){
 const [open,setOpen]=React.useState(false),[name,setName]=React.useState(''),[lanes,setLanes]=React.useState(null as Lane[]|null);
 const [busy,setBusy]=React.useState(false),[error,setError]=React.useState(false);
 const path='/api/business-workspaces/'+workspaceId+'/saved-lanes';
 React.useEffect(()=>{
  if(!open)return;
  const controller=new AbortController();
  setError(false);
  void fetch(path,{signal:controller.signal,cache:'no-store'}).then(async response=>{
   if(!response.ok)throw Error('UNAVAILABLE');
   return await response.json() as Lane[];
  }).then(value=>{if(!controller.signal.aborted)setLanes(value);}).catch(()=>{if(!controller.signal.aborted)setError(true);});
  return()=>controller.abort();
 },[open,path]);
 async function save(command:unknown){
  if(busy)return;
  setBusy(true);setError(false);
  try{
   const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});
   if(!response.ok)throw Error('UNAVAILABLE');
   setLanes(await response.json());setName('');
  }catch{setError(true);}finally{setBusy(false);}
 }
 return <details className="card broker-saved-lanes" onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary><Text message="Saved lanes"/></summary>
  {error?<p role="alert"><Text message="Could not load or update saved lanes. Try again."/></p>:null}
  {lanes===null&&!error&&open?<p role="status"><Text message="Loading…"/></p>:null}
  {lanes?.length===0?<p className="meta"><Text message="Save a search to run it again later."/></p>:null}
  {lanes?.map((lane:Lane)=>{
   const query=new URLSearchParams({...lane.filters,...(lane.privateMarket?{view:'private'}:{})});
   return <div className="broker-lane-row" key={lane.id}>
    <Link href={'/?'+query}>{lane.name}</Link>
    <button type="button" disabled={busy} className="button secondary small" onClick={()=>void save({action:'REMOVE',id:lane.id})}><Text message="Remove"/></button>
   </div>;
  })}
  {Object.keys(filters).length?<form onSubmit={event=>{event.preventDefault();void save({action:'SAVE',name,filters,privateMarket});}}>
   <label><Text message="Lane name"/><input value={name} onChange={event=>setName(event.target.value)} name="laneName" maxLength={64} required/></label>
   <button disabled={busy||lanes===null||!name.trim()} className="button secondary small"><Text message="Save this search"/></button>
  </form>:<p className="meta"><Text message="Apply an area, route, vehicle type or transporter filter to save a lane."/></p>}
 </details>;
}
