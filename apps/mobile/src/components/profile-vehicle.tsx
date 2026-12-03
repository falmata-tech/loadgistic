import {useCallback,useRef,useState,type ReactNode} from 'react';
import {useFocusEffect} from 'expo-router';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import type {CapacitySignal} from '../api/public-capacity';
import {ApiError} from '../api/response';
import {loadBusinessCapacity} from '../api/business-workspaces';
import {useAccount} from '../session/provider';
import {useWindowDimensions,View} from 'react-native';
import CapacityMap from './CapacityMap';
import {Button,Card,Copy,ErrorText,LoadingSpinner,Title} from './ui';

export function ProfileVehicle({handle,id,vehicle,unavailable,children}:{handle:string;id:string;vehicle:string;unavailable?:ReactNode;children:ReactNode}){
 const {height}=useWindowDimensions();
 const {session,request}=useAccount(),workspace=session?.user.selectedBusinessWorkspace;
 const workspaceId=session?.state==='ACTIVE'&&session.user.role==='CUSTOMER'&&workspace?.permissions.capacity?workspace.id:'';
 const key=[session?.user.id,workspaceId,workspace?.membershipRevision,handle,id,vehicle].join('|');
 const [read,setRead]=useState<{key:string;truck?:CapacitySignal;error?:string}|null>(null);
 const pending=useRef<AbortController|null>(null);
 const clear=useCallback(()=>{pending.current?.abort();pending.current=null;setRead(null);},[]);
 const refresh=useCallback(async()=>{
  pending.current?.abort();
  const controller=new AbortController();pending.current=controller;
  const filters={provider:handle,...(vehicle?{vehicle}:{truck:id})};
  function show(rows:CapacitySignal[]){if(!controller.signal.aborted)setRead({key,truck:rows.find(row=>row.handle===handle&&(!vehicle||row.platformNumber===vehicle))});}
  try{
   if(workspaceId&&(id||vehicle))await loadBusinessCapacity(workspaceId,controller.signal,show,request,filters);
   else show([]);
  }catch(error){
   if(!controller.signal.aborted){
    if(error instanceof ApiError&&[401,403,404].includes(error.status))setRead({key});
    else setRead({key,error:error instanceof Error?error.message:'Please try again.'});
   }
  }
 },[key,handle,id,vehicle,workspaceId,request]);
 useFocusEffect(useCallback(()=>{void refresh();return clear;},[refresh,clear]));
 useForegroundRefresh(refresh,Boolean(workspaceId),60000,clear);
 const row=read?.key===key?read:null;
 if(!row)return <LoadingSpinner/>;
 if(row.error)return <><ErrorText message={row.error}/><Button secondary message="Try again" onPress={()=>{void refresh();}}/>{children}</>;
 if(!row.truck)return <>{unavailable}{children}</>;
 return <Card><Title message="Vehicle capacity profile"/><Title>{row.truck.truck}</Title><Copy>{[row.truck.platformNumber,row.truck.provider,row.truck.driver].filter(Boolean).join(' · ')}</Copy>
   <View testID="profile-vehicle-capacity-map" style={{height:Math.max(340,Math.min(620,height*.65)),overflow:'hidden',borderRadius:10}}><CapacityMap profileVehicle selected={row.truck} items={[row.truck]} onSelect={()=>{}} onDeselect={()=>{}} topInset={10} trackingAllowed={Boolean(workspace?.permissions.tracking)} privatePhotoWorkspaceId={workspaceId}/></View>
  </Card>;
}
