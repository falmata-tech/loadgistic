import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {palette} from './ui';

type Props={title:string;count?:number;bottom:number;onOpen:()=>void;onClose:()=>void};

export function MapClusterPeek({title,count,bottom,onOpen,onClose}:Props){
 const {locale,t}=useLanguage();
 const displayCount=count?.toLocaleString(locale);
 return <View testID="map-cluster-peek" style={[styles.card,{bottom}]}>
  <View accessible accessibilityRole="header" accessibilityLabel={displayCount?`${title} · ${displayCount}`:title} style={styles.identity}>
   {displayCount!==undefined?<Text style={styles.count}>{displayCount}</Text>:null}
   <Text style={styles.title}>{title}</Text>
  </View>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:false}} onPress={onOpen} style={styles.action}>
   <Text style={styles.actionLabel}>{t('View list')}</Text>
  </Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={onClose} style={styles.close}>
   <AppIcon name="close" size={18} color={palette.ink}/>
  </Pressable>
 </View>;
}

const styles=StyleSheet.create({
 card:{position:'absolute',left:8,right:8,zIndex:3,minHeight:56,flexDirection:'row',alignItems:'center',gap:6,padding:6,backgroundColor:palette.surface,borderColor:palette.border,borderWidth:1,borderRadius:12},
 identity:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:6},
 count:{minWidth:26,textAlign:'center',paddingHorizontal:4,paddingVertical:3,borderRadius:8,color:palette.bluePressed,backgroundColor:palette.blueSoft,fontSize:13,fontWeight:'800'},
 title:{flexShrink:1,color:palette.ink,fontSize:14,lineHeight:18,fontWeight:'700'},
 action:{minHeight:44,maxWidth:'43%',paddingHorizontal:9,paddingVertical:4,justifyContent:'center',backgroundColor:palette.blueSoft,borderRadius:8},
 actionLabel:{fontSize:13,lineHeight:17,fontWeight:'700',textAlign:'center',color:palette.bluePressed},
 close:{width:44,height:44,borderRadius:8,backgroundColor:palette.canvas,alignItems:'center',justifyContent:'center'},
});
