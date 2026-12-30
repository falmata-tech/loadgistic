import {useState,type PropsWithChildren,type ComponentProps} from 'react';
import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {Link} from 'expo-router';
import {useMarketplaceImage} from '../hooks/marketplace-image';
import {useLanguage} from '../localization/provider';
import {AppIcon,type IconName} from './app-icon';
import {palette} from './ui';

/** Presentation only: callers retain the existing data and destinations. */
export function PublicCard({children}:PropsWithChildren){return <View testID="public-summary-card" style={styles.card}>{children}</View>;}
export function PublicCardHeading({children,message}:PropsWithChildren<{message?:string}>){const {t}=useLanguage();return <Text accessibilityRole="header" style={styles.heading}>{message===undefined?children:t(message)}</Text>;}
export function PublicCardFact({icon,children}:PropsWithChildren<{icon:IconName}>){return <View style={styles.fact}><AppIcon name={icon} size={16}/><Text style={styles.factText}>{children}</Text></View>;}
export function PublicCardAction({href,message,icon='external'}:{href:ComponentProps<typeof Link>['href'];message:string;icon?:IconName}){const {t}=useLanguage();return <Link href={href} asChild><Pressable accessibilityRole="link" style={styles.action}><AppIcon name={icon} size={16} color={palette.blue}/><Text style={styles.actionText}>{t(message)}</Text></Pressable></Link>;}
export function PublicCardImage({path,label,portrait=false,compact=false,identity}:{path:string;label:string;portrait?:boolean;compact?:boolean;identity?:'company'|'person'}){
 const uri=useMarketplaceImage(path);
 const [failed,setFailed]=useState(''),hasImage=Boolean(uri&&failed!==path);
 return <View accessible={hasImage?undefined:true} accessibilityRole={hasImage?undefined:'image'} accessibilityLabel={hasImage?undefined:label} style={[styles.image,portrait&&styles.portrait,compact&&styles.compactImage]}>{hasImage?<Image source={{uri}} accessibilityLabel={label} onError={()=>setFailed(path)} resizeMode={portrait?'cover':'contain'} style={styles.picture}/>:<AppIcon name={identity==='company'?'profile':identity==='person'||portrait?'user':'truck'} size={compact?17:32} color={palette.muted}/>}</View>;
}
const styles=StyleSheet.create({
 card:{borderWidth:1,borderColor:palette.borderSoft,borderRadius:12,padding:14,gap:12,backgroundColor:'#fff'},
 heading:{fontSize:17,lineHeight:23,fontWeight:'700',color:palette.ink},
 fact:{flexDirection:'row',alignItems:'flex-start',gap:8},factText:{flex:1,fontSize:13,lineHeight:19,color:palette.muted},
 action:{minHeight:44,maxWidth:'100%',paddingVertical:10,paddingHorizontal:12,borderWidth:1,borderColor:palette.border,borderRadius:8,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},actionText:{fontSize:13,lineHeight:18,fontWeight:'700',color:palette.blue,flexShrink:1},
 image:{width:88,height:64,alignItems:'center',justifyContent:'center',backgroundColor:palette.canvas,borderRadius:8,overflow:'hidden'},portrait:{width:64,height:72,backgroundColor:palette.blueSoft},picture:{width:'100%',height:'100%'},
 compactImage:{width:28,height:28,borderRadius:14,flexShrink:0},
});
