import {Link,type Href} from 'expo-router';
import {Pressable,StyleSheet,Text} from 'react-native';
import {useLanguage} from '../localization/provider';
import {WorkspaceActionContent} from './workspace-task';
import type {IconName} from './app-icon';
import {palette} from './ui';
// Same icon / label / chevron action-card structure as the web dashboard.
export function ActionLink({href,message,label,icon,push,inline=false}:{href:Href;icon:IconName;push?:boolean;inline?:boolean}&({message:string;label?:never}|{label:string;message?:never})){
 const {t}=useLanguage();
 if(inline)return <Link href={href} push={push} asChild>
  <Pressable accessibilityRole="link" style={styles.inline}><Text style={styles.inlineText}>{message===undefined?label:t(message)}</Text></Pressable>
 </Link>;
 return <Link href={href} push={push} asChild>
  <Pressable accessibilityRole="link" style={({pressed})=>[styles.row,pressed&&{backgroundColor:palette.blueSoft}]}>
   <WorkspaceActionContent title={message===undefined?label:t(message)} icon={icon}/>
  </Pressable>
 </Link>;
}
const styles=StyleSheet.create({
 inline:{minHeight:44,minWidth:72,flexShrink:1,justifyContent:'center'},
 inlineText:{fontSize:13,lineHeight:17,fontWeight:'700',color:palette.bluePressed,textAlign:'center'},
 row:{minHeight:68,borderWidth:1,borderColor:palette.border,borderRadius:14,padding:12,flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#fff'},
});
