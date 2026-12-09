import {useRef,useState} from 'react';
import {Modal,ScrollView,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {savedLaneFeedback} from '../../../../src/lib/broker-saved-lanes.js';
import {ApiError} from '../api/response';
import {Button,Card,Copy,ErrorText,Field,LoadingSpinner,Title,palette} from './ui';

type Lane={id:string;name:string;filters:Record<string,string>};
type LaneCommand={action:'SAVE';name:string;filters:Record<string,string>;privateMarket:true}|{action:'REMOVE';id:string};
export function BrokerSavedLanes({workspaceId,filters,request,onOpenLane}:{workspaceId:string;filters:Record<string,string>;request:(path:string,body?:unknown)=>Promise<unknown>;onOpenLane:(filters:Record<string,string>)=>void}){
 const [open,setOpen]=useState(false),[name,setName]=useState(''),[lanes,setLanes]=useState<Lane[]|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState<''|'Saved'|'Removed'>('');
 const inFlight=useRef(false);
 const path='/api/business-workspaces/'+workspaceId+'/saved-lanes';
 async function submit(command?:LaneCommand){
  if(inFlight.current)return;
  inFlight.current=true;setBusy(true);setError('');setNotice('');
  try{
   const value=await request(path,command);
   if(!Array.isArray(value))throw Error();
   setLanes(value);
   if(command?.action==='SAVE'){setName('');setNotice('Saved');}
   if(command?.action==='REMOVE')setNotice('Removed');
  }catch(problem){
   if(problem instanceof ApiError&&(problem.status===401||problem.status===403))setLanes(null);
   setError(savedLaneFeedback(problem instanceof ApiError?problem.code:''));
  }
  finally{inFlight.current=false;setBusy(false);}
 }
 return <><Button secondary message="Saved lanes" onPress={()=>{setOpen(true);void submit();}}/>
  <Modal transparent visible={open} animationType="slide" onRequestClose={()=>setOpen(false)}>
   <SafeAreaView style={{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(11,29,58,.24)',padding:10}}>
    <ScrollView style={{maxHeight:'80%',flexGrow:0}} keyboardShouldPersistTaps="handled">
     <Card><Title message="Saved lanes"/><ErrorText message={error}/>
      {!!error&&<Button secondary message="Refresh" busy={busy} onPress={()=>void submit()}/>}
      {!lanes&&busy&&<LoadingSpinner/>}
      {!!notice&&<View accessibilityLiveRegion="polite">{notice==='Saved'?<Copy message="Saved"/>:<Copy message="Removed"/>}</View>}
      {Object.keys(filters).length?<><Field message="Lane name" value={name} onChangeText={setName} maxLength={64}/><Button message="Save this search" busy={busy} disabled={!lanes||!name.trim()} onPress={()=>void submit({action:'SAVE',name,filters,privateMarket:true})}/></>:<Copy message="Apply filters to save a lane."/>}
      {lanes?.map(lane=><View key={lane.id} style={{gap:6,borderBottomWidth:1,borderColor:palette.border,paddingBottom:8}}>
       <Button secondary label={lane.name} disabled={busy} onPress={()=>{onOpenLane(lane.filters);setOpen(false);}}/>
       <Button secondary message="Remove" disabled={busy} onPress={()=>void submit({action:'REMOVE',id:lane.id})}/>
      </View>)}
      <Button secondary message="Close" onPress={()=>setOpen(false)}/>
     </Card>
    </ScrollView>
   </SafeAreaView>
  </Modal>
 </>;
}
