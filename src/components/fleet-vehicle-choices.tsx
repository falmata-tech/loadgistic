'use client';

import React from 'react';
import {Text,Localized} from './localization';

type Vehicle={id:string;make:string;model:string;platform_number?:string|null;plate?:string|null};
type VehiclePage={items:Vehicle[];page:number;pageCount:number;activeTotal:number;pageSize:number};

export function FleetVehicleChoices({id,initial,selected}:{id:string;initial:VehiclePage;selected:Vehicle|null}){
 const [result,setResult]:[VehiclePage,(value:VehiclePage)=>void]=React.useState(initial);
 const [selection,setSelection]:[Vehicle|null,(value:Vehicle|null)=>void]=React.useState(selected);
 const [draft,setDraft]=React.useState(''),[query,setQuery]=React.useState('');
 const [busy,setBusy]=React.useState(false),[failed,setFailed]=React.useState(false);
 const request=React.useRef(null as AbortController|null);
 React.useEffect(()=>()=>request.current?.abort(),[]);
 const items=selection&&!result.items.some(vehicle=>vehicle.id===selection.id)?[selection,...result.items]:result.items;

 async function load(page:number,nextQuery:string){
  request.current?.abort();
  const controller=new AbortController();request.current=controller;
  setBusy(true);setFailed(false);
  try{
   const response=await fetch('/api/fleet/vehicle-choices?'+new URLSearchParams({q:nextQuery,page:String(page)}),{signal:controller.signal,cache:'no-store'});
   if(!response.ok)throw Error('FLEET_VEHICLES_UNAVAILABLE');
   const next=await response.json() as VehiclePage;
   if(!Array.isArray(next.items)||!Number.isSafeInteger(next.page)||!Number.isSafeInteger(next.pageCount))throw Error('FLEET_VEHICLES_UNAVAILABLE');
   if(!controller.signal.aborted){setResult(next);setQuery(nextQuery);}
  }catch{if(!controller.signal.aborted)setFailed(true);}
  finally{if(!controller.signal.aborted)setBusy(false);}
 }

 return <div className="stack" aria-busy={busy}>
  {initial.activeTotal>initial.pageSize&&<div className="form-group">
   <label htmlFor={id+'-search'}><Text message="Search vehicles"/></label>
   <div className="actions">
    <Localized as="input" copy={['placeholder']} id={id+'-search'} type="search" placeholder="Number, model, driver" maxLength={80} value={draft}
     onChange={(event:React.ChangeEvent<HTMLInputElement>)=>setDraft(event.target.value)}
     onKeyDown={(event:React.KeyboardEvent<HTMLInputElement>)=>{if(event.key==='Enter'){event.preventDefault();void load(1,draft.trim());}}}/>
    <button className="button secondary small" type="button" disabled={busy} onClick={()=>void load(1,draft.trim())}><Text message="Search"/></button>
   </div>
  </div>}
  <div className="form-group">
   <label htmlFor={id}><Text message="Vehicle"/></label>
   <select id={id} name="vehicleId" value={selection?.id??''} onChange={event=>setSelection(items.find(vehicle=>vehicle.id===event.target.value)??null)}>
    <option value=""><Text message="No vehicle assigned"/></option>
    {items.map(vehicle=><option value={vehicle.id} key={vehicle.id}>{[vehicle.platform_number||vehicle.plate,`${vehicle.make} ${vehicle.model}`].filter(Boolean).join(' · ')}</option>)}
   </select>
  </div>
  {result.pageCount>1&&<div className="actions">
   <button type="button" className="button secondary small" disabled={busy||result.page<=1} onClick={()=>void load(result.page-1,query)}><Text message="Previous"/></button>
   <button type="button" className="button secondary small" disabled={busy||result.page>=result.pageCount} onClick={()=>void load(result.page+1,query)}><Text message="Next"/></button>
  </div>}
  {failed?<p role="status" className="alert error"><Text message="Could not finish loading vehicles. Please try again."/></p>:
   query&&!result.items.length?<p role="status" className="meta"><Text message="No vehicles match your filters."/></p>:null}
 </div>;
}
