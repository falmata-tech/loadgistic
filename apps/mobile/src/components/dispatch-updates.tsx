import {useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {DEPOT_STAGES,DEPOT_STAGE_LABELS,operationSignals,type OperationSignals} from '../../../../src/lib/capacity-operations.js';
import {routeReportTime} from '../../../../src/lib/capacity-space-estimate.js';
import type {ExampleDispatchGroup} from '../../../../src/lib/dispatch-examples.js';
import {dispatchSignal,type DispatchSignalRow} from '../../../../src/lib/dispatch-signals.js';
import {useTripTimeReached} from '../../../../src/lib/use-trip-time-reached';
import {dispatchUpdateRow,type DispatchDraft} from '../api/dispatch-updates';
import type {CapacitySignal} from '../api/public-capacity';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {Choices} from './choices';
import {ErrorText,Field,palette} from './ui';

type Saved=Partial<OperationSignals>&{status?:string|null};

export function ReportedOperations({saved,editing=false}:{saved:Saved;editing?:boolean}){
 const {t,locale}=useLanguage();
 const active=operationSignals({status:saved.status,pickup_slots:saved.pickupSlots,depot_stage:saved.depotStage,operations_until:saved.operationsUntil});
 // Postgres can send six fractional digits. Use the same millisecond
 // clock as the other capacity deadlines, including on a long-open sheet.
 const ended=useTripTimeReached(active?new Date(active.operationsUntil).toISOString():undefined);
 if(!active||ended)return null;
 return <View style={s.summary}>
  <Text style={s.label}>{[
   active.pickupSlots!==undefined&&t('Pickup slots: {count}',{count:active.pickupSlots}),
   active.depotStage&&t(DEPOT_STAGE_LABELS[active.depotStage]),
  ].filter(Boolean).join(' · ')}</Text>
  <Text style={s.meta}>{t('Expires {date}.',{date:routeReportTime(active.operationsUntil,locale)+' EAT'})}</Text>
  {editing&&<Text style={s.meta}>{t('Leave a field blank to stop sharing that update.')}</Text>}
 </View>;
}

export function DispatchUpdateFields({draft,change,invalid,busy=false,saved}:{
 draft:DispatchDraft;change:(draft:DispatchDraft)=>void;invalid:boolean;busy?:boolean;saved?:Saved|null;
}){
 const {t}=useLanguage();
 const [expanded,setExpanded]=useState(false);
 const summary=[draft.pickup?.trim()&&!invalid&&t('Pickup slots: {count}',{count:Number(draft.pickup)}),
  draft.depot&&t(DEPOT_STAGE_LABELS[draft.depot])].filter(Boolean).join(' · ');
 return <View style={s.panel}>
  {!!saved?.operationsUntil&&<ReportedOperations saved={saved} editing/>}
  <Pressable accessibilityRole="button" accessibilityLabel={t('Dispatch updates')}
   accessibilityState={{expanded,disabled:busy}} disabled={busy}
   onPress={()=>setExpanded(!expanded)} style={s.trigger}>
   <View style={s.grow}>
    <Text style={s.label}>{t('Dispatch updates')}</Text>
    <Text style={s.meta}>{expanded?t('Shared for up to 2 hours with your capacity report.'):
      summary||[t('Pickup slots'),t('Depot status')].join(' · ')}</Text>
   </View>
   <View style={{transform:[{rotate:expanded?'-90deg':'90deg'}]}}><AppIcon name="next" size={16} color={palette.blue}/></View>
  </Pressable>
  {expanded&&<View style={s.entry}>
    <View style={s.number}><Field message="Pickup slots" keyboardType="number-pad" editable={!busy}
      placeholder={t('Not reported')} value={draft.pickup??''} onChangeText={pickup=>change({...draft,pickup})}/></View>
    <Text style={[s.meta,s.grow]}>{t('How many more pickups can you take?')}</Text>
  </View>}
  {invalid&&<ErrorText message="Enter a whole number from 0 to 50."/>}
  {expanded&&<>
   <Text style={s.label}>{t('Depot status')}</Text>
   <Choices compact disabled={busy} options={[{id:'',label:t('Not reported')},...DEPOT_STAGES.map(id=>({id,label:t(DEPOT_STAGE_LABELS[id])}))]}
    value={draft.depot??''} onChange={value=>change({...draft,depot:DEPOT_STAGES.find(id=>id===value)})}/>
  </>}
 </View>;
}

type GlanceProps={truck:CapacitySignal;exampleGroup?:ExampleDispatchGroup}|{work:DispatchSignalRow};
export function DispatchGlance(props:GlanceProps){
 const {t}=useLanguage();
 const signal='work' in props?dispatchSignal(props.work):
  dispatchSignal(dispatchUpdateRow(props.truck),props.truck.accountIsDemo===true?props.exampleGroup:'');
 // Re-render at the earlier of the update deadline and the area cutoff.
 useTripTimeReached(signal?.until?new Date(signal.until).toISOString():undefined);
 if(!signal)return null;
 return <Text style={signal.reported?s.label:s.meta}>{t(signal.label,signal.values)}</Text>;
}

const s=StyleSheet.create({
 panel:{padding:10,gap:8,borderRadius:12,borderWidth:1,borderColor:palette.border,backgroundColor:palette.surface},
 summary:{gap:2},
 label:{fontSize:14,lineHeight:19,fontWeight:'700',color:palette.bluePressed},
 meta:{fontSize:13,lineHeight:18,color:palette.muted},
 trigger:{flexDirection:'row',alignItems:'center',minHeight:44,gap:6},
 entry:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:9},
 grow:{flexGrow:1,flexBasis:100,minWidth:0},
 number:{flexBasis:140,flexGrow:1},
});
