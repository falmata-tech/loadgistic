import {useCallback,useState,type ReactNode,type PropsWithChildren} from 'react';
import {BackHandler,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {useLanguage} from '../localization/provider';
import {AppIcon,type IconName} from './app-icon';
import {palette,type Label} from './ui';

export type WorkspaceTab={id:string;message:string;count?:number};
// Keep a visited task mounted so a tab change cannot discard a draft or pending save.
export function WorkspaceTaskPane({active,fill=false,children}:PropsWithChildren<{active:boolean;fill?:boolean}>){
 const [visited,setVisited]=useState(active);
 if(active&&!visited)setVisited(true);
 return active||visited?<View style={[{gap:16},fill&&{flex:1},!active&&{display:'none'}]} aria-hidden={!active} accessibilityElementsHidden={!active} importantForAccessibility={active?'auto':'no-hide-descendants'}>{children}</View>:null;
}
export function WorkspaceTabs({value,items,onChange,balanced=false,compact=false}:{value:string;items:WorkspaceTab[];onChange:(value:string)=>void;balanced?:boolean;compact?:boolean}){
 const {t}=useLanguage();
 const tabs=items.map(item=>{
  const label=t(item.message);
  const selected=value===item.id;
  // Allow a long word such as “Konkolaachistoota” to borrow room from
  // adjacent short labels. Keep ordinary compact tabs equally sized.
  const weight=balanced&&compact?Math.min(18,Math.max(11,...label.split(/\s+/).map(word=>word.length))):0;
  const stackCount=weight>11&&item.count!==undefined;
  return <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={label}
    aria-selected={selected} accessibilityState={{selected}} onPress={()=>onChange(item.id)}
    style={[styles.tab,balanced&&styles.balancedTab,compact&&styles.compactTab,
      weight>0&&{flexGrow:weight},stackCount&&styles.stackedTab,selected&&styles.activeTab]}>
    <Text style={[styles.tabText,balanced&&!stackCount&&styles.balancedText,compact&&styles.compactTabText,selected&&styles.activeText]}>
      {label}
    </Text>
    {item.count!==undefined&&<Text style={styles.count}>{item.count}</Text>}
  </Pressable>;
 });
 return balanced?<View style={[styles.balancedTabs,compact&&styles.compactTabs]} accessibilityRole="tablist">{tabs}</View>:<ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll} contentContainerStyle={styles.tabs} accessibilityRole="tablist">{tabs}</ScrollView>;
}
export function WorkspaceTaskHeader({title,subtitle,onBack,backMessage,actions,hardwareBack=false,disabled=false}:{title:string;subtitle?:string;onBack:()=>void;backMessage:string;actions?:ReactNode;hardwareBack?:boolean;disabled?:boolean}){
 const {t}=useLanguage();
 useFocusEffect(useCallback(()=>{
  if(!hardwareBack)return;
  const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{if(!disabled)onBack();return true;});
  return()=>subscription.remove();
 },[hardwareBack,onBack,disabled]));
 return <View style={styles.taskHeader}><Pressable accessibilityRole="button" accessibilityLabel={t(backMessage)} accessibilityState={{disabled}} disabled={disabled} onPress={onBack} style={[styles.back,disabled&&{opacity:0.5}]}><AppIcon name="back" color={palette.blue}/><Text style={styles.backText}>{t(backMessage)}</Text></Pressable><View style={styles.titleRow}><View style={styles.titleCopy}><Text accessibilityRole="header" style={styles.title}>{title}</Text>{!!subtitle&&<Text style={styles.subtitle}>{subtitle}</Text>}</View>{actions}</View></View>;
}
export function WorkspaceFact({message,value}:{message:string;value:string}){
 const {t}=useLanguage();return <View style={styles.fact}><Text style={styles.factLabel}>{t(message)}</Text><Text style={styles.factValue}>{value||'—'}</Text></View>;
}
export function WorkspaceAction({label,message,detail,icon,onPress}:Label&{detail?:string;icon:IconName;onPress:()=>void}){
 const {t}=useLanguage(),title=message===undefined?label:t(message);
 return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={detail||undefined}
  onPress={onPress} style={({pressed})=>[styles.action,pressed&&{backgroundColor:palette.blueSoft}]}>
  <WorkspaceActionContent title={title} icon={icon} detail={detail}/>
 </Pressable>;
}

// Navigation links and local actions have different semantics and the same
// readable layout. Keep the title flexible for translations and large text.
export function WorkspaceActionContent({title,icon,detail}:{title:string;icon:IconName;detail?:string}){
 return <>
  <View style={styles.actionIcon}><AppIcon name={icon} color={palette.blue}/></View>
  <View style={styles.titleCopy}>
   <Text style={styles.actionLabel}>{title}</Text>
   {!!detail&&<Text style={styles.subtitle}>{detail}</Text>}
  </View>
  <AppIcon name="next" size={18}/>
 </>;
}
const styles=StyleSheet.create({tabScroll:{height:52,flexGrow:0,flexShrink:0},tabs:{minWidth:'100%',borderBottomWidth:1,borderBottomColor:palette.border,gap:18},balancedTabs:{width:'100%',minHeight:52,flexDirection:'row',alignItems:'stretch',flexShrink:0,borderBottomWidth:1,borderBottomColor:palette.border},balancedTab:{flex:1,minWidth:0,justifyContent:'center',paddingHorizontal:8,paddingVertical:8},balancedText:{flex:1,minWidth:0,textAlign:'center'},compactTabs:{minHeight:44},stackedTab:{flexDirection:'column',gap:0},compactTab:{paddingHorizontal:2,paddingVertical:3,minHeight:44},compactTabText:{fontSize:13},tab:{minHeight:48,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:2,borderBottomWidth:3,borderBottomColor:'transparent'},activeTab:{borderBottomColor:palette.blue},tabText:{fontSize:14,fontWeight:'600',color:palette.muted},activeText:{color:palette.blue},count:{fontSize:11,fontWeight:'700',color:palette.muted,backgroundColor:palette.canvas,paddingHorizontal:6,paddingVertical:3,borderRadius:6},taskHeader:{gap:12},back:{alignSelf:'flex-start',minHeight:44,flexDirection:'row',alignItems:'center',gap:7},backText:{fontSize:14,fontWeight:'600',color:palette.blue},titleRow:{flexDirection:'row',alignItems:'center',gap:12},titleCopy:{flex:1,minWidth:0},title:{fontSize:23,lineHeight:29,fontWeight:'700',color:palette.ink},subtitle:{fontSize:13,lineHeight:20,color:palette.muted,marginTop:3},fact:{paddingVertical:10,borderBottomWidth:1,borderBottomColor:palette.borderSoft,gap:4},factLabel:{fontSize:12,color:palette.muted},factValue:{fontSize:15,lineHeight:22,fontWeight:'600',color:palette.ink},action:{flexDirection:'row',alignItems:'center',gap:12,minHeight:68,paddingVertical:10,borderBottomWidth:1,borderBottomColor:palette.borderSoft},actionIcon:{width:40,height:40,alignItems:'center',justifyContent:'center',backgroundColor:palette.blueSoft,borderRadius:10},actionLabel:{fontSize:16,fontWeight:'600',color:palette.ink}});
