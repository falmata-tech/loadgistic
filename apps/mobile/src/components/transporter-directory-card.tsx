import {RouteStops} from './route-stops';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Link,router,useFocusEffect} from 'expo-router';
import {profileVehicleNumber} from '../../../../src/lib/vehicle-number.js';
import {addTransporterToNetworkHref,dispatchDirectoryVehicleHref} from '../navigation/network-return';
import {directoryContactLinks} from '../../../../src/lib/directory-contact.js';
import {apiOrigin} from '../api/http';
import {loadBusinessCapacity} from '../api/business-workspaces';
import {useAccount} from '../session/provider';
import {Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {directoryCorridorLabels,directoryFacts,directoryPreferredCoverage,directoryProviderDocuments,directoryProviderKind,directoryFleet,directoryVehicleHasCoverage,directoryVehicleRows,type DirectoryProvider,type DirectoryTruck} from '../../../../src/lib/transporter-directory';
import {DirectoryMarkerArt} from './directory-marker-art';
import {directoryEntryArt} from '../../../../src/lib/directory-marker-art';
import {useLanguage} from '../localization/provider';
import {AppIcon,type IconName} from './app-icon';
import {palette} from './ui';

const connectionMessage='Connect with this transporter to dispatch their vehicles using current location, routes and available space.';

export function DirectoryPublishedContact({handle,vehicleAction=false}:{handle:string;vehicleAction?:boolean}){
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
 const contact=(href:string,label:string,icon:IconName,number:string|null)=><Link href={href} asChild><Pressable accessibilityRole="link" accessibilityLabel={[t(label),number].filter(Boolean).join(' · ')} style={s.action}><AppIcon name={icon} size={16}/><View style={s.contactText}><Text style={s.actionLabel}>{t(label)}</Text>{!!number&&<Text selectable style={s.meta}>{number}</Text>}</View></Pressable></Link>;
 if(vehicleAction)return links?.phoneHref?contact(links.phoneHref,'Call transporter','phone',null):<Pressable disabled accessibilityRole="button" accessibilityState={{disabled:true}} accessibilityLabel={t('Call transporter')} accessibilityHint={t('Phone not published')} style={[s.action,{opacity:.55}]}><AppIcon name="phone" size={16} color={palette.muted}/><Text style={s.actionLabel}>{t('Call transporter')}</Text></Pressable>;
 if(!links?.phoneHref&&!links?.whatsappHref)return null;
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

export function DirectoryCard({provider,truck,handle,backTrail,close,returnToSearch,choose,paneWidth,onProfile,initialScroll,onScroll}:{provider:DirectoryProvider;truck?:DirectoryTruck;handle:string;backTrail:{destination:string;search:boolean}|null;close:()=>void;returnToSearch:()=>void;choose:(id:string)=>void;paneWidth?:number;onProfile:()=>void;initialScroll:number;onScroll:(p:{scroll:number})=>void}){
 const {t,locale}=useLanguage(),insets=useSafeAreaInsets(),{session,busy}=useAccount();
 const [expanded,setExpanded]=useState(false);
 if(paneWidth&&expanded)setExpanded(false);
 const body=useRef<ScrollView>(null);
 useEffect(()=>{body.current?.scrollTo({y:initialScroll,animated:false});},[initialScroll,truck?.id,expanded]);
 const fleet=directoryFleet(provider);
 const publicProfile=provider.hasPublicProfile!==false;
 const {routes,areas}=directoryPreferredCoverage(provider,truck);
 const signedInTracking=session?.state==='ACTIVE'&&session.user.role==='CUSTOMER'&&session.user.selectedBusinessWorkspace?.permissions.tracking===true;
 const vehicleActionAllowed=!session||provider.example||signedInTracking;
 const primaryHref=!busy&&truck&&vehicleActionAllowed?dispatchDirectoryVehicleHref(session,provider.handle,truck.number,provider.example)
  :!busy&&!truck&&!handle?addTransporterToNetworkHref(session,provider.handle,provider.example):'';
 const vehicleActionLabel=!session?'Dispatch Vehicle':provider.example?'Dispatch Vehicles':'Start Tracking';
 const showPrimary=Boolean(primaryHref),primaryLabel=truck?vehicleActionLabel:'Add to Network';
 const primaryIcon:IconName=truck?(vehicleActionLabel==='Start Tracking'?'tracking':'truck'):'network';
 const contactBesideTracking=Boolean(truck&&signedInTracking&&showPrimary&&publicProfile&&!provider.example);
 const signalNotice='Capacity, routes and reported locations are shared privately with selected partners.';
 const actionDescription=provider.example?'Build your network to see the vehicle updates your partners share.':connectionMessage;
 const number=(n:number)=>n.toLocaleString(locale);
 const icon=(name:IconName,size=16,color:string=palette.muted)=><AppIcon name={name} size={size} color={color}/>;
 const vehicleNotice=truck?<View style={s.notice} testID="directory-connect-notice">{icon('info',16,palette.bluePressed)}<Text style={s.noticeLabel}>{t(!provider.example&&showPrimary?actionDescription:signalNotice)}</Text></View>:null;
 function openDestination(remember:boolean){
  if(remember)onProfile();
  if(expanded)setExpanded(false);
 }
 const link=(href:string,label:string,primary:boolean)=><Link href={href} onPress={event=>{
  if('metaKey' in event&&(event.metaKey||event.altKey||event.ctrlKey||event.shiftKey))return;
  openDestination(true);
  // Keep the discovery screen in Expo's stack even when a touch click on the
  // accessible web anchor would otherwise fall through to a document load.
  event.preventDefault();
  router.push(href);
 }} asChild><Pressable accessibilityRole="link" accessibilityLabel={t(label)} style={StyleSheet.flatten([s.action,primary&&s.primary])}>{icon(primary?primaryIcon:'external',16,primary?palette.surface:palette.ink)}<Text style={[s.actionLabel,primary&&s.primaryLabel]}>{t(primary?label:'View profile')}</Text></Pressable></Link>;
 function stat(value:number,label:string,symbol:IconName,first=false){
  return <View accessible accessibilityLabel={t(label)+' · '+number(value)} style={[s.stat,first&&s.first]}><Text style={s.statValue}>{number(value)}</Text><View style={s.statLine}>{icon(symbol,14)}<Text style={s.statLabel}>{t(label)}</Text></View></View>;
 }
 function returnTo(action:()=>void){
  setExpanded(false);
  action();
 }
 const documents=directoryProviderDocuments(provider);
 const providerFacts=!handle&&!truck&&(Boolean(provider.city)||documents.length>0||publicProfile)&&<View style={s.providerFacts} testID="directory-provider-facts">
    {!!provider.city&&<View style={s.city}>{icon('pin',15)}<Text style={s.cityText}>{t('Based in {city}',{city:provider.city})}</Text></View>}
    {documents.length>0&&<View style={s.section}><Text accessibilityRole="header" style={s.sectionTitle}>{t('Reviewed transporter documents')}</Text><View style={s.proofList}>{documents.map(label=><View key={label} style={s.proof}>{icon('shield',14,palette.bluePressed)}<Text style={s.proofText}>{t(label)}</Text></View>)}</View></View>}
    {publicProfile&&<View style={s.metrics}>{stat(provider.history.brokers,'Connected logistics providers','users',true)}{stat(provider.history.deliveries,'Deliveries completed on Loadgistic','tracking')}</View>}
   </View>;
 const fleetList=!truck&&publicProfile&&Boolean(fleet||provider.trucks.length)&&<View style={s.section} testID="directory-fleet-list"><View style={s.fleetHeader}><Text accessibilityRole="header" style={s.sectionTitle}>{t(fleet?'Fleet vehicles':'Vehicle')}</Text>{fleet&&<Text style={s.meta}>{number(provider.trucks.length)}</Text>}</View>
  {directoryVehicleRows(provider.trucks).map(v=><Pressable accessibilityRole="button" key={v.id} onPress={()=>{if(!paneWidth)setExpanded(false);choose(v.id);}} style={s.vehicleRow}>
   <DirectoryMarkerArt group={[directoryEntryArt(provider,v)]} compact/><View style={s.vehicleText}><Text style={s.rowName}>{v.name}</Text><Text style={s.meta}>{[v.number,v.configuration&&t(v.configuration)].filter(Boolean).join(' · ')}</Text>{!directoryVehicleHasCoverage(v)&&<Text style={s.meta}>{t('No preferred route or area published.')}</Text>}</View>
   {directoryFacts(v).length>0&&<View accessible accessibilityLabel={t('Reviewed documents')}>{icon('shield',16,palette.bluePressed)}</View>}{icon('next',16)}
  </Pressable>)}
  {!provider.trucks.length&&<Text style={s.meta}>{t('No public vehicles yet.')}</Text>}
 </View>;
 const card=<View accessibilityViewIsModal={expanded} style={[s.panel,expanded?s.expanded:paneWidth?[s.wide,{width:paneWidth}]:s.phone]} testID="directory-provider-card">
  {backTrail&&<View style={[s.backTrail,truck&&backTrail.search&&s.vehicleTrail]}>
   {backTrail.search&&<><Pressable accessibilityRole="button" style={s.back} onPress={()=>returnTo(returnToSearch)}><Text style={s.backText}>{t('Find transporters')}</Text></Pressable>{icon('next',14,palette.bluePressed)}</>}
   <Pressable accessibilityRole="button" style={[s.back,truck&&backTrail.search&&s.providerBack]} onPress={()=>returnTo(truck?()=>choose(''):close)}>{!backTrail.search&&icon('back',17,palette.bluePressed)}<Text style={s.backText}>{truck?provider.name:t(backTrail.destination)}</Text></Pressable>
  </View>}
  <View style={[s.head,truck&&s.vehicleHeader]}><View style={s.providerArt}><DirectoryMarkerArt group={[directoryEntryArt(provider,truck)]} compact/></View>
   <View style={s.identity}>{(!truck||!backTrail)&&<Text style={s.kind}>{truck?provider.name:t(directoryProviderKind(provider))}</Text>}<Text accessibilityRole="header" style={s.name}>{truck?.name||provider.name}</Text>{(truck||provider.name!=='@'+provider.handle)&&<Text style={s.meta}>{truck?[truck.number,truck.configuration&&t(truck.configuration)].filter(Boolean).join(' · '):'@'+provider.handle}</Text>}</View>
   {(!paneWidth||expanded)&&<Pressable accessibilityRole="button" accessibilityLabel={t(expanded?'Collapse details':'Expand details')} accessibilityState={{expanded}} onPress={()=>setExpanded(!expanded)} style={[s.dismiss,!paneWidth&&!expanded&&s.compactDetailsAction]}>{icon(expanded?'chevronDown':'chevronUp',20)}{!paneWidth&&!expanded&&<Text style={s.compactDetailsLabel}>{t('Details')}</Text>}</Pressable>}
  </View>
  <ScrollView ref={body} scrollEventThrottle={100} onScroll={e=>onScroll({scroll:e.nativeEvent.contentOffset.y})} style={[s.body,!paneWidth&&!expanded&&s.collapsedBody]} contentContainerStyle={s.bodyContent} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
   {truck&&<View style={s.section}>
    <View style={s.previewActions}>{([['location','Current Location'],['route','Current route'],['calendar','Planned route']] as const).map(([name,label])=><View key={label} style={s.previewAction}>{icon(name,15,palette.bluePressed)}<Text style={s.previewLabel}>{t(label)}</Text></View>)}</View>
    {!showPrimary&&vehicleNotice}
    {!handle&&contactBesideTracking&&link('/transporter?handle='+encodeURIComponent(provider.handle)+'&origin=directory','View transporter profile',false)}
   </View>}
   {providerFacts}
   {handle?fleetList:null}
   {truck&&directoryFacts(truck).length>0&&<View style={s.proofList}>{directoryFacts(truck).map(f=><View key={f} style={s.proof}>{icon('shield',14,palette.bluePressed)}<Text style={s.proofText}>{t(f)}</Text></View>)}</View>}
   {routes.length>0&&<View style={s.section}>
    <View style={s.routeHeading}>{icon('route',16,palette.bluePressed)}<Text accessibilityRole="header" style={s.sectionTitle}>{t(routes.length>1?'Preferred routes':'Preferred route')}</Text></View>
    {routes.map((route,i)=><View style={s.corridor} key={i}><RouteStops kind="regular" stops={directoryCorridorLabels(route)} compact/></View>)}
   </View>}
   {areas.length>0&&<View style={s.section}>
    <View style={s.routeHeading}>{icon('pin',16,palette.bluePressed)}<Text accessibilityRole="header" style={s.sectionTitle}>{t('Preferred area')}</Text></View>
    {areas.map((area,i)=><Text style={[s.corridor,s.meta]} key={i}>{[...new Set(directoryCorridorLabels(area))].join(' · ')}</Text>)}
   </View>}
   {truck&&!routes.length&&!areas.length&&<Text style={s.meta}>{t('No preferred route or area published.')}</Text>}
   {truck&&Boolean(handle)&&!showPrimary&&<DirectoryVehicleLink provider={provider} number={truck.number} onOpen={()=>openDestination(true)}/>}
   {!handle&&fleetList}
   {publicProfile&&!provider.example&&!contactBesideTracking&&<DirectoryPublishedContact key={provider.handle} handle={provider.handle}/>}
  </ScrollView>
  {(!handle&&publicProfile||showPrimary)&&<View style={s.actions}>
   {showPrimary&&vehicleNotice}
   {!truck&&showPrimary?<Text style={s.meta}>{t(actionDescription)}</Text>:null}
   {(!handle&&publicProfile||showPrimary)&&<View style={s.actionRow}>{!handle&&publicProfile&&!contactBesideTracking&&link('/transporter?handle='+encodeURIComponent(provider.handle)+'&origin=directory','View transporter profile',false)}
    {contactBesideTracking&&<DirectoryPublishedContact key={provider.handle} handle={provider.handle} vehicleAction/>}
    {showPrimary&&link(primaryHref,primaryLabel,true)}</View>}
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
 backTrail:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:4,paddingHorizontal:8,borderBottomWidth:1,borderColor:palette.borderSoft,backgroundColor:palette.canvas},vehicleTrail:{flexWrap:'nowrap'},
 vehicleHeader:{paddingVertical:7},
 providerArt:{width:45,height:45,borderRadius:10,backgroundColor:palette.canvas,alignItems:'center',justifyContent:'center',marginRight:4},
 identity:{flex:1,minWidth:0,gap:2},kind:{color:palette.bluePressed,fontSize:11,lineHeight:15,fontWeight:'700'},name:{color:palette.ink,fontSize:19,fontWeight:'800',lineHeight:24},
 collapsedBody:{display:'none'},compactDetailsAction:{width:'auto',minWidth:72,paddingHorizontal:8,flexDirection:'row',gap:4},compactDetailsLabel:{fontSize:12,lineHeight:16,fontWeight:'700',color:palette.blue},
 dismiss:{width:44,height:44,borderRadius:9,backgroundColor:palette.canvas,alignItems:'center',justifyContent:'center'},body:{flexGrow:1,flexShrink:1,minHeight:0},bodyContent:{paddingVertical:13,paddingHorizontal:13,gap:12},
 providerFacts:{gap:9},
 city:{flexDirection:'row',alignItems:'center',gap:6},cityText:{color:palette.muted,fontSize:13,flexShrink:1},
 meta:{color:palette.muted,fontSize:12,lineHeight:17,flexShrink:1},
 section:{gap:8},proofList:{flexDirection:'row',flexWrap:'wrap',gap:6},proof:{flexDirection:'row',gap:5,alignItems:'center',maxWidth:'100%',borderRadius:6,backgroundColor:palette.blueSoft,paddingVertical:5,paddingHorizontal:7},proofText:{fontSize:12,lineHeight:16,color:palette.bluePressed,fontWeight:'600',flexShrink:1},
 routeHeading:{flexDirection:'row',alignItems:'center',gap:6},sectionTitle:{fontSize:14,lineHeight:19,fontWeight:'700',color:palette.ink},
 corridor:{borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,paddingHorizontal:10,paddingVertical:9},
 previewActions:{flexDirection:'row',flexWrap:'wrap',gap:5},previewAction:{flexDirection:'row',alignItems:'center',gap:4,padding:6},previewLabel:{fontSize:12,lineHeight:15,fontWeight:'700',color:palette.ink,flexShrink:1},
 notice:{flexDirection:'row',alignItems:'flex-start',gap:6,padding:8,borderRadius:7,backgroundColor:palette.blueSoft},noticeLabel:{flex:1,color:palette.ink,fontSize:12,lineHeight:16},
 metrics:{flexDirection:'row',borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,paddingVertical:7,backgroundColor:palette.canvas},
 stat:{flex:1,flexDirection:'row',alignItems:'center',paddingHorizontal:8,gap:5},first:{borderRightWidth:1,borderColor:palette.borderSoft},
 statValue:{fontSize:19,lineHeight:23,color:palette.ink,fontWeight:'800',fontVariant:['tabular-nums']},statLine:{flex:1,flexDirection:'row',alignItems:'flex-start',gap:4},statLabel:{flex:1,color:palette.muted,fontSize:12,lineHeight:16},
 fleetHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},vehicleRow:{flexDirection:'row',minHeight:55,alignItems:'center',gap:8,padding:8,borderRadius:9,borderWidth:1,borderColor:palette.borderSoft},
 vehicleText:{flex:1,minWidth:0,gap:2},rowName:{fontSize:14,lineHeight:18,fontWeight:'700',color:palette.ink},
 back:{flexDirection:'row',alignItems:'center',gap:5,minHeight:44,alignSelf:'flex-start',maxWidth:'100%',paddingHorizontal:4},providerBack:{flex:1,minWidth:0},backText:{fontSize:13,fontWeight:'700',color:palette.bluePressed,flexShrink:1},
 actions:{gap:6,paddingVertical:8,paddingHorizontal:12,borderTopWidth:1,borderColor:palette.borderSoft},
 actionRow:{flexDirection:'row',alignItems:'stretch',gap:8},
 action:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,paddingVertical:7,paddingHorizontal:7,minHeight:44,borderWidth:1,borderColor:palette.borderSoft,borderRadius:9,backgroundColor:palette.surface},
 actionLabel:{fontWeight:'700',fontSize:13,lineHeight:17,color:palette.ink,textAlign:'center',flexShrink:1,minWidth:0,flexWrap:'wrap'},primary:{flex:1.55,backgroundColor:palette.blue,borderColor:palette.blue},primaryLabel:{color:palette.surface,flex:1}
});
