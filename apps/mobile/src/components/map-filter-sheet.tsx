import {useRef,type ReactNode} from 'react';
import {Modal,Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {palette} from './ui';

export function MapFilterSheet({title,closeLabel,onClose,testID,backdropTestID,children}:{
 title:string;closeLabel:string;onClose:()=>void;testID:string;backdropTestID?:string;children:ReactNode;
}){
 const {t}=useLanguage();
 const {width,height}=useWindowDimensions(),wide=width>=700;
 const close=useRef<View>(null);
 return <Modal transparent animationType="fade" onRequestClose={onClose} onShow={()=>close.current?.focus()}>
  <View style={[styles.backdrop,wide&&styles.wideBackdrop]} testID={backdropTestID}>
   <SafeAreaView edges={['left','right','bottom']} style={[styles.sheet,wide&&styles.wideSheet,{height:wide?Math.min(680,height*.84):height*.61}]}>
    <View accessibilityViewIsModal style={styles.dialog} testID={testID}>
     <View style={styles.header}>
      <AppIcon name="filters" size={20} color={palette.blue}/>
      <Text accessibilityRole="header" style={styles.title}>{t(title)}</Text>
      <Pressable ref={close} accessibilityRole="button" accessibilityLabel={t(closeLabel)} onPress={onClose} style={styles.close}><AppIcon name="close" size={21} color={palette.ink}/></Pressable>
     </View>
     {children}
    </View>
   </SafeAreaView>
  </View>
 </Modal>;
}

const styles=StyleSheet.create({
 backdrop:{flex:1,alignItems:'center',justifyContent:'flex-end',backgroundColor:'rgba(11,29,58,.12)'},
 wideBackdrop:{justifyContent:'center',alignItems:'flex-end',paddingRight:20},
 sheet:{width:'100%',backgroundColor:palette.surface,borderWidth:1,borderColor:palette.border,borderTopLeftRadius:18,borderTopRightRadius:18,overflow:'hidden'},
 wideSheet:{maxWidth:520,borderRadius:16},
 dialog:{flex:1,minHeight:0,backgroundColor:palette.surface},
 header:{minHeight:58,flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:14,paddingVertical:5,borderBottomWidth:1,borderColor:palette.border},
 title:{flex:1,color:palette.ink,fontSize:19,lineHeight:24,fontWeight:'800'},
 close:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:8,backgroundColor:palette.canvas},
});
