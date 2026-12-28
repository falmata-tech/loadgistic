import {List} from 'lucide-react-native';
import {Pressable,StyleSheet,View} from 'react-native';
import Svg,{Circle,Line} from 'react-native-svg';
import {palette} from './ui';

type Pair=[number,number];
export type ClusterLeg={anchor:Pair;offset:Pair;radius:number};

// MapLibre marker rectangles receive native taps. Keep the lines and original
// location dots in a separate, non-interactive layer outside those rectangles.
export function MapClusterLegs({legs,color=palette.bluePressed}:{legs:ClusterLeg[];color?:string}){
 const anchors=new Map(legs.map(({anchor})=>[anchor.join(','),anchor]));
 return <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill} testID="map-cluster-legs">
  <Svg width="100%" height="100%">
   {legs.map(({anchor:[x,y],offset:[dx,dy],radius},index)=>{
    const fraction=1-radius/Math.hypot(dx,dy);
    return fraction>0?<Line key={index} x1={x} y1={y} x2={x+dx*fraction} y2={y+dy*fraction} stroke={color} strokeOpacity={.8} strokeWidth={1.7}/>:null;
   })}
   {[...anchors].map(([key,[x,y]])=><Circle key={key} cx={x} cy={y} r={3.5} fill={color} stroke={palette.surface} strokeWidth={1.5}/>)}
  </Svg>
 </View>;
}

export function ClusterListButton({label,top,onOpen}:{label:string;top:number;onOpen:()=>void}){
 return <Pressable testID="map-cluster-list" accessibilityRole="button" accessibilityLabel={label} onPress={onOpen}
  style={({pressed})=>[styles.list,{top},pressed&&styles.pressed]}>
  <List color={palette.bluePressed} size={19}/>
 </Pressable>;
}
const styles=StyleSheet.create({
 list:{position:'absolute',left:10,width:44,height:44,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,backgroundColor:palette.surface},
 pressed:{backgroundColor:palette.blueSoft},
});
