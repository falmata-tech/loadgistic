import {useEffect,useRef,useState} from 'react';
import {Modal,ScrollView,Pressable,Text,View,KeyboardAvoidingView,Platform} from 'react-native';
import {useAccount} from '../session/provider';
import {ApiError} from '../api/response';
import {useLanguage} from '../localization/provider';
import {ownerSharingSchema,type OwnerSharing,type OwnerSharingCommand} from '../../../../src/lib/tracking-sharing/domain';
import {Button,Copy,ErrorText,palette,LoadingSpinner} from './ui';
import {AppIcon} from './app-icon';
type Business={id:string;name:string;handle:string};
export function TrackingTeamAccess({shipmentId,workspaceId,endpoint,businesses=[]}:{shipmentId:string;workspaceId?:string;endpoint?:string;businesses?:Business[]}){
 const [open,setOpen]=useState(false);return <><Button secondary message="Team access" onPress={()=>setOpen(true)}/>{open&&<SharingDialog key={JSON.stringify([shipmentId,workspaceId,endpoint])} shipmentId={shipmentId} workspaceId={workspaceId} endpoint={endpoint} businesses={businesses} close={()=>setOpen(false)}/>}</>;
}
function SharingDialog({shipmentId,workspaceId,endpoint,businesses,close}:{shipmentId:string;workspaceId?:string;endpoint?:string;businesses:Business[];close:()=>void}){
 const {t}=useLanguage(),account=useAccount(),[data,setData]=useState<OwnerSharing|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[reading,setReading]=useState(true),[reload,setReload]=useState(0),lock=useRef(false);
 const path=endpoint||`/api/business-workspaces/${workspaceId}/tracking/${shipmentId}/sharing`,accountRequest=account.request;
 useEffect(()=>{let active=true;
  void accountRequest(path).then(value=>{
   if(!active)return;
   const latest=ownerSharingSchema.parse(value);
   if(latest.shipmentId!==shipmentId)throw Error();
   setData(latest);setError('');
  }).catch(problem=>{
   if(!active)return;
   if(problem instanceof ApiError&&[401,403,404,410].includes(problem.status))setData(null);
   setError(problem instanceof Error&&problem.message?problem.message:'Could not load sharing. Please try again.');
  }).finally(()=>{if(active)setReading(false);});
  return()=>{active=false;};
 },[path,shipmentId,accountRequest,reload]);
 async function save(input:OwnerSharingCommand|{action:'ATTACH_BUSINESS';workspaceId:string;expectedRevision:number}){
  if(lock.current||reading||error)return;lock.current=true;setBusy(true);setError('');setNotice('');try{
   let result:unknown;
   if(input.action==='ATTACH_BUSINESS')result=await account.request(`/api/business-workspaces/${input.workspaceId}/tracking/${shipmentId}/attach`,{expectedRevision:input.expectedRevision});
   else result=await accountRequest(path,input);
   const latest=ownerSharingSchema.parse(result);
   if(latest.shipmentId!==shipmentId)throw Error();
   setData(latest);setNotice('Sharing updated.');
  }catch(problem){
   if(problem instanceof ApiError&&[401,403,404,410].includes(problem.status))setData(null);
   setError(problem instanceof Error&&problem.message?problem.message:'Could not load sharing. Please try again.');
  }finally{lock.current=false;setBusy(false);}
 }
 return <Modal transparent animationType="fade" visible onRequestClose={()=>{if(!busy)close();}}><KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,justifyContent:'center',padding:16,backgroundColor:'rgba(10,27,45,.26)'}}><View style={{maxHeight:'90%',backgroundColor:'#fff',borderRadius:16,overflow:'hidden'}}><View style={{flexDirection:'row',alignItems:'center',padding:18,borderBottomWidth:1,borderColor:palette.border}}><Text accessibilityRole="header" style={{flex:1,fontSize:21,fontWeight:'700',color:palette.ink}}>{t('Team access')}</Text><Pressable accessibilityRole="button" accessibilityLabel={t('Close')} disabled={busy} onPress={close} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><AppIcon name="close"/></Pressable></View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:18,gap:22}}><Copy message="Viewers can follow the route and shipment status. Vehicle location stays private."/><ErrorText message={error}/>{!!notice&&<Copy>{t(notice)}</Copy>}{!!error&&<Button secondary message="Refresh" busy={reading||busy} onPress={()=>{setReading(true);setNotice('');setReload(value=>value+1);}}/>}{!data?reading?<LoadingSpinner accessibilityLabel={t('Loading sharing…')}/>:null:<>
  <View style={{gap:12}}><Text style={{fontSize:17,fontWeight:'700',color:palette.ink}}>{t('Current viewers')}</Text>{!data.viewers.length&&<Copy message="No viewers added."/>}{data.viewers.map(viewer=><View key={viewer.id} style={{gap:8,paddingBottom:12,borderBottomWidth:1,borderColor:palette.border}}><Text style={{fontWeight:'600',color:palette.ink}}>{viewer.name||viewer.email}</Text>{!!viewer.name&&<Text style={{fontSize:13,color:palette.muted}}>{viewer.email}</Text>}<Button secondary message="Remove viewer" busy={busy} disabled={reading||!!error} onPress={()=>void save({action:'REVOKE_VIEWER',recipientId:viewer.id,expectedRevision:data.revision})}/></View>)}</View>
  <View style={{gap:12,paddingTop:18,borderTopWidth:1,borderColor:palette.border}}><Text style={{fontSize:17,fontWeight:'700',color:palette.ink}}>{t('Coordinate with your team')}</Text>{data.business?<><Text style={{fontWeight:'600',color:palette.ink}}>{data.business.name}</Text><Copy message="Permitted team members can see the route and status. Only staff you select can see vehicle location."/>{!data.business.active&&<Copy message="Workspace access is inactive."/>}{data.staff.map(person=><View key={person.userId} style={{gap:8,paddingVertical:10}}><Text style={{fontWeight:'600',color:palette.ink}}>{person.firstName}</Text><Button secondary message={person.locationAllowed?'Remove vehicle location':'Allow vehicle location'} busy={busy} disabled={reading||!!error} onPress={()=>void save({action:person.locationAllowed?'REMOVE_LOCATION':'ALLOW_LOCATION',userId:person.userId,expectedRevision:data.revision})}/></View>)}<Button secondary message="Remove from workspace" busy={busy} disabled={reading||!!error} onPress={()=>void save({action:'DETACH_BUSINESS',expectedRevision:data.revision})}/></>:data.canInvite&&businesses.length?<><Copy message="Permitted team members can see the route and status. Only staff you select can see vehicle location."/>{businesses.map(business=><View key={business.id} style={{gap:6,paddingVertical:10}}><Text style={{fontWeight:'600',color:palette.ink}}>{business.name}</Text><Text style={{fontSize:13,color:palette.muted}}>@{business.handle}</Text><Button secondary message="Add to this workspace" busy={busy} disabled={reading||!!error} onPress={()=>void save({action:'ATTACH_BUSINESS',workspaceId:business.id,expectedRevision:data.revision})}/></View>)}</>:<Copy message="Create or join a shipper or broker team from Account."/>}</View>
 </>}</ScrollView></View></KeyboardAvoidingView></Modal>;
}
