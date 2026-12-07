'use client';
import React from 'react';
import {browserRequest} from '@/lib/browser-request';
import styles from './tracking-sharing.module.css';
import {Share2,UserRound,X} from 'lucide-react';
import {CapacityEditDialog} from './capacity-edit-dialog';
import {Text,FeedbackText,useTranslation} from './localization';
import {ownerSharingSchema,type OwnerSharing,type OwnerSharingCommand} from '@/lib/tracking-sharing/domain';
type Business={id:string;name:string;handle:string};
export function TrackingSharing({shipmentId,businesses=[],endpoint,workspaceId}:{shipmentId:string;businesses?:Business[];endpoint?:string;workspaceId?:string}){
 const {t}=useTranslation(),[open,setOpen]=React.useState(false);
 return <><button type="button" className="button secondary" onClick={()=>setOpen(true)}><Share2 aria-hidden="true"/><Text message="Team access"/></button>{open?<SharingDialog key={`${shipmentId}:${endpoint||"personal"}`} shipmentId={shipmentId} businesses={businesses} endpoint={endpoint||`/api/tracking/${shipmentId}/sharing`} close={()=>setOpen(false)} translate={t}/>:null}</>;
}
function SharingDialog({shipmentId,businesses,endpoint,close,translate:t}:{shipmentId:string;businesses:Business[];endpoint:string;close:()=>void;translate:(message:string)=>string}){
 const [data,setData]:[OwnerSharing|null,(value:OwnerSharing|null)=>void]=React.useState(null),[error,setError]=React.useState(''),[notice,setNotice]=React.useState(''),[busy,setBusy]=React.useState(false),lock=React.useRef(false);
 const [checking,setChecking]=React.useState(false),[uncertain,setUncertain]=React.useState(false);
 const load=React.useCallback(async(signal?:AbortSignal)=>{
  setChecking(true);setNotice('');
  try{
   const {response,data:body}=await browserRequest<OwnerSharing&{error?:{message?:string}}>(endpoint,{cache:'no-store',signal});
   if(signal?.aborted)return;
   if(!response.ok){if([401,403,404,410].includes(response.status))setData(null);throw Error(body.error?.message||'Could not load sharing. Please try again.');}
   const saved=ownerSharingSchema.parse(body);
   if(saved.shipmentId!==shipmentId)throw Error('Could not load sharing. Please try again.');
   setData(saved);setError('');setUncertain(false);
  }catch(error){if(!signal?.aborted){setUncertain(true);setError(error instanceof Error?error.message:'Could not load sharing. Please try again.');}}
  finally{if(!signal?.aborted)setChecking(false);}
 },[endpoint,shipmentId]);
 React.useEffect(()=>{const controller=new AbortController();void load(controller.signal);return()=>controller.abort();},[load]);
 async function save(input:OwnerSharingCommand|{action:'ATTACH_BUSINESS';workspaceId:string;expectedRevision:number}){
  if(lock.current||checking||uncertain)return;lock.current=true;setBusy(true);setError('');setNotice('');
  try{const attaching=input.action==='ATTACH_BUSINESS';const {response,data:body}=await browserRequest<OwnerSharing&{error?:{message?:string}}>(attaching?`/api/business-workspaces/${input.workspaceId}/tracking/${shipmentId}/attach`:endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(attaching?{expectedRevision:input.expectedRevision}:input),},20000);
   if(!response.ok){if([401,403,404,410].includes(response.status))setData(null);throw Error(body.error?.message||'Could not load sharing. Please try again.');}const saved=ownerSharingSchema.parse(body);if(saved.shipmentId!==shipmentId)throw Error('Could not load sharing. Please try again.');setData(saved);setNotice('Sharing updated.');
  }catch(error){setUncertain(true);setError(error instanceof Error?error.message:'Could not load sharing. Please try again.');}finally{lock.current=false;setBusy(false);}
 }
 return <CapacityEditDialog title={t('Team access')} truck="" busy={busy} onClose={close}><div className="stack" style={{gap:24,padding:24}}><p className="meta"><Text message="Viewers can follow the route and shipment status. Vehicle location stays private."/></p>{error?<div><p className="alert error" role="alert"><FeedbackText message={error} fallback="Could not load sharing. Please try again."/></p><button type="button" className="button secondary" disabled={busy||checking} onClick={()=>void load()}><Text message="Refresh"/></button></div>:null}{notice?<p className="alert success" role="status"><Text message={notice}/></p>:null}{!data?(!error?<p role="status"><Text message="Loading sharing…"/></p>:null):<>
  <section className="stack"><h3><Text message="Current viewers"/></h3>{!data.viewers.length?<p className="meta"><Text message="No viewers added."/></p>:data.viewers.map(viewer=><div key={viewer.id} className={styles.viewerRow}><UserRound aria-hidden="true" style={{width:20,flexShrink:0}}/><div className={styles.identity}><strong>{viewer.name||viewer.email}</strong>{viewer.name?<div className="meta" style={{overflowWrap:'anywhere'}}>{viewer.email}</div>:null}</div><button type="button" className={`button secondary small ${styles.rowAction}`} disabled={busy||checking||uncertain} aria-label={`${t('Remove viewer')}: ${viewer.name||viewer.email}`} onClick={()=>void save({action:'REVOKE_VIEWER',recipientId:viewer.id,expectedRevision:data.revision})}><X aria-hidden="true"/><Text message="Remove"/></button></div>)}</section>
  <section className="stack" style={{borderTop:'1px solid #d7dfeb',paddingTop:20}}><h3><Text message="Coordinate with your team"/></h3>{data.business?<><strong>{data.business.name}</strong><p className="meta"><Text message="Permitted team members can see the route and status. Only staff you select can see vehicle location."/></p>{!data.business.active?<p className="alert warning"><Text message="Workspace access is inactive."/></p>:null}{data.staff.map(person=><div key={person.userId} className={styles.workspaceRow}><strong className={styles.identity}>{person.firstName}</strong><button type="button" className={`button secondary small ${styles.rowAction}`} aria-pressed={person.locationAllowed} disabled={busy||checking||uncertain} onClick={()=>void save({action:person.locationAllowed?'REMOVE_LOCATION':'ALLOW_LOCATION',userId:person.userId,expectedRevision:data.revision})}><Text message={person.locationAllowed?'Remove vehicle location':'Allow vehicle location'}/></button></div>)}<button type="button" className="text-button" disabled={busy||checking||uncertain} onClick={()=>void save({action:'DETACH_BUSINESS',expectedRevision:data.revision})}><Text message="Remove from workspace"/></button></>:data.canInvite&&businesses.length?<><p className="meta"><Text message="Permitted team members can see the route and status. Only staff you select can see vehicle location."/></p>{businesses.map(business=><div key={business.id} className={styles.workspaceRow}><div className={styles.identity}><strong>{business.name}</strong><div className="meta">@{business.handle}</div></div><button type="button" className={`button secondary small ${styles.rowAction}`} disabled={busy||checking||uncertain} onClick={()=>void save({action:'ATTACH_BUSINESS',workspaceId:business.id,expectedRevision:data.revision})}><Text message="Add to this workspace"/></button></div>)}</>:<p className="meta"><Text message="Create or join a shipper or broker team from Account."/></p>}</section>
 </>}</div></CapacityEditDialog>;
}
