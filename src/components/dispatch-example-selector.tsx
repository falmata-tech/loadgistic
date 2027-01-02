'use client';

import React from 'react';
import {createPortal} from 'react-dom';
import {useRouter} from 'next/navigation';
import {Package,Check,ChevronDown,Layers,LoaderCircle,Truck,Warehouse} from 'lucide-react';
import {exampleDispatchGroups,exampleWorkflowDescriptions,type ExampleDispatchGroup} from '@/lib/dispatch-examples.js';
import {useTranslation} from './localization';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import styles from './dispatch-example-selector.module.css';

const icons={'':Layers,express:Package,freight:Truck,depot:Warehouse};

export function DispatchExampleSelector({value,query,disabled}:{
 value:ExampleDispatchGroup;query:Record<string,string>;disabled:boolean;
}){
 const {t}=useTranslation();
 const router=useRouter();
 const [pending,startTransition]=React.useTransition();
 const [open,setOpen]=React.useState(false);
 const trigger=React.useRef(null as HTMLButtonElement|null);
 const Icon=icons[value];
 const label=t(exampleDispatchGroups.find(row=>row.id===value)!.label);
 function select(group:ExampleDispatchGroup){
  setOpen(false);
  if(group===value||disabled||pending)return;
  // Keep journey criteria but leave the previous transporter's drill-down.
  const params=new URLSearchParams({view:query.view==='example'?'example':'private'});
  if(group)params.set('exampleGroup',group);
  for(const [key,filter] of Object.entries(query)){
   if(filter&&!['view','exampleGroup','provider','providers','vehicle','truck','q','cursor','workspace','dispatchGroup'].includes(key)){
    params.set(key,filter);
   }
  }
  startTransition(()=>router.push('/?'+params));
 }
 return <>
  <button type="button" ref={trigger} className={styles.picker} aria-busy={pending} data-group={value}
    aria-label={t('Dispatch groups')+' · '+label} aria-haspopup="dialog" aria-expanded={open}
    disabled={pending||disabled} onClick={()=>setOpen(true)}>
   <Icon aria-hidden="true"/>
   <strong>{label}</strong>
   {pending?<LoaderCircle className={styles.loading} aria-hidden="true"/>:<ChevronDown aria-hidden="true"/>}
  </button>
  {open&&createPortal(<TrackingDetailDialog title="Dispatch groups" className={styles.sheet}
    closeLabel="Close" returnFocusRef={trigger} onClose={()=>setOpen(false)}>
    <div className={styles.choices}>
     {exampleDispatchGroups.map(row=>{
       const OptionIcon=icons[row.id],summary=exampleWorkflowDescriptions[row.id];
       return <button type="button" key={row.id} aria-pressed={value===row.id} onClick={()=>select(row.id)}>
        <OptionIcon aria-hidden="true"/>
        <span><strong>{t(row.label)}</strong>
         {summary&&<small>{t(summary)}</small>}
        </span>
        {value===row.id&&<Check aria-hidden="true"/>}
       </button>;
     })}
    </div>
   </TrackingDetailDialog>,document.body)}
 </>;
}
