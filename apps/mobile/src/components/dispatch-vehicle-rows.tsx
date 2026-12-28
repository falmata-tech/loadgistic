import {useRef} from 'react';
import {FlatList,Pressable,StyleSheet,Text,View} from 'react-native';
import {dispatchRowTrip} from '../../../../src/lib/dispatch-row-trip';
import type {CapacitySignal} from '../api/public-capacity';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {ExampleBadge} from './example-badge';
import {palette} from './ui';

export type DispatchRoster={
 items:CapacitySignal[];
 selectedId?:string;
 readOffset:()=>number;
 remember:(offset:number)=>void;
 choose:(item:CapacitySignal)=>void;
};

// The map has already applied workspace access and capacity filters. Keep this
// list bound to those exact records, including reports with no usable marker.
export function DispatchVehicleRows({items,selectedId,readOffset,remember,choose}:DispatchRoster){
 const {t}=useLanguage();
 const list=useRef<FlatList<CapacitySignal>>(null);
 const restored=useRef(false);
 return <FlatList ref={list} testID="dispatch-vehicle-list" data={items} keyExtractor={item=>item.id}
  initialNumToRender={8} keyboardShouldPersistTaps="handled" style={s.list}
  onScroll={event=>{if(restored.current)remember(event.nativeEvent.contentOffset.y);}} scrollEventThrottle={64}
  onContentSizeChange={(_,height)=>{
   // Ignore mount-time scroll events until the keyed roster can restore its
   // offset. Later layout changes must not jump back as rows are measured.
   if(restored.current||!list.current||height<=0)return;
   const offset=readOffset();
   restored.current=true;
   if(offset>0)list.current.scrollToOffset({offset,animated:false});
  }}
  renderItem={({item})=>{
   const selected=item.id===selectedId;
   const {kind,percent,points}=dispatchRowTrip(item);
   const origin=points[0]?.label;
   const destination=points[points.length-1]?.label;
   const route=origin&&destination&&origin!==destination?`${origin} → ${destination}`:'';
   return <Pressable accessibilityRole="button" accessibilityState={{selected}} testID="dispatch-vehicle-row"
    onPress={()=>choose(item)} style={({pressed})=>[s.row,(pressed||selected)&&s.selected]}>
    <View style={s.identity}>
     <View style={s.titleRow}><Text style={s.title}>{item.truck}</Text>{item.accountIsDemo&&<ExampleBadge kind="vehicle"/>}</View>
     <Text style={s.meta}>{[item.platformNumber,item.provider].filter(Boolean).join(' · ')}</Text>
     {kind==='preferred'&&<Text style={s.route}>{t('Preferred coverage')}</Text>}
     {kind==='planned'&&<Text style={s.planned}>{t('Planned route')}</Text>}
     {route?<Text style={s.route}>{route}</Text>:null}
     {kind==='planned'&&percent===null&&<Text style={s.meta}>{t('Future space estimate not reported')}</Text>}
     {kind==='current'&&(item.latitude===null||item.longitude===null)&&<Text style={s.meta}>{t('Location update unavailable')}</Text>}
    </View>
    {percent!==null&&<Text style={s.space} accessibilityLabel={kind==='planned'
      ?t('Estimated space available: {percent}%',{percent}):t('Available space: {percent}%',{percent})}>{percent}%</Text>}
    <AppIcon name="next" size={16} color={palette.blue}/>
   </Pressable>;
  }}/>
}
const s=StyleSheet.create({
 list:{minHeight:0,flexShrink:1},
 row:{minHeight:64,flexDirection:'row',alignItems:'center',paddingHorizontal:12,paddingVertical:10,gap:8,borderTopWidth:1,borderTopColor:palette.borderSoft},
 selected:{backgroundColor:palette.blueSoft},
 titleRow:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:5},
 identity:{flex:1,minWidth:0,gap:3},
 title:{color:palette.ink,fontWeight:'700',fontSize:15},
 meta:{color:palette.muted,fontSize:12,lineHeight:16},
 planned:{color:palette.bluePressed,fontWeight:'700',fontSize:12,lineHeight:16},
 route:{color:palette.ink,fontSize:12,lineHeight:16},
 space:{color:palette.bluePressed,fontWeight:'800',fontSize:13,paddingHorizontal:6,paddingVertical:5,borderRadius:8,backgroundColor:palette.blueSoft},
});
