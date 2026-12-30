import {useState} from 'react';
import {Image,View,type ImageStyle,type StyleProp} from 'react-native';
import {AppIcon} from './app-icon';
import {palette} from './ui';

// Keep the vehicle recognizable on a slow connection and when a particular
// body image is missing. A previous vehicle's successful load is unrelated.
export function VehicleMarkerImage({uri,style}:{uri:string;style?:StyleProp<ImageStyle>}){
 const [loaded,setLoaded]=useState('');
 return <>
  {loaded!==uri&&<View pointerEvents="none" aria-hidden style={{position:'absolute',alignItems:'center',justifyContent:'center',width:42,height:42}}>
   <AppIcon name="truck" color={palette.ink} size={26}/>
  </View>}
  <Image key={uri} source={{uri}} onLoad={()=>setLoaded(uri)} onError={()=>setLoaded('')}
   style={style??{width:43,height:40}} resizeMode="contain"/>
 </>;
}
