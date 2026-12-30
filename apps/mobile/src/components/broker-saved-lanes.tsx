import {useRef,useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {MapFilterSheet} from './map-filter-sheet';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {savedLaneFeedback} from '../../../../src/lib/broker-saved-lanes.js';
import {ApiError} from '../api/response';
import {Button,Copy,ErrorText,Field,LoadingSpinner,palette} from './ui';

type Lane={id:string;name:string;filters:Record<string,string>};
type LaneCommand={action:'SAVE';name:string;filters:Record<string,string>;privateMarket:true}|{action:'REMOVE';id:string};
export function BrokerSavedLanes({workspaceId,filters,request,onOpenLane}:{workspaceId:string;filters:Record<string,string>;request:(path:string,body?:unknown)=>Promise<unknown>;onOpenLane:(filters:Record<string,string>)=>void}){
 const {t}=useLanguage();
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
 return <><Button compact secondary message="Saved lanes" onPress={()=>{setOpen(true);void submit();}}/>
  {open&&<MapFilterSheet title="Saved lanes" icon="route" closeLabel="Close" testID="saved-lanes"
    onClose={()=>setOpen(false)}>
    <ScrollView style={{flexGrow:0,flexShrink:1}} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <ErrorText message={error}/>
      {!!error&&<Button secondary message="Refresh" busy={busy} onPress={()=>void submit()}/>}
      {!lanes&&busy&&<LoadingSpinner/>}
      {!!notice&&<View accessibilityLiveRegion="polite">{notice==='Saved'?<Copy message="Saved"/>:<Copy message="Removed"/>}</View>}
      {Object.keys(filters).length?<><Field message="Lane name" value={name} onChangeText={setName} maxLength={64}/><Button message="Save this search" busy={busy} disabled={!lanes||!name.trim()} onPress={()=>void submit({action:'SAVE',name,filters,privateMarket:true})}/></>:<Copy message="Apply filters to save a lane."/>}
      {lanes?.map(lane=><View key={lane.id} style={styles.row}>
       <Pressable accessibilityRole="button" accessibilityLabel={lane.name} disabled={busy}
        onPress={()=>{onOpenLane(lane.filters);setOpen(false);}} style={styles.lane}>
        <Text style={styles.name}>{lane.name}</Text><AppIcon name="next" size={18} color={palette.blue}/>
       </Pressable>
       <Pressable accessibilityRole="button" accessibilityLabel={t('Remove')+' · '+lane.name}
        disabled={busy} onPress={()=>void submit({action:'REMOVE',id:lane.id})} style={styles.remove}>
        <Text style={styles.removeLabel}>{t('Remove')}</Text>
       </Pressable>
      </View>)}
    </ScrollView>
  </MapFilterSheet>}
 </>;
}
const styles=StyleSheet.create({
 body:{padding:14,gap:10},
 row:{flexDirection:'row',gap:10,alignItems:'center',borderTopWidth:1,borderTopColor:palette.border,paddingTop:8},
 lane:{flex:1,minHeight:44,flexDirection:'row',alignItems:'center',gap:6},
 name:{flex:1,fontWeight:'700',fontSize:15,color:palette.bluePressed},
 remove:{minHeight:44,maxWidth:'42%',alignItems:'center',justifyContent:'center',borderRadius:8,borderWidth:1,borderColor:palette.controlBorder,paddingHorizontal:9},
 removeLabel:{fontSize:13,fontWeight:'600',color:palette.ink},
});
