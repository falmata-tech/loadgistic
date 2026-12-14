import {useState} from 'react';
import {Link} from 'expo-router';
import {Image,Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {Page,Title,Copy,ErrorText,palette} from '../components/ui';
import {AppIcon,type IconName} from '../components/app-icon';
import * as Linking from 'expo-linking';
import {useLanguage} from '../localization/provider';
import {platformAbout} from '../../../../src/lib/platform-copy.js';

export default function About(){
  const {width}=useWindowDimensions();
  const {t}=useLanguage(),[selected,setSelected]=useState(0),[transporter,setTransporter]=useState(1),[error,setError]=useState(''),[actionPressed,setActionPressed]=useState(false),[detailsOpen,setDetailsOpen]=useState(false),[requirementsOpen,setRequirementsOpen]=useState(false),audience=platformAbout.audiences[selected];
  function selectAudience(index:number){
    if(index>0)setTransporter(index);
    setSelected(index);
    setDetailsOpen(false);
    setRequirementsOpen(false);
    setActionPressed(false);
  }
  return <Page><View style={styles.workspace}><View style={styles.introduction}><Text style={styles.kicker}>{t(platformAbout.kicker)}</Text><Title>{t(platformAbout.title)}</Title><Copy>{t(platformAbout.body)}</Copy></View>
    <View style={styles.visual}><Image source={require('../../assets/transport-partnerships-v2.jpg')} accessibilityLabel={t(platformAbout.visualAlt)} accessible style={styles.visualImage} resizeMode="cover"/></View>
    {width>=400?<View style={styles.flow}>{platformAbout.flow.map((step,index)=><View key={step} style={styles.flowStep}><AppIcon name={index===0?'search':index===1?'network':'tracking'} size={20} color={palette.blue}/><Text style={styles.flowText}>{t(step)}</Text></View>)}</View>:null}
    <View style={styles.choices}>{platformAbout.sections.map((section,index)=>{
      const isSelected=index===(selected===0?0:1);
      return <Pressable key={section.id} accessibilityRole="button" accessibilityState={{selected:isSelected}} onPress={()=>selectAudience(index===0?0:transporter)}
        style={({pressed})=>[styles.choice,(isSelected||pressed)&&styles.active]}>
        <AppIcon name={index===0?'network':'truck'} size={20} color={isSelected?palette.blue:palette.muted}/>
        <Text style={[styles.choiceLabel,isSelected&&styles.activeLabel]}>{t(section.label)}</Text>
      </Pressable>;
    })}</View>
    <View style={styles.panel}>
      {selected>0?<View style={styles.roles} accessibilityLabel={t(platformAbout.transporterChoiceLabel)}>
        {platformAbout.audiences.slice(1).map((role,index)=>{
          const activeRole=selected===index+1;
          return <Pressable key={role.id} accessibilityRole="button" accessibilityState={{selected:activeRole}} onPress={()=>selectAudience(index+1)} style={({pressed})=>[styles.role,(pressed||activeRole)&&styles.active]}>
            <Text style={[styles.roleLabel,activeRole&&styles.activeLabel]}>{t(role.label)}</Text>
          </Pressable>;
        })}
      </View>:null}
      <Text accessibilityRole="header" style={styles.heading}>{t(audience.heading)}</Text><Text style={styles.body}>{t(audience.summary)}</Text>
      <Link href={selected===0?'/signup?setup=business':'/signup'} asChild><Pressable accessibilityRole="link" onPressIn={()=>setActionPressed(true)} onPressOut={()=>setActionPressed(false)} style={StyleSheet.flatten([styles.action,actionPressed&&styles.actionPressed])}><Text style={styles.actionLabel}>{t(audience.action)}</Text><AppIcon name="next" color={palette.surface} size={20}/></Pressable></Link>
      {audience.facts.map(([title,body],index)=><View key={title} style={styles.fact}><View style={styles.factHeader}><View style={styles.factIcon}><AppIcon name={audience.factIcons[index] as IconName} size={19} color={palette.blue}/></View><Text style={styles.factTitle}>{t(title)}</Text></View><Text style={styles.body}>{t(body)}</Text></View>)}
      <View style={styles.supporting}>
        <Pressable accessibilityRole="button" accessibilityState={{expanded:detailsOpen}} onPress={()=>setDetailsOpen(value=>!value)} style={styles.disclosure}><AppIcon name="shield" size={18} color={palette.muted}/><Text style={styles.disclosureLabel}>{t(platformAbout.detailsTitle)}</Text><AppIcon name={detailsOpen?'chevronUp':'chevronDown'} size={18}/></Pressable>
        {detailsOpen&&<Text style={styles.detailBody}>{t(audience.details)}</Text>}
        <Pressable accessibilityRole="button" accessibilityState={{expanded:requirementsOpen}} onPress={()=>setRequirementsOpen(value=>!value)} style={styles.disclosure}><AppIcon name="users" size={18} color={palette.muted}/><Text style={styles.disclosureLabel}>{t(platformAbout.requirementsTitle)}</Text><AppIcon name={requirementsOpen?'chevronUp':'chevronDown'} size={18}/></Pressable>
        {requirementsOpen&&<Text style={styles.detailBody}>{t(audience.requirements)}</Text>}
      </View>
    </View>
    <View style={styles.legal}><Link href="/privacy" style={styles.legalLink}>{t('Privacy')}</Link><Pressable accessibilityRole="link" onPress={()=>{setError('');void Linking.openURL('https://loadgistic.com/terms').catch(()=>setError('Could not open Terms. Please try again.'));}}><Text style={styles.legalLink}>{t('Terms')}</Text></Pressable><Link href="/delete-account" style={styles.legalLink}>{t('Account and data deletion')}</Link></View>
    <View style={styles.office}><Text style={styles.officeText}>{t('Jigjiga, Somali Region, Ethiopia')}</Text><View style={styles.copyright}><Text style={styles.officeText}>© {new Date().getFullYear()} </Text><Pressable accessibilityRole="link" accessibilityLabel="MarketVision Technology" style={styles.companyTouch} onPress={()=>{setError('');void Linking.openURL('https://marketvisiontech.com/').catch(()=>setError('Could not open this website. Please try again.'));}}><Text style={styles.companyLink}>{t('MarketVision Technology')}</Text></Pressable></View></View><ErrorText message={error}/>
  </View></Page>;
}
const styles=StyleSheet.create({
  workspace:{width:'100%',maxWidth:680,alignSelf:'center',gap:16},
  kicker:{fontSize:11,lineHeight:16,fontWeight:'800',color:palette.blue,letterSpacing:.5,textTransform:'uppercase'},
  visual:{width:'100%',aspectRatio:1.5,borderRadius:12,borderWidth:1,borderColor:palette.border,overflow:'hidden'},visualImage:{position:'absolute',inset:0,width:'100%',height:'100%'},
  flow:{flexDirection:'row',gap:8,paddingVertical:12,borderTopWidth:1,borderBottomWidth:1,borderColor:palette.border},flowStep:{flex:1,gap:7},flowText:{fontSize:12,lineHeight:17,fontWeight:'700',color:palette.ink},
  introduction:{gap:8},body:{fontSize:14,lineHeight:21,color:palette.muted},
  choices:{flexDirection:'row',gap:4,padding:4,borderWidth:1,borderColor:palette.border,borderRadius:10,backgroundColor:palette.surface},
  choice:{flex:1,minWidth:0,minHeight:54,paddingHorizontal:6,paddingVertical:8,gap:4,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'transparent',borderRadius:6},
  active:{backgroundColor:palette.blueSoft,borderColor:palette.controlBorder},
  choiceLabel:{fontSize:13,lineHeight:18,fontWeight:'700',color:palette.ink,textAlign:'center'},
  activeLabel:{color:palette.blue},
  roles:{flexDirection:'row',flexWrap:'wrap',gap:8,paddingBottom:12,borderBottomWidth:1,borderColor:palette.borderSoft},
  role:{flexGrow:1,flexBasis:'auto',minWidth:0,maxWidth:'100%',minHeight:44,paddingVertical:7,paddingHorizontal:8,borderWidth:1,borderColor:palette.borderSoft,borderRadius:8,alignItems:'center',justifyContent:'center'},
  roleLabel:{fontSize:13,lineHeight:18,fontWeight:'700',color:palette.ink,textAlign:'center'},
  panel:{padding:16,borderWidth:1,borderColor:palette.border,borderRadius:10,backgroundColor:palette.surface,gap:14},
  heading:{fontSize:20,lineHeight:26,fontWeight:'800',color:palette.ink},
  fact:{gap:10,padding:12,borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,backgroundColor:palette.canvas},factIcon:{padding:7,borderRadius:8,backgroundColor:palette.blueSoft},
  factHeader:{flexDirection:'row',alignItems:'center',gap:10},factTitle:{flex:1,fontSize:15,lineHeight:21,fontWeight:'700',color:palette.ink},
  action:{marginTop:3,minHeight:48,borderRadius:8,paddingHorizontal:14,paddingVertical:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,backgroundColor:palette.blue},
  actionPressed:{backgroundColor:palette.bluePressed},
  actionLabel:{color:palette.surface,fontSize:15,lineHeight:21,fontWeight:'700',flexShrink:1},
  supporting:{borderTopWidth:1,borderColor:palette.borderSoft},disclosure:{flexDirection:'row',gap:8,minHeight:48,paddingVertical:10,alignItems:'center'},disclosureLabel:{flex:1,fontSize:13,lineHeight:19,fontWeight:'700',color:palette.muted},detailBody:{fontSize:13,lineHeight:20,color:palette.muted,paddingBottom:12},
  legal:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',columnGap:18,rowGap:0},legalLink:{color:palette.muted,fontSize:12,lineHeight:18,paddingVertical:13},
  office:{gap:3,paddingBottom:8},officeText:{color:palette.muted,fontSize:12,lineHeight:18},copyright:{flexDirection:'row',flexWrap:'wrap',alignItems:'center'},companyTouch:{minHeight:44,justifyContent:'center'},companyLink:{color:palette.blue,fontSize:12,lineHeight:18,textDecorationLine:'underline'},
});
