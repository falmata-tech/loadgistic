import {useDispatchPermission} from '../hooks/dispatch-permission';
import {useCallback,useRef,useState,type ReactNode} from 'react';
import {useFocusEffect} from 'expo-router';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import type {CapacitySignal} from '../api/public-capacity';
import {ApiError} from '../api/response';
import {loadBusinessCapacity} from '../api/business-workspaces';
import {useAccount} from '../session/provider';
import {useWindowDimensions,View} from 'react-native';
import CapacityMap from './CapacityMap';
import {Button,Card,ErrorText,LoadingSkeleton,Title} from './ui';

export function ProfileVehicle({handle,id,vehicle,unavailable,children}:{handle:string;id:string;vehicle:string;unavailable?:ReactNode;children:ReactNode}){
 const {height}=useWindowDimensions();
 const {session,request}=useAccount(),workspace=session?.user.selectedBusinessWorkspace;
 const workspaceId=session?.state==='ACTIVE'&&session.user.role==='CUSTOMER'&&workspace?.permissions.capacity?workspace.id:'';
 const dispatch=useDispatchPermission(workspaceId?workspace:null);
 const key=[session?.user.id,workspaceId,workspace?.membershipRevision,handle,id,vehicle].join('|');
 const [read,setRead]=useState<{key:string;truck?:CapacitySignal;error?:string}|null>(null);
 const pending=useRef<AbortController|null>(null);
 const clear=useCallback(()=>{pending.current?.abort();pending.current=null;setRead(null);},[]);
 const refresh=useCallback(async()=>{
  if(!workspaceId||!(id||vehicle))return;
  pending.current?.abort();
  const controller=new AbortController();pending.current=controller;
  const filters={provider:handle,...(vehicle?{vehicle}:{truck:id})};
  function show(rows:CapacitySignal[]){if(!controller.signal.aborted)setRead({key,truck:rows.find(row=>row.handle===handle&&(!vehicle||row.platformNumber===vehicle))});}
  try{
   await loadBusinessCapacity(workspaceId,controller.signal,show,request,filters);
  }catch(error){
   if(!controller.signal.aborted){
    if(error instanceof ApiError&&[401,403,404].includes(error.status))setRead({key});
    else setRead({key,error:error instanceof Error?error.message:'Please try again.'});
   }
  }
 },[key,handle,id,vehicle,workspaceId,request]);
 const canRead=Boolean(workspaceId&&(id||vehicle));
 // The profile can mount after session restore on a direct link.
 useFocusEffect(useCallback(()=>{
  if(!canRead)return;
  void refresh();
  return clear;
 },[canRead,clear,refresh]));
 useForegroundRefresh(refresh,canRead,60000,clear);
 if(!canRead)return <>{unavailable}{children}</>;
 const row=read?.key===key?read:null;
 if(!row)return <LoadingSkeleton layout="map"/>;
 if(row.error)return <><ErrorText message={row.error}/><Button secondary message="Try again" onPress={()=>{void refresh();}}/>{children}</>;
 if(!row.truck)return <>{unavailable}{children}</>;
 return <Card><Title message="Vehicle capacity profile"/>
   <View testID="profile-vehicle-capacity-map" style={{height:Math.max(340,Math.min(620,height*.65)),overflow:'hidden',borderRadius:10}}><CapacityMap profileVehicle selected={row.truck} items={[row.truck]} onSelect={()=>{}} onDeselect={()=>{}} topInset={10} trackingAllowed={dispatch.allowed} privatePhotoWorkspaceId={workspaceId}/></View>
  </Card>;
}
