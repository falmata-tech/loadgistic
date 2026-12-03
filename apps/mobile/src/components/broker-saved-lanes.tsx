import {useState} from 'react';
import {Modal,ScrollView,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router} from 'expo-router';
import {Button,Card,Copy,ErrorText,Field,Title,palette} from './ui';

type Lane={id:string;name:string;privateMarket:boolean;filters:Record<string,string>};
export function BrokerSavedLanes({workspaceId,filters,privateMarket,request}:{workspaceId:string;filters:Record<string,string>;privateMarket:boolean;request:(path:string,body?:unknown)=>Promise<unknown>}){
 const [open,setOpen]=useState(false),[name,setName]=useState(''),[lanes,setLanes]=useState<Lane[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const path='/api/business-workspaces/'+workspaceId+'/saved-lanes';
 async function submit(command?:unknown){
  if(busy)return;
  setBusy(true);setError('');
  try{setLanes(await request(path,command) as Lane[]);if(command)setName('');}
  catch{setLanes([]);setError('Could not load or update saved lanes. Try again.');}
  finally{setBusy(false);}
 }
 return <><Button secondary message="Saved lanes" onPress={()=>{setOpen(true);void submit();}}/>
  <Modal transparent visible={open} animationType="slide" onRequestClose={()=>setOpen(false)}>
   <SafeAreaView style={{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(11,29,58,.24)',padding:10}}>
    <ScrollView style={{maxHeight:'80%',flexGrow:0}} keyboardShouldPersistTaps="handled">
     <Card><Title message="Saved lanes"/><ErrorText message={error}/>
      {!!error&&<Button secondary message="Refresh" busy={busy} onPress={()=>void submit()}/>}
      {!lanes.length&&!busy&&!error&&<Copy message="Save a search to run it again later."/>}
      {lanes.map(lane=><View key={lane.id} style={{gap:6,borderBottomWidth:1,borderColor:palette.border,paddingBottom:8}}>
       <Button secondary label={lane.name} onPress={()=>{
        setOpen(false);
        router.replace({pathname:'/',params:{...lane.filters,view:lane.privateMarket?'private':'open'}});
       }}/>
       <Button secondary message="Remove" busy={busy} onPress={()=>void submit({action:'REMOVE',id:lane.id})}/>
      </View>)}
      {Object.keys(filters).length?<><Field message="Lane name" value={name} onChangeText={setName} maxLength={64}/><Button message="Save this search" busy={busy} disabled={!name.trim()} onPress={()=>void submit({action:'SAVE',name,filters,privateMarket})}/></>:<Copy message="Apply an area, route, vehicle type or transporter filter to save a lane."/>}
      <Button secondary message="Close" onPress={()=>setOpen(false)}/>
     </Card>
    </ScrollView>
   </SafeAreaView>
  </Modal>
 </>;
}
