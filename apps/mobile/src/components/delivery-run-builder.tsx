import {Pressable,StyleSheet,Text,View} from 'react-native';
import {formatWeekdayDate} from '../../../../src/lib/date-calendar.js';
import type {ManifestCommand,ManifestView} from '../../../../src/lib/tracking-sessions/manifests';
import {createRun,moveStop,runLimit,toggleStop,type DraftStop} from '../api/delivery-runs';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {RunPagination} from './delivery-run-detail';
import {Button,Copy,Field,palette} from './ui';

export type RunDraft={title:string;stops:DraftStop[];review:boolean};

export function DeliveryRunBuilder({workspaceId,view,draft,update,changePage,save,busy}:{
 workspaceId:string;view:ManifestView;draft:RunDraft;update:(next:RunDraft)=>void;
 changePage:(page:number)=>void;save:(cmd:ManifestCommand)=>void;busy:boolean;
}){
 const {t,locale}=useLanguage();
 const {title,stops,review}=draft;
 const command=createRun(workspaceId,title,stops);
 const selected=stops[0];
 const choices=view.candidates.filter(item=>!selected||selected.vehicleId===item.vehicleId);
 const allPicked=[...stops.filter(s=>!choices.some(item=>s.sessionId===item.sessionId)),...choices];
 if(!review)return <View style={s.body}>
  <Copy message="Select at least two shipments assigned to the same vehicle."/>
  {selected?<View style={s.row}>
   <Text style={s.vehicle}>{selected.vehicleLabel} · {stops.length} / {runLimit}</Text>
   <Button compact message="Stop order" disabled={stops.length<2} onPress={()=>update({...draft,review:true})}/>
  </View>:null}
  {allPicked.map(item=>{
   const index=stops.findIndex(stop=>stop.sessionId===item.sessionId);
   const disabled=index<0&&stops.length>=runLimit;
   return <Pressable key={item.sessionId} accessibilityRole="checkbox" aria-checked={index>=0}
     accessibilityState={{checked:index>=0,disabled}} disabled={disabled}
     onPress={()=>update({...draft,stops:toggleStop(stops,item)})}
     style={({pressed})=>[s.choice,(pressed||index>=0)&&s.picked,disabled&&{opacity:.55}]}>
    <View style={s.row}>
     <View style={s.flex}>
      <Text style={s.label}>{item.brokerReference||item.reference}</Text>
      <Text style={s.secondary}>{item.pickup} → {item.delivery}</Text>
      <Text style={s.secondary}>{[!selected&&item.vehicleLabel,item.deliveryDate&&formatWeekdayDate(item.deliveryDate,locale)].filter(Boolean).join(' · ')}</Text>
     </View>
     <View style={[s.check,index>=0&&s.active]}>{index>=0&&<AppIcon name="check" size={18} color={palette.surface}/>}</View>
    </View>
   </Pressable>;
  })}
  <RunPagination page={view.candidatePage} more={view.hasMoreCandidates} change={changePage}/>
 </View>;
 return <View style={s.body}>
  <Field message="Run name" value={title} onChangeText={value=>update({...draft,title:value})} maxLength={80} editable={!busy}/>
  {stops.map((stop,index)=><View key={stop.sessionId} style={s.choice}>
   <View style={s.row}>
    <View style={s.flex}>
     <Text style={s.label}>{index+1} · {stop.delivery}</Text>
     <Text style={s.secondary}>{stop.brokerReference||stop.reference}</Text>
    </View>
    {([-1,1] as const).map(dir=><Pressable key={dir} accessibilityRole="button"
      accessibilityLabel={t(dir===-1?'Move earlier':'Move later')+' · '+(stop.brokerReference||stop.reference)}
      disabled={busy||!stops[index+dir]} style={s.arrow}
      onPress={()=>update({...draft,stops:moveStop(stops,index,dir)})}>
     <AppIcon name={dir===-1?'chevronUp':'chevronDown'} color={stops[index+dir]?palette.blue:palette.border}/>
    </Pressable>)}
   </View>
   <Field message="Recipient" editable={!busy} value={stop.recipient} maxLength={80}
     onChangeText={recipient=>update({...draft,stops:stops.map(item=>item===stop?{...item,recipient}:item)})}/>
  </View>)}
  <Button busy={busy} disabled={!command} message="Save run" onPress={()=>{if(command)save(command);}}/>
 </View>;
}
const s=StyleSheet.create({
 body:{gap:10},row:{flexDirection:'row',alignItems:'center',gap:5},flex:{flex:1,minWidth:0,gap:3},
 label:{color:palette.ink,fontSize:15,lineHeight:21,fontWeight:'700'},
 vehicle:{flex:1,color:palette.bluePressed,fontSize:14,fontWeight:'700'},
 secondary:{color:palette.muted,fontSize:13,lineHeight:18},
 choice:{padding:10,gap:6,borderWidth:1,borderRadius:10,borderColor:palette.border,backgroundColor:palette.surface},
 picked:{backgroundColor:palette.blueSoft,borderColor:palette.blue},
 check:{height:24,width:24,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:palette.controlBorder,borderRadius:6},
 active:{backgroundColor:palette.blue,borderColor:palette.blue},
 arrow:{width:44,height:44,justifyContent:'center',alignItems:'center',borderWidth:1,borderRadius:8,borderColor:palette.borderSoft},
});
