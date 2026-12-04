'use client';
import React from 'react';
import {ChevronLeft,UsersRound,X} from 'lucide-react';
import {AccountNetwork} from './account-network';
import {InviteTransporter} from './invite-transporter';
import {Localized,Text,useTranslation} from './localization';
import type {PartnerWorkspace} from '@/lib/partner-workspace.js';
import styles from './business-directory.module.css';

export function BusinessPartners({workspace,initialView,initialQuery=''}:{workspace:PartnerWorkspace;initialView?:'find'|'connections';initialQuery?:string}){
 const {t}=useTranslation(),titleId=React.useId(),trigger=React.useRef(null as HTMLButtonElement|null);
 const dialog=React.useRef(null as HTMLDialogElement|null);
 const scroller=React.useRef(null as HTMLDivElement|null),scrollPosition=React.useRef(0);
 const [open,setOpen]=React.useState(Boolean(initialView));
 const [visited,setVisited]=React.useState(Boolean(initialView));
 React.useEffect(()=>{
  if(!open||!dialog.current)return;
  const element=dialog.current;element.showModal();
  if(scroller.current)scroller.current.scrollTop=scrollPosition.current;
  return ()=>{if(element.open)element.close();trigger.current?.focus({preventScroll:true});};
 },[open]);
 function close(){
  scrollPosition.current=scroller.current?.scrollTop??0;
  setOpen(false);
  const url=new URL(window.location.href);
  if(url.searchParams.has('partners')){
   url.searchParams.delete('partners');url.searchParams.delete('partnerQuery');
   window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
  }
 }
 function closeForNavigation(event:React.MouseEvent<HTMLDivElement>){
  if(event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  const link=event.target instanceof Element?event.target.closest('a[href]'):null;
  if(link&&!link.getAttribute('target'))close();
 }
 return <><button ref={trigger} type="button" className="button secondary small" aria-haspopup="dialog" onClick={()=>{setVisited(true);setOpen(true);}}><UsersRound aria-hidden="true"/><Text message="Manage partners"/></button>
  {visited?<dialog ref={dialog} className={`${styles.dialog} ${styles.partnersDialog}`} aria-labelledby={titleId} onCancel={event=>{event.preventDefault();close();}}>
   <header className={styles.partnersHeader}>
    <Localized as="nav" copy={['aria-label']} className={styles.partnersPath} aria-label="Back">
     <button type="button" onClick={close}><ChevronLeft size={16} aria-hidden="true"/><Text message="Private Capacity Network"/></button>
    </Localized>
    <div className={styles.heading}><div><h2 id={titleId}><Text message="Manage partners"/></h2><p className="meta">{workspace.name}</p></div>
     <button type="button" className="icon-button" aria-label={t('Close')} onClick={close}><X aria-hidden="true"/></button>
    </div>
   </header>
   <div ref={scroller} className={styles.partnersContent} onClickCapture={closeForNavigation}><AccountNetwork activeView={open} workspace={workspace} canShareVehicles={false} canViewPrivateCapacity={workspace.permissions.capacity} initialView={initialView==='find'?'FIND':'CONNECTIONS'} initialQuery={initialQuery}/>
    {workspace.permissions.capacity&&workspace.permissions.team?<section className={styles.invite}><InviteTransporter/><p className="meta"><Text message="After signup, find the transporter here and send a connection request."/></p></section>:null}</div>
  </dialog>:null}</>;
}
