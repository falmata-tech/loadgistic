import {RouteStops} from './route-stops';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Link,router,useFocusEffect} from 'expo-router';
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
import {palette} from './ui';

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

export function DirectoryCard({provider,truck,handle,business,signedIn,close,choose,paneWidth,onProfile,initialScroll,onScroll}:{provider:DirectoryProvider;truck?:DirectoryTruck;handle:string;business:boolean;signedIn:boolean;close:()=>void;choose:(id:string)=>void;paneWidth?:number;onProfile:()=>void;initialScroll:number;onScroll:(p:{scroll:number})=>void}){
 const {t,locale}=useLanguage(),insets=useSafeAreaInsets(),workspace=useAccount().session?.user.selectedBusinessWorkspace;
 const [expanded,setExpanded]=useState(false),[coverageFor,setCoverageFor]=useState('');
 if(paneWidth&&expanded)setExpanded(false);
 const body=useRef<ScrollView>(null);
 useEffect(()=>{body.current?.scrollTo({y:initialScroll,animated:false});},[initialScroll,truck?.id,expanded]);
 const fleet=directoryFleet(provider);
 const hasVehicle=Boolean(truck);
 const dispatch=hasVehicle&&!signedIn;
 const requestConnection=!handle&&hasVehicle&&signedIn&&business&&!provider.example&&workspace?.permissions.team===true;
 const showPrimary=!signedIn||business&&(!hasVehicle||provider.example===true||requestConnection);
 const primaryLabel=dispatch?'Dispatch this vehicle':requestConnection?'Request connection':business&&provider.example?'Your Dispatch Network':'Add to your network';
 const primaryHref=!signedIn?'/signup?setup=business':provider.example?'/?view=private':privatePartnersHref('find',provider.handle,workspace?.id);
 const actionCopy=dispatch?'Connect to check availability, space, location, and routes.':requestConnection?'The transporter chooses which vehicles to share.':null;
 const number=(n:number)=>n.toLocaleString(locale);
 const icon=(name:IconName,size=16,color:string=palette.muted)=><AppIcon name={name} size={size} color={color}/>;
 function openDestination(remember:boolean){
  if(remember)onProfile();
  if(expanded)setExpanded(false);
 }
 const link=(href:string,label:string,primary:boolean)=><Link href={href} onPress={event=>{
  if('metaKey' in event&&(event.metaKey||event.altKey||event.ctrlKey||event.shiftKey))return;
  const preserveSelection=!primary||dispatch;
  openDestination(preserveSelection);
  if(!preserveSelection)return;
  // Keep the discovery screen in Expo's stack even when a touch click on the
  // accessible web anchor would otherwise fall through to a document load.
  event.preventDefault();
  router.push(href);
 }} asChild><Pressable accessibilityRole="link" accessibilityLabel={t(label)} style={StyleSheet.flatten([s.action,primary&&s.primary])}>{(!primary||Boolean(paneWidth))&&icon(primary?'network':'external',16,primary?palette.surface:palette.ink)}<Text style={[s.actionLabel,primary&&s.primaryLabel]}>{t(primary?label:'View profile')}</Text></Pressable></Link>;
 function stat(value:number,label:string,symbol:IconName,first=false){
  return <View accessible accessibilityLabel={t(label)+' · '+number(value)} style={[s.stat,first&&s.first]}><Text style={s.statValue}>{number(value)}</Text><View style={s.statLine}>{icon(symbol,14)}<Text style={s.statLabel}>{t(label)}</Text></View></View>;
 }
 const card=<View accessibilityViewIsModal={expanded} style={[s.panel,expanded?s.expanded:paneWidth?[s.wide,{width:paneWidth}]:s.phone]} testID="directory-provider-card">
  <View style={s.head}><View style={s.providerArt}><DirectoryMarkerArt group={[directoryEntryArt(provider)]} compact/></View>
   <View style={s.identity}><Text style={s.kind}>{t(directoryProviderKind(provider))}</Text><Text accessibilityRole="header" style={s.name}>{provider.name}</Text><Text style={s.meta}>@{provider.handle}</Text></View>
   {(!paneWidth||expanded)&&<Pressable accessibilityRole="button" accessibilityLabel={t(expanded?'Collapse details':'Expand details')} accessibilityState={{expanded}} onPress={()=>setExpanded(!expanded)} style={s.dismiss}>{icon(expanded?'chevronDown':'chevronUp',20)}</Pressable>}
   {Boolean(!handle||truck&&fleet)&&<Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={close} style={s.dismiss}>{icon('close',19)}</Pressable>}
  </View>
  <ScrollView ref={body} scrollEventThrottle={100} onScroll={e=>onScroll({scroll:e.nativeEvent.contentOffset.y})} style={s.body} contentContainerStyle={s.bodyContent} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
   {!!provider.city&&<View style={s.city}>{icon('pin',15)}<Text style={s.cityText}>{t('Based in {city}',{city:provider.city})}</Text></View>}
   {!provider.example&&<DirectoryPublishedContact key={provider.handle} handle={provider.handle}/>}
   {truck&&<View style={s.section}>
    {fleet&&<Pressable accessibilityRole="button" style={s.back} onPress={()=>choose('')}>{icon('back',15)}<Text style={s.backText}>{t('Fleet vehicles')}</Text></Pressable>}
    <View style={s.vehicleHead}><DirectoryMarkerArt group={[directoryEntryArt(provider,truck)]} compact/><View style={s.vehicleText}><Text accessibilityRole="header" style={s.vehicleName}>{truck.name}</Text><Text style={s.meta}>{[truck.number,truck.configuration&&t(truck.configuration)].filter(Boolean).join(' · ')}</Text></View></View>
    {!!handle&&<DirectoryVehicleLink provider={provider} number={truck.number} onOpen={()=>openDestination(true)}/>}
    {!!directoryFacts(truck).length&&<View style={s.proofList}>{directoryFacts(truck).map(f=><View key={f} style={s.proof}>{icon('shield',14,palette.bluePressed)}<Text style={s.proofText}>{t(f)}</Text></View>)}</View>}
    <View style={s.routeHeading}>{icon('route',16,palette.bluePressed)}<Text accessibilityRole="header" style={s.sectionTitle}>{t(truck.routes.length>1?'Preferred routes':'Preferred route')}</Text></View>
    {truck.routes.length?truck.routes.map((r,i)=><View style={s.corridor} key={i}><RouteStops kind="regular" stops={directoryCorridorLabels(r)}/></View>):<Text style={s.meta}>{t('No preferred route published.')}</Text>}
    {Boolean(truck.routes.length||provider.base)&&<Text style={s.meta}>{t(truck.routes.length?'The vehicle pin marks its preferred corridor.':'The pin marks the transporter’s base city.')}</Text>}
   </View>}
   {!truck&&<View style={s.section}><View style={s.fleetHeader}><Text accessibilityRole="header" style={s.sectionTitle}>{t('Fleet vehicles')}</Text><Text style={s.meta}>{number(provider.trucks.length)}</Text></View>
    {directoryVehicleRows(provider.trucks).map(v=><Pressable accessibilityRole="button" key={v.id} onPress={()=>choose(v.id)} style={s.vehicleRow}>
     <DirectoryMarkerArt group={[directoryEntryArt(provider,v)]} compact/><View style={s.vehicleText}><Text style={s.rowName}>{v.name}</Text><Text style={s.meta}>{[v.number,v.configuration&&t(v.configuration)].filter(Boolean).join(' · ')}</Text></View>
     {directoryFacts(v).length>0&&<View accessible accessibilityLabel={t('Reviewed documents')}>{icon('shield',16,'#174c92')}</View>}{icon('next',16)}
    </Pressable>)}
    {!provider.trucks.length&&<Text style={s.meta}>{t('No public vehicles yet.')}</Text>}
   </View>}
   <View style={s.metrics}>{stat(provider.history.brokers,'Connected brokers','users',true)}{stat(provider.history.deliveries,'Deliveries completed on Loadgistic','tracking')}</View>
   {directoryProviderDocuments(provider).length>0&&<View style={s.section}><Text accessibilityRole="header" style={s.sectionTitle}>{t('Reviewed provider documents')}</Text><View style={s.proofList}>{directoryProviderDocuments(provider).map(label=><View key={label} style={s.proof}>{icon('shield',14,palette.bluePressed)}<Text style={s.proofText}>{t(label)}</Text></View>)}</View></View>}
   {!truck&&Boolean(provider.serviceRoutes?.length)&&<View><Pressable accessibilityRole="button" accessibilityState={{expanded:coverageFor===provider.handle}} style={s.back} onPress={()=>setCoverageFor(coverageFor===provider.handle?'':provider.handle)}>{icon('route',16)}<Text style={s.backText}>{t('Service coverage')} ({provider.serviceRoutes!.length})</Text></Pressable>{coverageFor===provider.handle&&provider.serviceRoutes!.map((route,i)=><View style={s.corridor} key={i}><RouteStops kind="regular" stops={directoryCorridorLabels(route)}/></View>)}</View>}
  </ScrollView>
  {(!handle||showPrimary)&&<View style={s.actions}>
   {actionCopy&&<Text style={s.meta}>{t(actionCopy)}</Text>}
   <View style={s.actionRow}>{!handle&&link('/transporter?handle='+encodeURIComponent(provider.handle)+'&origin=directory','View transporter profile',false)}
    {showPrimary&&link(primaryHref,primaryLabel,true)}</View>
  </View>}
 </View>;
 return expanded?<Modal transparent animationType="slide" visible onRequestClose={()=>setExpanded(false)}>
  <View style={[s.backdrop,{paddingTop:insets.top+20,paddingBottom:insets.bottom}]}><Pressable accessible={false} importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill} onPress={()=>setExpanded(false)}/>{card}</View>
 </Modal>:card;
}

const s=StyleSheet.create({
 contacts:{flexDirection:'row',flexWrap:'wrap',gap:7,marginVertical:4},
 contactText:{flexShrink:1,alignItems:'center'},
 expanded:{height:'90%',borderTopLeftRadius:20,borderTopRightRadius:20,overflow:'hidden'},backdrop:{flex:1,justifyContent:'flex-end',backgroundColor:'#0b1d3a66'},
 panel:{backgroundColor:palette.surface,borderColor:palette.borderSoft,minHeight:0},wide:{borderLeftWidth:1},phone:{maxHeight:'70%',borderTopWidth:1,flexShrink:1},
 head:{flexDirection:'row',alignItems:'center',gap:5,paddingVertical:10,paddingHorizontal:10,borderBottomWidth:1,borderColor:palette.borderSoft},
 providerArt:{width:45,height:45,borderRadius:10,backgroundColor:palette.canvas,alignItems:'center',justifyContent:'center',marginRight:4},
 identity:{flex:1,minWidth:0,gap:2},kind:{color:palette.bluePressed,fontSize:11,lineHeight:15,fontWeight:'700'},name:{color:palette.ink,fontSize:19,fontWeight:'800',lineHeight:24},
 dismiss:{width:44,height:44,borderRadius:9,backgroundColor:palette.canvas,alignItems:'center',justifyContent:'center'},body:{flexGrow:1,flexShrink:1,minHeight:0},bodyContent:{paddingVertical:13,paddingHorizontal:13,gap:12},
 city:{flexDirection:'row',alignItems:'center',gap:6},cityText:{color:palette.muted,fontSize:13,flexShrink:1},
 vehicleHead:{flexDirection:'row',alignItems:'center',gap:9,padding:10,borderRadius:10,backgroundColor:palette.canvas},vehicleName:{fontSize:16,lineHeight:21,fontWeight:'700',color:palette.ink},meta:{color:palette.muted,fontSize:12,lineHeight:17,flexShrink:1},
 section:{gap:8},proofList:{flexDirection:'row',flexWrap:'wrap',gap:6},proof:{flexDirection:'row',gap:5,alignItems:'center',maxWidth:'100%',borderRadius:6,backgroundColor:palette.blueSoft,paddingVertical:5,paddingHorizontal:7},proofText:{fontSize:12,lineHeight:16,color:palette.bluePressed,fontWeight:'600',flexShrink:1},
 routeHeading:{flexDirection:'row',alignItems:'center',gap:6},sectionTitle:{fontSize:14,lineHeight:19,fontWeight:'700',color:palette.ink},
 corridor:{borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,paddingHorizontal:10,paddingVertical:9},
 metrics:{flexDirection:'row',borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,paddingVertical:10,backgroundColor:palette.canvas},
 stat:{flex:1,paddingHorizontal:10,gap:4},first:{borderRightWidth:1,borderColor:palette.borderSoft},
 statValue:{fontSize:21,lineHeight:25,color:palette.ink,fontWeight:'800',fontVariant:['tabular-nums']},statLine:{flexDirection:'row',alignItems:'flex-start',gap:5},statLabel:{flex:1,color:palette.muted,fontSize:12,lineHeight:16},
 fleetHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},vehicleRow:{flexDirection:'row',minHeight:55,alignItems:'center',gap:8,padding:8,borderRadius:9,borderWidth:1,borderColor:palette.borderSoft},
 vehicleText:{flex:1,minWidth:0,gap:2},rowName:{fontSize:14,lineHeight:18,fontWeight:'700',color:palette.ink},
 back:{flexDirection:'row',alignItems:'center',gap:5,minHeight:44,alignSelf:'flex-start'},backText:{fontSize:13,fontWeight:'700',color:palette.bluePressed},
 actions:{gap:6,paddingVertical:8,paddingHorizontal:12,borderTopWidth:1,borderColor:palette.borderSoft},
 actionRow:{flexDirection:'row',alignItems:'stretch',gap:8},
 action:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,paddingVertical:7,paddingHorizontal:7,minHeight:44,borderWidth:1,borderColor:palette.borderSoft,borderRadius:9,backgroundColor:palette.surface},
 actionLabel:{fontWeight:'700',fontSize:13,lineHeight:17,color:palette.ink,textAlign:'center',flexShrink:1,minWidth:0,flexWrap:'wrap'},primary:{backgroundColor:palette.blue,borderColor:palette.blue},primaryLabel:{color:palette.surface,flex:1}
});
