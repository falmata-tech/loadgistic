import {useEffect,useRef,useState} from 'react';
import {View} from 'react-native';
import {trackingCustomerAccessSchema,type TrackingActivityScope,type TrackingCustomerAccess as Access} from '../../../../src/lib/tracking-sessions/contracts';
import {trackingData} from '../api/tracking-sessions';
import {useAccountQuery} from '../hooks/account-query';
import {useAccount} from '../session/provider';
import {ConfirmationButton} from './confirmation-button';
import {Button,Copy,ErrorText} from './ui';

const path='/api/tracking/customer-access';
type Props={
 target:TrackingActivityScope;
 disabled:boolean;
 onBusyChange:(busy:boolean)=>void;
 onSettled?:(ended:boolean)=>Promise<void>;
};

// The server resolves the actor and the agreement. Never derive sharing
// authority from a role label, a shipment ID or a previously issued link.
export function TrackingCustomerAccess({target,disabled,onBusyChange,onSettled}:Props){
 const {request}=useAccount();
 const scope='sessionId'in target?'sessionId='+target.sessionId:'shipmentId='+target.shipmentId;
 const query=useAccountQuery<unknown>(path+'?'+scope);
 const busy=useRef(false),mounted=useRef(false);
 const [pending,setPending]=useState(false),[uncertain,setUncertain]=useState(false);
 useEffect(()=>{
  mounted.current=true;
  return()=>{mounted.current=false;if(busy.current)onBusyChange(false);};
 },[onBusyChange]);
 let access:Access|null=null;
 try{if(query.data)access=trackingData(query.data,trackingCustomerAccessSchema);}catch{}
 const blocked=disabled||query.refreshing||uncertain||Boolean(query.error);
 async function end(){
  if(!access?.canEnd||blocked||busy.current)return;
  busy.current=true;onBusyChange(true);setPending(true);
  let ended=false;
  try{
   const result=await request(path,target);
   const updated=trackingData(result,trackingCustomerAccessSchema);
   if(!updated.ended)throw Error();
   ended=true;query.replaceConfirmed(result);
  }catch{if(mounted.current)setUncertain(true);}
  finally{
   // Even an interrupted response may have revoked the links. Invalidate
   // any displayed credentials and read back before another change.
   try{if(mounted.current)await onSettled?.(ended);}
   catch{if(mounted.current)setUncertain(true);}
   finally{
    if(mounted.current){setPending(false);onBusyChange(false);}
    busy.current=false;
   }
  }
 }
 if(query.loading)return null;
 if(uncertain||query.error||!access)return <View style={{gap:8}}>
  <ErrorText message="Could not confirm customer access. Refresh to try again."/>
  <Button secondary compact message="Refresh" busy={pending||query.refreshing} onPress={async()=>{if(await query.reloadConfirmed())setUncertain(false);}}/>
 </View>;
 if(access.ended)return <Copy message="Customer access ended"/>;
 if(!access.canEnd)return null;
 return <ConfirmationButton message="End customer access" compact title="End customer access?"
  detail="This permanently disables all customer links for this shipment. The tracking agreement and team access stay in place."
  cancel="Cancel" confirm="End customer access" disabled={blocked} busy={pending} onConfirm={()=>void end()}/>;
}
