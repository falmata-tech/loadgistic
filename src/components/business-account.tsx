'use client';
import {DispatchAccess} from './dispatch-access';
import {ExampleBadge} from '@/components/example-badge';
import React from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {Building2,Check,Headphones,Mail,MapPin,Pencil,Plus,Shield,UserRound,Users,X} from 'lucide-react';
import type {BusinessCommand,BusinessMember,BusinessPendingInvitation,BusinessWorkspaceDirectory} from '@/lib/business-workspaces/contracts';
import {ExampleVisibilitySetting} from './example-visibility-setting';
import {AccountDetailsForm} from './account-details-form';
import {BusinessDocuments} from './business-documents';
import {BusinessPublicProfile} from './business-public-profile';
import {RecordTaskDialog} from './record-task-dialog';
import {businessOfficeCity,BusinessOfficeCityInput,businessRequest} from './business-workspace-choice';
import {Text,FeedbackText,Localized,useTranslation} from './localization';
import styles from './business-workspace.module.css';

type WorkspaceDetails=Pick<BusinessWorkspaceDirectory['workspace'],'name'|'city'|'cityPlaceRef'>;
type Task={kind:'PERSONAL'}|{kind:'DETAILS';baseline:WorkspaceDetails}|{kind:'INVITE'}|{kind:'MEMBER';member:BusinessMember}|{kind:'ARCHIVE'}|{kind:'LEAVE'}|{kind:'TRANSFER';member:BusinessMember}|{kind:'REMOVE';member:BusinessMember}|null;
const roleLabel=(role:string)=>role==='OWNER'?'Owner':role==='ADMIN'?'Workspace admin':'Team member';
const unconfirmedChange='The saved change could not be confirmed. Refresh before trying again.';
const detailsChanged='Workspace details changed while you were editing. Review the latest details and reopen the form.';
function currentTeamTarget(directory:BusinessWorkspaceDirectory,task:Extract<Task,{member:BusinessMember}>){
 const {permissions,actorId}=directory.workspace;
 const current=directory.members.find(member=>member.userId===task.member.userId);
 return permissions.team&&current&&!current.erased&&current.userId!==actorId&&current.role!=='OWNER'
  &&current.revision===task.member.revision&&(permissions.owner||current.role==='STAFF')
  &&(task.kind!=='TRANSFER'||permissions.owner)&&(task.kind==='MEMBER'||current.active);
}
const sameDetails=(first:WorkspaceDetails,second:WorkspaceDetails)=>first.name===second.name&&first.city===second.city&&
 (first.cityPlaceRef??null)===(second.cityPlaceRef??null);
export function BusinessAccount({initial,name,email,firstName,lastName,phone,exampleAccount,hideExamples,accountId,initialPersonal=false}:{initial:BusinessWorkspaceDirectory;name:string;email:string;firstName?:string;lastName?:string;phone?:string|null;exampleAccount?:boolean;hideExamples?:boolean;accountId?:string;initialPersonal?:boolean}){
 const router=useRouter(),{t}=useTranslation();
 const [personalBusy,setPersonalBusy]=React.useState(false);
 const [directory,setDirectory]:[BusinessWorkspaceDirectory,React.Dispatch<React.SetStateAction<BusinessWorkspaceDirectory>>]=React.useState(initial);
 const [task,setTask]:[Task,(value:Task)=>void]=React.useState(initialPersonal?{kind:'PERSONAL'}:null);
 const [documentRevision,setDocumentRevision]:[number,(value:number|((previous:number)=>number))=>void]=React.useState(0);
 const [busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),[notice,setNotice]=React.useState('');
 const [loadError,setLoadError]=React.useState(false),[refreshing,setRefreshing]=React.useState(false);
 const [needsReadback,setNeedsReadback]=React.useState(false),[accessDenied,setAccessDenied]=React.useState(false);
 const workspace=directory.workspace,dialog=React.useRef(null as HTMLDialogElement|null);
 const readRevision=React.useRef(0),mutating=React.useRef(false);
 const workspaceActionsDisabled=busy||loadError||refreshing||needsReadback;
 function openTask(next:Task){readRevision.current++;setError('');setTask(next);}
 function closePersonal(){if(personalBusy)return;setTask(null);setDocumentRevision(value=>value+1);if(initialPersonal)router.replace('/app/business/account#business-documents');}
 React.useEffect(()=>{
  setDirectory(previous=>initial.workspace.version>=previous.workspace.version?initial:previous);
 },[initial]);
 React.useEffect(()=>{
  const element=dialog.current;if(!task||!element)return;
  const opener=document.activeElement instanceof HTMLElement?document.activeElement:null;
  if(!element.open)element.showModal();
  return()=>{if(element.open)element.close();if(opener?.isConnected)opener.focus({preventScroll:true});};
 },[task]);
 async function refresh(){
  const revision=++readRevision.current;
  try{
   const response=await fetch(`/api/business-workspaces/${workspace.id}`,{cache:'no-store',signal:AbortSignal.timeout(20000)});
   if(revision!==readRevision.current)return null;
   if(!response.ok){
    if([401,403,404,410].includes(response.status)){setAccessDenied(true);setTask(null);setNotice('');router.refresh();}
    throw Error();
   }
   const data:unknown=await response.json();
   const row=data&&typeof data==='object'&&!Array.isArray(data)?data as Record<string,unknown>:null;
   const scope=row?.workspace&&typeof row.workspace==='object'?row.workspace as Record<string,unknown>:null;
   if(!row||!scope||scope.id!==workspace.id||scope.actorId!==workspace.actorId||!Number.isSafeInteger(scope.version)||!Array.isArray(row.members)||!Array.isArray(row.invitations))throw Error();
   if(revision!==readRevision.current)return null;
   const saved=row as unknown as BusinessWorkspaceDirectory;
   setDirectory(previous=>saved.workspace.version>=previous.workspace.version?saved:previous);
   setLoadError(false);setAccessDenied(false);
   return saved;
  }catch{
   if(revision===readRevision.current)setLoadError(true);
   return null;
  }
 }
 async function retryRefresh(){
  if(mutating.current||refreshing)return;
  setRefreshing(true);
  try{
   const saved=await refresh();
   if(!saved)return;
   const {owner,team}=saved.workspace.permissions;
   if((task?.kind==='ARCHIVE'||task?.kind==='TRANSFER')&&!owner||
      (task?.kind==='DETAILS'||task?.kind==='INVITE'||task?.kind==='MEMBER'||task?.kind==='REMOVE')&&!team)setTask(null);
   if(task?.kind==='DETAILS'&&!sameDetails(task.baseline,saved.workspace)){
    setTask(null);setNotice(detailsChanged);
   }
   if(task&&'member' in task&&!currentTeamTarget(saved,task))setTask(null);
   setNeedsReadback(false);setError('');router.refresh();
  }finally{setRefreshing(false);}
 }
 function syncPublicProfileRevision(expectedVersion:number,savedVersion:number){
  if(workspace.version!==expectedVersion){void refresh();return;}
  setDirectory(current=>current.workspace.version===expectedVersion?{...current,workspace:{...current.workspace,version:savedVersion}}:current);
 }
 React.useEffect(()=>{
  if(task||busy||refreshing||loadError||needsReadback)return;
  const reload=()=>{if(!mutating.current&&document.visibilityState==='visible')void refresh();};
  window.addEventListener('focus',reload);document.addEventListener('visibilitychange',reload);
  return()=>{window.removeEventListener('focus',reload);document.removeEventListener('visibilitychange',reload);};
 },[workspace.id,workspace.actorId,task,busy,refreshing,loadError,needsReadback]);
 async function command(input:BusinessCommand|{action:'RESEND_INVITATION';invitationId:string}){
  if(mutating.current||workspaceActionsDisabled)return;
  mutating.current=true;readRevision.current++;setBusy(true);setError('');setNotice('');try{
   const result=await businessRequest(`/api/business-workspaces/${workspace.id}`,input);
   if(input.action==='RESEND_INVITATION'){
    if(result?.invitationId!==input.invitationId||!['FAILED','PENDING','SENT'].includes(String(result.delivery)))throw Error(unconfirmedChange);
   }else if(result?.workspaceId!==workspace.id||result.action!==input.action||!Number.isSafeInteger(result.version)||Number(result.version)<workspace.version){
    throw Error(unconfirmedChange);
   }
   if(input.action==='ARCHIVE'||input.action==='LEAVE'){router.push('/workspaces');router.refresh();return;}
   setTask(null);
   setNotice(result?.delivery==='FAILED'?'The invitation is saved, but its email could not be sent. You can resend it.':result?.delivery==='PENDING'?'The invitation is saved. Its email is being sent.':result?.delivery==='SENT'?'Invitation sent.':input.action==='INVITE'?'Invitation saved. They can sign in with this email to join.':'Changes saved.');
   if(await refresh())router.refresh();
  }catch(problem){
   const status=problem instanceof Error&&'status' in problem&&typeof problem.status==='number'?problem.status:0;
   const stale=problem instanceof Error&&'code' in problem&&problem.code==='BUSINESS_REVISION_CONFLICT';
   const uncertain=!status||status===408||status>=500;
   setError(uncertain?unconfirmedChange:(problem as Error).message);
   if(stale||uncertain||[401,403,404,410].includes(status))setNeedsReadback(true);
  }finally{mutating.current=false;setBusy(false);}
 }
 async function submit(event:React.FormEvent<HTMLFormElement>){event.preventDefault();if(!task)return;
  if('member' in task&&!currentTeamTarget(directory,task)){
   setTask(null);setError('');setNotice('This workspace changed. Refresh before saving.');return;
  }
  if(task.kind==='DETAILS'&&!sameDetails(task.baseline,workspace)){
   setTask(null);setError('');setNotice(detailsChanged);return;
  }
  const form=new FormData(event.currentTarget),expectedVersion=workspace.version;
  if(task.kind==='DETAILS'){
   try{await command({action:'UPDATE_DETAILS',expectedVersion,name:String(form.get('name')||''),...businessOfficeCity(form,workspace)});}
   catch(problem){setError((problem as Error).message);}
  }
  if(task.kind==='INVITE')await command({action:'INVITE',expectedVersion,email:String(form.get('email')||''),role:form.get('role')==='ADMIN'?'ADMIN':'STAFF',capacity:form.get('capacity')==='on',tracking:form.get('tracking')==='on'});
  if(task.kind==='MEMBER')await command({action:'UPDATE_MEMBER',expectedVersion,userId:task.member.userId,role:form.get('role')==='ADMIN'?'ADMIN':'STAFF',capacity:form.get('capacity')==='on',tracking:form.get('tracking')==='on',active:form.get('active')==='on'});
  if(task.kind==='ARCHIVE')await command({action:'ARCHIVE',expectedVersion});
  if(task.kind==='LEAVE')await command({action:'LEAVE',expectedVersion});
  if(task.kind==='REMOVE')await command({action:'REMOVE_MEMBER',expectedVersion,userId:task.member.userId});
  if(task.kind==='TRANSFER')await command({action:'TRANSFER_OWNERSHIP',expectedVersion,userId:task.member.userId});
 }
 const refreshAction=<button type="button" className="button secondary small" disabled={busy||refreshing} onClick={()=>void retryRefresh()}><Text message={refreshing?'Refreshing…':'Refresh'}/></button>;
 if(accessDenied)return <div className={`${styles.feedback} ${styles.refreshFeedback}`}><span role="alert"><Text message="You do not have access to this workspace."/></span>{refreshAction}</div>;
 return <div>
  {notice?<p role="status" className={styles.feedback}><Text message={notice}/></p>:null}
  {loadError&&!task?<div className={`${styles.feedback} ${styles.refreshFeedback}`}><span role="alert"><Text message="The workspace could not be loaded. Try again."/></span>{refreshAction}</div>:null}
  {(error||needsReadback)&&!task?<div role="alert" className={`${styles.feedback} ${styles.refreshFeedback}`}><FeedbackText message={error||unconfirmedChange} fallback="The change could not be saved. Please try again."/>{needsReadback&&!loadError?refreshAction:null}</div>:null}
  <div className={styles.accountProfile}>
   <div className={styles.accountIdentity}>
    <span className={styles.accountMark}><Building2 aria-hidden="true"/></span>
    <div>
     <span className={styles.accountKind}><Text message={workspace.kind==='BROKER'?'Logistics team':workspace.kind==='SHIPPER'?'Business workspace':'Receiver'}/></span>
     <h2>{workspace.name}</h2>
     <div className={styles.accountFacts}>
      <span>@{workspace.handle}</span>
      {workspace.city?<span><MapPin aria-hidden="true"/>{workspace.city}</span>:null}
      <span><Text message={roleLabel(workspace.membershipRole)}/></span>
     </div>
    </div>
   </div>
   <div className={styles.identityActions}>
    {workspace.permissions.team?<button type="button" className={styles.identityAction} disabled={workspaceActionsDisabled} onClick={()=>openTask({kind:'DETAILS',baseline:{name:workspace.name,city:workspace.city,cityPlaceRef:workspace.cityPlaceRef}})}><Pencil aria-hidden="true"/><Text message="Edit workspace details"/></button>:null}
  <RecordTaskDialog title="Team" reference={'@'+workspace.handle} icon={<Users aria-hidden="true"/>} triggerClassName={styles.identityAction}>
  <section className={styles.team} aria-busy={busy||refreshing}>
   {notice?<p role="status" className={styles.feedback}><Text message={notice}/></p>:null}
   {(loadError||error||needsReadback)&&!task?<div className={`${styles.feedback} ${styles.refreshFeedback}`}><span role="alert"><FeedbackText message={error||(needsReadback?unconfirmedChange:'The workspace could not be loaded. Try again.')} fallback="The change could not be saved. Please try again."/></span>{refreshAction}</div>:null}
   <div className={styles.sectionHeading}>{workspace.permissions.team?<button className="button small" disabled={workspaceActionsDisabled} onClick={()=>openTask({kind:'INVITE'})}><Plus aria-hidden="true"/><Text message="Invite teammate"/></button>:null}{workspace.permissions.team&&<DispatchAccess directory={directory}/>}</div>
   {directory.members.map(member=><div key={member.userId} className={styles.member}><UserRound aria-hidden="true"/><div className={styles.memberMain}><strong>{member.erased?<Text message="Former team member"/>:member.firstName}{member.userId===workspace.actorId?<> · <Text message="You"/></>:null}</strong>{member.email?<small>{member.email}</small>:null}<div className={styles.memberAccess}>{member.active&&member.capacity?<span><Text message="Capacity"/></span>:null}{member.active&&member.tracking?<span><Text message="Tracking"/></span>:null}{!member.active&&!member.erased?<span><Text message="Suspended"/></span>:null}</div></div><div className={styles.memberActions}><span className={styles.role}><Text message={roleLabel(member.role)}/></span>{!member.erased&&workspace.permissions.team&&(workspace.permissions.owner||member.role==='STAFF')&&member.role!=='OWNER'&&member.userId!==workspace.actorId?<button type="button" className="button secondary small" disabled={workspaceActionsDisabled} onClick={()=>openTask({kind:'MEMBER',member})}><Text message="Edit access"/></button>:null}</div></div>)}
   {workspace.permissions.team&&directory.invitations.length?<div className={styles.invite}><h3><Text message="Invitations"/></h3>{directory.invitations.map(invitation=><InvitationRow key={invitation.id} invitation={invitation} canManage={workspace.permissions.owner||invitation.role==='STAFF'} busy={workspaceActionsDisabled} resend={()=>void command({action:'RESEND_INVITATION',invitationId:invitation.id})} revoke={()=>void command({action:'REVOKE_INVITATION',expectedVersion:workspace.version,invitationId:invitation.id})}/>)}</div>:null}
  </section>
  </RecordTaskDialog>
  <RecordTaskDialog title="Account" triggerLabel="Your account" reference={name} icon={<UserRound aria-hidden="true"/>} triggerClassName={styles.identityAction}>
   <section className={styles.personalTask} aria-busy={personalBusy}>
    <div className={styles.sectionHeading}><button type="button" className="button secondary small" onClick={()=>setTask({kind:'PERSONAL'})}><Pencil aria-hidden="true"/><Text message="Edit your details"/></button></div><dl><div><dt><Text message="Name"/></dt><dd>{name}</dd></div><div><dt><Text message="Sign-in email"/></dt><dd>{email}</dd></div></dl>
    <ExampleVisibilitySetting initial={hideExamples===true}/>
    <div className={styles.accountLinks}><Link className="button secondary small" href="/app/support"><Headphones aria-hidden="true"/><Text message="Software support"/></Link></div>
    <div className={styles.accountLinks}><Link href="/privacy"><Text message="Privacy"/></Link><Link href="/delete-account"><Text message="Delete account and data"/></Link><form action="/api/auth/logout" method="post"><button type="submit" className="button secondary small"><Text message="Sign out"/></button></form></div>
   </section>
  </RecordTaskDialog>
   </div>
  </div>
  <div>
   <section className={styles.accountCard}>
    <h2 className="sr-only"><Text message="Workspace details"/></h2>
    <div id="business-documents"><BusinessDocuments key={workspace.id+workspace.membershipRole+':'+documentRevision} workspaceId={workspace.id} canManage={workspace.permissions.owner} verificationRequired={['BROKER','SHIPPER'].includes(workspace.kind)}/></div>
    {workspace.permissions.owner&&workspace.kind==='BROKER'?<BusinessPublicProfile workspaceId={workspace.id} workspaceVersion={workspace.version} name={workspace.name} handle={workspace.handle} city={workspace.city} onSaved={syncPublicProfileRevision}/>:null}
    {workspace.permissions.owner?<NetworkVisibility key={workspace.id} workspaceId={workspace.id}/>:null}
    <div className={styles.accountLinks}>{workspace.permissions.owner?<button type="button" className="button secondary small" disabled={workspaceActionsDisabled} onClick={()=>openTask({kind:'ARCHIVE'})}><Text message="Archive workspace"/></button>:<button type="button" className="button secondary small" disabled={workspaceActionsDisabled} onClick={()=>openTask({kind:'LEAVE'})}><Text message="Leave workspace"/></button>}</div>
   </section>
  </div>
  {task?.kind==='PERSONAL'?<dialog className={`task-surface ${styles.dialog}`} ref={dialog} aria-labelledby="business-account-dialog-title" onCancel={event=>{event.preventDefault();closePersonal();}}><div className={styles.sectionHeading}><div><h2 id="business-account-dialog-title"><Text message="Your account"/></h2>{exampleAccount?<p className="meta"><ExampleBadge/></p>:null}</div><button type="button" className="button secondary icon-button" aria-label={t('Close')} disabled={personalBusy} onClick={()=>{closePersonal();}}><X aria-hidden="true"/></button></div><AccountDetailsForm accountId={accountId||workspace.actorId} name={name} firstName={firstName} lastName={lastName} phone={phone||null} onBusyChange={setPersonalBusy}/></dialog>:task?<dialog className={`task-surface ${styles.dialog}`} ref={dialog} aria-labelledby="business-account-dialog-title" onCancel={event=>{event.preventDefault();if(!busy){setTask(null);setError('');}}}>
   <form key={task.kind} className={task.kind==='MEMBER'||task.kind==='INVITE'?styles.teamEditor:undefined} onSubmit={event=>void submit(event)}>
    <div className={styles.sectionHeading}><h2 id="business-account-dialog-title"><Text message={task.kind==='DETAILS'?'Edit workspace details':task.kind==='INVITE'?'Invite teammate':task.kind==='MEMBER'?'Team member access':task.kind==='REMOVE'?'Remove from team':task.kind==='TRANSFER'?'Transfer ownership':task.kind==='LEAVE'?'Leave workspace':'Archive workspace'}/></h2><button className="button secondary icon-button" aria-label={t('Close')} type="button" disabled={busy} onClick={()=>{setTask(null);setError('');}}><X aria-hidden="true"/></button></div>
    {task.kind==='DETAILS'?<><label><Text message="Business name"/><input name="name" defaultValue={workspace.name} minLength={2} maxLength={100} required/></label><BusinessOfficeCityInput id="business-office-city" workspace={workspace}/></>:null}
    {task.kind==='INVITE'?<label><Text message="Email address"/><input name="email" type="email" autoComplete="email" required maxLength={254}/></label>:null}
    {task.kind==='MEMBER'||task.kind==='REMOVE'||task.kind==='TRANSFER'?<div className={styles.memberMain}><strong>{task.member.firstName}</strong>{task.member.email?<small>{task.member.email}</small>:null}</div>:null}
    {task.kind==='INVITE'||task.kind==='MEMBER'?<><label><Text message="Role"/><select name="role" defaultValue={task.kind==='MEMBER'?task.member.role:'STAFF'}><option value="STAFF"><Text message="Team member"/></option>{workspace.permissions.owner?<option value="ADMIN"><Text message="Workspace admin"/></option>:null}</select></label><fieldset><legend><Text message="Workspace access"/></legend><label className={styles.checkbox}><input name="capacity" type="checkbox" defaultChecked={task.kind==='MEMBER'?task.member.capacity:true}/><Text message="View shared capacity"/></label><label className={styles.checkbox}><input name="tracking" type="checkbox" defaultChecked={task.kind==='MEMBER'?task.member.tracking:true}/><Text message="Tracking: status & route"/></label></fieldset></>:null}
    {task.kind==='MEMBER'?<>
     <label className={styles.checkbox}><input name="active" type="checkbox" defaultChecked={task.member.active}/><Text message="Account access enabled"/></label>
     {task.member.active?<div className={styles.memberActions}>
      <button type="button" className="button secondary small" disabled={workspaceActionsDisabled} onClick={()=>openTask({kind:'REMOVE',member:task.member})}><Text message="Remove from team"/></button>
      {workspace.permissions.owner?<button type="button" className="button secondary small" disabled={workspaceActionsDisabled} onClick={()=>openTask({kind:'TRANSFER',member:task.member})}><Text message="Transfer ownership"/></button>:null}
     </div>:null}
    </>:null}
    {task.kind==='REMOVE'?<p><Text message="This member will lose access to this workspace."/></p>:null}
    {task.kind==='ARCHIVE'?<p><Text message="This workspace will stop receiving shared capacity and shipments. Its team will lose workspace access. Existing history is retained."/></p>:null}
    {task.kind==='LEAVE'?<p><Text message="You will lose access to this workspace's shared capacity and shipments."/></p>:null}
    {task.kind==='TRANSFER'?<p><Text message="This teammate will become the workspace owner. You will remain a workspace admin."/></p>:null}
    {error?<p className="alert error" role="alert"><FeedbackText message={error} fallback="The change could not be saved. Please try again."/></p>:null}
    {loadError?<p className="alert error" role="alert"><Text message="The workspace could not be loaded. Try again."/></p>:null}
    <div className={styles.dialogActions}><button type="button" className="button secondary" disabled={busy} onClick={()=>{setTask(null);setError('');}}><Text message="Cancel"/></button>{needsReadback?refreshAction:null}<button className={task.kind==='REMOVE'?"button danger":"button"} disabled={workspaceActionsDisabled}><Check aria-hidden="true"/><Text message={busy?'Saving…':task.kind==='INVITE'?'Send invitation':task.kind==='ARCHIVE'?'Archive workspace':task.kind==='LEAVE'?'Leave workspace':task.kind==='TRANSFER'?'Transfer ownership':task.kind==='REMOVE'?'Remove from team':'Save changes'}/></button></div>
   </form>
  </dialog>:null}
 </div>;
}
function InvitationRow({invitation,canManage,busy,resend,revoke}:{invitation:BusinessPendingInvitation;canManage:boolean;busy:boolean;resend:()=>void;revoke:()=>void}){
 return <div className={styles.member}><Mail aria-hidden="true"/><div className={styles.memberMain}><strong>{invitation.email}</strong><small><Text message={roleLabel(invitation.role)}/> · <Text message={invitation.status==='EXPIRED'?'Expired':'Waiting to join'}/></small><small><Text message={invitation.emailSentAt?'Invitation emailed':'Email delivery not confirmed'}/></small></div><div className={styles.memberActions}>{canManage&&invitation.status==='PENDING'?<button type="button" className="button secondary small" disabled={busy} onClick={resend}><Text message="Resend invitation"/></button>:null}{canManage?<button type="button" className="button secondary small" disabled={busy} onClick={revoke}><Text message="Revoke invitation"/></button>:null}</div></div>;
}
function NetworkVisibility({workspaceId}:{workspaceId:string}){
 const [setting,setSetting]=React.useState(null as {visible:boolean;version:number}|null),[busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
 async function load(){
  const response=await fetch(`/api/business-workspaces/${workspaceId}/network-visibility`,{cache:'no-store',signal:AbortSignal.timeout(15000)});
  const value:unknown=await response.json();
  if(!response.ok||!value||typeof value!=='object'||Array.isArray(value)||typeof (value as {visible?:unknown}).visible!=='boolean'||!Number.isSafeInteger((value as {version?:unknown}).version))throw Error('Could not load this setting. Try again.');
  setSetting(value as {visible:boolean;version:number});setError('');
 }
 React.useEffect(()=>{void load().catch(()=>setError('Could not load this setting. Try again.'));},[workspaceId]);
 async function change(visible:boolean){if(!setting||busy)return;setBusy(true);setError('');
  try{const saved=await businessRequest(`/api/business-workspaces/${workspaceId}/network-visibility`,{visible,expectedVersion:setting.version});
   if(!saved||saved.visible!==visible||!Number.isSafeInteger(saved.version))throw Error('Could not confirm the change. Refresh and try again.');
   setSetting(saved as {visible:boolean;version:number});
  }catch(problem){setError(problem instanceof Error?problem.message:'Could not save this setting. Try again.');}
  finally{setBusy(false);}
 }
 return <Localized as="section" copy={['aria-label']} className={styles.networkPreference} aria-label="Network visibility">
  <label><input type="checkbox" checked={setting?.visible||false} disabled={busy||!setting} onChange={event=>void change(event.target.checked)}/><span><strong><Text message="Show the number of vehicles in your network"/></strong><small><Text message="Signed-in accounts see a vehicle count, never your connections or vehicle list."/></small></span></label>
  {error?<div role="alert"><FeedbackText message={error} fallback="Could not load this setting. Try again."/> <button className="button secondary small" type="button" onClick={()=>void load().catch(()=>{})}><Text message="Refresh"/></button></div>:null}
 </Localized>;
}
