import {StaffDispatchAccess} from '../components/staff-dispatch-access';
import {PracticeLink} from '../components/practice-entry';
import {useEffect,useRef,useState} from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import {Switch} from '../components/branded-switch';
import {Redirect,router,useLocalSearchParams} from 'expo-router';
import {useAccount} from '../session/provider';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import { Page, Title, Copy, Field, Button, ErrorText, palette, LoadingSkeleton } from '../components/ui';
import {Choices} from '../components/choices';
import {emptyPlace,PlacePicker,type Place} from '../components/place-picker';
import {WorkspaceAction,WorkspaceFact,WorkspaceTaskHeader} from '../components/workspace-task';
import {parseBusinessDirectory,type BusinessWorkspaceDirectory,type BusinessMember} from '../api/business-workspaces';
import {ExampleVisibilitySetting} from '../components/example-visibility-setting';
import AccountDetails from './account-details';
import AccountSecurity from './account-security';
import {BusinessDocuments} from '../components/business-documents';
import {BusinessPublicProfile} from '../components/business-public-profile';
import {ApiError} from '../api/response';
import {businessAccountGroups,type BusinessAccountActionId} from '../navigation/business-account-groups';
import {AppIcon} from '../components/app-icon';
import {customerAppLinkDestination,customerAppLinkTask} from '../navigation/customer-app-link';
export default function BusinessAccount(){
 const account=useAccount(),workspace=account.session?.user.selectedBusinessWorkspace,params=useLocalSearchParams<{workspace?:string;view?:string}>();
 if(account.busy)return <Page><LoadingSkeleton layout="detail"/></Page>;
 if(!account.session)return <Redirect href="/account"/>;
 const hasTask=params.workspace!==undefined||params.view!==undefined;
 if(hasTask){
  const present=Object.fromEntries(Object.entries(params).filter(([,value])=>value!==undefined));
  if(Object.values(present).some(value=>typeof value!=='string'))return <Redirect href="/link-unavailable"/>;
  const task=customerAppLinkTask('/business-account?'+new URLSearchParams(present as Record<string,string>));
  if(!task)return <Redirect href="/link-unavailable"/>;
  const destination=customerAppLinkDestination(account.session,task);
  if(destination!==task)return <Redirect href={destination||'/workspaces'}/>;
 }
 if(account.session.user.role!=='CUSTOMER'||!workspace)return <Redirect href="/workspaces"/>;
 return <Account key={`${account.session.user.id}:${workspace.id}:${workspace.membershipRevision}:${params.view||''}`} workspaceId={workspace.id} initialTask={params.view==='documents'?'DOCUMENTS':''}/>;
}
type WorkspaceReadback=(action?:unknown,saved?:boolean)=>Promise<boolean>;
const scopeLost=(error:unknown)=>error instanceof ApiError&&[401,403,404,410].includes(error.status);
function Account({workspaceId,initialTask=''}:{workspaceId:string;initialTask?:''|'DOCUMENTS'}){
 const account=useAccount(),actorId=account.session!.user.id,{t}=useLanguage(),query=useAccountQuery<BusinessWorkspaceDirectory>(`/api/business-workspaces/${workspaceId}`);
 const refreshTeam=query.refresh;
 const [taskLocked,setTaskLocked]=useState(false),taskLock=useRef(false);
 const onTaskLock=(value:boolean)=>{taskLock.current=value;setTaskLocked(value);};
 const [task,setTask]=useState<string>(initialTask),[member,setMember]=useState<BusinessMember|null>(null),[error,setError]=useState('');
 useEffect(()=>{
  if(task!=='TEAM')return;
  const refresh=()=>{void refreshTeam();};refresh();
  const subscription=AppState.addEventListener('change',state=>{if(state==='active')refresh();});
  const timer=setInterval(refresh,30000);
  return()=>{subscription.remove();clearInterval(timer);};
 },[task,refreshTeam]);
 let data:BusinessWorkspaceDirectory|null=null;let invalid='';try{if(query.data)data=parseBusinessDirectory(query.data,actorId,workspaceId);}catch{invalid=t('Could not load this workspace. Please try again.');}
 const labels:Record<string,string>={TEAM:'Team',DETAILS:'Workspace details',DOCUMENTS:'Documents',PERSONAL:'Account details',SECURITY:'Email and account security',INVITE:'Invite teammate',EDIT:'Team member',TRANSFER:'Transfer ownership',LEAVE:'Leave workspace',PUBLIC_PROFILE:'Directory profile'};
 const identity=data?.workspace||account.session?.user.selectedBusinessWorkspace;
 const actionGroups=businessAccountGroups(data?.workspace.permissions??null);
 function openAccountAction(action:BusinessAccountActionId){
  setError('');
  if(action==='TEAM')setTask('TEAM');
  else if(action==='DETAILS')setTask('DETAILS');
  else if(action==='DOCUMENTS')setTask('DOCUMENTS');
  else if(action==='LEAVE')setTask('LEAVE');
  else if(action==='PERSONAL')setTask('PERSONAL');
  else if(action==='SECURITY')setTask('SECURITY');
  else if(action==='SUPPORT')router.push('/support');
  else if(action==='SWITCH')router.push('/workspaces');
 }
 async function changed(action?:unknown,saved=false){
  const exits=action==='ARCHIVE'||action==='LEAVE';
  const previous=account.session,next=await account.reload();
  if(!next||next===previous)return false;
  const left=exits&&next.user.selectedBusinessWorkspace?.id!==workspaceId;
  if(exits&&saved&&!left)return false;
  if(!left&&!await query.reloadConfirmed())return false;
  // A conflict can change the member's role, access or eligibility. Discard
  // stale team edits instead of resubmitting them with the refreshed version.
  if(action&&!saved&&!left&&task!=='EDIT'&&task!=='TRANSFER')return true;
  setTask(current=>['TEAM','INVITE','EDIT','TRANSFER'].includes(current)?'TEAM':'');setMember(null);
  return true;
 }
 function syncPublicProfileRevision(expectedVersion:number,savedVersion:number){
  if(data&&data.workspace.version===expectedVersion){query.replaceConfirmed({...data,workspace:{...data.workspace,version:savedVersion}});return;}
  void query.reloadConfirmed();
 }
 const fromTeam=['INVITE','EDIT','TRANSFER'].includes(task);
 const publicProfileTask=task==='PUBLIC_PROFILE';
 const showPublicProfile=publicProfileTask&&data?.workspace.permissions.owner&&data.workspace.kind==='BROKER';
 const workspaceFeedback=<>
  <ErrorText message={query.error||invalid}/>
  {query.loading&&!query.data&&<LoadingSkeleton/>}
  {!!(query.error||invalid)&&<Button secondary message="Try again" busy={query.loading||query.refreshing} onPress={()=>{void query.reload();}}/>}
 </>;
 return <Page>{task?showPublicProfile?null:<WorkspaceTaskHeader title={t(labels[task]||'Account')} backMessage={publicProfileTask?'Workspace details':fromTeam?'Team':'Back to account'} hardwareBack disabled={taskLocked} onBack={()=>{if(taskLock.current)return;if(initialTask==='DOCUMENTS'&&task==='DOCUMENTS')router.setParams({view:undefined});setTask(publicProfileTask?'DETAILS':fromTeam?'TEAM':'');setMember(null);setError('');}}/>:<><Title message="Account"/>{identity?<View style={styles.profile}>
    <View style={styles.profileIcon}><AppIcon name="profile" size={22} color={palette.blue}/></View>
    <View style={styles.profileIdentity}>
     <Text style={styles.profileKind}>{t(identity.kind==='BROKER'?'Logistics team':identity.kind==='SHIPPER'?'Business workspace':'Receiver')}</Text>
     <Text accessibilityRole="header" style={styles.profileName}>{identity.name}</Text>
     <Text style={styles.note}>@{identity.handle}{identity.city?' · '+identity.city:''}</Text>
    </View>
   </View>:null}</>}
  <ErrorText message={error}/>
  {!!task&&task!=='PERSONAL'&&task!=='SECURITY'&&workspaceFeedback}
  {!task&&<>
   {actionGroups.map(group=><View key={group.id} testID={`business-account-group-${group.id}`} style={styles.actionGroup}>
    <View style={styles.actionGroupHeading}><AppIcon name={group.icon} color={palette.blue}/><Text accessibilityRole="header" style={styles.actionGroupTitle}>{t(group.title)}</Text></View>
    {group.id==='business'&&workspaceFeedback}
    {group.actions.map(action=><WorkspaceAction key={action.id} message={action.message} icon={action.icon} onPress={()=>openAccountAction(action.id)}/>)}
    {group.signOut&&<Button secondary message="Sign out" onPress={()=>{void account.signOut().then(()=>router.replace('/account')).catch(error=>setError(error instanceof Error?error.message:t('Could not confirm sign out. Please try again.')));}}/>}
   </View>)}
  </>}
  {task==='PERSONAL'&&<><AccountDetails embedded/><ExampleVisibilitySetting/><PracticeLink/></>}
  {task==='SECURITY'&&<AccountSecurity embedded/>}
  {data&&task==='DETAILS'&&<BusinessDetails data={data} onChanged={changed} onLock={onTaskLock} onPublicProfile={()=>setTask('PUBLIC_PROFILE')}/>}
  {showPublicProfile&&data&&<BusinessPublicProfile workspaceId={workspaceId} name={data.workspace.name} handle={data.workspace.handle} city={data.workspace.city} onBack={()=>setTask('DETAILS')} onSaved={syncPublicProfileRevision}/>}
  {publicProfileTask&&data&&!showPublicProfile&&<ErrorText message="You do not have access to this workspace."/>}
  {data&&task==='DOCUMENTS'&&data.workspace.permissions.owner&&<BusinessDocuments workspaceId={workspaceId} canManage verificationRequired={['BROKER','SHIPPER'].includes(data.workspace.kind)}/>}
  {data?.workspace.permissions.team&&task==='TEAM'&&<Team data={data} onLock={onTaskLock} onInvite={()=>setTask('INVITE')} onEdit={value=>{setMember(value);setTask('EDIT');}} onTransfer={()=>setTask('TRANSFER')} onChanged={changed}/>}
  {data?.workspace.permissions.team&&task==='INVITE'&&<MemberForm data={data} onLock={onTaskLock} onChanged={changed} onCancel={()=>setTask('TEAM')}/>}
  {data?.workspace.permissions.team&&task==='EDIT'&&member&&<MemberForm data={data} member={member} onLock={onTaskLock} onChanged={changed} onCancel={()=>setTask('TEAM')}/>}
  {data?.workspace.permissions.owner&&task==='TRANSFER'&&<Transfer data={data} onChanged={changed} onLock={onTaskLock}/>}
  {data&&!data.workspace.permissions.owner&&task==='LEAVE'&&<LeaveBusiness data={data} onChanged={changed} onLock={onTaskLock}/>}
 </Page>;
}
function useCommand(data:BusinessWorkspaceDirectory,onChanged:WorkspaceReadback,onLock?:(value:boolean)=>void){
 const account=useAccount(),{t}=useLanguage(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false),[conflict,setConflict]=useState(false),lock=useRef(false),checkpoint=useRef(false);
 async function command(input:Record<string,unknown>){
  if(lock.current)return;lock.current=true;onLock?.(true);setBusy(true);setError('');
  try{
   if(!saved&&!conflict){
    const result=await account.request(`/api/business-workspaces/${data.workspace.id}`,{...input,expectedVersion:data.workspace.version}) as {action?:unknown;workspaceId?:string;version?:number;delivery?:string};
    if(!result||result.action!==input.action||result.workspaceId!==data.workspace.id||result.version!==data.workspace.version+1)throw TypeError();
    setSaved(true);checkpoint.current=true;
    if(result.delivery==='FAILED'){setError(t('Invitation saved, but email delivery failed. Use Resend invitation.'));return;}
   }
   const confirmed=await onChanged(input.action,saved||!conflict);
   if(confirmed)checkpoint.current=false;
   if(!confirmed)setError(t(conflict&&!saved?'Could not confirm the change. Refresh and try again.':'Your change was saved. Reload to see the latest details.'));
   else if(conflict&&!saved){setConflict(false);setError(t('Could not confirm the change. Refresh and try again.'));}
  }catch(error){
   const uncertain=!(error instanceof ApiError)||[0,408,409].includes(error.status)||error.status>=500;
   if(uncertain||scopeLost(error)){setConflict(true);checkpoint.current=true;}
   setError(uncertain?t('Could not confirm the change. Refresh and try again.'):error.message);
  }
  finally{lock.current=false;onLock?.(checkpoint.current);setBusy(false);}
 }
 return {busy,error,saved:saved||conflict,command};
}
function canReceiveOwnership(member:BusinessMember,actorId:string){
 return member.active&&!member.erased&&member.role!=='OWNER'&&member.userId!==actorId;
}
function memberIdentity(member:BusinessMember){
 return [member.firstName,member.email].filter(Boolean).join(' · ');
}
function Team({data,onInvite,onEdit,onTransfer,onChanged,onLock}:{onLock?:(value:boolean)=>void;data:BusinessWorkspaceDirectory;onInvite:()=>void;onEdit:(member:BusinessMember)=>void;onTransfer:()=>void;onChanged:WorkspaceReadback}){
 const account=useAccount(),{t}=useLanguage(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[needsRead,setNeedsRead]=useState(false),lock=useRef(false);
 async function refreshTeam(){
  if(lock.current)return;lock.current=true;onLock?.(true);setBusy(true);let pending=needsRead;
  try{if(await onChanged()){pending=false;setNeedsRead(false);setError('');}}
  finally{lock.current=false;onLock?.(pending);setBusy(false);}
 }
 async function manageInvitation(id:string,action:'RESEND_INVITATION'|'REVOKE_INVITATION'){
  if(lock.current||needsRead)return;lock.current=true;onLock?.(true);setBusy(true);setError('');let pending=false;
  try{
   const result=await account.request(`/api/business-workspaces/${data.workspace.id}`,{action,invitationId:id,...(action==='REVOKE_INVITATION'?{expectedVersion:data.workspace.version}:{})}) as {invitationId?:string;action?:string;workspaceId?:string;version?:number;delivery?:string};
   if(action==='REVOKE_INVITATION'?(result?.action!==action||result.workspaceId!==data.workspace.id||result.version!==data.workspace.version+1):result?.invitationId!==id)throw TypeError();
   if(result.delivery==='FAILED')throw Error(t('Invitation saved, but email delivery failed. Use Resend invitation.'));
   if(!await onChanged()){pending=true;setNeedsRead(true);setError(t('Your change was saved. Reload to see the latest details.'));}
  }catch(error){
   const uncertain=error instanceof TypeError||error instanceof ApiError&&([0,408,409].includes(error.status)||error.status>=500);
   if(uncertain||scopeLost(error)){pending=true;setNeedsRead(true);}
   setError(uncertain?t('Could not confirm the change. Refresh and try again.'):error instanceof Error?error.message:t('Could not save changes.'));
  }finally{lock.current=false;onLock?.(pending);setBusy(false);}
 }
 const locked=busy||needsRead;
 return <><View style={styles.teamHeading}><Button message="Invite teammate" disabled={locked} onPress={onInvite}/></View><ErrorText message={error}/>{needsRead&&<Button secondary message="Refresh" busy={busy} onPress={()=>{void refreshTeam();}}/>}
  {data.members.map(member=>{const editable=!member.erased&&member.userId!==account.session!.user.id&&member.role!=='OWNER'&&(data.workspace.permissions.owner||member.role==='STAFF');return <View key={member.userId} style={[styles.member,{flexWrap:'wrap'}]}><View style={{flexGrow:1,flexShrink:1,flexBasis:220,gap:4,minWidth:0}}><Text style={styles.name}>{member.erased?t('Former team member'):member.firstName}</Text>{!!member.email&&<Text style={styles.note}>{member.email}</Text>}<Text style={styles.note}>{t(member.role==='OWNER'?'Owner':member.role==='ADMIN'?'Workspace admin':'Team member')} · {t(member.active?'Active':'Suspended')}</Text>{member.active&&<Text style={styles.note}>{[member.capacity?t('Capacity'):null,member.tracking?t('Tracking'):null].filter(Boolean).join(' · ')||t('No map or shipment access')}</Text>}</View>{editable&&<Button secondary message="Edit access" disabled={locked} onPress={()=>onEdit(member)}/>}</View>;})}
  {data.invitations.length>0&&<Text style={styles.subheading}>{t('Invitations')}</Text>}
  {data.invitations.map(invitation=><View key={invitation.id} style={styles.member}><View style={{flex:1,gap:7,minWidth:0}}><Text style={styles.name}>{invitation.email}</Text><Text style={styles.note}>{t(invitation.role==='ADMIN'?'Workspace admin':'Team member')} · {t(invitation.status==='EXPIRED'?'Expired':'Pending')}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{invitation.status!=='EXPIRED'&&(data.workspace.permissions.owner||invitation.role==='STAFF')&&<><Button secondary message="Resend invitation" disabled={locked} onPress={()=>{void manageInvitation(invitation.id,'RESEND_INVITATION');}}/><Button secondary message="Revoke invitation" disabled={locked} onPress={()=>{void manageInvitation(invitation.id,'REVOKE_INVITATION');}}/></>}</View></View></View>)}
  {data.workspace.permissions.owner&&!locked&&data.members.some(member=>canReceiveOwnership(member,account.session!.user.id))&&<WorkspaceAction message="Transfer ownership" icon="shield" onPress={onTransfer}/>}
 </>;
}
function MemberForm({data,member,onChanged,onCancel,onLock}:{onLock?:(value:boolean)=>void;data:BusinessWorkspaceDirectory;member?:BusinessMember;onChanged:WorkspaceReadback;onCancel:()=>void}){
 const {t}=useLanguage(),[email,setEmail]=useState(''),[role,setRole]=useState(member?.role==='ADMIN'?'ADMIN':'STAFF'),[capacity,setCapacity]=useState(member?.capacity??true),[tracking,setTracking]=useState(member?.tracking??true),[active,setActive]=useState(member?.active??true),[remove,setRemove]=useState(false),operation=useCommand(data,onChanged,onLock);
 const [changingGrant,setChangingGrant]=useState(false);
 const changed=!!member&&(member.capacity!==capacity||member.tracking!==tracking||member.role!==role||member.active!==active);
 const blocked=operation.busy||operation.saved||changingGrant;
 async function save(){if(changingGrant)return;await operation.command(member?{action:remove?'REMOVE_MEMBER':'UPDATE_MEMBER',userId:member.userId,...(remove?{}:{role,capacity,tracking,active})}:{action:'INVITE',email,role,capacity,tracking});}
 // A background refresh may arrive after opening the form. Do not apply a
 // stale edit using a newer workspace version.
 if(member&&!operation.saved&&!operation.busy&&!data.members.some(current=>
  current.userId===member.userId&&current.revision===member.revision&&!current.erased&&
  current.role!=='OWNER'&&(data.workspace.permissions.owner||current.role==='STAFF')
 )){
  return <><ErrorText message={t('This workspace changed. Refresh before saving.')}/><Button secondary message="Cancel" onPress={onCancel}/></>;
 }
 return <>{member?<View style={{gap:4}}><Text style={styles.name}>{member.firstName}</Text>{!!member.email&&<Text style={styles.note}>{member.email}</Text>}</View>:<Field message="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254} editable={!blocked}/>}
  {!remove&&<>{data.workspace.permissions.owner&&<Choices value={role} options={[{id:'STAFF',label:t('Team member')},{id:'ADMIN',label:t('Workspace admin')}]} onChange={setRole} disabled={blocked}/>}
   <View><Toggle message="View shared capacity" value={capacity} onChange={setCapacity} disabled={blocked}/><Toggle message="Tracking: status & route" value={tracking} onChange={setTracking} disabled={blocked}/>
   {member&&<Toggle message="Active" value={active} onChange={setActive} disabled={blocked}/>}</View></>}
  {remove&&<Copy message="This member will lose access to this workspace."/>}<ErrorText message={operation.error}/>
  {member?.active&&member.role==='STAFF'&&member.capacity&&member.tracking&&!remove&&!operation.saved?
   <StaffDispatchAccess workspace={data.workspace} member={member} disabled={operation.busy||changed} onLock={value=>{setChangingGrant(value);onLock?.(value);}}/>:null}
  {(!member||changed||remove||operation.saved)&&<Button
   message={operation.saved?'Refresh':remove?'Remove from team':member?'Save changes':'Send invitation'}
   busy={operation.busy} disabled={changingGrant||!operation.saved&&!member&&!email.trim()} onPress={()=>{void save();}}/>}
  {member?.active&&!remove&&!operation.saved&&<Button secondary message="Remove from team" disabled={blocked} onPress={()=>setRemove(true)}/>}
  <Button secondary message="Cancel" disabled={blocked} onPress={onCancel}/>
 </>;
}
function BusinessDetails({data,onChanged,onLock,onPublicProfile}:{onLock?:(value:boolean)=>void;data:BusinessWorkspaceDirectory;onChanged:WorkspaceReadback;onPublicProfile:()=>void}){
 const savedCity={placeRef:data.workspace.cityPlaceRef||'',label:data.workspace.city||''};
 const [edit,setEdit]=useState<{name:string;city:Place}|'REVIEW'|null>(null);
 const [archiveRequested,setArchiving]=useState(false),operation=useCommand(data,onChanged,onLock);
 const baseline=edit==='REVIEW'?null:edit;
 const stale=baseline!==null&&(baseline.name!==data.workspace.name||baseline.city.placeRef!==savedCity.placeRef||baseline.city.label!==savedCity.label);
 if(stale)setEdit('REVIEW');
 else if(baseline&&!data.workspace.permissions.team)setEdit(null);
 const editing=baseline!==null&&!stale&&data.workspace.permissions.team,archiving=archiveRequested&&data.workspace.permissions.owner;
 const locked=operation.busy||operation.saved;
 return <>
  {!editing&&!archiving?<><WorkspaceFact message="Business name" value={data.workspace.name}/><WorkspaceFact message="Business username" value={`@${data.workspace.handle}`}/><WorkspaceFact message="Office city" value={savedCity.label}/>{edit==='REVIEW'&&<ErrorText message="Workspace details changed while you were editing. Review the latest details and reopen the form."/>}{data.workspace.permissions.team&&<Button secondary message="Edit workspace details" onPress={()=>setEdit({name:data.workspace.name,city:savedCity})}/>}</>:archiving?<><Copy message="Archiving removes team access, shared Capacity and Tracking. Existing history is kept."/><ErrorText message={operation.error}/><Button message={operation.saved?'Refresh':'Archive workspace'} busy={operation.busy} onPress={()=>{void operation.command({action:'ARCHIVE'});}}/><Button secondary message="Cancel" disabled={locked} onPress={()=>setArchiving(false)}/></>:<BusinessDetailsEditor data={data} savedCity={savedCity} onChanged={onChanged} onLock={onLock} onCancel={()=>setEdit(null)}/>}
  {!editing&&!archiving&&data.workspace.permissions.owner&&<NetworkVisibility workspaceId={data.workspace.id}/>}
  {!editing&&!archiving&&data.workspace.permissions.owner&&data.workspace.kind==='BROKER'&&<WorkspaceAction message="Manage profile" icon="profile" onPress={onPublicProfile}/>}
  {!editing&&!archiving&&<BusinessDocuments workspaceId={data.workspace.id} canManage={data.workspace.permissions.owner} verificationRequired={['BROKER','SHIPPER'].includes(data.workspace.kind)} summary/>}
  {data.workspace.permissions.owner&&!editing&&!archiving&&<Button secondary message="Archive workspace" onPress={()=>setArchiving(true)}/>}
 </>;
}
function BusinessDetailsEditor({data,savedCity,onChanged,onCancel,onLock}:{onLock?:(value:boolean)=>void;data:BusinessWorkspaceDirectory;savedCity:Place;onChanged:WorkspaceReadback;onCancel:()=>void}){
 const [name,setName]=useState(data.workspace.name),[city,setCity]=useState(savedCity),operation=useCommand(data,onChanged,onLock);
 const locked=operation.busy||operation.saved;
 function saveDetails(){
  const changed=city.placeRef!==savedCity.placeRef||city.label!==savedCity.label;
  void operation.command({action:'UPDATE_DETAILS',name,...(changed?{cityPlaceRef:city.placeRef||null}:{})});
 }
 return <>
   <Field message="Business name" value={name} onChangeText={setName} maxLength={100} editable={!locked}/>
   <PlacePicker label="Office city" scope="city" value={city} onChange={setCity} disabled={locked}/>
   {Boolean(city.label)&&<Button secondary compact message="Clear" disabled={locked} onPress={()=>setCity(emptyPlace())}/>}
   <ErrorText message={operation.error}/><Button message={operation.saved?'Refresh':'Save changes'} busy={operation.busy} onPress={saveDetails}/><Button secondary message="Cancel" disabled={locked} onPress={onCancel}/>
 </>;
}
function NetworkVisibility({workspaceId}:{workspaceId:string}){
 const account=useAccount(),{t}=useLanguage(),query=useAccountQuery<{visible:boolean;version:number}>(`/api/business-workspaces/${workspaceId}/network-visibility`);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),lock=useRef(false);
 const value=query.data&&typeof query.data.visible==='boolean'&&Number.isSafeInteger(query.data.version)?query.data:null;
 async function change(visible:boolean){if(!value||lock.current)return;lock.current=true;setBusy(true);setError('');
  try{const saved=await account.request(`/api/business-workspaces/${workspaceId}/network-visibility`,{visible,expectedVersion:value.version}) as {visible?:boolean;version?:number};
   if(saved.visible!==visible||!Number.isSafeInteger(saved.version))throw Error(t('Could not confirm the change. Refresh and try again.'));
   await query.reloadConfirmed();
  }catch(problem){setError(problem instanceof Error?problem.message:t('Could not save this setting. Try again.'));}
  finally{lock.current=false;setBusy(false);}
 }
 return <View style={styles.networkVisibility}><View style={styles.row}><Text style={[styles.name,{flex:1}]}>{t('Show the number of vehicles in your network')}</Text><Switch accessibilityLabel={t('Show the number of vehicles in your network')} value={value?.visible||false} disabled={!value||busy} onValueChange={next=>{void change(next);}}/></View><Copy message="Signed-in accounts see a vehicle count, never your connections or vehicle list."/><ErrorText message={error||query.error}/>{!!(query.error||error)&&<Button secondary message="Refresh" onPress={()=>{void query.reload();}}/>}</View>;
}
function Transfer({data,onChanged,onLock}:{onLock?:(value:boolean)=>void;data:BusinessWorkspaceDirectory;onChanged:WorkspaceReadback}){
 const account=useAccount(),[selected,setSelected]=useState(''),operation=useCommand(data,onChanged,onLock);
 const eligible=data.members.filter(member=>canReceiveOwnership(member,account.session!.user.id));
 return <><Copy message="This teammate will become the workspace owner. You will remain a workspace admin."/><Choices value={selected} options={eligible.map(member=>({id:member.userId,label:memberIdentity(member)}))} onChange={setSelected} disabled={operation.busy||operation.saved}/><ErrorText message={operation.error}/><Button message={operation.saved?'Refresh':'Confirm transfer'} busy={operation.busy} disabled={!operation.saved&&!eligible.some(member=>member.userId===selected)} onPress={()=>{void operation.command({action:'TRANSFER_OWNERSHIP',userId:selected});}}/></>;
}
function LeaveBusiness({data,onChanged,onLock}:{onLock?:(value:boolean)=>void;data:BusinessWorkspaceDirectory;onChanged:WorkspaceReadback}){const operation=useCommand(data,onChanged,onLock);return <><Copy message="You will lose access to this workspace's shared capacity and shipments."/><ErrorText message={operation.error}/><Button message={operation.saved?'Refresh':'Leave workspace'} busy={operation.busy} onPress={()=>{void operation.command({action:'LEAVE'});}}/></>;}
function Toggle({message,value,onChange,disabled}:{message:string;value:boolean;onChange:(value:boolean)=>void;disabled:boolean}){const {t}=useLanguage();return <View style={[styles.row,{minHeight:48}]}><Text style={[styles.name,{flex:1}]}>{t(message)}</Text><Switch accessibilityLabel={t(message)} value={value} onValueChange={onChange} disabled={disabled}/></View>;}
const styles=StyleSheet.create({profile:{flexDirection:'row',alignItems:'center',gap:10,padding:12,borderWidth:1,borderColor:palette.border,borderRadius:13,backgroundColor:'#fff'},
 profileIcon:{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:10,backgroundColor:'#eaf1ff'},
 profileIdentity:{flex:1,minWidth:0,gap:2},profileKind:{fontSize:12,fontWeight:'700',color:palette.blue},profileName:{fontSize:18,fontWeight:'700',color:palette.ink},
 actionGroup:{borderWidth:1,borderColor:palette.border,borderRadius:14,backgroundColor:'#fff',paddingHorizontal:14,paddingTop:8,paddingBottom:12,gap:2},actionGroupHeading:{minHeight:44,flexDirection:'row',alignItems:'center',gap:10,borderBottomWidth:1,borderColor:palette.borderSoft},actionGroupTitle:{fontSize:15,fontWeight:'700',color:palette.ink,flex:1},teamHeading:{alignItems:'flex-start',gap:12},row:{flexDirection:'row',alignItems:'center',gap:12,minHeight:54},networkVisibility:{paddingVertical:14,borderTopWidth:1,borderBottomWidth:1,borderColor:palette.borderSoft,gap:6},member:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:16,borderBottomWidth:1,borderColor:palette.border},name:{fontSize:16,fontWeight:'600',color:palette.ink},note:{fontSize:13,lineHeight:19,color:palette.muted},subheading:{fontSize:17,fontWeight:'700',color:palette.ink,marginTop:12}});
