'use client';
import {vehicleSharingHref} from '@/lib/fleet-navigation.js';
import React from 'react';
import {ShieldCheck,Truck} from 'lucide-react';
import {Text,useTranslation} from './localization';
import type {AccountConnection} from '@/lib/account-directory';
import {WorkspaceTaskDialog} from './workspace-task-dialog';
import styles from './capacity-business-share.module.css';

export type AccountVehicleGrant={id:string;connection_id:string;recipient_kind:string;recipient_id:string;recipient_name:string;revision:number;effective:boolean;revoked_at:string|null;exclusive?:boolean;connection_accepted?:boolean};
function responseError(value:unknown,fallback:string){
 if(value&&typeof value==='object'&&'error' in value){const error=(value as {error?:{message?:unknown}}).error;if(typeof error?.message==='string')return error.message;}
 return fallback;
}
export function CapacityAccountShare({vehicleId,vehicleLabel,connections,grants,recipientId}:{vehicleId:string;vehicleLabel:string;recipientId?:string;connections:AccountConnection[];grants:AccountVehicleGrant[]}){
 const {t}=useTranslation(),[choice,setSelected]=React.useState(''),[exclusive,setExclusive]=React.useState(false),[busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
 const connectedBusinesses=connections.filter(item=>item.status==='ACCEPTED'&&item.account.kind==='BUSINESS'&&item.account.id);
 const available=connectedBusinesses.filter(item=>!grants.some(grant=>grant.connection_id===item.id&&grant.effective));
 const recipient=available.find(item=>item.id===recipientId);
 const selected=recipientId?recipient?.id:choice;
 async function save(){
  if(busy||!selected||!available.some(item=>item.id===selected))return;setBusy(true);setError('');
  try{const response=await fetch('/api/account-vehicle-shares',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'GRANT',connectionId:selected,vehicleId,exclusive})});
   const value=await response.json();if(!response.ok)throw Error(responseError(value,t('Could not save changes.')));
   location.assign(networkVehicleHref(vehicleId,t('Vehicle shared.')));
  }catch(problem){setError(problem instanceof Error?problem.message:t('Could not save changes.'));setBusy(false);}
 }
 return <div className={styles.form} aria-busy={busy}>
  <p className={styles.note}><ShieldCheck aria-hidden="true"/><Text message="Only connected businesses can see these vehicle updates."/></p>
  <div className={styles.sharingVehicle}><Truck aria-hidden="true" size={18}/><strong>{vehicleLabel}</strong></div>
  {recipientId&&!recipient?<p role="status"><Text message="This selection is no longer available in this workspace."/></p>:available.length?<>{recipient?
    <strong className={styles.confirmRecipient}>{recipient.account.name}{recipient.account.handle?' · @'+recipient.account.handle:''}</strong>:
    <label><Text message="Share with connection"/><select value={selected} onChange={event=>{setSelected(event.target.value);setExclusive(false);}} disabled={busy}><option value="">{t('Choose a connection')}</option>{available.map(item=><option value={item.id} key={item.id}>{item.account.name}{item.account.handle?` · @${item.account.handle}`:''}</option>)}</select></label>}
   <label className={styles.exclusiveChoice}><input type="checkbox" checked={exclusive} onChange={event=>setExclusive(event.target.checked)} disabled={!selected||busy}/><span><strong><Text message="Share only with this workspace"/></strong><small><Text message="They’ll see an exclusive badge. Turn this off before sharing with another workspace."/></small></span></label>
   <button className="button small" type="button" disabled={!selected||busy} onClick={()=>{void save();}}><Text message={busy?'Saving…':'Share vehicle'}/></button></>:<p className="meta"><Text message={connectedBusinesses.length?'All current connections already have this vehicle.':'Connect with a business in Manage partners before sharing this vehicle.'}/></p>}
  {error?<p role="alert" className="alert error">{t(error)}</p>:null}
 </div>;
}
function networkVehicleHref(vehicleId:string,success:string){
 return vehicleSharingHref(vehicleId,new URLSearchParams(window.location.search).get('returnTo')||'',success);
}

export function EditAccountShareExclusivity({vehicleId,grant,sharingPaused=false}:{vehicleId:string;grant:AccountVehicleGrant;sharingPaused?:boolean}){
 const {t}=useTranslation(),[busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
 const exclusive=grant.exclusive!==true;
 const title=exclusive?'Limit sharing to this workspace?':'Allow sharing with other workspaces?';
 const explanation=exclusive?'They’ll see an exclusive badge. Turn this off before sharing with another workspace.':grant.effective?'This workspace keeps access. You can choose who else to share the vehicle with.':'You can choose who else to share the vehicle with.';
 async function save(){
  if(busy)return;
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/account-vehicle-shares',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'GRANT',connectionId:grant.connection_id,vehicleId,revision:grant.revision,exclusive})});
   const value=await response.json();
   if(!response.ok)throw Error(responseError(value,t('Could not save changes.')));
   location.assign(networkVehicleHref(vehicleId,t('Sharing updated.')));
  }catch(problem){setError(problem instanceof Error?problem.message:t('Could not save changes.'));setBusy(false);}
 }
 return <WorkspaceTaskDialog title={title} triggerLabel={exclusive?'Make exclusive':'Allow other shares'} triggerClassName="button secondary small">
  <strong>{grant.recipient_name}</strong>
  <p><Text message={sharingPaused?'Sharing is paused until this vehicle is live and its required documents are verified.':explanation}/></p>
  <button type="button" className="button" aria-busy={busy} disabled={busy} onClick={()=>{void save();}}><Text message={busy?'Saving…':exclusive?'Make exclusive':'Allow other shares'}/></button>
  {error?<p role="alert" className="alert error">{t(error)}</p>:null}
 </WorkspaceTaskDialog>;
}

export function RemoveAccountCapacityShare({grant,vehicleId}:{grant:AccountVehicleGrant;vehicleId:string}){
 const {t}=useTranslation(),[busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
 async function remove(){if(busy)return;setBusy(true);setError('');
  try{const response=await fetch('/api/account-vehicle-shares',{method:'PATCH',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'REVOKE',grantId:grant.id,revision:grant.revision})});
   const value=await response.json();if(!response.ok)throw Error(responseError(value,t('Could not save changes.')));
   location.assign(networkVehicleHref(vehicleId,t('Capacity access removed.')));
  }catch(problem){setError(problem instanceof Error?problem.message:t('Could not save changes.'));setBusy(false);}
 }
 return <WorkspaceTaskDialog title="Remove capacity access?" triggerLabel="Remove" triggerClassName="button secondary small"><p><Text message="This account will no longer see this vehicle on its private map."/></p><button type="button" className="button danger" aria-busy={busy} disabled={busy} onClick={()=>{void remove();}}><Text message="Remove access"/></button>{error?<p role="alert" className="alert error">{t(error)}</p>:null}</WorkspaceTaskDialog>;
}
