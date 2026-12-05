'use client';

import React from 'react';
import {Check,Search} from 'lucide-react';
import {Text,useTranslation} from './localization';
import {capacityProviderHandles,MAX_CAPACITY_PROVIDERS} from '@/lib/capacity-filter-values.js';
import {dispatchProviderOptions,type DispatchProviderOption} from '@/lib/dispatch-provider-options';
import styles from './dispatch-provider-filter.module.css';

type ProviderRead={key:string;items:DispatchProviderOption[]|null};

export function DispatchProviderFilter({apiPath,value,onChange}:{apiPath:string;value:string;onChange:(value:string)=>void}){
 const {t}=useTranslation();
 const [read,setRead]:[ProviderRead|null,(result:ProviderRead)=>void]=React.useState(null);
 const [version,retry]=React.useState(0),[search,setSearch]=React.useState('');
 const requestKey=`${apiPath}:${version}`;
 const state=read?.key!==requestKey?'busy':read.items?'ready':'error';
 const options=read?.key===requestKey&&read.items?read.items:[];
 const selected=capacityProviderHandles(value),needle=search.trim().toLowerCase().replace(/^@/,'');
 const shown=options.filter(option=>`${option.name} ${option.handle}`.toLowerCase().includes(needle));
 React.useEffect(()=>{
  const controller=new AbortController();
  async function load(){
   try{
    const response=await fetch(apiPath+'/providers',{cache:'no-store',signal:controller.signal});
    if(!response.ok)throw Error('INVALID_DISPATCH_PROVIDERS');
    const items=dispatchProviderOptions(await response.json());
    if(!controller.signal.aborted)setRead({key:requestKey,items});
   }catch{if(!controller.signal.aborted)setRead({key:requestKey,items:null});}
  }
  void load();return()=>controller.abort();
 },[apiPath,requestKey]);
 function toggle(handle:string){
  const pending=selected.includes(handle)?selected.filter(item=>item!==handle):[...selected,handle];
  onChange(capacityProviderHandles(pending).join(','));
 }
 return <div className={styles.picker}>
  {value?<input type="hidden" name="providers" value={value}/>:null}
  {state==='busy'?<p role="status"><Text message="Loading transport providers…"/></p>:null}
  {state==='error'?<div role="alert"><p><Text message="Could not load transport providers."/></p><button type="button" className="button secondary small" onClick={()=>retry((n:number)=>n+1)}><Text message="Try again"/></button></div>:null}
  {state==='ready'?<>
   {options.length?<>
    {options.length>6?<label className={styles.search}><Search size={17} aria-hidden="true"/><input type="search" aria-label={t('Search transporters')} placeholder={t('Search transporters')} value={search} onChange={event=>setSearch(event.target.value)}/></label>:null}
    <button type="button" className={styles.all} aria-pressed={!selected.length} onClick={()=>onChange('')}><Text message="All transport providers"/></button>
    <div className={styles.options} role="group" aria-label={t('Transport providers')}>
     {shown.map(provider=>{const checked=selected.includes(provider.handle);return <label key={provider.handle} className={styles.option}>
      <input type="checkbox" checked={checked} disabled={!checked&&selected.length===MAX_CAPACITY_PROVIDERS} onChange={()=>toggle(provider.handle)}/>
      <span className={styles.checkbox} aria-hidden="true">{checked?<Check size={16}/>:null}</span>
      <span><strong>{provider.name}</strong><small>@{provider.handle}</small></span>
     </label>;})}
    </div>
    {!shown.length?<p><Text message="No matching transport providers."/></p>:null}
   </>:<p><Text message="No transport providers share vehicles with this workspace yet."/></p>}
   {selected.some(handle=>!options.some(option=>option.handle===handle))?<div role="status"><p><Text message="Some selected transport providers are no longer available."/></p><button type="button" className="button secondary small" onClick={()=>onChange(selected.filter(handle=>options.some(option=>option.handle===handle)).join(','))}><Text message="Clear unavailable selections"/></button></div>:null}
  </>:null}
 </div>;
}
