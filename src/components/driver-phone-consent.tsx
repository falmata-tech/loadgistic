'use client';

import React from 'react';
import {browserRequest} from '@/lib/browser-request';
import {Text} from './localization';
import styles from './vehicle-agreements.module.css';

type Permission = {available:boolean; enabled:boolean; revision:string|null};

export function DriverPhoneConsent({vehicleId,disabled,onBusy}:{
 vehicleId:string;disabled:boolean;onBusy:(value:boolean)=>void
}){
 const [saved,setSaved]=React.useState(null as Permission|null);
 const [failed,setFailed]=React.useState(false);
 const [refresh,setRefresh]=React.useState(0);
 const lock=React.useRef(false);
 const url='/api/tracking/phone-consent?vehicleId='+encodeURIComponent(vehicleId);

 React.useEffect(()=>{
  const controller=new AbortController();
  setSaved(null);
  void browserRequest<Permission>(url,{cache:'no-store',signal:controller.signal})
   .then(({response,data})=>{
    if(controller.signal.aborted)return;
    if(!response.ok || typeof data?.enabled!=='boolean' || typeof data.available!=='boolean')throw Error();
    setSaved(data);
   })
   .catch(()=>{if(!controller.signal.aborted)setFailed(true);});
  return ()=>controller.abort();
 },[url,refresh]);

 async function change(current:Permission){
  if(lock.current||disabled||!current.revision||(!current.available&&!current.enabled))return;
  lock.current=true;onBusy(true);
  try{
   const {response,data}=await browserRequest<Permission>(url,{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({enabled:!current.enabled,revision:current.revision}),
   });
   if(!response.ok||data?.enabled!==!current.enabled)throw Error();
   setSaved(data);
  }catch{
   // A lost response can mean the change succeeded. Reload before retrying.
   setFailed(true);
  }finally{lock.current=false;onBusy(false);}
 }

 if(failed)return <div role="alert" className={styles.hours}>
  <Text message="Work-hour checks unavailable"/>
  <button type="button" className="button secondary small" disabled={disabled}
   onClick={()=>{setSaved(null);setFailed(false);setRefresh((value:number)=>value+1);}}><Text message="Refresh"/></button>
 </div>;
 if(!saved||(!saved.enabled&&!saved.available))return null;
 return <section className={styles.hours}>
  <button type="button" role="switch" aria-checked={saved.enabled} className={styles.check}
    disabled={disabled||!saved.revision} onClick={()=>void change(saved)}>
   <Text message="Allow work-hour checks"/><span aria-hidden="true"/>
  </button>
  <small><Text message="Partners can check for missed reports during agreed hours. This shares no extra locations."/></small>
 </section>;
}
