import {useCallback,useState} from 'react';
import {useFocusEffect} from 'expo-router';
import {loadCapacity,type CapacitySignal} from '../api/public-capacity';
import {loadBusinessCapacity} from '../api/business-workspaces';
import {apiOrigin} from '../api/http';
import {useAccount} from '../session/provider';
import {useWindowDimensions,View} from 'react-native';
import CapacityMap from './CapacityMap';
import {Card,Copy,ErrorText,LoadingSpinner,Title} from './ui';

export function ProfileVehicle({handle,id,vehicle,example}:{handle:string;id:string;vehicle:string;example:boolean}){
 const {height}=useWindowDimensions();
 const {session,request}=useAccount(),workspace=session?.user.selectedBusinessWorkspace;
 const workspaceId=workspace?.permissions.capacity?workspace.id:'';
 const key=[session?.user.id,workspaceId,workspace?.membershipRevision,handle,id,vehicle,example].join('|');
 const [read,setRead]=useState<{key:string;truck?:CapacitySignal;error?:string}|null>(null);
 useFocusEffect(useCallback(()=>{
  const controller=new AbortController(),filters={provider:handle,...(vehicle?{vehicle}:{truck:id})};
  setRead(null);
  function show(rows:CapacitySignal[]){if(!controller.signal.aborted)setRead({key,truck:rows.find(row=>row.handle===handle&&(!vehicle||row.platformNumber===vehicle)&&(!example||row.accountIsDemo))});}
  // The feed resolves an old report ID to the latest report for that same vehicle.
  const result=!id&&!vehicle?Promise.resolve(show([])):example?loadCapacity(apiOrigin,'',controller.signal,show,fetch,filters):workspaceId?loadBusinessCapacity(workspaceId,controller.signal,show,request,filters):Promise.resolve(show([]));
  void result.catch(e=>{if(!controller.signal.aborted)setRead({key,error:e instanceof Error?e.message:'Please try again.'});});
  return ()=>controller.abort();
 },[key,handle,id,vehicle,example,workspaceId,request]));
 const row=read?.key===key?read:null;
 return <Card><Title message="Vehicle details"/>{!row?<LoadingSpinner/>:row.error?<ErrorText message={row.error}/>:row.truck?<><Title>{row.truck.truck}</Title><Copy>{[row.truck.platformNumber,row.truck.driver,row.truck.provider].filter(Boolean).join(' · ')}</Copy>
   <View testID="profile-vehicle-capacity-map" style={{height:Math.max(340,Math.min(620,height*.65)),overflow:'hidden',borderRadius:10}}><CapacityMap profileVehicle selected={row.truck} items={[row.truck]} onSelect={()=>{}} onDeselect={()=>{}} topInset={10} privatePhotoWorkspaceId={example?undefined:workspaceId} examplePhoto={example} examplesDisclosed={example}/></View>
  </>:<Copy message="This vehicle is no longer available here."/>}</Card>;
}
