import {StyleSheet,Text,View} from 'react-native';
import {capacityRouteStyle} from '../../../../src/lib/capacity-route-style.js';
import {palette} from './ui';

type RouteKind='current'|'leg'|'regular';

export function RouteStops({stops,kind,routeIndex=0,compact=false}:{stops:string[];kind:RouteKind;routeIndex?:number;compact?:boolean}){
 const names=stops.map(stop=>stop.trim()).filter(Boolean);
 if(!names.length)return null;
 const color=capacityRouteStyle(kind,routeIndex).color;
 const arrow=kind==='regular'?'↔':'→';
 const suffix=', Ethiopia';
 const domestic=names.length>1&&names.every(name=>name.endsWith(suffix)&&name.length>suffix.length);
 // Wrap before each arrow so it always stays with its destination.
 return <View accessible accessibilityLabel={names.join(' '+arrow+' ')} style={s.stops}>
  {names.map((name,index)=><View key={index} style={s.stop}>
   {index>0&&<Text aria-hidden style={[s.arrow,{color}]}>{arrow}</Text>}
   <Text style={[s.city,compact&&s.compact,(index===0||index===names.length-1)&&s.endpoint]}>
    {domestic?name.slice(0,-suffix.length):name}
   </Text>
  </View>)}
 </View>;
}
const s=StyleSheet.create({
 stops:{alignSelf:'stretch',minWidth:0,maxWidth:'100%',flexDirection:'row',flexWrap:'wrap',alignItems:'center',columnGap:6,rowGap:3},
 stop:{flexDirection:'row',alignItems:'center',gap:6,maxWidth:'100%'},
 arrow:{fontSize:15,lineHeight:20,fontWeight:'700'},
 city:{flexShrink:1,minWidth:0,color:palette.muted,fontSize:14,lineHeight:20,fontWeight:'500'},
 compact:{fontSize:13,lineHeight:18},
 endpoint:{fontWeight:'700',color:palette.ink},
});
