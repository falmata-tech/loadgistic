import {useState} from 'react';
import {ScrollView,StyleSheet,Text,View} from 'react-native';
import {z} from 'zod';
import {privateTrackingStop} from '../../../../src/lib/tracking-sessions/contracts';
import {formatStopWindow,readStopPin,type Point} from '../api/tracking-stop-draft';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import {MapFilterSheet} from './map-filter-sheet';
import {AppIcon} from './app-icon';
import {TrackingStopMap} from './tracking-stop-map';
import {Button,Copy,ErrorText,LoadingSkeleton,palette} from './ui';
import {WorkspaceFact} from './workspace-task';

const detailResponse=z.object({ok:z.literal(true),data:z.object({stops:z.array(privateTrackingStop).max(3)}).strict()});
type Target={sessionId:string;workspaceId:string}|{shipmentId:string};

// Only mount from the active authenticated detail task. Never add the
// operational projection to TrackingMap or to the shared customer payload.
export function PrivateTrackingStops({target,route}:{target:Target;route:{label:string;placeRef?:string}[]}){
 const {t}=useLanguage();
 const [selected,setSelected]=useState<{label:string;point:Point}|null>(null);
 const query=useAccountQuery<unknown>('/api/tracking/stops?'+('sessionId' in target?
  `sessionId=${target.sessionId}&workspaceId=${target.workspaceId}`:`shipmentId=${target.shipmentId}`));
 const result=detailResponse.safeParse(query.data);
 const stops=result.success?result.data.data.stops:null;
 const mismatch=stops?.length&&route.length&&(stops.length!==route.length||stops.some((stop,i)=>route[i].placeRef&&stop.placeRef!==route[i].placeRef));
 if(query.loading||query.refreshing)return <LoadingSkeleton/>;
 if(!stops||mismatch||query.error)return <>
  <CityStops route={route}/>
  <ErrorText message="Could not load stops."/>
  <Button compact secondary message="Retry" onPress={()=>void query.reload()}/>
 </>;
 if(!stops.length)return <CityStops route={route}/>;
 return <View style={{gap:10}} testID="private-tracking-stops">
  {stops.map((stop,index)=>{
   const point=readStopPin(stop),time=formatStopWindow(stop);
   return <View key={index} style={s.card}>
    <Text style={s.caption}>{t(role(index,stops.length))}</Text>
    <Text style={s.primary}>{stop.label||stop.placeLabel}</Text>
    {stop.label?<Copy>{stop.placeLabel}</Copy>:null}
    {time?<View style={s.window}>
     <AppIcon name="clock" size={16} color={palette.bluePressed}/>
     <Text style={s.time} accessibilityLabel={t('Time window (EAT)')+' · '+time}>{time} EAT</Text>
    </View>:null}
    {stop.instructions?<Text selectable style={s.note}>{stop.instructions}</Text>:null}
    {point?<Button secondary compact message="View on map" onPress={()=>setSelected({label:stop.label||stop.placeLabel,point})}/>:null}
   </View>;
  })}
  {selected?<MapFilterSheet title="View on map" icon="route" closeLabel="Close" onMap={false} testID="private-stop-detail" onClose={()=>setSelected(null)}>
   <ScrollView style={{flexShrink:1}} contentContainerStyle={{padding:12,gap:8}}><Text style={s.primary}>{selected.label}</Text>
    <TrackingStopMap center={selected.point} point={selected.point}/>
   </ScrollView>
  </MapFilterSheet>:null}
 </View>;
}
function role(index:number,count:number){return index===0?'Pickup':index===count-1?'Delivery':'Passing through city';}
export function CityStops({route}:{route:{label:string}[]}){
 return <>{route.map((point,i)=><WorkspaceFact key={i} message={i===0?'Pickup city':i===route.length-1?'Delivery city':'Passing through city'} value={point.label}/>)}</>;
}
const s=StyleSheet.create({
 card:{gap:5,padding:12,borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,backgroundColor:palette.surface},
 window:{flexDirection:'row',alignItems:'center',gap:6},
 time:{flexShrink:1,color:palette.ink,fontSize:14,lineHeight:20,fontWeight:'600'},
 caption:{fontSize:13,fontWeight:'700',color:palette.bluePressed},
 primary:{fontSize:16,lineHeight:21,fontWeight:'700',color:palette.ink},
 note:{fontSize:15,lineHeight:21,color:palette.ink,paddingVertical:5}
});
