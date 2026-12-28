'use client';
import React from 'react';
import {ArrowLeft,X} from 'lucide-react';
import {Text,useTranslation} from './localization';
import styles from './record-task-dialog.module.css';

/** A record task keeps its children mounted so closing never resets a saved-write checkpoint. */
export function RecordTaskDialog({title,reference,children,triggerLabel=title,icon,triggerClassName='button secondary small',returnLabel='Overview',keepMounted=true}:{title:string;reference:string;children:React.ReactNode;triggerLabel?:string;icon?:React.ReactNode;triggerClassName?:string;returnLabel?:string;keepMounted?:boolean}){
 const {t}=useTranslation(),titleId=React.useId(),dialog=React.useRef(null as HTMLDialogElement|null),trigger=React.useRef(null as HTMLButtonElement|null),submitting=React.useRef(false);
 const [open,setOpen]=React.useState(false),[pending,setPending]=React.useState(false),[ready,setReady]=React.useState(false);
 React.useEffect(()=>{setReady(true);},[]);
 const busy=()=>submitting.current||Boolean(dialog.current?.querySelector('[aria-busy="true"], [data-tracking-write-pending]'));
 const close=()=>{if(!busy())setOpen(false);};
 React.useEffect(()=>{
  const element=dialog.current;if(!element)return;
  if(!open){if(element.open)element.close();return;}
  submitting.current=false;setPending(false);element.showModal();
  const observer=new MutationObserver(()=>setPending(busy()));
  observer.observe(element,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-busy','data-tracking-write-pending']});
  return()=>{observer.disconnect();if(element.open)element.close();if(trigger.current?.isConnected)trigger.current.focus({preventScroll:true});};
 },[open]);
 return <>
  <button ref={trigger} type="button" className={triggerClassName} disabled={!ready} aria-haspopup="dialog" onClick={()=>setOpen(true)}>{icon}<Text message={triggerLabel}/></button>
  <dialog ref={dialog} className={`task-surface ${styles.dialog}`} aria-labelledby={titleId} aria-busy={pending} onCancel={event=>{if(event.target!==event.currentTarget)return;event.preventDefault();event.stopPropagation();close();}} onSubmit={event=>{if(!event.defaultPrevented&&(event.target as HTMLElement).closest('dialog')===event.currentTarget){submitting.current=true;setPending(true);}}}>
   <header className={styles.header}><nav className={styles.breadcrumb} aria-label={t('Breadcrumb')}><button type="button" disabled={pending} onClick={close}><ArrowLeft size={15} aria-hidden="true"/><Text message={returnLabel}/></button><span aria-hidden="true">/</span><strong>{reference}</strong></nav><div className={styles.title}><h2 id={titleId}><Text message={title}/></h2><button type="button" className="button secondary icon-button" aria-label={t('Close')} disabled={pending} onClick={close}><X aria-hidden="true"/></button></div></header>
   <div className={styles.body}>{keepMounted||open?children:null}</div>
  </dialog>
 </>;
}
