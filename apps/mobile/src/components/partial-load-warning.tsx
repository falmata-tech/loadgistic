import {useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {AppIcon} from './app-icon';
import {Copy,palette} from './ui';
import {useLanguage} from '../localization/provider';
import {partialLoadOwnerMessage,partialLoadOwnerSummary,partialLoadTrustMessage} from '../../../../src/lib/partial-load-owners.js';

export function PartialLoadWarning({value,example=false,compact=false,reporter=false}:{value?:string|null;example?:boolean;compact?:boolean;reporter?:boolean}){
 const {t}=useLanguage(),[expanded,setExpanded]=useState(false);
 const message=partialLoadOwnerMessage(value,example);
 if(!message)return null;
 if(reporter)return <Copy>{t(partialLoadOwnerSummary(value,example))}</Copy>;
 const details=<><Copy>{t(message)}</Copy><Copy>{t(partialLoadTrustMessage)}</Copy></>;
 if(!compact)return <View accessibilityLiveRegion="polite">{details}</View>;
 const summary=t(partialLoadOwnerSummary(value,example));
 return <View style={styles.compact}>
  <Pressable accessibilityRole="button" accessibilityLabel={summary} accessibilityState={{expanded}} onPress={()=>setExpanded(!expanded)} style={styles.status}>
   <AppIcon name="shield" size={15} color={palette.bluePressed}/>
   <Text style={styles.summary}>{summary}</Text>
   <AppIcon name={expanded?'chevronUp':'chevronDown'} size={15} color={palette.bluePressed}/>
  </Pressable>
  {expanded&&<View accessibilityLiveRegion="polite" style={styles.details}>{details}</View>}
 </View>;
}
const styles=StyleSheet.create({
 compact:{maxWidth:'100%',flexShrink:1,alignSelf:'flex-start',gap:4},
 status:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:5,minHeight:44,paddingHorizontal:7,paddingVertical:4},
 summary:{fontSize:12,lineHeight:16,fontWeight:'700',color:palette.bluePressed,flexShrink:1},
 details:{paddingHorizontal:7,paddingBottom:7,gap:4},
});
