import {useState} from 'react';
import {KeyboardAvoidingView,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {clockTimeParts,clockTime24} from '../../../../src/lib/date-calendar.js';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {Field,palette} from './ui';

type Period='AM'|'PM';
export function JourneyClock({message,value,onChange,disabled,showLabel=true}:{message:string;value:string;onChange:(value:string)=>void;disabled?:boolean;showLabel?:boolean}){
 const {t}=useLanguage();
 const [open,setOpen]=useState(false),[hour,setHour]=useState(''),[minute,setMinute]=useState(''),[period,setPeriod]=useState<Period>('AM');
 const saved=clockTimeParts(value);
 const label=saved?`${saved.hour}:${saved.minute} ${saved.period}`:t('Choose time');
 const time=clockTime24(hour,minute,period);
 function edit(){setHour(saved?.hour||'');setMinute(saved?.minute||'00');setPeriod(saved?.period||'AM');setOpen(true);}
 return <View style={s.group}>{showLabel?<Text style={s.label}>{t(message)}</Text>:null}
  <Pressable accessibilityRole="button" accessibilityLabel={`${t(message)}: ${label}`} disabled={disabled} onPress={edit} style={[s.trigger,disabled&&s.disabled]}>
   <AppIcon name="clock" size={18} color={palette.blue}/><Text style={s.value}>{label}</Text>
  </Pressable>
  <Modal transparent animationType={Platform.OS==='web'?'none':'fade'} visible={open} onRequestClose={()=>setOpen(false)}>
   <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView accessibilityViewIsModal testID="journey-clock" style={s.card} contentContainerStyle={s.cardContent} keyboardShouldPersistTaps="handled">
    <Text accessibilityRole="header" style={s.heading}>{t(message)}</Text>
    <View style={s.row}><View style={s.field}><Field message="Hour" value={hour} placeholder="1–12" maxLength={2} keyboardType="number-pad" onChangeText={v=>setHour(v.replace(/[^0-9]/g,''))}/></View>
     <View style={s.field}><Field message="Minute" value={minute} placeholder="00–59" maxLength={2} keyboardType="number-pad" onChangeText={v=>setMinute(v.replace(/[^0-9]/g,''))}/></View></View>
    <View style={s.row}>{(['AM','PM'] as const).map(p=><Pressable key={p} accessibilityRole="radio" accessibilityState={{checked:period===p}} accessibilityLabel={p} style={[s.button,s.field,period===p&&s.chosen]} onPress={()=>setPeriod(p)}><Text style={[s.label,period===p&&s.white]}>{p}</Text></Pressable>)}</View>
    <View style={s.actions}><Pressable accessibilityRole="button" style={[s.button,s.field]} onPress={()=>setOpen(false)}><Text style={s.label}>{t('Cancel')}</Text></Pressable>
     <Pressable accessibilityRole="button" disabled={!time} style={[s.button,s.field,s.chosen,!time&&s.disabled]} onPress={()=>{if(time){onChange(time);setOpen(false);}}}><Text style={[s.label,s.white]}>{t('Apply')}</Text></Pressable></View>
   </ScrollView></KeyboardAvoidingView>
  </Modal>
 </View>;
}
const s=StyleSheet.create({
 group:{gap:7},label:{fontSize:14,fontWeight:'600',color:palette.ink,textAlign:'center'},value:{color:palette.ink,fontSize:14,lineHeight:19,flexShrink:1},
 trigger:{minHeight:46,flexDirection:'row',alignItems:'center',gap:8,borderWidth:1,borderColor:palette.border,borderRadius:8,paddingHorizontal:9,paddingVertical:6,backgroundColor:palette.surface},disabled:{opacity:.45},
 overlay:{flex:1,alignItems:'center',justifyContent:'center',padding:10,backgroundColor:'rgba(11,29,58,.12)'},
 card:{width:'100%',maxWidth:370,maxHeight:'94%',flexGrow:0,backgroundColor:palette.surface,borderRadius:12},cardContent:{padding:13,gap:12},
 heading:{fontSize:18,lineHeight:24,fontWeight:'800',color:palette.ink},row:{flexDirection:'row',gap:8},field:{flex:1,minWidth:0},
 actions:{flexDirection:'row',gap:8},button:{borderWidth:1,borderColor:palette.controlBorder,minHeight:44,borderRadius:8,paddingHorizontal:9,paddingVertical:5,alignItems:'center',justifyContent:'center'},
 chosen:{backgroundColor:palette.blue,borderColor:palette.blue},white:{color:palette.surface},
});
