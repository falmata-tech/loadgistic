import {useRef} from 'react';
import type {ExampleDispatchGroup} from '../../../../src/lib/dispatch-examples.js';
import {dispatchCohort} from '../../../../src/lib/dispatch-signals.js';
import {useTripTimeReached} from '../../../../src/lib/use-trip-time-reached';
import {dispatchReadings} from '../api/dispatch-updates';
import {FlatList,Pressable,StyleSheet,Text,View} from 'react-native';
import {dispatchRowTrip} from '../../../../src/lib/dispatch-row-trip';
import type {CapacitySignal} from '../api/public-capacity';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {ExampleBadge} from './example-badge';
import {palette} from './ui';

export type DispatchRoster={
 items:CapacitySignal[];
 exampleGroup?:ExampleDispatchGroup;
 filter?:string;
 rememberFilter?:(code:string)=>void;
 selectedId?:string;
 readOffset:()=>number;
 remember:(offset:number)=>void;
 choose:(item:CapacitySignal)=>void;
};

// The map has already applied workspace access and capacity filters. Keep this
// list bound to those exact records, including reports with no usable marker.
export function DispatchVehicleRows({items,selectedId,readOffset,remember,choose,exampleGroup,filter,rememberFilter}:DispatchRoster){
 const {t}=useLanguage();
 const list=useRef<FlatList<CapacitySignal>>(null);
 const restored=useRef(false);
 const {rows,readings,deadline,now}=dispatchReadings(items,exampleGroup);
 const cohort=dispatchCohort(rows,exampleGroup,now);
 const active=cohort?.choices.some(choice=>choice.code===filter)?filter:'';
 useTripTimeReached(deadline);
 const shown=!active?items:items.filter(item=>{
  const signal=readings.get(item.id);
  return signal&&(signal.code||'unknown')===active;
 });
 const facets=cohort?<View accessibilityLabel={t('Dispatch updates')} style={s.facets}>
  {[{code:'',label:'All vehicles',count:items.length},...cohort.choices].map(({code,label,count})=>
   <Pressable key={code} accessibilityRole="button" aria-pressed={active===code} accessibilityState={{selected:active===code}}
    style={[s.facet,active===code&&s.active]} onPress={()=>{
     const nextFilter=code===active?'':code;
     rememberFilter?.(nextFilter);remember(0);
     list.current?.scrollToOffset({offset:0,animated:false});
    }}>
    <Text style={active===code?s.planned:s.route}>{t(label)} · {count}</Text>
   </Pressable>)}
 </View>:null;
 return <FlatList ref={list} testID="dispatch-vehicle-list" ListHeaderComponent={facets} data={shown} keyExtractor={item=>item.id}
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
   const reading=readings.get(item.id);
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
     {reading&&<Text style={reading.reported?s.planned:s.meta}>{t(reading.label,reading.values)}</Text>}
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
 facets:{flexDirection:'row',flexWrap:'wrap',paddingHorizontal:8,paddingVertical:6,gap:5},
 facet:{minHeight:44,alignItems:'center',justifyContent:'center',paddingHorizontal:8,borderWidth:1,borderRadius:9,borderColor:palette.border,maxWidth:'100%'},
 active:{borderColor:palette.blue,backgroundColor:palette.blueSoft},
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
