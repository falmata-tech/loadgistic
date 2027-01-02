import {useEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {Keyboard,KeyboardAvoidingView,Modal,Platform,Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useLanguage} from '../localization/provider';
import {useReducedMotion} from './motion-preference';
import {AppIcon} from './app-icon';
import {palette} from './ui';

// Leave the context visible above a bottom sheet. A map needs room for its
// heading, navigation, and a strip of the map itself. In landscape or during
// entry the keyboard and safe area have priority over that space.
export function useSheetViewport(onMap=false,mapSurface?:RefObject<View|null>){
 const {width,height,fontScale}=useWindowDimensions();
 const animationType:'none'|'fade'=useReducedMotion()?'none':'fade';
 const [typing,setTyping]=useState(false);
 useEffect(()=>{
  const show=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillShow':'keyboardDidShow',()=>setTyping(true));
  const hide=Keyboard.addListener('keyboardDidHide',()=>setTyping(false));
  return ()=>{show.remove();hide.remove();};
 },[]);
 const compact=typing||height<500;
 const wide=!compact&&width>=700;
 const [mapTop,setMapTop]=useState(0);
 useEffect(()=>{
  if(!mapSurface||compact||wide)return;
  let active=true;
  mapSurface.current?.measureInWindow((_left,top)=>{
   if(active&&Number.isFinite(top))setMapTop(top);
  });
  return()=>{active=false;};
 },[mapSurface,width,height,fontScale,compact,wide]);
 // Translated headings, larger text and the safe area all move the map.
 // Keep its toolbar in view while leaving at least half the phone for filters.
 const mapContext=Math.max(Math.min(202,height*.32),mapSurface?Math.min(mapTop+64,height/2):0);
 const context=compact?10:onMap&&!wide?mapContext:height*.16;
 return {animationType,compact,wide,maxHeight:Math.min(720,height-context)};
}

export function MapFilterSheet({title,closeLabel,onClose,onBack,testID,backdropTestID,onMap=true,mapSurface,icon='filters',children}:{
 mapSurface?:RefObject<View|null>;
 title:string;closeLabel:string;onClose:()=>void;onBack?:()=>void;testID:string;backdropTestID?:string;onMap?:boolean;icon?:'filters'|'route'|'boxes';children:ReactNode;
}){
 const {t}=useLanguage();
 const {animationType,wide,maxHeight}=useSheetViewport(onMap,mapSurface);
 const close=useRef<View>(null);
 return <Modal transparent animationType={animationType} onRequestClose={onBack??onClose} onShow={()=>close.current?.focus()}>
  <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={[styles.backdrop,wide&&styles.wideBackdrop]} testID={backdropTestID}>
   <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose}/>
   <SafeAreaView edges={['left','right','bottom']} style={[styles.sheet,wide&&styles.wideSheet,{maxHeight}]}>
    <View accessibilityViewIsModal style={styles.dialog} testID={testID}>
     <View style={styles.header}>
      {onBack?<Pressable accessibilityRole="button" accessibilityLabel={t('Back')} onPress={onBack} style={styles.close}>
       <AppIcon name="back" size={20} color={palette.blue}/>
      </Pressable>:<AppIcon name={icon} size={19} color={palette.blue}/>}
      <Text accessibilityRole="header" style={styles.title}>{t(title)}</Text>
      <Pressable ref={close} accessibilityRole="button" accessibilityLabel={t(closeLabel)} onPress={onClose} style={styles.close}><AppIcon name="close" size={19} color={palette.blue}/></Pressable>
     </View>
     {children}
    </View>
   </SafeAreaView>
  </KeyboardAvoidingView>
 </Modal>;
}

const styles=StyleSheet.create({
 backdrop:{flex:1,alignItems:'center',justifyContent:'flex-end',backgroundColor:'rgba(11,29,58,.12)'},
 wideBackdrop:{justifyContent:'center',alignItems:'flex-end',paddingRight:20},
 sheet:{width:'100%',flexShrink:1,backgroundColor:palette.surface,borderWidth:1,borderColor:palette.border,borderTopLeftRadius:18,borderTopRightRadius:18,overflow:'hidden'},
 wideSheet:{maxWidth:520,borderRadius:16},
 dialog:{flexShrink:1,minHeight:0,backgroundColor:palette.surface},
 header:{minHeight:52,flexDirection:'row',alignItems:'center',gap:9,paddingLeft:14,paddingRight:6,paddingVertical:4,borderBottomWidth:1,borderColor:palette.border},
 title:{flex:1,color:palette.ink,fontSize:17,lineHeight:22,fontWeight:'700'},
 close:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:9,backgroundColor:palette.canvas}
});
