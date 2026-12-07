import {useState} from 'react';
import {Link} from 'expo-router';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {Page,Title,Copy,ErrorText,palette} from '../components/ui';
import {AppIcon} from '../components/app-icon';
import * as Linking from 'expo-linking';
import {useLanguage} from '../localization/provider';
import {platformAbout} from '../../../../src/lib/platform-copy.js';

export default function About(){
  const {t}=useLanguage(),[selected,setSelected]=useState(0),[error,setError]=useState(''),[actionPressed,setActionPressed]=useState(false),audience=platformAbout.audiences[selected];
  return <Page><View style={styles.workspace}><View style={styles.introduction}><Title>{t(platformAbout.title)}</Title><Copy>{t(platformAbout.body)}</Copy></View>
    <View style={styles.choices}>{platformAbout.audiences.map((item,index)=>{
      const isSelected=selected===index;
      return <Pressable key={item.id} accessibilityRole="button" accessibilityState={{selected:isSelected}} onPress={()=>setSelected(index)}
        style={({pressed})=>[styles.choice,(isSelected||pressed)&&styles.active]}>
        <AppIcon name={index===0?'network':index===1?'truck':'profile'} size={20} color={isSelected?palette.blue:palette.muted}/>
        <Text style={[styles.choiceLabel,isSelected&&styles.activeLabel]}>{t(item.label)}</Text>
        {isSelected&&<AppIcon name="check" size={18} color={palette.blue}/>}
      </Pressable>;
    })}</View>
    <View style={styles.panel}><Text accessibilityRole="header" style={styles.heading}>{t(audience.heading)}</Text>
      {audience.facts.map(([title,body])=><View key={title} style={styles.fact}><AppIcon name="check" size={18} color={palette.blue}/><View style={styles.factText}><Text style={styles.factTitle}>{t(title)}</Text><Text style={styles.body}>{t(body)}</Text></View></View>)}
      <Link href={selected===0?'/signup?setup=business':'/signup'} asChild><Pressable accessibilityRole="link" onPressIn={()=>setActionPressed(true)} onPressOut={()=>setActionPressed(false)} style={StyleSheet.flatten([styles.action,actionPressed&&styles.actionPressed])}><Text style={styles.actionLabel}>{t(audience.action)}</Text><AppIcon name="next" color={palette.surface} size={20}/></Pressable></Link>
    </View>
    <View style={styles.legal}><Link href="/privacy" style={styles.legalLink}>{t('Privacy')}</Link><Pressable accessibilityRole="link" onPress={()=>{setError('');void Linking.openURL('https://loadgistic.com/terms').catch(()=>setError('Could not open Terms. Please try again.'));}}><Text style={styles.legalLink}>{t('Terms')}</Text></Pressable><Link href="/delete-account" style={styles.legalLink}>{t('Account and data deletion')}</Link></View>
    <View style={styles.office}><Text style={styles.officeText}>{t('Jigjiga, Somali Region, Ethiopia')}</Text><View style={styles.copyright}><Text style={styles.officeText}>© {new Date().getFullYear()} </Text><Pressable accessibilityRole="link" accessibilityLabel="MarketVision Technology" style={styles.companyTouch} onPress={()=>{setError('');void Linking.openURL('https://marketvisiontech.com/').catch(()=>setError('This phone could not open that contact. Please try another contact method.'));}}><Text style={styles.companyLink}>{t('MarketVision Technology')}</Text></Pressable></View></View><ErrorText message={error}/>
  </View></Page>;
}
const styles=StyleSheet.create({
  workspace:{width:'100%',maxWidth:680,alignSelf:'center',gap:16},
  introduction:{gap:8},body:{fontSize:14,lineHeight:21,color:palette.muted},
  choices:{gap:2,padding:4,borderWidth:1,borderColor:palette.border,borderRadius:10,backgroundColor:palette.surface},
  choice:{flexDirection:'row',minHeight:46,paddingHorizontal:10,paddingVertical:8,gap:10,alignItems:'center',borderWidth:1,borderColor:'transparent',borderRadius:6},
  active:{backgroundColor:palette.blueSoft,borderColor:palette.controlBorder},
  choiceLabel:{flex:1,minWidth:0,fontSize:14,lineHeight:20,fontWeight:'700',color:palette.ink},
  activeLabel:{color:palette.blue},
  panel:{padding:16,borderWidth:1,borderColor:palette.border,borderRadius:10,backgroundColor:palette.surface,gap:14},
  heading:{fontSize:20,lineHeight:26,fontWeight:'800',color:palette.ink},
  fact:{flexDirection:'row',alignItems:'flex-start',gap:10,paddingTop:12,borderTopWidth:1,borderColor:palette.borderSoft},
  factText:{flex:1,gap:4},factTitle:{fontSize:15,lineHeight:21,fontWeight:'700',color:palette.ink},
  action:{marginTop:3,minHeight:48,borderRadius:8,paddingHorizontal:14,paddingVertical:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,backgroundColor:palette.blue},
  actionPressed:{backgroundColor:palette.bluePressed},
  actionLabel:{color:palette.surface,fontSize:15,lineHeight:21,fontWeight:'700',flexShrink:1},
  legal:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',columnGap:18,rowGap:0},legalLink:{color:palette.muted,fontSize:12,lineHeight:18,paddingVertical:13},
  office:{gap:3,paddingBottom:8},officeText:{color:palette.muted,fontSize:12,lineHeight:18},copyright:{flexDirection:'row',flexWrap:'wrap',alignItems:'center'},companyTouch:{minHeight:44,justifyContent:'center'},companyLink:{color:palette.blue,fontSize:12,lineHeight:18,textDecorationLine:'underline'},
});
