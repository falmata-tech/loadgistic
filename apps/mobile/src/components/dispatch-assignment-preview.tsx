import {useState} from 'react';
import {useTripTimeReached} from '../../../../src/lib/use-trip-time-reached';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {router} from 'expo-router';
import {previewAssignmentCheck,previewStopChoices,type ExampleDispatchGroup} from '../../../../src/lib/dispatch-examples.js';
import {availableSpacePercent} from '../../../../src/lib/capacity-space-estimate.js';
import type {CapacitySignal} from '../api/public-capacity';
import {useLanguage} from '../localization/provider';
import {DispatchGlance} from './dispatch-updates';
import {Choices} from './choices';
import {RouteStops} from './route-stops';
import {TransporterPreviewSheet} from './transporter-preview-sheet';
import type {Point} from '../api/tracking-stop-draft';
import {TrackingStopMap} from './tracking-stop-map';
import {Button,palette} from './ui';

// Choices are scoped to this one mounted sheet. Only the audience is passed to
// sign-in, never an example vehicle, a customer reference or an assignment.
export function DispatchAssignmentPreview({truck,group,close}:{
 truck:CapacitySignal;group:ExampleDispatchGroup;close:()=>void;
}){
 const {t}=useLanguage();
 const [choice,choose]=useState('ASK'),[changeUse,setChangeUse]=useState(false);
 const [stop,setStop]=useState('');
 const [pinned,setPinned]=useState<{scope:string;point:Point}|null>(null);
 const area=truck.currentVisible?truck.localArea:null;
 const areaEnded=useTripTimeReached(area?.until);
 if(truck.accountIsDemo!==true)return null;
 const percent=truck.currentVisible?availableSpacePercent(truck.status,truck.availablePercent,truck.availablePercentReportedAt):null;
 const route=truck.currentVisible&&!area?truck.currentPoints:[];
 const last=route.at(-1);
 const center:Point|undefined=last?[last.longitude,last.latitude]:area&&!areaEnded?[area.lng,area.lat]:undefined;
 const pinAllowed=group==='express'&&center?.every(Number.isFinite);
 const delivery=last?.label||(area&&!areaEnded?area.label:'');
 const origin=route[0]?.label||(area&&!areaEnded?area.label:'');
 const scope=[group,truck.id,origin,delivery,center].join(':');
 const useOptions=[
  {id:'ASK',label:t('Confirm with transporter')},
  {id:'SHARED',label:t('Shared space')},
  {id:'EXCLUSIVE',label:t('Exclusive use')},
 ];
 const stops=previewStopChoices(group);
 const stopOptions=stops.map(id=>({id,label:t(id)}));
 const use=choice==='EXCLUSIVE'||choice==='SHARED'?choice:undefined;
 const hint=previewAssignmentCheck(group,use,truck.status==='PARTIAL');
 return <TransporterPreviewSheet title={t('Assign shipment')} subtitle={[truck.truck,truck.platformNumber].filter(Boolean).join(' · ')} close={close}>
  <View style={s.summary}>
   <Text style={s.title}>{[truck.provider,truck.driver!==truck.provider&&truck.driver].filter(Boolean).join(' · ')}</Text>
   {!areaEnded&&<DispatchGlance truck={truck} exampleGroup={group}/>}
   {percent!==null&&<Text style={s.value}>{t('Available space: {percent}%',{percent})}</Text>}
   {area&&!areaEnded?<Text style={s.value}>{area.label} · {area.km} {t('km')}</Text>:
    route.length>1&&<RouteStops compact kind="current" stops={[route[0].label,route[route.length-1].label]}/>}
  </View>
  {stops.length>0&&<View style={s.task}>
   <Text style={s.title}>{[group==='express'?t(pinAllowed?'Pin delivery stop':'Delivery stop'):t('Choose pickup depot'),
    group==='express'?delivery:origin].filter(Boolean).join(' · ')}</Text>
   <Choices compact value={stop} options={pinAllowed?[{id:'pin',label:t('Drop a pin')},...stopOptions]:stopOptions} onChange={id=>{setStop(id);setPinned(null);}}/>
   {pinAllowed&&center&&stop==='pin'&&<TrackingStopMap key={scope} center={center} point={pinned?.scope===scope?pinned.point:null}
    onPick={point=>setPinned({scope,point})}/>}
   {group==='depot'&&stops.includes(stop)&&<View style={s.summary}>
    <Text style={s.title}>{t('Pickup depot')} · {[origin,t(stop)].filter(Boolean).join(' · ')}</Text>
    {!!delivery&&delivery!==origin&&<Text style={s.value}>{t('Handover')} → {delivery}</Text>}
   </View>}
  </View>}
  {stops.length?<Pressable accessibilityRole="button" accessibilityState={{expanded:changeUse}} onPress={()=>setChangeUse(!changeUse)} style={s.edit}>
    <Text style={[s.value,s.grow]}>{t('Vehicle use')} · {useOptions.find(item=>item.id===choice)?.label}</Text>
    <Text style={s.link}>{t(changeUse?'Close':'Change')}</Text>
   </Pressable>:<Text style={s.title}>{t('Vehicle use')}</Text>}
  {(!stops.length||changeUse)&&<Choices compact value={choice} options={useOptions} onChange={value=>{choose(value);setChangeUse(false);}}/>}
  <Text accessibilityLiveRegion="polite" style={s.value}>{t(hint)}</Text>
  <Button message="Sign in to send request" onPress={()=>{close();router.push('/account?from=capacity');}}/>
 </TransporterPreviewSheet>;
}

const s=StyleSheet.create({
 task:{gap:8},
 edit:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
 grow:{flex:1,minWidth:0},link:{fontSize:14,lineHeight:19,fontWeight:'700',color:palette.bluePressed},
 summary:{gap:4,padding:12,borderRadius:10,backgroundColor:palette.canvas},
 title:{fontSize:15,lineHeight:20,fontWeight:'700',color:palette.ink},
 value:{fontSize:14,lineHeight:20,color:palette.muted},
});
