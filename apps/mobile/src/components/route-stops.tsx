import {Fragment,useId} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import Svg,{Defs,Line,Marker,Path} from 'react-native-svg';
import {capacityRouteStyle} from '../../../../src/lib/capacity-route-style.js';
import {useLanguage} from '../localization/provider';
import {palette} from './ui';

type RouteKind='current'|'leg'|'regular';

export function RouteStops({stops,kind,routeIndex=0,compact=false}:{stops:string[];kind:RouteKind;routeIndex?:number;compact?:boolean}){
 const {locale}=useLanguage();
 const id=useId().replace(/[^a-zA-Z0-9_-]/g,'');
 const names=stops.map(stop=>stop.trim()).filter(Boolean);
 if(!names.length)return null;
 const color=capacityRouteStyle(kind,routeIndex).color;
 const connectorHeight=compact?16:32;
 return <View style={s.stops}>{names.map((name,index)=>{
  const right=index%2===1,number=(index+1).toLocaleString(locale);
  const head=`head-${id}-${index}`,tail=`tail-${id}-${index}`;
  return <Fragment key={index}>
   <View accessible accessibilityLabel={`${number}. ${name}`} style={[s.row,compact&&s.compactRow,right&&s.reverse]}>
    <View style={[s.badge,compact&&s.compactBadge,{borderColor:color}]}><Text style={[s.number,{color}]}>{number}</Text></View>
    <Text style={[s.city,right&&s.right]}>{name}</Text>
   </View>
   {index+1<names.length&&<View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={compact?s.compactConnector:s.connector}>
    <Svg height={connectorHeight} width="100%" aria-hidden pointerEvents="none">
     <Defs>
      <Marker id={head} markerWidth={9} markerHeight={8} refX={8} refY={4} orient="auto" markerUnits="userSpaceOnUse"><Path d="M0 0 L8 4 L0 8 Z" fill={color}/></Marker>
      {kind==='regular'&&<Marker id={tail} markerWidth={9} markerHeight={8} refX={0} refY={4} orient="auto" markerUnits="userSpaceOnUse"><Path d="M8 0 L0 4 L8 8 Z" fill={color}/></Marker>}
     </Defs>
     <Line x1={right?'100%':'0%'} y1={3} x2={right?'0%':'100%'} y2={connectorHeight-3} stroke={color} strokeWidth={2} markerStart={kind==='regular'?`url(#${tail})`:undefined} markerEnd={`url(#${head})`}/>
    </Svg>
   </View>}
  </Fragment>;
 })}</View>;
}
const s=StyleSheet.create({
 stops:{alignSelf:'stretch',maxWidth:540,width:'100%'},row:{flexDirection:'row',alignItems:'center',gap:8,minHeight:28},
 reverse:{flexDirection:'row-reverse'},badge:{minWidth:28,minHeight:28,paddingHorizontal:3,alignItems:'center',justifyContent:'center',borderRadius:14,borderWidth:2},
 number:{fontSize:12,fontWeight:'700'},city:{flex:1,minWidth:0,color:palette.ink,fontSize:14,lineHeight:20,fontWeight:'600'},right:{textAlign:'right'},connector:{marginHorizontal:14},
 compactRow:{minHeight:22,gap:7},compactBadge:{minWidth:22,minHeight:22,borderRadius:11},compactConnector:{marginHorizontal:11},
});
