import {useState} from 'react';
import {Modal,Pressable,StyleSheet,Text,View} from 'react-native';
import {clockTimeParts,clockTime24} from '../../../../src/lib/date-calendar.js';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {Field,palette} from './ui';

type Period='AM'|'PM';
export function JourneyClock({message,value,onChange,disabled}:{message:string;value:string;onChange:(value:string)=>void;disabled?:boolean}){
 const {t}=useLanguage();
 const [open,setOpen]=useState(false),[hour,setHour]=useState(''),[minute,setMinute]=useState(''),[period,setPeriod]=useState<Period>('AM');
 const saved=clockTimeParts(value);
 const label=saved?`${saved.hour}:${saved.minute} ${saved.period}`:t('Choose time');
 const time=clockTime24(hour,minute,period);
 function edit(){setHour(saved?.hour||'');setMinute(saved?.minute||'00');setPeriod(saved?.period||'AM');setOpen(true);}
 return <View style={s.group}><Text style={s.label}>{t(message)}</Text>
  <Pressable accessibilityRole="button" accessibilityLabel={`${t(message)}: ${label}`} disabled={disabled} onPress={edit} style={[s.trigger,disabled&&s.disabled]}>
   <AppIcon name="clock" size={18} color={palette.blue}/><Text style={s.value}>{label}</Text>
  </Pressable>
  <Modal transparent animationType="fade" visible={open} onRequestClose={()=>setOpen(false)}>
   <View style={s.overlay}><View accessibilityViewIsModal style={s.card}>
    <Text accessibilityRole="header" style={s.heading}>{t(message)}</Text>
    <View style={s.row}><View style={s.field}><Field message="Hour" value={hour} placeholder="1–12" maxLength={2} keyboardType="number-pad" onChangeText={v=>setHour(v.replace(/[^0-9]/g,''))}/></View>
     <View style={s.field}><Field message="Minute" value={minute} placeholder="00–59" maxLength={2} keyboardType="number-pad" onChangeText={v=>setMinute(v.replace(/[^0-9]/g,''))}/></View></View>
    <View style={s.row}>{(['AM','PM'] as const).map(p=><Pressable key={p} accessibilityRole="radio" accessibilityState={{checked:period===p}} accessibilityLabel={p} style={[s.button,s.field,period===p&&s.chosen]} onPress={()=>setPeriod(p)}><Text style={[s.label,period===p&&s.white]}>{p}</Text></Pressable>)}</View>
    <View style={s.actions}><Pressable accessibilityRole="button" style={s.button} onPress={()=>setOpen(false)}><Text style={s.label}>{t('Cancel')}</Text></Pressable>
     <Pressable accessibilityRole="button" disabled={!time} style={[s.button,s.chosen,!time&&s.disabled]} onPress={()=>{if(time){onChange(time);setOpen(false);}}}><Text style={[s.label,s.white]}>{t('Apply')}</Text></Pressable></View>
   </View></View>
  </Modal>
 </View>;
}
const s=StyleSheet.create({group:{gap:7},label:{fontSize:14,fontWeight:'600',color:palette.ink},value:{color:palette.ink,fontSize:15,flexShrink:1},trigger:{minHeight:44,flexDirection:'row',alignItems:'center',gap:8,borderWidth:1,borderColor:palette.controlBorder,borderRadius:7,paddingHorizontal:12},disabled:{opacity:.45},overlay:{flex:1,alignItems:'center',justifyContent:'center',padding:14,backgroundColor:'#0b1d3a80'},card:{width:'100%',maxWidth:370,backgroundColor:'white',padding:16,gap:13,borderRadius:10},heading:{fontSize:18,fontWeight:'700',color:palette.ink},row:{flexDirection:'row',gap:8},field:{flex:1,minWidth:0},actions:{flexDirection:'row',justifyContent:'flex-end',gap:8},button:{borderWidth:1,borderColor:palette.controlBorder,minHeight:44,borderRadius:7,paddingHorizontal:14,alignItems:'center',justifyContent:'center'},chosen:{backgroundColor:palette.blue,borderColor:palette.blue},white:{color:'white'}});
