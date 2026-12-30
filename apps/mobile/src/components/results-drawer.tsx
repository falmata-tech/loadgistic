import { useEffect,useRef,useState,type PropsWithChildren } from 'react';
import { Animated,Pressable,Text,View,useWindowDimensions } from 'react-native';
import { palette } from './ui';
import {AppIcon} from './app-icon';
import {useLanguage} from '../localization/provider';
export function ResultsDrawer({children,onClose,onClosing,top=68,bottom=12,browsing=false,editing=false}:{browsing?:boolean;editing?:boolean;onClose:()=>void;onClosing?:()=>void;top?:number;bottom?:number}&PropsWithChildren) {
 const {t}=useLanguage(),{width,height}=useWindowDimensions(),focused=width<690;
 const compact=focused&&height>=650&&!editing;
 const [position]=useState(()=>new Animated.Value(-380));
 const start=useRef<{x:number;y:number}|null>(null);
 useEffect(()=>{const animation=Animated.timing(position,{toValue:0,duration:180,useNativeDriver:true});animation.start();return()=>animation.stop();},[position]);
 const close=()=>{onClosing?.();Animated.timing(position,{toValue:-380,duration:140,useNativeDriver:true}).start(({finished})=>{if(finished)onClose();});};
 return <Animated.View style={{position:'absolute',top:compact?'28%':focused?0:top,left:focused?0:12,bottom:focused?0:bottom,width:focused?'100%':'88%',maxWidth:focused?undefined:360,backgroundColor:palette.surface,borderRadius:compact?14:focused?0:16,borderWidth:1,borderColor:palette.border,overflow:'hidden',transform:compact?[{translateY:Animated.multiply(position,-1)}]:[{translateX:position}]}}>
 <View onTouchStart={event=>{start.current={x:event.nativeEvent.pageX,y:event.nativeEvent.pageY};}} onTouchEnd={event=>{const first=start.current;start.current=null;if(first&&event.nativeEvent.pageX-first.x< -55&&Math.abs(event.nativeEvent.pageY-first.y)<40)close();}} style={{minHeight:44,borderBottomWidth:1,borderColor:palette.border,paddingHorizontal:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text accessibilityRole="header" style={{flex:1,color:palette.ink,fontSize:16,fontWeight:'700'}}>{t(browsing?'Vehicles':'Transporter search')}</Text><Pressable accessibilityRole="button" accessibilityLabel={t(focused?'Back to map':'Close transporter search')} onPress={close} style={{minHeight:44,minWidth:44,paddingHorizontal:8,flexDirection:'row',gap:5,alignItems:'center',justifyContent:'center'}}><AppIcon name={focused?'back':'close'} color={palette.blue}/>{focused&&<Text style={{color:palette.blue,fontSize:12,fontWeight:'700'}}>{t('Back to map')}</Text>}</Pressable></View>
 {children}</Animated.View>;
}
