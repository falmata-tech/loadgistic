import {Image,StyleSheet,Text,View} from 'react-native';
import {SvgXml} from 'react-native-svg';
import {directoryDriverSvg,directoryGarageSvg,directoryMarkerArt,directoryClusterStyle,directoryClusterRoleSvg,type DirectoryArtSubject} from '../../../../src/lib/directory-marker-art';
import {apiOrigin} from '../api/http';
import {useLanguage} from '../localization/provider';

export function DirectoryMarkerArt({group,compact=false,insideFleet=false}:{group:DirectoryArtSubject[];compact?:boolean;insideFleet?:boolean}){
 const {t}=useLanguage();
 const {garage,driver,image}=directoryMarkerArt(group),size=compact?36:60;
 const face=compact?32:50,main=compact?26:43,badge=compact?16:25;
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
  <View style={[styles.face,{width:face,height:face,borderRadius:garage?(compact?8:12):face/2,borderWidth:compact?2:3,borderColor:style.fill}]}>
   {garage?<SvgXml xml={directoryGarageSvg} width={face-(compact?6:8)} height={face-(compact?6:8)}/>:image?<Image source={{uri:apiOrigin+image}} resizeMode="contain" style={{width:main,height:main}}/>:<SvgXml xml={directoryDriverSvg} width={main} height={main}/>}
  </View>
  {driver&&Boolean(image||garage)&&<View style={styles.driver}><SvgXml xml={directoryDriverSvg} width={badge} height={badge}/></View>}
 </View>;
}
const styles=StyleSheet.create({
 cluster:{borderWidth:2,alignItems:'center',justifyContent:'center'},clusterCount:{fontSize:18,lineHeight:21,fontWeight:'800',textAlign:'center',fontVariant:['tabular-nums']},clusterRole:{fontSize:9,lineHeight:12,fontWeight:'700',textAlign:'center'},
 wrap:{position:'relative',justifyContent:'center',alignItems:'center'},
 face:{backgroundColor:'white',alignItems:'center',justifyContent:'center',overflow:'hidden'},
 driver:{position:'absolute',left:0,bottom:0},

});
