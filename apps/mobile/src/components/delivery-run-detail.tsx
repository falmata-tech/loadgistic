import {useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import type {Manifest,ManifestStop} from '../../../../src/lib/tracking-sessions/manifests';
import {formatWeekdayDate} from '../../../../src/lib/date-calendar.js';
import {planLabel} from '../../../../src/lib/tracking-sessions/run-draft';
import {canDissolve} from '../api/delivery-runs';
import {statusLabel} from '../api/tracking';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {ConfirmationButton} from './confirmation-button';
import {DeliveryRunMap} from './delivery-run-map';
import {Button,Copy,palette} from './ui';

export function DeliveryRunDetail({run,current,onOpen,onPlan,onDissolve,busy=false}:{
 run:Manifest;current?:string;onOpen:(stop:ManifestStop)=>void;busy?:boolean;
 onPlan?:(stop:ManifestStop,plan:ManifestStop['plan'])=>void;onDissolve?:()=>void;
}){
 const {t,locale}=useLanguage();
 const [chosen,setChosen]=useState(current);
 const index=Math.max(0,run.stops.findIndex(item=>item.shipmentId===chosen));
 const stop=run.stops[index];
 return <View style={s.body} testID="delivery-run-detail">
  <DeliveryRunMap stops={run.stops} selected={index} onSelect={number=>setChosen(run.stops[number].shipmentId)}/>
  <View style={s.record}>
   <View style={s.row}>
    <Text style={s.tag}>{index+1} / {run.stops.length}</Text>
    <Text style={s.status}>{t(statusLabel(stop.status))}</Text>
    {stop.hasProof?<View accessible accessibilityLabel={t('Delivery proof')}><AppIcon name="documents" color={palette.blue}/></View>:null}
   </View>
   <Text style={s.recipient}>{stop.recipient}</Text>
   <Text style={s.route}>{stop.pickup} → {stop.delivery}</Text>
   {!!stop.point&&stop.point.kind==='CITY'&&<Text style={s.meta}>{t('Delivery city')}</Text>}
   <Text style={s.meta}>{[stop.brokerReference||stop.reference,stop.deliveryDate&&formatWeekdayDate(stop.deliveryDate,locale)].filter(Boolean).join(' · ')}</Text>
   {!!stop.cargoSummary&&<Text style={s.meta}>{stop.cargoSummary}</Text>}
   {stop.plan!=='DELIVER'&&<Text style={s.status}>{t(planLabel(stop.plan))}</Text>}
   <Button message="Open shipment" compact disabled={busy} onPress={()=>onOpen(stop)}/>
   {onPlan&&stop.status==='ISSUE'?<View style={s.actions}>
    {(['RETRY','RETURN','DELIVER'] as const).filter(plan=>plan!==stop.plan).map(plan=>
     <ConfirmationButton key={plan} message={planLabel(plan)} title={planLabel(plan)} compact disabled={busy}
      detail="The driver will see this instruction. Shipment progress and proof stay separate."
      confirm={planLabel(plan)} cancel="Cancel" onConfirm={()=>onPlan(stop,plan)}/>)}
   </View>:null}
  </View>
  <Text style={s.label}>{t('Stop order')}</Text>
  {run.stops.map((item,i)=><Pressable key={item.sessionId} accessibilityRole="button"
    accessibilityState={{selected:i===index}} onPress={()=>setChosen(item.shipmentId)}
    style={({pressed})=>[s.stop,(i===index||pressed)&&s.active]}>
    <Text style={s.tag}>{i+1}</Text>
    <View style={s.flex}>
     <Text style={s.label}>{item.recipient}</Text>
     <Text style={s.meta}>{item.delivery} · {t(statusLabel(item.status))}</Text>
    </View>
    {item.hasProof?<View accessible accessibilityLabel={t('Delivery proof')}><AppIcon name="documents" color={palette.blue}/></View>:null}
  </Pressable>)}
  {canDissolve(run)&&onDissolve?<ConfirmationButton message="Dissolve run" title="Dissolve run"
    detail="Existing shipments continue." cancel="Cancel" confirm="Dissolve run" disabled={busy} compact onConfirm={onDissolve}/>:null}
 </View>;
}

export function RunPagination({page,more,change}:{page:number;more:boolean;change:(value:number)=>void}){
 if(!more&&page===1)return null;
 return <View style={s.row}>
  <Button compact secondary message="Previous" disabled={page<=1} onPress={()=>change(page-1)}/>
  <Copy>{page}</Copy>
  <Button compact secondary message="Next" disabled={!more} onPress={()=>change(page+1)}/>
 </View>;
}

const s=StyleSheet.create({
 body:{gap:8},record:{padding:12,gap:6,borderWidth:1,borderRadius:12,borderColor:palette.border,backgroundColor:palette.surface},
 row:{gap:8,flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap'},
 actions:{flexDirection:'row',gap:6,flexWrap:'wrap'},
 flex:{flex:1,minWidth:0,gap:3},
 recipient:{fontSize:18,fontWeight:'700',color:palette.ink},
 route:{fontSize:15,fontWeight:'600',lineHeight:21,color:palette.ink},
 label:{fontWeight:'700',fontSize:15,color:palette.ink},
 status:{color:palette.bluePressed,fontWeight:'700',fontSize:14,flexShrink:1},
 meta:{fontSize:13,lineHeight:18,color:palette.muted},
 tag:{minWidth:28,paddingVertical:5,paddingHorizontal:7,borderRadius:8,fontSize:14,textAlign:'center',fontWeight:'700',color:palette.surface,backgroundColor:palette.ink},
 stop:{padding:10,gap:10,borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,backgroundColor:palette.surface,alignItems:'center',flexDirection:'row'},
 active:{backgroundColor:palette.blueSoft,borderColor:palette.blue},
});
