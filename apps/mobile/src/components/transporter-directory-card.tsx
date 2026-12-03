import {RouteStops} from './route-stops';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Link,useFocusEffect} from 'expo-router';
import {profileVehicleNumber} from '../../../../src/lib/vehicle-number.js';
import {privatePartnersHref} from '../../../../src/lib/partner-workspace.js';
import {directoryContactLinks} from '../../../../src/lib/directory-contact.js';
import {apiOrigin} from '../api/http';
import {loadBusinessCapacity} from '../api/business-workspaces';
import {useAccount} from '../session/provider';
import {Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {directoryCorridorLabels,directoryFacts,directoryProviderDocuments,directoryProviderKind,directoryFleet,directoryVehicleRows,type DirectoryProvider,type DirectoryTruck} from '../../../../src/lib/transporter-directory';
import {DirectoryMarkerArt} from './directory-marker-art';
import {directoryEntryArt} from '../../../../src/lib/directory-marker-art';
import {useLanguage} from '../localization/provider';
import {AppIcon,type IconName} from './app-icon';

export function DirectoryPublishedContact({handle}:{handle:string}){
 const {t}=useLanguage();
 const [links,setLinks]=useState<ReturnType<typeof directoryContactLinks>|null>(null);
 useFocusEffect(useCallback(()=>{
  const controller=new AbortController();
  void fetch(apiOrigin+'/api/public/transporter-directory/contact?handle='+encodeURIComponent(handle),{signal:controller.signal,credentials:'omit',cache:'no-store'})
   .then(async response=>response.ok?directoryContactLinks(await response.json()):null)
   .then(next=>{if(!controller.signal.aborted)setLinks(next);})
   .catch(()=>{if(!controller.signal.aborted)setLinks(null);});
  return ()=>{controller.abort();setLinks(null);};
 },[handle]));
 if(!links?.phoneHref&&!links?.whatsappHref)return null;
 const contact=(href:string,label:string,icon:IconName,number:string|null)=><Link href={href} asChild><Pressable accessibilityRole="link" accessibilityLabel={[t(label),number].filter(Boolean).join(' · ')} style={s.action}><AppIcon name={icon} size={16}/><View style={s.contactText}><Text style={s.actionLabel}>{t(label)}</Text>{!!number&&<Text selectable style={s.meta}>{number}</Text>}</View></Pressable></Link>;
 return <View style={s.contacts}>{!!links.phoneHref&&contact(links.phoneHref,'Call transporter','phone',links.phone)}{!!links.whatsappHref&&contact(links.whatsappHref,'WhatsApp','chat',links.whatsapp===links.phone?null:links.whatsapp)}</View>;
}

export function DirectoryVehicleLink({provider,number,onOpen}:{provider:DirectoryProvider;number:string;onOpen:()=>void}){
 const {t}=useLanguage(),account=useAccount(),workspace=account.session?.user.selectedBusinessWorkspace;
 const workspaceId=account.session?.state==='ACTIVE'&&account.session.user.role==='CUSTOMER'&&workspace?.permissions.capacity?workspace.id:'',vehicle=profileVehicleNumber(number);
 const scope=workspaceId&&vehicle?[account.session?.user.id,workspaceId,workspace?.membershipRevision,provider.handle,vehicle].join('|'):'';
 const [verified,setVerified]=useState('');
 useFocusEffect(useCallback(()=>{
  const controller=new AbortController();
  if(scope)void loadBusinessCapacity(workspaceId,controller.signal,rows=>{
   if(!controller.signal.aborted)setVerified(rows.some(row=>row.handle===provider.handle&&row.platformNumber===vehicle)?scope:'');
  },account.request,{provider:provider.handle,vehicle}).catch(()=>{if(!controller.signal.aborted)setVerified('');});
  return ()=>{controller.abort();setVerified('');};
 },[scope,workspaceId,account.request,provider.handle,vehicle]));
 if(!vehicle||!scope||verified!==scope)return null;
 return <Link href={{pathname:'/transporter',params:{handle:provider.handle,vehicle,origin:'directory'}}} onPress={onOpen} asChild><Pressable accessibilityRole="link" accessibilityLabel={t('Vehicle capacity profile')} style={s.back}><Text style={s.backText}>{t('Vehicle capacity profile')}</Text><AppIcon name="next" size={16} color="#456da5"/></Pressable></Link>;
}

export function DirectoryCard({provider,truck,handle,business,signedIn,close,choose,wide,onProfile,initialScroll,onScroll}:{provider:DirectoryProvider;truck?:DirectoryTruck;handle:string;business:boolean;signedIn:boolean;close:()=>void;choose:(id:string)=>void;wide:boolean;onProfile:()=>void;initialScroll:number;onScroll:(p:{scroll:number})=>void}){
 const {t,locale}=useLanguage(),insets=useSafeAreaInsets(),workspaceId=useAccount().session?.user.selectedBusinessWorkspace?.id;
 const [expanded,setExpanded]=useState(false),[coverageFor,setCoverageFor]=useState('');
 const body=useRef<ScrollView>(null);
 useEffect(()=>{body.current?.scrollTo({y:initialScroll,animated:false});},[initialScroll,truck?.id,expanded]);
 const fleet=directoryFleet(provider);
 const actions=!handle||business||!signedIn;
 const number=(n:number)=>n.toLocaleString(locale);
 const icon=(name:IconName,size=16,color='#526276')=><AppIcon name={name} size={size} color={color}/>;
 const link=(href:string,label:string,primary:boolean)=><Link href={href} onPress={!primary?onProfile:undefined} asChild><Pressable accessibilityRole="link" accessibilityLabel={t(label)} style={StyleSheet.flatten([s.action,primary&&s.primary])}>{icon(primary?'network':'external',16,primary?'white':'#233658')}<Text style={[s.actionLabel,primary&&s.primaryLabel]}>{t(primary?label:'View profile')}</Text></Pressable></Link>;
 function stat(value:number,label:string,symbol:IconName,first=false){
  return <View accessible accessibilityLabel={t(label)+' · '+number(value)} style={[s.stat,first&&s.first]}><Text style={s.statValue}>{number(value)}</Text><View style={s.statLine}>{icon(symbol,14)}<Text style={s.statLabel}>{t(label)}</Text></View></View>;
 }
 const card=<View style={[s.panel,expanded?s.expanded:wide?s.wide:s.phone]} testID="directory-provider-card">
  <View style={s.head}><DirectoryMarkerArt group={[directoryEntryArt(provider)]} compact/>
   <View style={s.identity}><Text style={s.kind}>{t(directoryProviderKind(provider))}</Text><Text accessibilityRole="header" style={s.name}>{provider.name}</Text><Text style={s.meta}>@{provider.handle}</Text></View>
   {(!wide||expanded)&&<Pressable accessibilityRole="button" accessibilityLabel={t(expanded?'Collapse details':'Expand details')} onPress={()=>setExpanded(!expanded)} style={s.dismiss}>{icon(expanded?'chevronDown':'chevronUp',20)}</Pressable>}
   {Boolean(!handle||truck&&fleet)&&<Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={close} style={s.dismiss}>{icon('close',19)}</Pressable>}
  </View>
  <ScrollView ref={body} scrollEventThrottle={100} onScroll={e=>onScroll({scroll:e.nativeEvent.contentOffset.y})} style={s.body} contentContainerStyle={s.bodyContent} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
   {!!provider.city&&<View style={s.city}>{icon('pin',15)}<Text style={s.cityText}>{t('Based in {city}',{city:provider.city})}</Text></View>}
   {directoryProviderDocuments(provider).length>0&&<View><Text style={s.sectionTitle}>{t('Reviewed provider documents')}</Text>{directoryProviderDocuments(provider).map(label=><View key={label} style={s.proof}>{icon('shield',14,'#174c92')}<Text style={s.proofText}>{t(label)}</Text></View>)}</View>}
   {!truck&&Boolean(provider.serviceRoutes?.length)&&<View><Pressable accessibilityRole="button" accessibilityState={{expanded:coverageFor===provider.handle}} style={s.back} onPress={()=>setCoverageFor(coverageFor===provider.handle?'':provider.handle)}>{icon('route',16)}<Text style={s.backText}>{t('Service coverage')} ({provider.serviceRoutes!.length})</Text></Pressable>{coverageFor===provider.handle&&provider.serviceRoutes!.map((route,i)=><View style={s.corridor} key={i}><RouteStops kind="regular" stops={directoryCorridorLabels(route)}/></View>)}</View>}
   {!provider.example&&<DirectoryPublishedContact key={provider.handle} handle={provider.handle}/>}
   {truck&&<View>
    {fleet&&<Pressable accessibilityRole="button" style={s.back} onPress={()=>choose('')}>{icon('back',15)}<Text style={s.backText}>{t('Fleet vehicles')}</Text></Pressable>}
    <View style={s.vehicleHead}>{icon('truck',18)}<Text style={s.vehicleName}>{truck.name}</Text><Text style={s.meta}>{truck.number}</Text></View>
    {!!handle&&<DirectoryVehicleLink provider={provider} number={truck.number} onOpen={onProfile}/>}
    {!!truck.configuration&&<Text style={s.meta}>{t(truck.configuration)}</Text>}
    {directoryFacts(truck).map(f=><View key={f} style={s.proof}>{icon('shield',14,'#174c92')}<Text style={s.proofText}>{t(f)}</Text></View>)}
    <View style={s.routeHeading}>{icon('route',16)}<Text style={s.sectionTitle}>{t('Preferred route')}</Text></View>
    {truck.routes.length?truck.routes.map((r,i)=><View style={s.corridor} key={i}><RouteStops kind="regular" stops={directoryCorridorLabels(r)}/></View>):<Text style={s.meta}>{t('No preferred route published.')}</Text>}
    {Boolean(truck.routes.length||provider.base)&&<Text style={s.meta}>{t(truck.routes.length?'The vehicle pin marks its preferred corridor.':'The pin marks the transporter’s base city.')}</Text>}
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
   {(business||!signedIn)&&link(business?(provider.example?'/?view=private':privatePartnersHref('find',provider.handle,workspaceId)):'/signup?setup=business',business&&provider.example?'Private Capacity Network':'Add to your network',true)}</View>}
 </View>;
 return expanded?<Modal transparent animationType="slide" visible onRequestClose={()=>setExpanded(false)}>
  <View style={[s.backdrop,{paddingTop:insets.top+24,paddingBottom:insets.bottom}]}><Pressable accessible={false} importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill} onPress={()=>setExpanded(false)}/>{card}</View>
 </Modal>:card;
}

const s=StyleSheet.create({
 contacts:{flexDirection:'row',flexWrap:'wrap',gap:7,marginVertical:4},
 contactText:{flexShrink:1,alignItems:'center'},
 expanded:{height:'85%',borderTopLeftRadius:14,borderTopRightRadius:14,overflow:'hidden'},backdrop:{flex:1,justifyContent:'flex-end',backgroundColor:'#2336588c'},
 panel:{backgroundColor:'white',borderColor:'#d7dfeb',minHeight:0},wide:{width:350,borderLeftWidth:1},phone:{maxHeight:'62%',borderTopWidth:1,flexShrink:1},
 head:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:7,paddingHorizontal:11,borderBottomWidth:1,borderColor:'#d7dfeb'},
 identity:{flex:1,minWidth:0},kind:{color:'#526276',fontSize:12,fontWeight:'600'},name:{color:'#233658',fontSize:18,fontWeight:'700',lineHeight:21},
 dismiss:{width:42,height:42,alignItems:'center',justifyContent:'center'},body:{flexGrow:1,flexShrink:1,minHeight:0},bodyContent:{paddingVertical:9,paddingHorizontal:12,gap:5},
 city:{flexDirection:'row',alignItems:'center',gap:5},cityText:{color:'#526276',fontSize:13,flexShrink:1},
 vehicleHead:{flexDirection:'row',alignItems:'center',gap:5,flexWrap:'wrap'},vehicleName:{fontSize:15,fontWeight:'700',color:'#233658',flexShrink:1},meta:{color:'#526276',fontSize:12,lineHeight:16,flexShrink:1},
 proof:{flexDirection:'row',gap:4,alignItems:'center',marginTop:5},proofText:{fontSize:12,lineHeight:16,color:'#174c92',fontWeight:'600',flexShrink:1},
 routeHeading:{flexDirection:'row',alignItems:'center',gap:6,marginTop:7},sectionTitle:{fontSize:14,fontWeight:'700',color:'#233658'},
 corridor:{marginTop:5,paddingVertical:6},
 metrics:{flexDirection:'row',borderTopWidth:1,borderBottomWidth:1,borderColor:'#d7dfeb',paddingVertical:7,marginVertical:2},
 stat:{flex:1,paddingHorizontal:8,gap:3},first:{borderRightWidth:1,borderColor:'#d7dfeb',paddingLeft:0},
 statValue:{fontSize:19,lineHeight:22,color:'#233658',fontWeight:'700'},statLine:{flexDirection:'row',alignItems:'flex-start',gap:4},statLabel:{flex:1,color:'#526276',fontSize:12,lineHeight:15},
 fleetHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:5},vehicleRow:{flexDirection:'row',minHeight:46,alignItems:'center',gap:8,paddingVertical:6,borderBottomWidth:1,borderColor:'#e8edf5'},
 vehicleText:{flex:1,gap:2},rowName:{fontSize:14,fontWeight:'700',color:'#233658'},
 back:{flexDirection:'row',alignItems:'center',gap:3,minHeight:36,alignSelf:'flex-start'},backText:{fontSize:13,fontWeight:'700',color:'#456da5'},
 actions:{flexDirection:'row',alignItems:'stretch',gap:7,paddingVertical:7,paddingHorizontal:10,borderTopWidth:1,borderColor:'#d7dfeb'},
 action:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,paddingVertical:6,paddingHorizontal:6,minHeight:44,borderWidth:1,borderColor:'#d7dfeb',borderRadius:7,backgroundColor:'white'},
 actionLabel:{fontWeight:'700',fontSize:13,lineHeight:16,color:'#233658',textAlign:'center',flexShrink:1},primary:{backgroundColor:'#155eef',borderColor:'#155eef'},primaryLabel:{color:'white'}
});
