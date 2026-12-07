import {nativeNetworkDestination,withNetworkReturn} from '../navigation/network-return';
import {customerAppLinkDestination,customerAppLinkHref,customerAppLinkTask} from '../navigation/customer-app-link';
import {networkReturnIntent} from '../../../../src/lib/network-return-intent.js';
import {useRef,useState} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {Redirect,router} from 'expo-router';
import {useAccount} from '../session/provider';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import { Page, Title, Copy, Field, Button, ErrorText, palette, LoadingSpinner } from '../components/ui';
import {AppIcon} from '../components/app-icon';
import {Choices} from '../components/choices';
import {emptyPlace,PlacePicker} from '../components/place-picker';
import {WorkspaceTaskHeader} from '../components/workspace-task';
import {parseBusinessContext,type BusinessWorkspaceContext} from '../api/business-workspaces';
import {ApiError} from '../api/response';

export function businessHome(workspace:{permissions:{capacity:boolean;tracking:boolean}}|null|undefined){return workspace?.permissions.capacity?'/business-capacity':workspace?.permissions.tracking?'/business-tracking':'/business-account';}
export default function BusinessWorkspaces({startBusiness=false,continuation,customerContinuation}:{startBusiness?:boolean;continuation?:unknown;customerContinuation?:unknown}={}){
 const account=useAccount();
 if(account.busy)return <Page><LoadingSpinner/></Page>;
 const customerTask=customerAppLinkTask(customerContinuation);
 if(!account.session&&customerTask)return <Redirect href={customerAppLinkHref('/account',customerTask)}/>;
 if(!account.session)return <Redirect href={continuation&&networkReturnIntent(continuation)?withNetworkReturn('/account?from=capacity',continuation):startBusiness?'/account?from=business-setup':'/account?from=workspaces'}/>;
 return <WorkspaceChoice key={account.session.user.id} startBusiness={startBusiness} continuation={networkReturnIntent(continuation)} customerTask={customerTask}/>;
}
function WorkspaceChoice({startBusiness,continuation,customerTask}:{startBusiness:boolean;continuation:string;customerTask:string}){
 const account=useAccount(),session=account.session!,{t}=useLanguage(),query=useAccountQuery<BusinessWorkspaceContext>('/api/business-workspaces'),eligibility=useAccountQuery<{canCreateProvider:boolean}>('/api/mobile/onboarding');
 const [creating,setCreating]=useState(startBusiness),[name,setName]=useState(''),[handle,setHandle]=useState(''),[city,setCity]=useState(emptyPlace),[kind,setKind]=useState('BROKER'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [saved,setSaved]=useState(false),[needsRead,setNeedsRead]=useState(false),lock=useRef(false),expectedSelection=useRef<{id:string|null;createdBroker:boolean}|null>(null),creation=useRef<{handle:string;kind:string}|null>(null);
 let data:BusinessWorkspaceContext|null=null;try{if(query.data)data=parseBusinessContext(query.data,session.user.id);}catch{/* Never present unvalidated or foreign context as a workspace. */}
 async function change(path:string,body:unknown){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');
  try{
   if(needsRead){
    const current=parseBusinessContext(await account.request('/api/business-workspaces'),session.user.id);
    const created=creation.current&&current.workspaces.find(workspace=>workspace.membershipRole==='OWNER'&&workspace.handle===creation.current!.handle&&workspace.kind===creation.current!.kind);
    if(!created){
     setNeedsRead(false);creation.current=null;await query.reload();
     setError(t('Could not confirm the change. Refresh and try again.'));return;
    }
    expectedSelection.current={id:created.id,createdBroker:created.kind==='BROKER'};
    setNeedsRead(false);setSaved(true);
   }else if(!saved){
    creation.current=body&&typeof body==='object'&&'action' in body&&body.action==='CREATE'&&'handle' in body&&typeof body.handle==='string'&&'kind' in body&&typeof body.kind==='string'?{handle:body.handle.trim().toLowerCase(),kind:body.kind}:null;
    const result=await account.request(path,body);
    const selected=body&&typeof body==='object'&&'workspaceId' in body?body.workspaceId:result&&typeof result==='object'&&'id' in result?result.id:undefined;
    if(creation.current&&(typeof selected!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(selected)))throw TypeError();
    const createdBroker=Boolean(body&&typeof body==='object'&&'action' in body&&body.action==='CREATE'&&'kind' in body&&body.kind==='BROKER');
    expectedSelection.current=selected===null||typeof selected==='string'?{id:selected,createdBroker}:null;
    setSaved(true);
   }
   const updated=await account.reload();
   if(!updated||updated.user.id!==session.user.id)throw Error(t('Please sign in again.'));
   setSaved(false);
   if(expectedSelection.current&&expectedSelection.current.id!==(updated.user.selectedBusinessWorkspace?.id??null)){
    expectedSelection.current=null;creation.current=null;setCreating(false);await query.reload();throw Error(t('This workspace changed. Refresh before saving.'));
   }
   const createdBroker=expectedSelection.current?.createdBroker;
   expectedSelection.current=null;creation.current=null;
   const target=customerTask?customerAppLinkDestination(updated,customerTask,false):continuation?nativeNetworkDestination(updated,continuation):'';
   if(target)router.replace(target);
   else if(createdBroker&&updated.user.selectedBusinessWorkspace)router.replace(`/?view=private&workspace=${encodeURIComponent(updated.user.selectedBusinessWorkspace.id)}`);
   else if(updated.user.role==='CUSTOMER'&&updated.user.selectedBusinessWorkspace)router.replace(businessHome(updated.user.selectedBusinessWorkspace));
   else if(updated.state==='ACTIVE'&&updated.user.providerWorkspaceAvailable)router.replace('/account');
   else{await query.reload();setCreating(false);}
  }catch(error){
   if(creation.current&&!expectedSelection.current&&!saved&&(!(error instanceof ApiError)||[0,408,409].includes(error.status)||error.status>=500))setNeedsRead(true);
   setError(error instanceof Error?error.message:t('Could not save changes.'));
  }
  finally{lock.current=false;setBusy(false);}
 }
 const invalid=!data&&Boolean(query.data);
 return <Page>{creating?<WorkspaceTaskHeader title={t('Create a shipper / broker workspace')} backMessage="Your workspaces" hardwareBack disabled={busy||saved||needsRead} onBack={()=>{if(!lock.current&&!saved&&!needsRead)setCreating(false);}}/>:<><Title message="Your workspaces"/><Copy message="Choose where you want to work."/></>}
  <ErrorText message={error||query.error||(invalid?t('Could not load this workspace. Please try again.'):'')}/>
  {(saved||needsRead)&&busy?<LoadingSpinner/>:needsRead?<><Copy message="Could not confirm the change. Refresh and try again."/><Button message="Refresh" onPress={()=>{void change('',{});}}/></>:saved?<><Copy message="Your account is saved. Try again to open your workspace."/><Button message="Try again" onPress={()=>{void change('',{});}}/></>:creating?<>
   <Field message="Account name" value={name} onChangeText={setName} maxLength={100} autoComplete="organization" editable={!busy}/>
   <Field message="Workspace username" value={'@'+handle} onChangeText={value=>setHandle(value.toLowerCase().replace(/^@/,''))} maxLength={61} autoCapitalize="none" autoCorrect={false} editable={!busy}/>
   <Copy message="Use letters, numbers, underscores or hyphens."/>
   <Copy message="Which best describes your work?"/><Choices value={kind} options={[{id:'BROKER',label:t('Freight broker')},{id:'SHIPPER',label:t('Enterprise')}]} onChange={setKind} disabled={busy}/>
   <PlacePicker label="Office city" scope="city" value={city} onChange={setCity} disabled={busy}/>
   {Boolean(city.placeRef)&&<Button secondary compact message="Clear" disabled={busy} onPress={()=>setCity(emptyPlace())}/>}
   <Button message="Create workspace" busy={busy} disabled={name.trim().length<2||!/^[a-z0-9][a-z0-9_-]{2,59}$/.test(handle)} onPress={()=>{void change('/api/business-workspaces',{action:'CREATE',name,handle,kind,cityPlaceRef:city.placeRef||null});}}/>
   <Button secondary message="Cancel" disabled={busy} onPress={()=>setCreating(false)}/>
  </>:<>
   {query.loading&&<LoadingSpinner accessibilityLabel={t('Loading your workspaces')}/>}
   {data?.invitations.length? <View style={styles.group}><Text style={styles.heading}>{t('You have been invited')}</Text>{data.invitations.map(invitation=><View style={styles.row} key={invitation.id}><AppIcon name="users" color={palette.blue}/><View style={styles.text}><Text style={styles.name}>{invitation.businessName}</Text><Text style={styles.detail}>@{invitation.handle} · {t(invitation.role==='ADMIN'?'Workspace admin':'Team member')}</Text></View><Button secondary message="Join" busy={busy} onPress={()=>{void change(`/api/business-workspaces/invitations/${invitation.id}/accept`,{});}}/></View>)}</View>:null}
   {session.user.providerWorkspaceAvailable&&<Pressable accessibilityRole="button" disabled={busy} onPress={()=>{void change('/api/business-workspaces',{action:'SELECT',workspaceId:null});}} style={styles.row}><AppIcon name="truck" color={palette.blue}/><View style={styles.text}><Text style={styles.name}>{t('Transport Provider')}</Text><Text style={styles.detail}>{t('Your vehicles, drivers and capacity')}</Text></View><AppIcon name="next"/></Pressable>}
   {data?.workspaces.map(workspace=><Pressable key={workspace.id} accessibilityRole="button" disabled={busy} onPress={()=>{void change('/api/business-workspaces',{action:'SELECT',workspaceId:workspace.id});}} style={styles.row}><AppIcon name="profile" color={palette.blue}/><View style={styles.text}><Text style={styles.name}>{workspace.name}</Text><Text style={styles.detail}>@{workspace.handle} · {t(workspace.membershipRole==='OWNER'?'Owner':workspace.membershipRole==='ADMIN'?'Workspace admin':'Team member')}</Text></View>{workspace.id===data.selectedWorkspaceId?<AppIcon name="check" color={palette.blue}/>:<AppIcon name="next"/>}</Pressable>)}
   {!session.user.providerWorkspaceAvailable&&eligibility.data?.canCreateProvider&&<Pressable accessibilityRole="button" disabled={busy} onPress={()=>router.push({pathname:'/account',params:{setup:'provider'}})} style={styles.choice}><AppIcon name="truck" color={palette.blue}/><Text style={styles.name}>{t('Transport Provider')}</Text><Copy message="Manage your vehicles and share their capacity with customers."/></Pressable>}
   <Pressable accessibilityRole="button" disabled={busy} onPress={()=>setCreating(true)} style={styles.choice}><AppIcon name="profile" color={palette.blue}/><Text style={styles.name}>{t('Freight broker or enterprise')}</Text><Copy message="Keep your transport network and shipments in view with your team."/></Pressable>
   {!!(query.error||invalid)&&<Button secondary message="Refresh" busy={query.loading} onPress={()=>{void query.reload();}}/>}
  </>}
 </Page>;
}
const styles=StyleSheet.create({group:{gap:8},heading:{fontSize:17,fontWeight:'700',color:palette.ink},row:{minHeight:82,flexDirection:'row',alignItems:'center',gap:12,paddingVertical:14,borderBottomWidth:1,borderColor:palette.border},text:{flex:1,minWidth:0,gap:5},name:{fontSize:17,fontWeight:'700',color:palette.ink},detail:{fontSize:13,lineHeight:19,color:palette.muted},choice:{borderWidth:1,borderColor:palette.border,borderRadius:14,padding:18,gap:9,backgroundColor:'#fff'}});
