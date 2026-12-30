import {StyleSheet,Text,View} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {capacityRouteStyle,type CapacityRouteKind} from '../../../../src/lib/capacity-route-style.js';
import {useLanguage} from '../localization/provider';
import {palette} from './ui';

export function CapacityRouteKey({kind,index}:{kind:CapacityRouteKind;index?:number}){
 const {t}=useLanguage(),{color,dash,label}=capacityRouteStyle(kind,index??0);
 const strokeWidth=kind==='regular'?3.5:3;
 return <View style={styles.row}>
  <Svg width={28} height={12} aria-hidden><Path d="M2 6H26" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeDasharray={dash.length?dash.map(value=>value*strokeWidth):undefined}/></Svg>
  <Text style={styles.label}>{t(label)}</Text>
 </View>;
}
const styles=StyleSheet.create({row:{flexDirection:'row',alignItems:'center',gap:8},label:{fontSize:11,lineHeight:16,color:palette.ink,flexShrink:1}});
