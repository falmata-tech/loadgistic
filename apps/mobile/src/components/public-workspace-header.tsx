import {Pressable,StyleSheet,Text,View} from 'react-native';
import {publicWorkspaceIntro} from '../../../../src/lib/platform-copy.js';
import {useLanguage} from '../localization/provider';
import {palette} from './ui';

type TabProps<T extends string>={
 value:T;
 items:readonly (readonly [T,string,string?])[];
 onChange:(next:T)=>void;
};

export function WorkspaceModeTabs<T extends string>({value,items,onChange}:TabProps<T>){
 const {t}=useLanguage();
 return <View style={styles.modeTabs} accessibilityRole="tablist">
  {items.map(([id,label,display])=>{
   const selected=value===id,text=t(display||label);
   // Equal thirds fit short labels. Longer translations can borrow room
   // from their neighbours before a word breaks across two lines.
   const weight=display?Math.min(17,Math.max(9,text.length)):1;
   return <Pressable key={id} accessibilityRole="tab" accessibilityLabel={t(label)} aria-selected={selected} accessibilityState={{selected}}
    onPress={()=>onChange(id)} style={({pressed})=>[styles.modeTab,{flexGrow:weight},(selected||pressed)&&styles.modeSelected]}>
    <Text style={[styles.modeLabel,selected&&styles.modeSelectedLabel]}>{text}</Text>
   </Pressable>;
  })}
 </View>;
}

export function PublicWorkspaceHeader({compact}:{compact:boolean}){
 const {t}=useLanguage();
 return <View testID="public-workspace-header" style={compact?styles.compactHeader:styles.header}>
  <Text accessibilityRole="header" textBreakStrategy="balanced" style={compact?styles.compactHeading:styles.heading}>{t(compact?publicWorkspaceIntro.mobile:publicWorkspaceIntro.title)}</Text>
  <Text textBreakStrategy="balanced" style={compact?styles.compactDescription:styles.description}>{t(compact?publicWorkspaceIntro.mobileDescription:publicWorkspaceIntro.description)}</Text>
 </View>;
}

export const workspaceHeaderStyles=StyleSheet.create({
 frame:{padding:10,gap:8,borderRadius:10,borderWidth:1,borderColor:palette.border,backgroundColor:palette.surface},
});
const styles=StyleSheet.create({
 header:{gap:4},
 heading:{fontSize:18,lineHeight:23,fontWeight:'800',color:palette.ink},
 description:{fontSize:14,lineHeight:19,color:palette.muted},
 compactHeader:{gap:2,paddingHorizontal:6,paddingVertical:3},
 compactDescription:{fontSize:12.5,lineHeight:16,color:palette.muted},
 compactHeading:{fontSize:14,lineHeight:18,fontWeight:'700',color:palette.ink},
 modeTabs:{flexDirection:'row',gap:4,padding:3,borderWidth:1,borderColor:palette.border,borderRadius:8,backgroundColor:palette.canvas},
 modeTab:{flexBasis:0,flexShrink:1,minWidth:0,minHeight:44,borderWidth:1,borderColor:'transparent',borderRadius:6,paddingHorizontal:3,paddingVertical:3,justifyContent:'center'},
 modeSelected:{backgroundColor:palette.blueSoft,borderColor:palette.controlBorder},
 modeLabel:{color:palette.muted,fontSize:13,lineHeight:17,fontWeight:'700',textAlign:'center'},
 modeSelectedLabel:{color:palette.bluePressed,fontWeight:'800'},
});
