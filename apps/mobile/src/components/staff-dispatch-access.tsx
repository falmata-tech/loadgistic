import {useRef,useState} from 'react';
import {View} from 'react-native';
import {dispatchAccessView} from '../../../../src/lib/tracking-sessions/contracts';
import type {BusinessMember,BusinessWorkspaceSummary} from '../api/business-workspaces';
import {staffGrantInput} from '../api/dispatch-permission';
import {ApiError} from '../api/response';
import {trackingData} from '../api/tracking-sessions';
import {useAccountQuery} from '../hooks/account-query';
import {useAccount} from '../session/provider';
import {Button,Copy,ErrorText,LoadingSkeleton,palette} from './ui';

export function StaffDispatchAccess({workspace,member,disabled,onLock}:{
 workspace:BusinessWorkspaceSummary;member:BusinessMember;disabled:boolean;onLock:(value:boolean)=>void;
}){
 const account=useAccount(),query=useAccountQuery<unknown>('/api/tracking/dispatch-access?workspaceId='+workspace.id);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),lock=useRef(false);
 let selected;
 try{
  const result=trackingData(query.data,dispatchAccessView);
  selected=result.members.find(row=>row.userId===member.userId);
 }catch{}
 if(query.loading||query.refreshing)return <LoadingSkeleton/>;
 if(!selected||query.error)return <>
  <ErrorText message="Could not load dispatch access."/>
  <Button secondary compact message="Retry" onPress={()=>void query.reload()}/>
 </>;
 const command=staffGrantInput(workspace,member,selected);
 async function change(){
  if(!command||disabled||lock.current)return;
  lock.current=true;onLock(true);setBusy(true);setError('');
  try{
   const result=await account.request('/api/tracking/dispatch-access',command);
   const row=trackingData(result,dispatchAccessView).members.find(item=>item.userId===command.userId);
   if(row?.revision!==command.revision||row.enabled!==command.enabled)throw Error();
   query.replaceConfirmed(result);
  }catch(failure){
   setError(failure instanceof ApiError&&failure.code==='BUSINESS_REVISION_CONFLICT'?
    'This workspace changed. Refresh before saving.':'Could not update dispatch access.');
   // The action may have reached the server. Read before offering another change.
   await query.reload();
  }finally{lock.current=false;setBusy(false);onLock(false);}
 }
 return <View style={{gap:8,paddingTop:10,borderTopColor:palette.borderSoft,borderTopWidth:1}}>
  <Copy message="If you change team permissions, allow shipment assignment again."/>
  <ErrorText message={error||(selected.revision!==member.revision?'This workspace changed. Refresh before saving.':'')}/>
  <Button secondary message={selected.enabled?'Remove shipment assignment access':'Allow shipment assignment'}
    onPress={()=>void change()} busy={busy} disabled={disabled||!command}/>
 </View>;
}
