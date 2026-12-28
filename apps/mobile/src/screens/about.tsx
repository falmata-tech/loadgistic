import {useState} from 'react';
import {Link} from 'expo-router';
import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {Page,Title,Copy,ErrorText,palette} from '../components/ui';
import {AppIcon} from '../components/app-icon';
import * as Linking from 'expo-linking';
import {useAccount} from '../session/provider';
import {useLanguage} from '../localization/provider';
import {platformAbout} from '../../../../src/lib/platform-copy.js';

export default function About(){
  const {t}=useLanguage();
  const {session,busy}=useAccount();
  const [error,setError]=useState('');
  const [pressed,setPressed]=useState('');
  return <Page><View style={styles.workspace}>
    <View style={styles.introduction}>
      <Title>{t(platformAbout.title)}</Title>
      <Copy>{t(platformAbout.body)}</Copy>
    </View>
    <View style={styles.visual}>
      <Image source={require('../../assets/transport-partnerships-v2.jpg')} accessibilityLabel={t(platformAbout.visualAlt)} accessible style={styles.visualImage} resizeMode="cover"/>
    </View>
    {platformAbout.sections.map(section=>{
      const logistics=section.id==='logistics';
      return <View key={section.id} style={styles.panel}>
        <View style={styles.headingRow}>
          <AppIcon name={logistics?'network':'truck'} size={21} color={palette.blue}/>
          <Text accessibilityRole="header" style={styles.heading}>{t(section.label)}</Text>
        </View>
        <Text style={styles.body}>{t(section.summary)}</Text>
        {!session&&!busy&&<Link href={logistics?'/signup?setup=business':'/signup'} asChild>
          <Pressable accessibilityRole="link" onPressIn={()=>setPressed(section.id)} onPressOut={()=>setPressed('')}
            style={StyleSheet.flatten([styles.action,pressed===section.id&&styles.actionPressed])}>
            <Text style={styles.actionLabel}>{t(section.action)}</Text>
            <AppIcon name="next" color={palette.surface} size={20}/>
          </Pressable>
        </Link>}
      </View>;
    })}
    <View style={styles.legal}><Link href="/privacy" style={styles.legalLink}>{t('Privacy')}</Link><Pressable accessibilityRole="link" onPress={()=>{setError('');void Linking.openURL('https://loadgistic.com/terms').catch(()=>setError('Could not open Terms. Please try again.'));}}><Text style={styles.legalLink}>{t('Terms')}</Text></Pressable><Link href="/delete-account" style={styles.legalLink}>{t('Account and data deletion')}</Link></View>
    <View style={styles.office}><Text style={styles.officeText}>{t('Jigjiga, Somali Region, Ethiopia')}</Text><View style={styles.copyright}><Text style={styles.officeText}>© {new Date().getFullYear()} </Text><Pressable accessibilityRole="link" accessibilityLabel="MarketVision Technology" style={styles.companyTouch} onPress={()=>{setError('');void Linking.openURL('https://marketvisiontech.com/').catch(()=>setError('Could not open this website. Please try again.'));}}><Text style={styles.companyLink}>{t('MarketVision Technology')}</Text></Pressable></View></View><ErrorText message={error}/>
  </View></Page>;
}
const styles=StyleSheet.create({
  workspace:{width:'100%',maxWidth:680,alignSelf:'center',gap:16},
  introduction:{gap:8},
  visual:{width:'100%',aspectRatio:2.5,borderRadius:12,borderWidth:1,borderColor:palette.border,overflow:'hidden'},
  visualImage:{position:'absolute',inset:0,width:'100%',height:'100%'},
  panel:{gap:8,padding:14,borderWidth:1,borderColor:palette.border,borderRadius:12,backgroundColor:palette.surface},
  headingRow:{flexDirection:'row',alignItems:'center',gap:8},
  heading:{fontSize:17,lineHeight:23,fontWeight:'700',color:palette.ink,flexShrink:1},
  body:{fontSize:14,lineHeight:20,color:palette.muted},
  action:{marginTop:3,minHeight:48,borderRadius:8,paddingHorizontal:14,paddingVertical:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,backgroundColor:palette.blue},
  actionPressed:{backgroundColor:palette.bluePressed},
  actionLabel:{color:palette.surface,fontSize:15,lineHeight:21,fontWeight:'700',flexShrink:1},
  legal:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',columnGap:18,rowGap:0},legalLink:{color:palette.muted,fontSize:12,lineHeight:18,paddingVertical:13},
  office:{gap:3,paddingBottom:8},officeText:{color:palette.muted,fontSize:12,lineHeight:18},copyright:{flexDirection:'row',flexWrap:'wrap',alignItems:'center'},companyTouch:{minHeight:44,justifyContent:'center'},companyLink:{color:palette.blue,fontSize:12,lineHeight:18,textDecorationLine:'underline'},
});
