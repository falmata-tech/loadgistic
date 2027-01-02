'use client';

import React from 'react';
import {ArrowLeft,Check,ChevronRight,Layers,Plus,Trash2} from 'lucide-react';
import {browserRequest} from '@/lib/browser-request';
import {dispatchGroupData,dispatchOperation,guidanceOptions,dispatchGuidanceLabels,type DispatchOperation,type DispatchGroupData,type DispatchGroupCommand} from '@/lib/business-workspaces/dispatch-groups';
import {Text,useTranslation} from './localization';
import styles from './dispatch-groups.module.css';

type Props={workspaceId:string;value:string;onChange:(id:string)=>void};
type Setter<T>=(next:T)=>void;

// The filter is a private shortlist. The existing capacity and assignment
// reads still decide whether an individual vehicle is available.
export function DispatchGroups({workspaceId,value,onChange}:Props){
 const {t}=useTranslation();
 const [data,setData]:[DispatchGroupData|null,Setter<DispatchGroupData|null>]=React.useState(null);
 const [error,setError]=React.useState('');
 const [saving,setSaving]=React.useState(false);
 const [editor,setEditor]=React.useState('');
 const [draft,setDraft]:[string|null,Setter<string|null>]=React.useState(null);
 const [guidance,setGuidance]:[DispatchOperation|null,Setter<DispatchOperation|null>]=React.useState(null);
 const [members,setMembers]:[string[],Setter<string[]>]=React.useState([]);
 const [confirm,setConfirm]=React.useState(false);
 const [q,setQ]=React.useState('');
 const [page,setPage]=React.useState(1);
 const [read,setRead]=React.useState(0);
 const [loading,setLoading]=React.useState(true);
 const lock=React.useRef(false);
 const current=React.useRef(null as AbortController|null);
 const base='/api/business-workspaces/'+workspaceId+'/dispatch-groups';
 const active=data?.groups.find(row=>row.id===value);
 const group=data?.groups.find(row=>row.id===editor);
 const creating=editor==='new';
 const selected=creating?members:group?.vehicleIds??[];
 const title=React.useRef(null as HTMLInputElement|null);
 const root=React.useRef(null as HTMLDivElement|null);

 function accept(body:{ok?:boolean;data?:unknown}){
  const next=dispatchGroupData.parse(body.data);
  if(!body.ok||next.workspaceId!==workspaceId)throw Error('SCOPE_CHANGED');
  setData(next);
  return next;
 }
 React.useEffect(()=>{
  const controller=new AbortController();
  current.current=controller;
  setLoading(true);setError('');
  const timer=setTimeout(async()=>{
   try{
    const query=new URLSearchParams({page:String(page)});
    if(q.trim())query.set('q',q.trim());
    const readPage=()=>browserRequest<{ok:boolean;data:unknown}>(base+'?'+query,{cache:'no-store',signal:controller.signal});
    const reply=await readPage().catch(error=>{
     // Safe for this bounded GET only. Never replay a group mutation.
     if(controller.signal.aborted||!(error instanceof Error)||error.message!=='REQUEST_TIMEOUT')throw error;
     return readPage();
    });
    if(controller.signal.aborted)return;
    if(!reply.response.ok)throw Error('UNAVAILABLE');
    accept(reply.data);
   }catch{
    if(!controller.signal.aborted){setData(null);setError('Could not load dispatch groups.');}
   }finally{if(!controller.signal.aborted)setLoading(false);}
  },q?300:0);
  return ()=>{clearTimeout(timer);controller.abort();};
 },[base,page,q,read]);
 React.useEffect(()=>()=>{
  current.current?.abort();
 },[]);
 function edit(id:string){
  setEditor(id);setMembers([]);setDraft(null);setGuidance(null);
  setConfirm(false);setQ('');setPage(1);setError('');
  requestAnimationFrame(()=>{
   root.current?.scrollIntoView({block:'nearest'});
   if(id==='new')title.current?.focus();
  });
 }
 async function save(command:DispatchGroupCommand){
  if(lock.current||loading||!data?.canManage)return;
  lock.current=true;setSaving(true);setError('');
  const controller=new AbortController();
  current.current=controller;
  try{
   const reply=await browserRequest<{ok:boolean;data:unknown}>(base,{method:'POST',signal:controller.signal,
    headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});
   if(controller.signal.aborted)return;
   if(!reply.response.ok){
    if([401,403,404].includes(reply.response.status))setData(null);
    return setError(reply.response.status===409?'Group changed. Refresh and try again.':'Could not save this group.');
   }
   const next=accept(reply.data);
   if(command.action==='CREATE'){
    const created=next.groups.find(row=>!data.groups.some(old=>old.id===row.id)&&row.name===command.name.trim());
    if(created)onChange(created.id);
    edit('');
   }else if(command.action==='DELETE'){
    onChange('');edit('');
   }else if(command.action==='RENAME')edit('');
   else if(q||page!==1)setRead((n:number)=>n+1);
  }catch{if(!controller.signal.aborted)setError('Group changed. Refresh and try again.');}
  finally{lock.current=false;if(!controller.signal.aborted)setSaving(false);}
 }
 const shown=data?.vehicles.filter(row=>!q.trim()||[row.label,row.transporterName,row.vehicleNumber]
  .some(s=>s.toLowerCase().includes(q.trim().toLowerCase())))??[];
 const disabled=saving||loading;
 const reload=()=>{edit('');setRead((n:number)=>n+1);};
 const draftName=draft??group?.name??'';
 const name=draftName.trim();
 const savedGuidance=group?.operation??'GENERAL';
 const operation=guidance??savedGuidance;
 // An ordinary rename must never overwrite the team's guidance.
 const settings=operation===savedGuidance?{}:{operation};
 const changed=!!name&&(creating||name!==group?.name||operation!==savedGuidance);
 function nameAction(){
  if(!changed||disabled||!data?.canManage)return;
  if(creating)void save({action:'CREATE',name,vehicleIds:members,...settings});
  else if(group)void save({action:'RENAME',groupId:group.id,revision:group.revision,name,...settings});
 }
 if(!loading&&!error&&data&&!data.canManage&&!data.groups.length&&!value)return null;
 return <div className={styles.groups} ref={root} aria-busy={disabled} data-group-editor={editor?'true':undefined}
  onKeyDown={event=>{
   if(event.key==='Enter'&&event.target instanceof HTMLInputElement){
    event.preventDefault();if(event.target===title.current)nameAction();
   }
  }}>
  {error&&<div className={styles.line} role="alert"><Text message={error}/>
   <button type="button" className="button secondary small" onClick={reload}><Text message="Refresh"/></button></div>}
  {!data&&loading&&<p role="status"><Text message="Loading dispatch groups…"/></p>}
  {!editor&&data&&<>
   <div className={styles.line}>
    <strong><Layers size={16} aria-hidden="true"/><Text message="Dispatch groups"/></strong>
    {data.canManage&&data.groups.length<20&&<button type="button" className={styles.link} onClick={()=>edit('new')}>
     <Plus size={16}/><Text message="New group"/>
    </button>}
   </div>
   <div className={styles.line}>
    <select aria-label={t('Dispatch groups')} value={value} onChange={e=>onChange(e.target.value)}>
     <option value="">{t('All vehicles')}</option>
     {value&&!active&&<option value={value} disabled>{t('This group is unavailable.')}</option>}
     {data.groups.map(row=><option key={row.id} value={row.id}>{row.name} ({row.vehicleIds.length})</option>)}
    </select>
    {active&&data.canManage&&<button className={styles.link} type="button" onClick={()=>edit(active.id)}>
     <Text message="Edit group"/><ChevronRight size={16}/>
    </button>}
   </div>
   {active&&!active.vehicleIds.length&&<p role="status"><Text message="No vehicles in this group."/></p>}
  </>}
  {editor&&<div className={styles.editor}>
   <div className={styles.line}>
    <button className={styles.link} type="button" disabled={saving} onClick={()=>edit('')}><ArrowLeft size={16}/><Text message="Dispatch groups"/></button>
    {group&&data?.canManage&&!confirm&&<button type="button" className={styles.link} disabled={disabled} onClick={()=>setConfirm(true)}>
     <Trash2 size={16}/><Text message="Delete group"/></button>}
   </div>
   {data&&(!data.canManage||!creating&&!group)?<p role="status"><Text message="This group is unavailable."/></p>:
    data&&confirm&&group?<div className={styles.editor}>
     <strong>{group.name}</strong><p><Text message="Delete this group? Shipments and vehicle access stay the same."/></p>
     <div className={styles.line}>
      <button type="button" className="button secondary small" disabled={saving} onClick={()=>setConfirm(false)}><Text message="Cancel"/></button>
      <button type="button" className="button small" disabled={disabled} onClick={()=>void save({action:'DELETE',groupId:group.id,revision:group.revision})}><Text message="Delete group"/></button>
     </div>
    </div>:data&&<>
     <div className={styles.settings}>
      <label><Text message="Group name"/><input type="text" disabled={saving} value={draftName} ref={title}
       maxLength={60} onChange={e=>setDraft(e.target.value)} autoComplete="off"/></label>
      <label><Text message="Dispatch guidance"/>
       <select disabled={disabled} value={operation} onChange={event=>{
        const choice=dispatchOperation.safeParse(event.target.value);
        if(choice.success)setGuidance(choice.data===savedGuidance?null:choice.data);
       }}>
        {guidanceOptions(savedGuidance).map(key=><option key={key} value={key}>{t(dispatchGuidanceLabels[key])}</option>)}
       </select>
      </label>
     </div>
     <div className={styles.line}>
      <strong><Text message="Vehicles"/> · {selected.length}/50</strong>
     </div>
     {group&&<small><Text message="Vehicle changes save immediately."/></small>}
     {(q||page>1||data.hasMore||data.vehicles.length>=6)&&<input type="search" aria-label={t('Search vehicles')} placeholder={t('Search vehicles')} maxLength={60}
      value={q} disabled={saving} onChange={e=>{setPage(1);setQ(e.target.value);}}/>}
     <div className={styles.vehicles}>
      {shown.map(row=>{
       const checked=selected.includes(row.id);
       return <button key={row.id} type="button" aria-pressed={checked} disabled={disabled||!checked&&selected.length>=50}
        onClick={()=>{
         if(creating)setMembers(checked?members.filter(id=>id!==row.id):[...members,row.id]);
         else if(group)void save({action:checked?'REMOVE':'ADD',vehicleId:row.id,groupId:group.id,revision:group.revision});
        }}>
         <span>{checked?<Check size={18}/>:<Plus size={18}/>}</span>
         <span><strong>{row.vehicleNumber} · {row.label}</strong><small>{row.transporterName}</small></span>
       </button>;
      })}
      {!shown.length&&!loading&&<p><Text message="No matching vehicles"/></p>}
     </div>
     {(page>1||data.hasMore)&&<div className={styles.line}>
      <button type="button" className={styles.link} disabled={disabled||page<=1} onClick={()=>setPage(page-1)}><Text message="Previous"/></button>
      <span>{page}</span>
      <button type="button" className={styles.link} disabled={disabled||!data.hasMore} onClick={()=>setPage(page+1)}><Text message="Next"/></button>
     </div>}
     <div className={styles.save}>
      <button type="button" className="button small" disabled={disabled||!name}
       onClick={()=>creating||changed?nameAction():edit('')}><Text message={creating?'Create group':changed?'Save changes':'Done'}/></button>
     </div>
    </>}
  </div>}
 </div>;
}
