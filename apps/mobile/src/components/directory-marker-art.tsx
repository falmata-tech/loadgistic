import {Image,StyleSheet,Text,View} from 'react-native';
import {SvgXml} from 'react-native-svg';
import {directoryDriverSvg,directoryGarageSvg,directoryMarkerArt,type DirectoryArtSubject} from '../../../../src/lib/directory-marker-art';
import {apiOrigin} from '../api/http';

export function DirectoryMarkerArt({group,compact=false}:{group:DirectoryArtSubject[];compact?:boolean}){
 const {garage,driver,image}=directoryMarkerArt(group),size=compact?36:60;
 const face=compact?32:50,main=compact?26:43,badge=compact?16:25;
 return <View accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[styles.wrap,{width:size,height:size}]}>
  <View style={[styles.face,{width:face,height:face,borderRadius:face/2,borderWidth:compact?1:2}]}>
   {garage?<SvgXml xml={directoryGarageSvg} width={main} height={main}/>:image?<Image source={{uri:apiOrigin+image}} resizeMode="contain" style={{width:main,height:main}}/>:<SvgXml xml={directoryDriverSvg} width={main} height={main}/>}
  </View>
  {driver&&Boolean(image||garage)&&<View style={styles.driver}><SvgXml xml={directoryDriverSvg} width={badge} height={badge}/></View>}
  {group.length>1&&<Text style={styles.count} allowFontScaling={false}>{group.length}</Text>}
 </View>;
}
const styles=StyleSheet.create({
 wrap:{position:'relative',justifyContent:'center',alignItems:'center'},
 face:{backgroundColor:'white',borderColor:'#245582',alignItems:'center',justifyContent:'center',overflow:'hidden'},
 driver:{position:'absolute',left:0,bottom:0},
 count:{position:'absolute',right:0,top:0,minWidth:21,height:21,lineHeight:17,textAlign:'center',fontSize:11,fontWeight:'700',borderWidth:2,borderColor:'white',borderRadius:11,backgroundColor:'#193e65',color:'white',overflow:'hidden'}
});
