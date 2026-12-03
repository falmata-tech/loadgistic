import {useCallback,useState} from 'react';
import {useFocusEffect} from 'expo-router';
import {loadCapacity,type CapacitySignal} from '../api/public-capacity';
import {loadBusinessCapacity} from '../api/business-workspaces';
import {apiOrigin} from '../api/http';
import {useAccount} from '../session/provider';
import {CapacityTruckDetails} from './capacity-truck-details';
import {BusinessCargoSpacePhoto} from './business-cargo-space-photo';
import {ExampleCargoPhoto} from './example-cargo-photo';
import {Card,Copy,ErrorText,LoadingSpinner,Title} from './ui';

export function ProfileVehicle({handle,id,example}:{handle:string;id:string;example:boolean}){
 const {session,request}=useAccount(),workspace=session?.user.selectedBusinessWorkspace;
 const workspaceId=workspace?.permissions.capacity?workspace.id:'';
 const key=[session?.user.id,workspaceId,workspace?.membershipRevision,handle,id,example].join('|');
 const [read,setRead]=useState<{key:string;truck?:CapacitySignal;error?:string}|null>(null);
 useFocusEffect(useCallback(()=>{
  const controller=new AbortController(),filters={truck:id,provider:handle};
  setRead(null);
  function show(rows:CapacitySignal[]){if(!controller.signal.aborted)setRead({key,truck:rows.find(row=>row.handle===handle&&(!example||row.accountIsDemo))});}
  const result=example?loadCapacity(apiOrigin,'',controller.signal,show,fetch,filters):workspaceId?loadBusinessCapacity(workspaceId,controller.signal,show,request,filters):Promise.resolve(show([]));
  void result.catch(e=>{if(!controller.signal.aborted)setRead({key,error:e instanceof Error?e.message:'Please try again.'});});
  return ()=>controller.abort();
 },[key,handle,id,example,workspaceId,request]));
 const row=read?.key===key?read:null;
 return <Card><Title message="Vehicle details"/>{!row?<LoadingSpinner/>:row.error?<ErrorText message={row.error}/>:row.truck?<CapacityTruckDetails truck={row.truck} privatePhoto={example?<ExampleCargoPhoto/>:workspaceId&&row.truck.vehicleId?<BusinessCargoSpacePhoto workspaceId={workspaceId} vehicleId={row.truck.vehicleId}/>:null}/>:<Copy message="This vehicle is no longer available here."/>}</Card>;
}
