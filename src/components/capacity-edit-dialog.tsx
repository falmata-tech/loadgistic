"use client";


import {Localized,Text} from '@/components/localization';
import inspector from './capacity-map-inspector.module.css';
import React from 'react';
import { X } from 'lucide-react';

export function CapacityEditDialog({title,truck,busy,onClose,children,focusKey,mapReview=false}:{title:string;truck:string;busy:boolean;onClose:()=>void;children:React.ReactNode;mapReview?:boolean;focusKey?:string}){
  const dialogRef=React.useRef(null as HTMLDialogElement|null);
  const titleId=React.useId();
  React.useEffect(()=>{
    const dialog=dialogRef.current;
    const trigger=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const previousOverflow=document.body.style.overflow;
    dialog?.showModal();
    document.body.style.overflow='hidden';
    return()=>{
      dialog?.close();
      document.body.style.overflow=previousOverflow;
      if(trigger?.isConnected)trigger.focus({preventScroll:true});
    };
  },[]);
  React.useEffect(()=>{if(focusKey)dialogRef.current?.querySelector('h2')?.focus();},[focusKey]);
  return <dialog ref={dialogRef} className={`capacity-signal-dialog task-surface${mapReview?' '+inspector.driverReview:''}`} data-signal-review={mapReview||undefined} aria-labelledby={titleId} aria-busy={busy} onCancel={event=>{
    if(event.target!==event.currentTarget)return;
    event.preventDefault();event.stopPropagation();if(!busy)onClose();
  }}>
    <header className="capacity-signal-dialog-header"><div><h2 id={titleId} tabIndex={-1}><Text message={title}/></h2><p>{truck}</p></div><Localized as="button" copy={["aria-label"]} type="button" className="icon-button" aria-label="Close editor" disabled={busy} onClick={onClose}><X aria-hidden="true"/></Localized></header>
    {children}
  </dialog>;
}
