import {useCallback,useEffect,useRef,useState} from 'react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Link,useFocusEffect} from 'expo-router';
import {profileVehicleNumber} from '../../../../src/lib/vehicle-number.js';
import {loadBusinessCapacity} from '../api/business-workspaces';
import {useAccount} from '../session/provider';
import {Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {directoryCorridorLabels,directoryFacts,directoryFleet,directoryVehicleRows,type DirectoryProvider,type DirectoryTruck} from '../../../../src/lib/transporter-directory';
import {DirectoryMarkerArt} from './directory-marker-art';
import {directoryEntryArt} from '../../../../src/lib/directory-marker-art';
import {useLanguage} from '../localization/provider';
import {AppIcon,type IconName} from './app-icon';

export function DirectoryVehicleLink({provider,number,onOpen}:{provider:DirectoryProvider;number:string;onOpen:()=>void}){
 const {t}=useLanguage(),account=useAccount(),workspace=account.session?.user.selectedBusinessWorkspace;
 const workspaceId=workspace?.permissions.capacity?workspace.id:'',vehicle=profileVehicleNumber(number);
 const example=!account.busy&&!account.session&&provider.example;
 const scope=workspaceId&&vehicle?[account.session?.user.id,workspaceId,workspace?.membershipRevision,provider.handle,vehicle].join('|'):'';
 const [verified,setVerified]=useState('');
 useFocusEffect(useCallback(()=>{
  const controller=new AbortController();
  if(scope)void loadBusinessCapacity(workspaceId,controller.signal,rows=>{
   if(!controller.signal.aborted)setVerified(rows.some(row=>row.handle===provider.handle&&row.platformNumber===vehicle)?scope:'');
  },account.request,{provider:provider.handle,vehicle}).catch(()=>{if(!controller.signal.aborted)setVerified('');});
  return ()=>{controller.abort();setVerified('');};
 },[scope,workspaceId,account.request,provider.handle,vehicle]));
 if(!vehicle||(!example&&(!scope||verified!==scope)))return null;
 return <Link href={{pathname:'/transporter',params:{handle:provider.handle,vehicle,origin:'directory',...(example?{example:'1'}:{})}}} onPress={onOpen} asChild><Pressable accessibilityRole="link" accessibilityLabel={t('Vehicle details')} style={s.back}><Text style={s.backText}>{t('Vehicle details')}</Text><AppIcon name="next" size={16} color="#1659a4"/></Pressable></Link>;
}

export function DirectoryCard({provider,truck,handle,business,signedIn,close,choose,wide,onProfile,initialScroll,onScroll}:{provider:DirectoryProvider;truck?:DirectoryTruck;handle:string;business:boolean;signedIn:boolean;close:()=>void;choose:(id:string)=>void;wide:boolean;onProfile:()=>void;initialScroll:number;onScroll:(p:{scroll:number})=>void}){
 const {t,locale}=useLanguage(),insets=useSafeAreaInsets();
 const [expanded,setExpanded]=useState(false);
 const body=useRef<ScrollView>(null);
 useEffect(()=>{body.current?.scrollTo({y:initialScroll,animated:false});},[initialScroll,truck?.id,expanded]);
 const fleet=directoryFleet(provider);
 const actions=!handle||business||!signedIn;
 const number=(n:number)=>n.toLocaleString(locale);
 const icon=(name:IconName,size=16,color='#466782')=><AppIcon name={name} size={size} color={color}/>;
 const link=(href:string,label:string,primary:boolean)=><Link href={href} onPress={!primary?onProfile:undefined} asChild><Pressable accessibilityRole="link" accessibilityLabel={t(label)} style={StyleSheet.flatten([s.action,primary&&s.primary])}>{icon(primary?'network':'external',16,primary?'white':'#244768')}<Text style={[s.actionLabel,primary&&s.primaryLabel]}>{t(primary?label:'View profile')}</Text></Pressable></Link>;
 function stat(value:number,label:string,symbol:IconName,first=false){
  return <View accessible accessibilityLabel={t(label)+' · '+number(value)} style={[s.stat,first&&s.first]}><Text style={s.statValue}>{number(value)}</Text><View style={s.statLine}>{icon(symbol,14)}<Text style={s.statLabel}>{t(label)}</Text></View></View>;
 }
 const card=<View style={[s.panel,expanded?s.expanded:wide?s.wide:s.phone]} testID="directory-provider-card">
  <View style={s.head}><DirectoryMarkerArt group={[directoryEntryArt(provider)]} compact/>
   <View style={s.identity}><Text style={s.kind}>{t(fleet?'Fleet operator':'Independent driver')}</Text><Text accessibilityRole="header" style={s.name}>{provider.name}</Text><Text style={s.meta}>@{provider.handle}</Text></View>
   {(!wide||expanded)&&<Pressable accessibilityRole="button" accessibilityLabel={t(expanded?'Collapse details':'Expand details')} onPress={()=>setExpanded(!expanded)} style={s.dismiss}>{icon(expanded?'chevronDown':'chevronUp',20)}</Pressable>}
   {Boolean(!handle||truck&&fleet)&&<Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={close} style={s.dismiss}>{icon('close',19)}</Pressable>}
  </View>
  <ScrollView ref={body} scrollEventThrottle={100} onScroll={e=>onScroll({scroll:e.nativeEvent.contentOffset.y})} style={s.body} contentContainerStyle={s.bodyContent} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
   {!!provider.city&&<View style={s.city}>{icon('pin',15)}<Text style={s.cityText}>{t('Based in {city}',{city:provider.city})}</Text></View>}
   {truck&&<View>
    {fleet&&<Pressable accessibilityRole="button" style={s.back} onPress={()=>choose('')}>{icon('back',15)}<Text style={s.backText}>{t('Fleet vehicles')}</Text></Pressable>}
    <View style={s.vehicleHead}>{icon('truck',18)}<Text style={s.vehicleName}>{truck.name}</Text><Text style={s.meta}>{truck.number}</Text></View>
    {!!handle&&<DirectoryVehicleLink provider={provider} number={truck.number} onOpen={onProfile}/>}
    {!!truck.configuration&&<Text style={s.meta}>{t(truck.configuration)}</Text>}
    {directoryFacts(truck).map(f=><View key={f} style={s.proof}>{icon('shield',14,'#174c92')}<Text style={s.proofText}>{t(f)}</Text></View>)}
    <View style={s.routeHeading}>{icon('route',16)}<Text style={s.sectionTitle}>{t('Preferred route')}</Text></View>
    {truck.routes.length?truck.routes.map((r,i)=><View style={s.corridor} key={i}><Text style={s.corridorText}>{directoryCorridorLabels(r).join(' ↔ ')}</Text></View>):<Text style={s.meta}>{t('No preferred route published.')}</Text>}
    {Boolean(truck.routes.length||provider.base)&&<Text style={s.meta}>{t(truck.routes.length?'The truck pin marks its preferred corridor.':'The pin marks the transporter’s base city.')}</Text>}
   </View>}
   <View style={s.metrics}>{stat(provider.history.brokers,'Connected brokers','users',true)}{stat(provider.history.deliveries,'Deliveries completed on Loadgistic','tracking')}</View>
   {!truck&&<View><View style={s.fleetHeader}><Text style={s.sectionTitle}>{t('Fleet vehicles')}</Text><Text style={s.meta}>{number(provider.trucks.length)}</Text></View>
    {directoryVehicleRows(provider.trucks).map(v=><Pressable accessibilityRole="button" key={v.id} onPress={()=>choose(v.id)} style={s.vehicleRow}>
     <DirectoryMarkerArt group={[directoryEntryArt(provider,v)]} compact/><View style={s.vehicleText}><Text style={s.rowName}>{v.name}</Text><Text style={s.meta}>{[v.number,v.configuration&&t(v.configuration)].filter(Boolean).join(' · ')}</Text></View>
     {directoryFacts(v).length>0&&<View accessible accessibilityLabel={t('Reviewed documents')}>{icon('shield',16,'#174c92')}</View>}{icon('next',16)}
    </Pressable>)}
    {!provider.trucks.length&&<Text style={s.meta}>{t('No public vehicles yet.')}</Text>}
   </View>}
  </ScrollView>
  {actions&&<View style={s.actions}>{!handle&&link('/transporter?handle='+encodeURIComponent(provider.handle)+'&origin=directory','View transporter profile',false)}
   {(business||!signedIn)&&link(business?(provider.example?'/directory':'/directory?q='+encodeURIComponent(provider.handle)):'/signup?setup=business',business&&provider.example?'Your Private Network':'Add to your network',true)}</View>}
 </View>;
 return expanded?<Modal transparent animationType="slide" visible onRequestClose={()=>setExpanded(false)}>
  <View style={[s.backdrop,{paddingTop:insets.top+24,paddingBottom:insets.bottom}]}><Pressable accessible={false} importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill} onPress={()=>setExpanded(false)}/>{card}</View>
 </Modal>:card;
}

const s=StyleSheet.create({
 expanded:{height:'85%',borderTopLeftRadius:14,borderTopRightRadius:14,overflow:'hidden'},backdrop:{flex:1,justifyContent:'flex-end',backgroundColor:'#142c468c'},
 panel:{backgroundColor:'white',borderColor:'#a7bbce',minHeight:0},wide:{width:350,borderLeftWidth:1},phone:{maxHeight:'62%',borderTopWidth:1,flexShrink:1},
 head:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:7,paddingHorizontal:11,borderBottomWidth:1,borderColor:'#dbe4ed'},
 identity:{flex:1,minWidth:0},kind:{color:'#42617d',fontSize:12,fontWeight:'600'},name:{color:'#142b48',fontSize:18,fontWeight:'700',lineHeight:21},
 dismiss:{width:42,height:42,alignItems:'center',justifyContent:'center'},body:{flexGrow:1,flexShrink:1,minHeight:0},bodyContent:{paddingVertical:9,paddingHorizontal:12,gap:5},
 city:{flexDirection:'row',alignItems:'center',gap:5},cityText:{color:'#48647a',fontSize:13,flexShrink:1},
 vehicleHead:{flexDirection:'row',alignItems:'center',gap:5,flexWrap:'wrap'},vehicleName:{fontSize:15,fontWeight:'700',color:'#173652',flexShrink:1},meta:{color:'#4c6276',fontSize:12,lineHeight:16,flexShrink:1},
 proof:{flexDirection:'row',gap:4,alignItems:'center',marginTop:5},proofText:{fontSize:12,lineHeight:16,color:'#174c92',fontWeight:'600',flexShrink:1},
 routeHeading:{flexDirection:'row',alignItems:'center',gap:6,marginTop:7},sectionTitle:{fontSize:14,fontWeight:'700',color:'#244866'},
 corridor:{marginTop:4,paddingHorizontal:8,paddingVertical:5,borderLeftWidth:2,borderColor:'#4384cf',backgroundColor:'#f1f6fc'},corridorText:{fontSize:13,lineHeight:18,color:'#244f7c',fontWeight:'600'},
 metrics:{flexDirection:'row',borderTopWidth:1,borderBottomWidth:1,borderColor:'#dbe5ee',paddingVertical:7,marginVertical:2},
 stat:{flex:1,paddingHorizontal:8,gap:3},first:{borderRightWidth:1,borderColor:'#dbe5ee',paddingLeft:0},
 statValue:{fontSize:19,lineHeight:22,color:'#183653',fontWeight:'700'},statLine:{flexDirection:'row',alignItems:'flex-start',gap:4},statLabel:{flex:1,color:'#4a6177',fontSize:12,lineHeight:15},
 fleetHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:5},vehicleRow:{flexDirection:'row',minHeight:46,alignItems:'center',gap:8,paddingVertical:6,borderBottomWidth:1,borderColor:'#e2e9f0'},
 vehicleText:{flex:1,gap:2},rowName:{fontSize:14,fontWeight:'700',color:'#193652'},
 back:{flexDirection:'row',alignItems:'center',gap:3,minHeight:36,alignSelf:'flex-start'},backText:{fontSize:13,fontWeight:'700',color:'#1659a4'},
 actions:{flexDirection:'row',alignItems:'stretch',gap:7,paddingVertical:7,paddingHorizontal:10,borderTopWidth:1,borderColor:'#d6e2ed'},
 action:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,paddingVertical:6,paddingHorizontal:6,minHeight:44,borderWidth:1,borderColor:'#a8bbd1',borderRadius:7,backgroundColor:'white'},
 actionLabel:{fontWeight:'700',fontSize:13,lineHeight:16,color:'#244768',textAlign:'center',flexShrink:1},primary:{backgroundColor:'#1456bc',borderColor:'#1456bc'},primaryLabel:{color:'white'}
});
