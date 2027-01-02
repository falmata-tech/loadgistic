import {useRef,useState,type RefObject} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {exampleDispatchGroups,exampleWorkflowDescriptions,type ExampleDispatchGroup} from '../../../../src/lib/dispatch-examples.js';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {MapFilterSheet} from './map-filter-sheet';
import {palette} from './ui';

const symbols={'':'truck',express:'motorbike',freight:'route',depot:'profile'} as const;

export function ExampleDispatchGroups({value,onSelect,mapSurface}:{
 value:ExampleDispatchGroup;onSelect:(group:ExampleDispatchGroup)=>void;mapSurface:RefObject<View|null>;
}){
 const {t}=useLanguage();
 const [open,setOpen]=useState(false);
 const trigger=useRef<View>(null);
 const current=exampleDispatchGroups.find(row=>row.id===value)!;
 function close(){
  setOpen(false);
  requestAnimationFrame(()=>trigger.current?.focus());
 }
 return <>
  <Pressable ref={trigger} accessibilityRole="button" accessibilityLabel={t('Dispatch groups')}
   accessibilityValue={{text:t(current.label)}} accessibilityState={{expanded:open}}
   onPress={()=>setOpen(true)} style={({pressed})=>[s.trigger,(pressed||open||!!value)&&s.active]}>
   <Text numberOfLines={2} style={s.current}>{t(value?current.label:'Dispatch groups')}</Text>
   <AppIcon name="chevronDown" size={16} color={palette.blue}/>
  </Pressable>
  {open&&<MapFilterSheet title="Dispatch groups" closeLabel="Close" testID="example-dispatch-groups"
    icon="boxes" mapSurface={mapSurface} onClose={close}>
   <ScrollView style={{flexShrink:1}} contentContainerStyle={s.list}>
    <View accessibilityRole="radiogroup" accessibilityLabel={t('Dispatch groups')} style={{gap:3}}>
     {exampleDispatchGroups.map(row=>{
      const hint=exampleWorkflowDescriptions[row.id]?t(exampleWorkflowDescriptions[row.id]):undefined;
      return <Pressable key={row.id} accessibilityRole="radio" accessibilityLabel={t(row.label)}
       accessibilityHint={hint}
       accessibilityState={{checked:value===row.id}} onPress={()=>{close();if(value!==row.id)onSelect(row.id);}}
       style={({pressed})=>[s.row,(pressed||row.id===value)&&s.active]}>
      <AppIcon name={symbols[row.id]} size={19} color={palette.blue}/>
      <View style={s.identity}>
       <Text style={s.name}>{t(row.label)}</Text>
       {!!hint&&<Text style={s.detail}>{hint}</Text>}
      </View>
      {row.id===value&&<AppIcon name="check" size={18} color={palette.bluePressed}/>}
     </Pressable>;
     })}
    </View>
   </ScrollView>
  </MapFilterSheet>}
 </>;
}

const s=StyleSheet.create({
 trigger:{minHeight:44,flexShrink:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,
  paddingHorizontal:10,paddingVertical:4,backgroundColor:palette.surface,borderWidth:1,borderRadius:8,
  borderColor:palette.controlBorder,boxShadow:'0 2px 6px rgba(11,29,58,0.12)'},
 current:{fontSize:13,lineHeight:17,color:palette.bluePressed,fontWeight:'700',textAlign:'center',flexShrink:1},
 list:{padding:8},
 row:{minHeight:44,paddingVertical:6,paddingHorizontal:9,borderRadius:9,borderWidth:1,borderColor:'transparent',
  flexDirection:'row',gap:10,alignItems:'center'},
 identity:{flex:1,gap:2},
 name:{fontSize:15,lineHeight:20,color:palette.ink,fontWeight:'600'},
 detail:{fontSize:12,lineHeight:16,color:palette.muted},
 active:{borderColor:palette.blue,backgroundColor:palette.blueSoft}
});
