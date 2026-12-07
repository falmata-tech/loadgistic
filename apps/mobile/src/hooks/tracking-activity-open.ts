import {randomUUID} from 'expo-crypto';
import {useIsFocused} from 'expo-router';
import {useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import {ApiError} from '../api/response';
import {useAccount} from '../session/provider';

// Detail reads and polling never record opens. Record only after the focused
// screen has received its authorized shipment, with one ID across retries.
export function useTrackingActivityOpen({sessionId,shipmentId,ready}:{sessionId?:string;shipmentId?:string;ready:boolean}){
 const {session,request}=useAccount();
 const actor=session?.user.id;
 const focused=useIsFocused(),visit=useRef('');
 const [failedScope,setFailedScope]=useState('');
 const key=`${actor||''}:${sessionId?'session':'shipment'}:${sessionId||shipmentId||''}`;
 useEffect(()=>{
  if(!focused){visit.current='';return;}
  if(!actor||!(sessionId||shipmentId))return;
  const target=sessionId?{sessionId}:{shipmentId};
  let retry:ReturnType<typeof setTimeout>|undefined;
  let attempt='';
  const start=()=>{
   if(!ready||visit.current===key||AppState.currentState!=='active')return;
   visit.current=key;
   const openId=randomUUID();attempt=openId;
   const command={action:'OPEN',...target,openId};
   const write=()=>request('/api/tracking/activity',command);
   const saved=()=>{if(attempt===openId)setFailedScope('');};
   const failed=()=>{if(attempt===openId)setFailedScope(key);};
   void write().then(saved,problem=>{
    if(attempt!==openId)return;
    if(problem instanceof ApiError&&(problem.status===0||problem.status===408||problem.status===429||problem.status>=500))retry=setTimeout(()=>{if(AppState.currentState==='active')void write().then(saved,failed);},1000);
    else if(!(problem instanceof ApiError&&[401,403,404,410].includes(problem.status)))failed();
   });
  };
  const cancelAttempt=()=>{attempt='';if(retry)clearTimeout(retry);};
  start();
  const listener=AppState.addEventListener('change',state=>{
   if(state==='active')start();
   else{visit.current='';cancelAttempt();}
  });
  return()=>{listener.remove();cancelAttempt();};
 },[actor,focused,key,ready,request,sessionId,shipmentId]);
 return failedScope===key;
}
