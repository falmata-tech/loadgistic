'use client';
import {networkReturnIntent} from '@/lib/network-return-intent.js';
import {normalizeUsernameInput,pasteUsername} from '@/lib/username-input.js';
import React from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ArrowRight,Building2,Check,Plus,Truck,Users,X} from 'lucide-react';
import {Text,FeedbackText,Localized} from './localization';
import type {BusinessInvitation,BusinessWorkspaceSummary} from '@/lib/business-workspaces/contracts';
import {EthiopiaPlaceInput} from './ethiopia-place-input';
import {browserRequest} from '@/lib/browser-request';
import styles from './business-workspace.module.css';

export async function businessRequest(path:string,body:unknown):Promise<Record<string,unknown>|null>{
 const {response,data}=await browserRequest<unknown>(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)},20000);
 const row=data&&typeof data==='object'&&!Array.isArray(data)?data as Record<string,unknown>:null;
 const failure=row?.error&&typeof row.error==='object'?row.error as Record<string,unknown>:null;
 if(!response.ok)throw Object.assign(new Error(typeof failure?.message==='string'?failure.message:'The change could not be saved. Please try again.'),{code:failure?.code,status:response.status});
 if(data!==null&&!row)throw new Error('The saved change could not be confirmed. Refresh before trying again.');return row;
}
type CreateAttempt={name:string;handle:string;cityPlaceRef?:string|null};
export function BusinessWorkspaceChoice({actorId,workspaces,invitations,providerAvailable,providerLabel='Transporter',canCreateProvider,startBusiness=false,returnTo=""}:{actorId:string;returnTo?:string;workspaces:BusinessWorkspaceSummary[];invitations:BusinessInvitation[];providerAvailable:boolean;providerLabel?:string;canCreateProvider:boolean;startBusiness?:boolean}){
 const router=useRouter(),[creating,setCreating]=React.useState(startBusiness&&!workspaces.length&&!invitations.length),[busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
 const [unconfirmed,setUnconfirmed]=React.useState(null as CreateAttempt|null),[reviewed,setReviewed]=React.useState(false);
 const createLock=React.useRef(false);
 const createHeading=React.useRef(null as HTMLHeadingElement|null),createAction=React.useRef(null as HTMLButtonElement|null),returnFocus=React.useRef(false);
 const task=returnTo?networkReturnIntent(returnTo):'';
 // A guest demo has no live account target. Resume Discovery directly,
 // without chaining the old network and workspace redirects.
 const returning=task==='/?view=private&partners=find'?'/?view=directory':task;
 React.useEffect(()=>{
  if(creating)createHeading.current?.focus();
  else if(returnFocus.current){returnFocus.current=false;createAction.current?.focus();}
 },[creating]);
 async function select(id:string|null){
  if(busy)return;setBusy(true);setError('');
  try{
   const selected=await businessRequest('/api/business-workspaces',{action:'SELECT',workspaceId:id});
   if(id===null?selected?.selectedWorkspaceId!==null:selected?.id!==id)throw Error('The saved change could not be confirmed. Refresh before trying again.');
   router.push(id&&returning?returning:'/app/home');router.refresh();
  }catch(error){setError((error as Error).message);setBusy(false);}
 }
 async function accept(invitation:BusinessInvitation){
  if(busy)return;setBusy(true);setError('');
  try{
   const selected=await businessRequest(`/api/business-workspaces/invitations/${invitation.id}/accept`,{});
   if(selected?.id!==invitation.workspaceId)throw Error('The saved change could not be confirmed. Refresh before trying again.');
   router.push(returning||'/app/home');router.refresh();
  }catch(error){setError((error as Error).message);setBusy(false);}
 }
 async function create(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(busy||createLock.current||unconfirmed)return;
  const form=new FormData(event.currentTarget);
  let attempt:CreateAttempt|null=null;
  createLock.current=true;
  setBusy(true);setError('');
  try{
   attempt={name:String(form.get('name')||'').trim(),handle:String(form.get('handle')||'').trim().replace(/^@/,'').toLowerCase(),...businessOfficeCity(form)};
   const created=await businessRequest('/api/business-workspaces',{action:'CREATE',kind:'LOGISTICS_PROVIDER',...attempt});
   if(typeof created?.id!=='string'||!(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i).test(created.id)||created.actorId!==actorId||created.membershipRole!=='OWNER'||created.handle!==attempt.handle||created.kind!=='BROKER')throw Error('The saved change could not be confirmed. Refresh before trying again.');
   router.replace(returning||`/?view=private&workspace=${encodeURIComponent(created.id)}`);
  }catch(problem){
   const status=problem instanceof Error&&'status' in problem&&typeof problem.status==='number'?problem.status:0;
   if(attempt&&(!status||status===408||status>=500||status===409)){setUnconfirmed(attempt);setReviewed(false);setError('The saved change could not be confirmed. Refresh before trying again.');await recoverCreate(attempt);}
   else setError((problem as Error).message);
   setBusy(false);
  }finally{createLock.current=false;}
 }
 async function recoverCreate(attempt:CreateAttempt){
  try{
   const {response,data}=await browserRequest<{actorId?:unknown;selectedWorkspaceId?:unknown;workspaces?:unknown;invitations?:unknown}>('/api/business-workspaces',{cache:'no-store'},20000);
   if(!response.ok||data.actorId!==actorId||!Array.isArray(data.workspaces)||!Array.isArray(data.invitations))throw Error();
   const entries=data.workspaces as BusinessWorkspaceSummary[];
   if(entries.some(item=>!item||item.actorId!==actorId||item.actorRole!=='CUSTOMER'||typeof item.id!=='string'||!(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i).test(item.id))||new Set(entries.map(item=>item.id)).size!==entries.length||data.selectedWorkspaceId!==null&&!entries.some(item=>item.id===data.selectedWorkspaceId))throw Error();
   const saved=entries.find(item=>item.handle===attempt.handle&&item.name===attempt.name&&item.kind==='BROKER'&&item.membershipRole==='OWNER'&&item.permissions?.owner===true);
   if(saved){
    setUnconfirmed(null);setError('');
    if(data.selectedWorkspaceId===saved.id)router.replace(returning||`/?view=private&workspace=${encodeURIComponent(saved.id)}`);
    else{setCreating(false);router.replace('/workspaces');router.refresh();}
    return true;
   }else setReviewed(true);
  }catch{setReviewed(false);}
  return false;
 }
 async function checkCreate(){if(busy||!unconfirmed)return;setBusy(true);try{await recoverCreate(unconfirmed);}finally{setBusy(false);}}
 const errorNotice=error?<p className="alert error" role="alert"><FeedbackText message={error} fallback="The change could not be saved. Please try again."/></p>:null;
 if(creating)return <div className={styles.choice}><form onSubmit={event=>void create(event)} className={styles.createForm}>
    <div className={styles.sectionHeading}><h2 ref={createHeading} tabIndex={-1}><Text message="Create a logistics workspace"/></h2><button className="button secondary small" type="button" disabled={busy} onClick={()=>{returnFocus.current=true;setError('');setCreating(false);}}><X aria-hidden="true"/><span className={styles.cancelLabel}><Text message="Cancel"/></span></button></div>
    {errorNotice}
    {unconfirmed?<div className={styles.accountLinks}><button className="button secondary" type="button" disabled={busy} onClick={()=>void checkCreate()}><Text message="Refresh"/></button>{reviewed?<button className="button secondary" type="button" disabled={busy} onClick={()=>{setUnconfirmed(null);setReviewed(false);setError('');}}><Text message="Resume draft"/></button>:null}</div>:null}
    <fieldset disabled={busy||Boolean(unconfirmed)} style={{display:'contents'}}>
    <label><Text message="Business name"/><input name="name" required minLength={2} maxLength={100} autoComplete="organization"/></label>
    <div><label htmlFor="business-create-handle"><Text message="Business username"/></label><input id="business-create-handle" name="handle" required onInput={event=>normalizeUsernameInput(event.currentTarget)} onPaste={pasteUsername} pattern={'[a-z0-9][a-z0-9_\\-]{2,59}'} minLength={3} maxLength={60} autoCapitalize="none" autoCorrect="off" aria-describedby="business-handle-help"/><small id="business-handle-help"><Text message="Use 3–60 English letters, numbers, underscores or hyphens. Start with a letter or number."/></small></div>
    <BusinessOfficeCityInput id="business-create-city"/>
    </fieldset>
    <p className="meta"><Text message="To connect with transporters, verify the owner’s national ID, business licence and business address."/></p>
    <button className="button" disabled={busy||Boolean(unconfirmed)}><Plus aria-hidden="true"/><Text message={busy?'Creating…':'Create workspace'}/></button>
  </form></div>;
 return <div className={styles.choice}>
  {errorNotice}
  {invitations.length?<section><h2><Text message="You have been invited"/></h2><div className={styles.workspaceList}>{invitations.map(invitation=><article key={invitation.id}><Users aria-hidden="true"/><div><strong>{invitation.businessName}</strong><small>@{invitation.handle} · <Text message={invitation.role==='ADMIN'?'Workspace admin':'Team member'}/></small></div><button className="button small" disabled={busy} onClick={()=>void accept(invitation)}><Check aria-hidden="true"/><Text message="Join"/><span className="sr-only"> {invitation.businessName}</span></button></article>)}</div></section>:null}
  {providerAvailable||workspaces.length?<Localized as="section" copy={['aria-label']} aria-label="Your workspaces"><div className={styles.workspaceList}>
   {providerAvailable?<article><Truck aria-hidden="true"/><div><strong><Text message={providerLabel}/></strong><small><Text message="Your vehicles, drivers and capacity"/></small></div><button className="button secondary small" disabled={busy} onClick={()=>void select(null)}><Text message="Open"/><ArrowRight aria-hidden="true"/></button></article>:null}
   {workspaces.map(workspace=><article key={workspace.id}><Building2 aria-hidden="true"/><div><strong>{workspace.name}</strong><small>@{workspace.handle} · <Text message={workspace.membershipRole==='OWNER'?'Owner':workspace.membershipRole==='ADMIN'?'Workspace admin':'Team member'}/></small></div><button className="button secondary small" disabled={busy} onClick={()=>void select(workspace.id)}><Text message="Open"/><span className="sr-only"> {workspace.name}</span><ArrowRight aria-hidden="true"/></button></article>)}
  </div></Localized>:null}
  <section><h2><Text message={providerAvailable||workspaces.length?'Add a workspace':'How will you use Loadgistic?'}/></h2><div className={styles.choiceCards}>
    {!providerAvailable&&canCreateProvider?<form action="/api/workspaces/provider/start" method="post"><button type="submit" className={styles.choiceCard} disabled={busy}><Truck aria-hidden="true"/><h3><Text message="Transporter"/></h3><p><Text message="Manage your vehicles and share their capacity with customers."/></p><span><Text message="Set up your vehicles"/><ArrowRight aria-hidden="true"/></span></button></form>:null}
    <button ref={createAction} type="button" onClick={()=>{setError('');setCreating(true);}} className={styles.choiceCard} disabled={busy}><Building2 aria-hidden="true"/><h3><Text message="Logistics team"/></h3><p><Text message="Find transporters and coordinate shipments for your clients."/></p><span><Text message="Set up this workspace"/><ArrowRight aria-hidden="true"/></span></button>
  </div></section>
 </div>;
}

export function BusinessOfficeCityInput({id,workspace}:{id:string;workspace?:Pick<BusinessWorkspaceSummary,'city'|'cityPlaceRef'>}){
 return <div>
  <label htmlFor={id}><Text message="Office city"/></label>
  <EthiopiaPlaceInput id={id} name="cityQuery" scope="city" placeRefName="cityPlaceRef" defaultValue={workspace?.city||''} defaultPlaceRef={workspace?.cityPlaceRef||''} maxLength={150} aria-describedby={id+'-help'}/>
  <small id={id+'-help'}><Text message="Optional"/></small>
 </div>;
}

export function businessOfficeCity(form:FormData,workspace?:Pick<BusinessWorkspaceSummary,'city'|'cityPlaceRef'>):{cityPlaceRef?:string|null}{
 const typed=String(form.get('cityQuery')||'').trim();
 const selected=String(form.get('cityPlaceRef')||'').trim();
 if(selected)return {cityPlaceRef:selected};
 if(typed&&(workspace?.cityPlaceRef||typed!==workspace?.city))throw Error('Choose a city or town');
 return typed?{}:{cityPlaceRef:null};
}
