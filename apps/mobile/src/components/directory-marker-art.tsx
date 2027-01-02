import {StyleSheet,Text,View} from 'react-native';
import {SvgXml} from 'react-native-svg';
import {directoryCabinSvg,directoryDriverSvg,directoryGarageSvg,directoryMarkerArt,directoryClusterStyle,directoryClusterRoleSvg,type DirectoryArtSubject} from '../../../../src/lib/directory-marker-art';
import {directoryMarkerDimensions} from '../../../../src/lib/directory-callout-layout.js';
import {apiOrigin} from '../api/http';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {VehicleMarkerImage} from './vehicle-marker-image';
import {palette} from './ui';

export function DirectoryMarkerArt({group,compact=false,insideFleet=false,selected=false}:{group:DirectoryArtSubject[];compact?:boolean;insideFleet?:boolean;selected?:boolean}){
 const {t}=useLanguage();
 const {garage,driver,vehicle,image}=directoryMarkerArt(group),dimensions=directoryMarkerDimensions(vehicle,selected);
 const size=compact?36:dimensions.size,face=compact?32:dimensions.face,main=face-7,badge=compact?16:Math.round(size*.36);
 const style=directoryClusterStyle(garage,insideFleet);
 if(group.length>1){
  const role=t(style.label);
  return <View accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[styles.wrap,{width:size,height:size}]}>
   <View style={[styles.cluster,{width:face,height:face,borderRadius:style.round?face/2:13,borderColor:style.ring,backgroundColor:style.fill}]}><Text allowFontScaling={false} numberOfLines={1} style={[styles.clusterCount,{color:style.text}]}>{group.length}</Text>
    {Array.from(role).length<=9?<Text allowFontScaling={false} numberOfLines={1} style={[styles.clusterRole,{color:style.text}]}>{role}</Text>:<SvgXml xml={directoryClusterRoleSvg[style.label as keyof typeof directoryClusterRoleSvg]} width={20} height={12} fill="none" stroke={style.text} strokeWidth={1.6}/>}
   </View>
  </View>;
 }
 return <View accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[styles.wrap,{width:size,height:size}]}>
  <View style={[styles.face,selected&&styles.selected,{width:face,height:face,borderRadius:garage?(compact?8:12):face/2,borderWidth:compact?2:selected?4:3,borderColor:style.fill}]}>
   {garage?<SvgXml xml={directoryGarageSvg} width={main} height={main}/>:driver?<SvgXml xml={directoryDriverSvg} width={main} height={main}/>:image?<VehicleMarkerImage uri={apiOrigin+image} style={{width:main,height:main}}/>:<SvgXml xml={directoryCabinSvg} width={main} height={main}/>}
  </View>
  {vehicle&&Boolean(image)&&<View style={styles.driver}><SvgXml xml={directoryCabinSvg} width={badge} height={badge}/></View>}
  {selected&&<View style={[styles.close,vehicle&&styles.vehicleClose]}><AppIcon name="close" size={12} color={palette.surface}/></View>}
 </View>;
}
const styles=StyleSheet.create({
 cluster:{borderWidth:2,alignItems:'center',justifyContent:'center'},clusterCount:{fontSize:18,lineHeight:21,fontWeight:'800',textAlign:'center',fontVariant:['tabular-nums']},clusterRole:{fontSize:9,lineHeight:12,fontWeight:'700',textAlign:'center'},
 wrap:{position:'relative',justifyContent:'center',alignItems:'center'},
 face:{backgroundColor:'white',alignItems:'center',justifyContent:'center',overflow:'hidden'},
 selected:{shadowColor:palette.ink,shadowOpacity:.25,shadowOffset:{width:0,height:2},shadowRadius:4},
 driver:{position:'absolute',left:1,bottom:1,borderWidth:1,borderColor:palette.borderSoft,borderRadius:5,backgroundColor:palette.surface},
 close:{position:'absolute',right:0,top:0,width:22,height:22,borderRadius:11,borderWidth:2,borderColor:palette.surface,backgroundColor:palette.ink,alignItems:'center',justifyContent:'center'},
 vehicleClose:{top:15},

});
