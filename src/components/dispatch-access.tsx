'use client';
import React from 'react';
import {Check,Truck} from 'lucide-react';
import type {z} from 'zod';
import {dispatchAccessView} from '@/lib/tracking-sessions/contracts';
import type {BusinessWorkspaceDirectory} from '@/lib/business-workspaces/contracts';
import {browserRequest} from '@/lib/browser-request';
import {Text,useTranslation} from './localization';
import {LoadingIndicator} from './loading-state';
import {RecordTaskDialog} from './record-task-dialog';
import styles from './dispatch-access.module.css';

type Grant=z.infer<typeof dispatchAccessView>['members'][number];
const path='/api/tracking/dispatch-access';

export function DispatchAccess({directory}:{directory:BusinessWorkspaceDirectory}){
 const {workspace}=directory;
 if(!workspace.permissions.team||!directory.members.some(member=>member.active&&member.role==='STAFF'&&!member.erased))return null;
 return <RecordTaskDialog title="Dispatch access" icon={<Truck size={16} aria-hidden="true"/>}
   reference={workspace.name} keepMounted={false} returnLabel="Team">
   <StaffAccess key={workspace.id+'-'+workspace.actorId+'-'+workspace.version} directory={directory}/>
 </RecordTaskDialog>;
}

function StaffAccess({directory}:{directory:BusinessWorkspaceDirectory}){
 const {t}=useTranslation(),{workspace}=directory;
 const [grants,setGrants]:[Grant[]|null,(v:Grant[]|null)=>void]=React.useState(null);
 const [refresh,setRefresh]=React.useState(0);
 const [busy,setBusy]=React.useState(false);
 const [error,setError]=React.useState('');
 const writing=React.useRef(false);
 React.useEffect(()=>{
  const controller=new AbortController();
  const {signal}=controller;
  setGrants(null);setError('');
  void browserRequest<{ok:boolean;data:unknown}>(path+'?workspaceId='+workspace.id,{cache:'no-store',signal})
   .then(({response,data})=>{
    if(signal.aborted)return;
    if(!response.ok||!data.ok)throw Error();
    setGrants(dispatchAccessView.parse(data.data).members);
   }).catch(()=>{if(!signal.aborted)setError('Could not load dispatch access.');});
  return ()=>controller.abort();
 },[workspace.id,refresh]);
 async function toggle(grant:Grant){
  if(writing.current)return;
  writing.current=true;setBusy(true);
  try{
   const {response,data}=await browserRequest<{ok:boolean;data:unknown}>(path,{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({workspaceId:workspace.id,userId:grant.userId,revision:grant.revision,
     enabled:!grant.enabled,expectedEnabled:grant.enabled})
   });
   if(!response.ok||!data.ok)throw Error();
   const members=dispatchAccessView.parse(data.data).members;
   if(!members.some(row=>row.userId===grant.userId&&row.revision===grant.revision&&row.enabled!==grant.enabled))throw Error();
   setGrants(members);
  }catch{
   setGrants(null);setError('Could not update dispatch access.');
  }finally{writing.current=false;setBusy(false);}
 }
 const eligible=directory.members.filter(member=>member.role==='STAFF'&&member.active&&!member.erased&&member.capacity&&member.tracking);
 if(error)return <div className="stack"><p role="alert"><Text message={error}/></p>
   <button type="button" className="button secondary" onClick={()=>setRefresh(refresh+1)}><Text message="Refresh"/></button></div>;
 if(!grants)return <LoadingIndicator/>;
 return <section className={styles.staff} aria-busy={busy}>
  <p><Text message="Dispatchers can assign shipments without managing your team or customer links."/></p>
  {eligible.length===0?<p className="meta"><Text message="Enable Capacity and Tracking in Edit access first."/></p>:<>
   {eligible.map(member=>{
    const grant=grants.find(row=>row.userId===member.userId&&row.revision===member.revision);
    const label=member.firstName||member.email||t('Team member');
    return <div className={styles.row} key={member.userId}>
     <div><strong>{label}</strong>{member.email&&member.firstName&&<small>{member.email}</small>}</div>
     {grant?<button type="button" role="switch" aria-checked={grant.enabled} className={styles.toggle}
       disabled={busy||(!grant.enabled&&(!workspace.permissions.capacity||!workspace.permissions.tracking))}
       aria-label={t('Assign shipments')+' · '+label} onClick={()=>void toggle(grant)}>
       <span aria-hidden="true">{grant.enabled&&<Check size={13}/>}</span>
       <Text message="Assign shipments"/>
     </button>:<small role="status"><Text message="This business changed. Refresh before saving."/></small>}
    </div>;
   })}
   <p className="meta"><Text message="If you change team permissions, allow shipment assignment again."/></p>
  </>}
 </section>;
}
