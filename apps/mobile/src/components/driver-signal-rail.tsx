import {useState} from 'react';
import {Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {useLanguage} from '../localization/provider';
import {AppIcon,type IconName} from './app-icon';
import {palette} from './ui';

export type DriverSignal='CAPACITY'|'PLANNED'|'LOCATION'|'REGULAR'|'PHOTO'|'SHARING';

type RailProps={
 open:(signal:DriverSignal)=>void;
 disabled?:boolean;
 capacityLabel:string;
 plannedLabel?:string;
 preferredLabel?:string;
 photoLabel?:string;
 showLocation?:boolean;
 locationLabel?:string;
 locationError?:boolean;
 showSharing?:boolean;
 sharingLabel?:string;
 sharingDisabled?:boolean;
};
type Action={signal:DriverSignal;label:string;short:string;icon:IconName;alert?:boolean;hint?:string;disabled?:boolean};

// Driver Home, the visitor preview and the fleet editor share layout and
// ordering. The caller decides which actions and permissions apply.
export function DriverSignalRail({open,disabled=false,capacityLabel,plannedLabel,preferredLabel,photoLabel,showLocation,locationLabel='Location',locationError,showSharing,sharingLabel='Who can see it?',sharingDisabled=false}:RailProps){
 const {t,locale}=useLanguage(),{fontScale}=useWindowDimensions();
 const [width,setWidth]=useState(0),[hint,setHint]=useState<DriverSignal|null>(null);
 const actions:Action[]=[{signal:'CAPACITY',label:t(capacityLabel),short:t(capacityLabel==='Duty status'||capacityLabel==='Update duty status'?'Duty status':'Capacity'),icon:'truck'}];
 if(plannedLabel)actions.push({signal:'PLANNED',label:t(plannedLabel),short:t('Plan'),icon:'calendar',alert:plannedLabel==='Review route timing'});
 if(showLocation)actions.push({signal:'LOCATION',label:t(locationLabel),short:t('Location'),icon:'pin',alert:locationError,
  hint:locationError?t('Could not save vehicle location. Please try again.'):undefined});
 if(preferredLabel)actions.push({signal:'REGULAR',label:t(preferredLabel),short:t('Preferred'),icon:'repeat'});
 const secondary:Action[]=[];
 if(photoLabel)secondary.push({signal:'PHOTO',label:t(photoLabel),short:t('Photo'),icon:'camera',alert:photoLabel==='Photo requested'});
 if(showSharing)secondary.push({signal:'SHARING',label:t(sharingLabel),disabled:sharingDisabled,short:t('Sharing'),icon:'users'});
 const all=[...actions,...secondary],active=all.find(item=>item.signal===hint);
 // Leave room for gaps, divider and edges. Reserve the full font size per
 // Ethiopic character so a short Amharic label never squeezes its neighbours.
 const room=width-40,scale=Math.max(1,fontScale);
 const labelWidth=(locale==='am'?12:8)*scale,captionWidth=(locale==='am'?11:6.5)*scale;
 const full=scale<=1.5&&all.reduce((sum,item)=>sum+44+item.label.length*labelWidth,0)<=room;
 const compact=!full&&scale<=1.2&&all.reduce((sum,item)=>sum+Math.max(44,6+item.short.length*captionWidth),0)<=room;
 function action({signal,label,short,icon,alert,hint:detail,disabled:locked}:Action){
  const unavailable=disabled||Boolean(locked);
  const primary=signal==='CAPACITY';
  const show=()=>setHint(signal),hide=()=>setHint(current=>current===signal?null:current);
  return <Pressable key={signal} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={detail}
   accessibilityState={{disabled:unavailable}} disabled={unavailable} onPress={()=>{setHint(null);open(signal);}}
   onLongPress={show} onPressOut={hide} onHoverIn={show} onHoverOut={hide} onFocus={show} onBlur={hide}
   style={({pressed})=>[styles.button,full&&styles.inline,compact&&styles.compact,
    primary&&styles.primary,pressed&&(primary?styles.primaryPressed:styles.pressed),unavailable&&styles.disabled]}>
   <AppIcon name={icon} size={compact?20:22} color={primary?palette.surface:palette.ink}/>
   {(full||compact)&&<Text numberOfLines={1} style={[styles.label,compact&&styles.caption,primary&&styles.primaryLabel]}>{full?label:short}</Text>}
   {alert&&<View aria-hidden pointerEvents="none" style={styles.alert}><Text allowFontScaling={false} style={styles.exclamation}>!</Text></View>}
  </Pressable>;
 }
 return <View pointerEvents="box-none" style={styles.position} onLayout={event=>setWidth(event.nativeEvent.layout.width)}>
  <View testID="driver-signal-toolbar" style={styles.toolbar}>
   {actions.map(action)}
   {secondary.length>0&&<View style={styles.divider}/>}
   {secondary.map(action)}
  </View>
  {!disabled&&active&&(!full||!!active.hint)&&<View aria-hidden pointerEvents="none" style={styles.hint}>
   <Text style={styles.hintText}>{active.hint||active.label}</Text>
  </View>}
 </View>;
}
const styles=StyleSheet.create({
 position:{position:'absolute',top:10,left:0,right:0,alignItems:'center',zIndex:2},
 toolbar:{flexDirection:'row',alignItems:'center',gap:2,padding:4,backgroundColor:palette.surface,
  borderRadius:16,borderColor:palette.borderSoft,borderWidth:1,boxShadow:'0 3px 10px rgba(11,29,58,0.20)'},
 divider:{height:24,width:1,backgroundColor:palette.borderSoft,marginHorizontal:3},
 button:{alignItems:'center',justifyContent:'center',minWidth:44,height:44,borderRadius:11},
 compact:{paddingHorizontal:3,gap:2},
 inline:{flexDirection:'row',paddingHorizontal:8,gap:6},
 label:{fontSize:12,lineHeight:16,fontWeight:'700',color:palette.ink},
 caption:{fontSize:11,lineHeight:14},
 primary:{backgroundColor:palette.blue},
 primaryLabel:{color:palette.surface},
 primaryPressed:{backgroundColor:palette.bluePressed},
 pressed:{backgroundColor:palette.blueSoft},
 disabled:{opacity:.64},
 alert:{position:'absolute',top:0,right:0,width:15,height:15,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:'#9d2525',borderColor:palette.surface,borderWidth:1},
 exclamation:{fontSize:11,lineHeight:13,fontWeight:'800',color:palette.surface},
 hint:{marginTop:6,maxWidth:'92%',paddingHorizontal:10,paddingVertical:5,borderRadius:8,backgroundColor:palette.ink},
 hintText:{fontSize:13,lineHeight:18,fontWeight:'600',color:palette.surface,textAlign:'center'},
});
