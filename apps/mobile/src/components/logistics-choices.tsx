import {useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {LOGISTICS_SERVICES,LOGISTICS_VEHICLES,type LogisticsOffering} from '../../../../src/lib/logistics-public-profile/contract';
import {choiceCount,offering} from '../../../../src/lib/logistics-directory-links';
import {useLogisticsChoices,type ChoiceProps} from '../../../../src/lib/use-logistics-choices';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {MapFilterSheet} from './map-filter-sheet';
import {Button,ErrorText,palette} from './ui';
import {WorkspaceFact} from './workspace-task';
import {PlacePicker} from './place-picker';

export function OfferingSummary({value}:{value:Partial<LogisticsOffering>}){
 const {t}=useLanguage();
 const {services,vehicles,areas,lanes}=offering(value);
 return <>
  {!!services.length&&<WorkspaceFact message="Services" value={services.map(item=>t(item)).join(' · ')}/>}
  {!!vehicles.length&&<WorkspaceFact message="Vehicle types needed" value={vehicles.map(item=>t(item)).join(' · ')}/>}
  {!!areas.length&&<WorkspaceFact message="Service areas" value={areas.map(area=>area.label).join(' · ')}/>}
  {!!lanes.length&&<WorkspaceFact message="Routes served" value={lanes.map(lane=>lane.from.label+' → '+lane.to.label).join('\n')}/>}
 </>;
}

export function LogisticsChoices({owner,initial,apply,disabled}:{owner?:boolean;initial:LogisticsOffering;apply:ChoiceProps['apply'];disabled?:boolean}){
 const [open,setOpen]=useState(false);
 const {t}=useLanguage(),count=choiceCount(initial),label=owner?'Services and coverage':'Filters';
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel={t(label)} disabled={disabled} onPress={()=>setOpen(true)}
   style={[styles.trigger,!owner&&count>0&&styles.selected]}>
   <AppIcon name={owner?'network':'filters'} color={palette.blue} size={18}/>
   {owner&&<Text style={styles.label}>{t(label)}</Text>}
   {count>0&&<Text style={styles.count}>{count}</Text>}
   {owner&&<AppIcon name="next" size={18} color={palette.blue}/>}
  </Pressable>
  {open&&!disabled&&<ChoiceSheet owner={owner} initial={initial} close={()=>setOpen(false)} apply={next=>{apply(next);setOpen(false);}}/>}
 </>;
}

function ChoiceSheet(props:ChoiceProps){
 const {t}=useLanguage(),{owner,close}=props;
 const state=useLogisticsChoices(props),{draft,pending,route,expanded}=state;
 const coverage=route?'lanes':'areas';
 function choices(field:'services'|'vehicles',options:readonly string[]){
  return options.map(item=>{
   const checked=draft[field].includes(item);
   return <Pressable key={item} accessibilityRole="checkbox" accessibilityLabel={t(item)} accessibilityState={{checked}} aria-checked={checked}
    onPress={()=>state.toggle(field,item)} style={[styles.choice,checked&&styles.selected]}>
    <View style={[styles.box,checked&&styles.checked]}>{checked&&<AppIcon name="check" size={14} color={palette.surface}/>}</View>
    <Text style={styles.option}>{t(item)}</Text>
   </Pressable>;
  });
 }
 return <MapFilterSheet onMap={false} title={owner?'Services and coverage':'Filters'} closeLabel="Close" onClose={close} testID="logistics-choices">
  <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
   <Text accessibilityRole="header" style={styles.label}>{t('Services')}</Text>
   {choices('services',LOGISTICS_SERVICES)}
   <Pressable accessibilityRole="button" accessibilityLabel={t('Vehicle types needed')} accessibilityState={{expanded}} aria-expanded={expanded} style={styles.reveal} onPress={()=>state.setExpanded(!expanded)}>
    <AppIcon name="truck" size={18} color={palette.blue}/>
    <Text style={styles.label}>{t('Vehicle types needed')}</Text>
    {draft.vehicles.length>0&&<Text style={styles.count}>{draft.vehicles.length}</Text>}
    <AppIcon name={expanded?'chevronUp':'chevronDown'} size={18} color={palette.blue}/>
   </Pressable>
   {expanded?choices('vehicles',LOGISTICS_VEHICLES):draft.vehicles.length>0&&<Text style={styles.muted}>{draft.vehicles.map(item=>t(item)).join(' · ')}</Text>}
   <View style={styles.segment}>
    {[false,true].map(value=><Pressable accessibilityRole="button" accessibilityState={{selected:route===value}} aria-selected={route===value} style={[styles.mode,route===value&&styles.selected]}
     accessibilityLabel={t(value?'Route':'Service area')} key={String(value)} onPress={()=>state.switchMode(value)}>
     <Text style={styles.option}>{t(value?'Route':'Service area')}{owner&&draft[value?'lanes':'areas'].length>0?' · '+draft[value?'lanes':'areas'].length:''}</Text>
    </Pressable>)}
    {state.started&&<Pressable accessibilityRole="button" accessibilityLabel={t(route?'Clear route':'Clear city')} onPress={state.clearPlace} style={styles.clear}>
     <AppIcon name="close" size={17} color={palette.blue}/>
    </Pressable>}
   </View>
   {owner&&draft[coverage].map((entry,index)=>{
    const text='from' in entry?entry.from.label+' → '+entry.to.label:entry.label;
    return <Pressable key={coverage+index} accessibilityRole="button" accessibilityLabel={t('Remove')+' '+text}
     style={styles.choice} onPress={()=>state.remove(coverage,index)}>
     <Text style={styles.option}>{text}</Text><AppIcon name="close" size={18} color={palette.blue}/>
    </Pressable>;
   })}
   {state.full?<Text style={styles.muted}>{t('Remove an entry to add another.')}</Text>:<>
    <PlacePicker label={route?'Origin':'City'} value={pending.from} onChange={place=>state.choose('from',place)} scope="city"/>
    {route&&<PlacePicker label="Destination" value={pending.to} onChange={place=>state.choose('to',place)} scope="city"/>}
   </>}
   {owner&&state.started&&<Button compact secondary message="Add another" onPress={state.add}/>}
  </ScrollView>
  {state.error?<ErrorText message={state.error}/>:null}
  <View style={styles.footer}>
   <View style={styles.action}><Button secondary compact message={owner?'Cancel':'Clear filters'} onPress={owner?close:state.reset}/></View>
   <View style={styles.action}><Button compact message={owner?'Done':'Apply filters'} onPress={state.finish}/></View>
  </View>
 </MapFilterSheet>;
}

const styles=StyleSheet.create({
 trigger:{flexDirection:'row',minHeight:46,minWidth:46,justifyContent:'center',alignItems:'center',gap:6,paddingHorizontal:10,paddingVertical:6,backgroundColor:palette.surface,borderWidth:1,borderColor:palette.border,borderRadius:10},
 label:{flexShrink:1,flexGrow:1,fontSize:15,lineHeight:20,fontWeight:'700',color:palette.ink},
 count:{color:palette.surface,backgroundColor:palette.blue,minWidth:22,paddingHorizontal:5,borderRadius:20,textAlign:'center',fontSize:13,fontWeight:'700',lineHeight:22},
 scroll:{flexGrow:0,flexShrink:1,minHeight:0},body:{gap:5,padding:10},reveal:{flexDirection:'row',alignItems:'center',minHeight:46,gap:8,marginTop:2},
 choice:{flexDirection:'row',alignItems:'center',gap:10,padding:9,borderRadius:9,borderWidth:1,borderColor:palette.borderSoft,minHeight:44},
 option:{color:palette.ink,fontWeight:'600',fontSize:14,lineHeight:19,flexShrink:1,flexGrow:1},
 box:{height:18,width:18,borderColor:palette.controlBorder,borderWidth:1,borderRadius:5,alignItems:'center',justifyContent:'center'},
 checked:{backgroundColor:palette.blue,borderColor:palette.blue},
 muted:{fontSize:14,lineHeight:19,color:palette.muted},
 segment:{flexDirection:'row',marginTop:2,gap:8},mode:{flex:1,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:8,borderWidth:1,borderColor:palette.borderSoft,padding:10},
 clear:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',backgroundColor:palette.canvas,borderRadius:8},
 selected:{borderColor:palette.blue,backgroundColor:palette.blueSoft},
 footer:{flexDirection:'row',borderTopWidth:1,borderColor:palette.borderSoft,padding:7,gap:8},action:{flex:1,minWidth:0}
});
