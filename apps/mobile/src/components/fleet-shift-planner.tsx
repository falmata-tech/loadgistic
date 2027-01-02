import {useState} from 'react';
import {FlatList,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {dispatchGroupData,type DispatchGroup} from '../../../../src/lib/business-workspaces/dispatch-groups';
import type {FleetVehicle} from '../../../../src/lib/fleet-shifts';
import {formatWeekdayDate} from '../../../../src/lib/date-calendar.js';
import {groupReservations,shiftOperations,type ShiftDraft} from '../api/fleet-shifts';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {Choices} from './choices';
import {DatePicker} from './date-picker';
import {JourneyClock} from './journey-clock';
import {Button,Copy,ErrorText,Field,LoadingSkeleton,palette} from './ui';

type Props={draft:ShiftDraft;change:(update:Partial<ShiftDraft>)=>void};
type Roster=Props&{vehicles:FleetVehicle[];next:()=>void};

export function ShiftGroupPicker({workspaceId,groupId,vehicles,choose}:{
 workspaceId:string;groupId?:string;vehicles:FleetVehicle[];choose:(group:DispatchGroup,ids:string[])=>void;
}){
 const {t}=useLanguage();
 const query=useAccountQuery<{ok?:boolean;data?:unknown}>('/api/business-workspaces/'+workspaceId+'/dispatch-groups?page=1');
 const parsed=dispatchGroupData.safeParse(query.data?.data);
 const groups=!query.error&&query.data?.ok===true&&parsed.success&&parsed.data.workspaceId===workspaceId?parsed.data.groups:null;
 if(!groups)return <View style={s.body}>{query.loading?<LoadingSkeleton layout="list"/>:<>
  <ErrorText message="Could not load dispatch groups."/><Button message="Retry" secondary onPress={()=>void query.reload()}/>
 </>}</View>;
 return <ScrollView style={s.scroll} contentContainerStyle={s.body}>
  {!groups.length&&<Copy message="No matching vehicles."/>}
  {[...groups].sort((a,b)=>Number(b.id===groupId)-Number(a.id===groupId)).map(group=>{
   const ids=groupReservations(vehicles,group);
   return <Pressable key={group.id} accessibilityRole="button" accessibilityState={{disabled:!ids.length}} disabled={!ids.length}
    style={[s.item,group.id===groupId&&s.chosen]} onPress={()=>choose(group,ids)}>
    <View style={s.identity}><Text style={s.name}>{group.name}</Text>
     <Text style={s.meta}>{t('Dedicated vehicles')} · {ids.length} / {group.vehicleIds.length}</Text>
    </View>
    {!!ids.length&&<AppIcon name="next" color={palette.blue}/>}
   </Pressable>;
  })}
 </ScrollView>;
}

export function ShiftVehiclePicker({vehicles,draft,change,next,groups}:{groups:()=>void}&Roster){
 const [term,setTerm]=useState('');
 const {t,locale}=useLanguage(),match=term.trim().toLowerCase();
 const ids=draft.agreements;
 const shown=match?vehicles.filter(row=>[row.number,row.transporter].some(v=>v.toLowerCase().includes(match))):vehicles;
 const valid=ids.length>0&&ids.length<=50&&vehicles.filter(row=>ids.includes(row.agreementId)).length===ids.length;
 return <>
  <View style={s.controls}>
   <View style={s.line}>
    <View style={s.identity}><Button secondary compact message="Select group" onPress={groups}/></View>
    <Button secondary compact message="Clear all" disabled={!ids.length} onPress={()=>change({agreements:[]})}/>
   </View>
   {vehicles.length>6&&<Field message="Search vehicles" value={term} onChangeText={setTerm} maxLength={80}/>}
   {!!ids.length&&!valid?<ErrorText message="This shift changed. Refresh and try again."/>:<Text style={s.meta}>{t('Select up to 50 vehicles.')}</Text>}
  </View>
  <FlatList data={shown} keyExtractor={row=>row.agreementId} style={s.scroll} contentContainerStyle={s.rows}
   keyboardShouldPersistTaps="handled" ListEmptyComponent={<Copy message="No matching vehicles."/>} renderItem={({item})=>{
    const checked=ids.includes(item.agreementId),disabled=!checked&&ids.length>=50;
    return <Pressable accessibilityRole="checkbox" aria-checked={checked} accessibilityState={{checked,disabled}}
     disabled={disabled} style={[s.item,checked&&s.chosen,disabled&&s.disabled]}
     onPress={()=>change({agreements:checked?ids.filter(id=>id!==item.agreementId):[...ids,item.agreementId]})}>
     <View style={[s.check,checked&&s.active]}>{checked&&<AppIcon name="check" size={16} color={palette.surface}/>}</View>
     <View style={s.identity}>
      <Text style={s.name}>{item.number}</Text><Text style={s.meta}>{item.transporter}</Text>
      <Text style={s.info}>{t('Reservation ends {date}',{date:formatWeekdayDate(item.until,locale,{time:true,timeZone:'Africa/Addis_Ababa'})+' EAT'})}</Text>
     </View>
    </Pressable>;
   }}/>
  <View style={s.footer}>
   <Text accessibilityLiveRegion="polite" style={s.name}>{t('{count} selected',{count:ids.length})}</Text>
   <View style={s.identity}><Button compact message="Next" disabled={!valid} onPress={next}/></View>
  </View>
 </>;
}

function ShiftTime({message,value,set,disabled}:{message:string;value:string;set:(v:string)=>void;disabled:boolean}){
 const {t}=useLanguage();
 const [day='',time='']=value.split('T');
 return <View style={{gap:5}}>
  <Text style={s.name}>{t(message)}</Text>
  <View style={s.line}><View style={s.day}>
   <DatePicker message={message} value={day} onChange={value=>set(value+'T'+time)}
    disabled={disabled} required timeZone="Africa/Addis_Ababa" showLabel={false}/>
  </View>
  <View style={s.time}>
   <JourneyClock message={message} value={time} onChange={value=>set(day+'T'+value)} disabled={!day||disabled} showLabel={false}/>
  </View></View>
 </View>;
}

export function ShiftEditor({draft,change,selected,busy,disabled,send,problem}:Props&{
 selected:FleetVehicle[];busy:boolean;disabled:boolean;send:()=>void;problem:string;
}){
 const {t}=useLanguage();
 const goalError=draft.operation==='LOCAL'&&!!draft.target&&!/^([1-9]|[1-4][0-9]|50)$/.test(draft.target);
 return <>
  <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" style={s.scroll}>
   <View style={s.summary}>
    <Text style={s.name}>{t('{count} selected',{count:selected.length})}</Text>
    <Text style={s.meta} numberOfLines={2}>{selected.map(row=>row.number).join(' · ')}</Text>
   </View>
   <View style={{gap:6}}>
    <Text style={s.name}>{t('Dispatch guidance')}</Text>
    <Choices compact disabled={busy} value={draft.operation} options={Object.entries(shiftOperations).map(([id,label])=>({id,label:t(label)}))}
     onChange={value=>{if(value!==draft.operation)change({operation:value as ShiftDraft['operation'],target:''});}}/>
   </View>
   <Field message="Reporting point or area" value={draft.point} maxLength={100} onChangeText={point=>change({point})} editable={!busy}/>
   <ShiftTime message="Start" value={draft.starts} set={starts=>change({starts})} disabled={busy}/>
   <ShiftTime message="End" value={draft.ends} set={ends=>change({ends})} disabled={busy}/>
   <Text style={s.meta}>{t('Times are in Ethiopia (EAT).')}</Text>
   {draft.operation==='LOCAL'&&<View style={{gap:4}}>
    <Field label={t('Pickup goal per vehicle')+' · '+t('Optional')} value={draft.target} keyboardType="number-pad"
     editable={!busy} onChangeText={target=>change({target})}/>
    {goalError&&<ErrorText message="Enter a whole number from 1 to 50."/>}
   </View>}
   <View style={{gap:6}}>
    <Text style={s.name}>{t('Priority')}</Text>
    <Choices compact value={draft.urgent?'URGENT':'NORMAL'} disabled={busy}
     options={[{id:'NORMAL',label:t('Normal')},{id:'URGENT',label:t('Urgent')}]}
     onChange={value=>change({urgent:value==='URGENT'})}/>
   </View>
   <Field label={t('Driver instructions')+' · '+t('Optional')} value={draft.note} maxLength={200}
    onChangeText={note=>change({note})} editable={!busy}/>
  </ScrollView>
  <View style={s.controls}>
   <ErrorText message={problem}/>
   <Button compact message="Send shift" busy={busy} disabled={disabled||draft.point.trim().length<2||goalError||selected.length!==draft.agreements.length} onPress={send}/>
  </View>
 </>;
}

const s=StyleSheet.create({
 scroll:{flexShrink:1,minHeight:0},body:{padding:12,gap:12},rows:{paddingHorizontal:12,gap:6},
 controls:{padding:10,gap:6},
 footer:{flexDirection:'row',gap:12,padding:10,alignItems:'center',borderTopWidth:1,borderTopColor:palette.borderSoft},
 line:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:6},
 day:{flexGrow:1,flexBasis:166},time:{flexGrow:1,flexBasis:144},
 item:{minHeight:50,padding:10,borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,flexDirection:'row',gap:10,alignItems:'center'},
 identity:{flex:1,minWidth:0,gap:2},chosen:{backgroundColor:palette.blueSoft,borderColor:palette.blue},
 disabled:{opacity:.55},summary:{gap:4,padding:10,backgroundColor:palette.canvas,borderRadius:10},
 check:{width:23,height:23,alignItems:'center',justifyContent:'center',borderWidth:1.5,borderColor:palette.controlBorder,borderRadius:6},
 active:{backgroundColor:palette.blue,borderColor:palette.blue},
 name:{fontSize:14,lineHeight:19,color:palette.ink,fontWeight:'700',flexShrink:1},
 meta:{fontSize:13,lineHeight:18,color:palette.muted},info:{fontSize:12,lineHeight:17,color:palette.bluePressed},
});
