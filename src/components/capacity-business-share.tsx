'use client';
import {vehicleSharingHref} from '@/lib/fleet-navigation.js';
import React from 'react';
import {Text,useTranslation} from './localization';
import {WorkspaceTaskDialog} from './workspace-task-dialog';

export function RemoveBusinessCapacityShare({grantId,revision,vehicleId}:{grantId:string;revision:number;vehicleId:string}){
 const {t}=useTranslation();const [busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
 async function remove(){if(busy)return;setBusy(true);setError('');try{const response=await fetch('/api/business-capacity-shares',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'REVOKE',grantId,revision}),signal:AbortSignal.timeout(20000)});const data=await response.json();if(!response.ok)throw Error(data.error?.message||t('Could not save changes.'));location.assign(vehicleSharingHref(vehicleId,new URLSearchParams(window.location.search).get('returnTo')||'',t('Capacity access removed.')));}catch(error){setError((error as Error).message);setBusy(false);}}
 return <WorkspaceTaskDialog title="Remove capacity access?" triggerLabel="Remove" triggerClassName="button secondary small"><p><Text message="Their permitted team members will no longer see this vehicle."/></p><button type="button" className="button danger small" disabled={busy} aria-busy={busy} onClick={()=>void remove()}><Text message="Remove access"/></button>{error?<p role="alert" className="alert error">{t(error)}</p>:null}</WorkspaceTaskDialog>;
}
