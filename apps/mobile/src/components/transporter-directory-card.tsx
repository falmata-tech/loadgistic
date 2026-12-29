import {ExampleBadge} from './example-badge';
import {RouteStops} from './route-stops';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Link,router,useFocusEffect} from 'expo-router';
import {addTransporterToNetworkHref,nativePartnersHref} from '../navigation/network-return';
import {directoryContactLinks} from '../../../../src/lib/directory-contact.js';
import {useAccount} from '../session/provider';
import {Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {directoryCorridorLabels,directoryFacts,directoryPreferredCoverage,directoryProviderDocuments,directoryProviderKind,directoryFleet,directoryVehicleHasCoverage,directoryVehicleRows,type DirectoryProvider,type DirectoryTruck} from '../../../../src/lib/transporter-directory';
import {DirectoryMarkerArt} from './directory-marker-art';
import {directoryEntryArt} from '../../../../src/lib/directory-marker-art';
import {useLanguage} from '../localization/provider';
import {AppIcon,type IconName} from './app-icon';
import {palette} from './ui';

const connectionMessage='Connect with this transporter to dispatch their vehicles using current location, routes and available space.';
const privateSignals=[
 {id:'location',label:'Current Location',icon:'location'},
 {id:'current',label:'Current route',icon:'route'},
 {id:'planned',label:'Planned route',icon:'calendar'},
] as const;
type SignalId=typeof privateSignals[number]['id']|'preferred';
export type DirectoryPartnerAction={label:'Shared vehicles'|'Manage partners';href:string};

export function DirectoryPublishedContact({handle}:{handle:string}){
 const {t}=useLanguage();
 const {request,session}=useAccount();
 const [links,setLinks]=useState<ReturnType<typeof directoryContactLinks>|null>(null);
 useFocusEffect(useCallback(()=>{
  if(!session)return;
  let current=true;
  void request('/api/public/transporter-directory/contact?handle='+encodeURIComponent(handle))
   .then(value=>{if(current)setLinks(directoryContactLinks(value as Parameters<typeof directoryContactLinks>[0]));})
   .catch(()=>{if(current)setLinks(null);});
  return ()=>{current=false;setLinks(null);};
 },[handle,request,session]));
 const contact=(href:string,label:string,icon:IconName,number:string|null)=><Link href={href} asChild><Pressable accessibilityRole="link" accessibilityLabel={[t(label),number].filter(Boolean).join(' · ')} style={s.action}><AppIcon name={icon} size={16}/><View style={s.contactText}><Text style={s.actionLabel}>{t(label)}</Text>{!!number&&<Text selectable style={s.meta}>{number}</Text>}</View></Pressable></Link>;
 if(!links?.phoneHref&&!links?.whatsappHref)return null;
 return <View style={s.contacts}>{!!links.phoneHref&&contact(links.phoneHref,'Call transporter','phone',links.phone)}{!!links.whatsappHref&&contact(links.whatsappHref,'WhatsApp','chat',links.whatsapp===links.phone?null:links.whatsapp)}</View>;
}

export function DirectoryCard({provider,truck,handle,canConnect,partnerAction,backTrail,close,returnToSearch,choose,paneWidth,onProfile,initialScroll,onScroll}:{provider:DirectoryProvider;truck?:DirectoryTruck;handle:string;canConnect?:boolean;partnerAction?:DirectoryPartnerAction;backTrail:{destination:string;search:boolean}|null;close:()=>void;returnToSearch:()=>void;choose:(id:string)=>void;paneWidth?:number;onProfile:()=>void;initialScroll:number;onScroll:(p:{scroll:number})=>void}){
 const {t,locale}=useLanguage(),insets=useSafeAreaInsets(),{session,busy}=useAccount();
 const [expanded,setExpanded]=useState(false);
 const [openSignal,setOpenSignal]=useState<SignalId|null>('preferred');
 if(paneWidth&&expanded)setExpanded(false);
 const body=useRef<ScrollView>(null);
 useEffect(()=>{body.current?.scrollTo({y:initialScroll,animated:false});},[initialScroll,truck?.id,expanded]);
 const fleet=directoryFleet(provider);
 const publicProfile=provider.hasPublicProfile!==false;
 const {routes,areas}=directoryPreferredCoverage(provider,truck);
 const workspace=session?.state==='ACTIVE'&&session.user.role==='CUSTOMER'?session.user.selectedBusinessWorkspace:null;
 const pending=!handle&&workspace&&provider.pendingConnection===true;
 const partner=handle?(truck?partnerAction:undefined):pending&&(workspace.permissions.capacity||workspace.permissions.team)
  ?{label:'Manage partners',href:nativePartnersHref('connections','',workspace.id)}:undefined;
 const connectHref=!busy&&!partner&&!pending&&(!handle||truck&&canConnect===true)?addTransporterToNetworkHref(session,provider.handle,provider.example):'';
 const primaryHref=busy?'':partner?.href||connectHref;
 const showPrimary=Boolean(primaryHref),primaryLabel=partner?.label||(truck?'Connect with Transporter':'Add to Network');
 const signalNotice=connectHref?'Connect first. The transporter chooses which vehicles to share.':'The transporter chooses which vehicles to share.';
 const actionDescription=provider.example?'Build your network to see the vehicle updates your partners share.':connectionMessage;
 const number=(n:number)=>n.toLocaleString(locale);
 const icon=(name:IconName,size=16,color:string=palette.muted)=><AppIcon name={name} size={size} color={color}/>;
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
 }} asChild><Pressable accessibilityRole="link" accessibilityLabel={t(label)} style={StyleSheet.flatten([s.action,primary&&s.primary])}>{icon(primary?label==='Shared vehicles'?'map':'network':'external',16,primary?palette.surface:palette.ink)}<Text style={[s.actionLabel,primary&&s.primaryLabel]}>{t(primary?label:'View profile')}</Text></Pressable></Link>;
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
    {publicProfile&&<View style={s.metrics}>{stat(provider.history.brokers,'Connected logistics teams','users',true)}{stat(provider.history.deliveries,'Deliveries completed on Loadgistic','tracking')}</View>}
   </View>;
 const fleetList=!truck&&publicProfile&&Boolean(fleet||provider.trucks.length)&&<View style={s.section} testID="directory-fleet-list"><View style={s.fleetHeader}><Text accessibilityRole="header" style={s.sectionTitle}>{t(fleet?'Fleet vehicles':'Vehicle')}</Text>{fleet&&<Text style={s.meta}>{number(provider.trucks.length)}</Text>}</View>
  {directoryVehicleRows(provider.trucks).map(v=><Pressable accessibilityRole="button" key={v.id} onPress={()=>{if(!paneWidth)setExpanded(false);choose(v.id);}} style={s.vehicleRow}>
   <DirectoryMarkerArt group={[directoryEntryArt(provider,v)]} compact/><View style={s.vehicleText}><Text style={s.rowName}>{v.name}</Text><Text style={s.meta}>{[v.number,v.configuration&&t(v.configuration)].filter(Boolean).join(' · ')}</Text>
    {!directoryFacts(v).length&&<Text style={s.meta}>{t('Unverified vehicle')}</Text>}
    {!directoryVehicleHasCoverage(v)&&<Text style={s.meta}>{t('No preferred route or area published.')}</Text>}</View>
   {directoryFacts(v).length>0&&<View accessible accessibilityLabel={t('Reviewed documents')}>{icon('shield',16,palette.bluePressed)}</View>}{icon('next',16)}
  </Pressable>)}
  {!provider.trucks.length&&<Text style={s.meta}>{t('No public vehicles yet.')}</Text>}
 </View>;
 const preview=!paneWidth&&!expanded;
 const privateOpen=Boolean(truck&&!preview&&openSignal&&openSignal!=='preferred');
 const actions=(!handle&&publicProfile||showPrimary)&&<View style={s.actionRow}>
  {!handle&&publicProfile&&link('/transporter?handle='+encodeURIComponent(provider.handle)+'&origin=directory','View transporter profile',false)}
  {showPrimary&&link(primaryHref,primaryLabel,true)}
 </View>;
 const routeLabel=routes.length>1?'Preferred routes':'Preferred route';
 const preferredLabel=routes.length&&areas.length||!routes.length&&!areas.length?'Preferred coverage':areas.length?'Preferred area':routeLabel;
 const coverage=<>
  {routes.length>0&&<View style={s.section}>
   {(!truck||areas.length>0)&&<View style={s.routeHeading}>{icon('route',16,palette.bluePressed)}<Text accessibilityRole="header" style={s.sectionTitle}>{t(routeLabel)}</Text></View>}
   {routes.map((route,i)=><View style={truck&&routes.length===1?undefined:s.corridor} key={i}><RouteStops kind="regular" routeIndex={i} stops={directoryCorridorLabels(route)} compact/></View>)}
  </View>}
  {areas.length>0&&<View style={s.section}>
   {(!truck||routes.length>0)&&<View style={s.routeHeading}>{icon('pin',16,palette.bluePressed)}<Text accessibilityRole="header" style={s.sectionTitle}>{t('Preferred area')}</Text></View>}
   {areas.map((area,i)=><Text style={[s.corridor,s.meta]} key={i}>{[...new Set(directoryCorridorLabels(area))].join(' · ')}</Text>)}
  </View>}
  {truck&&!routes.length&&!areas.length&&<Text style={s.meta}>{t('No preferred route or area published.')}</Text>}
 </>;
 // Discovery never asks the private feed whether this vehicle has any signal.
 // The same controls are shown even if a transporter has reported nothing.
 function signalRow(id:SignalId,label:string,symbol:IconName){
  const open=id===openSignal,locked=id!=='preferred';
  return <View key={id} style={id!=='location'&&s.divider}>
   <Pressable accessibilityRole="button" accessibilityLabel={t(label)} accessibilityHint={locked?t('Private signal'):undefined}
    aria-expanded={open} onPress={()=>setOpenSignal(open?null:id)} testID={'directory-signal-'+id}
    style={({pressed})=>[s.signalRow,(open||pressed)&&s.selectedRow]}>
    {icon(symbol,17,open?palette.bluePressed:palette.muted)}
    <Text style={[s.signalLabel,open&&s.selectedLabel]}>{t(label)}</Text>
    {locked&&icon('exclusive',15)}
    {icon(open?'chevronUp':'chevronDown',16)}
   </Pressable>
   {open&&<View style={s.signalBody}>{locked?<><Text testID="directory-connect-notice" style={s.noticeLabel}>{t(signalNotice)}</Text>{actions}</>:coverage}</View>}
  </View>;
 }
 const card=<View accessibilityViewIsModal={expanded} style={[s.panel,expanded?s.expanded:paneWidth?[s.wide,{width:paneWidth}]:s.phone]} testID="directory-provider-card">
  {backTrail&&<View style={[s.backTrail,truck&&backTrail.search&&s.vehicleTrail]}>
   {backTrail.search&&<><Pressable accessibilityRole="button" style={s.back} onPress={()=>returnTo(returnToSearch)}><Text style={s.backText}>{t('Find transporters')}</Text></Pressable>{icon('next',14,palette.bluePressed)}</>}
   <Pressable accessibilityRole="button" style={[s.back,truck&&backTrail.search&&s.providerBack]} onPress={()=>returnTo(truck?()=>choose(''):close)}>{!backTrail.search&&icon('back',17,palette.bluePressed)}<Text numberOfLines={preview?1:undefined} style={s.backText}>{truck?provider.name:t(backTrail.destination)}</Text></Pressable>
  </View>}
  <View style={[s.head,truck&&s.vehicleHeader]}><View style={s.providerArt}><DirectoryMarkerArt group={[directoryEntryArt(provider,truck)]} compact/></View>
   <View style={s.identity}>
    {(!truck||!backTrail)&&<Text style={s.kind}>{truck?provider.name:t(directoryProviderKind(provider))}</Text>}
    <Text accessibilityRole="header" numberOfLines={preview?2:undefined} style={s.name}>{truck?.name||provider.name}</Text>
    {(truck||provider.name!=='@'+provider.handle)&&<Text numberOfLines={preview?2:undefined} style={s.meta}>{truck?[truck.number,truck.configuration&&t(truck.configuration)].filter(Boolean).join(' · '):'@'+provider.handle}</Text>}
    {truck&&!directoryFacts(truck).length&&<Text style={s.meta}>{t('Unverified vehicle')}</Text>}
    {partner?.label==='Manage partners'&&<Text style={s.kind}>{t('Connection pending')}</Text>}
    {provider.example&&<ExampleBadge kind={truck?'vehicle':'profile'}/>}
   </View>
   {(!paneWidth||expanded)&&<Pressable accessibilityRole="button" accessibilityLabel={t(expanded?'Collapse details':'Expand details')} accessibilityState={{expanded}} onPress={()=>setExpanded(!expanded)} style={[s.dismiss,!paneWidth&&!expanded&&s.compactDetailsAction]}>{icon(expanded?'chevronDown':'chevronUp',20)}{!paneWidth&&!expanded&&<Text style={s.compactDetailsLabel}>{t('Details')}</Text>}</Pressable>}
  </View>
  <ScrollView ref={body} scrollEventThrottle={100} onScroll={e=>onScroll({scroll:e.nativeEvent.contentOffset.y})} style={[s.body,!paneWidth&&!expanded&&s.collapsedBody]} contentContainerStyle={s.bodyContent} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
   {truck&&!preview&&<View style={s.signals} testID="directory-signals">
    {privateSignals.map(({id,label,icon})=>signalRow(id,label,icon))}
    {signalRow('preferred',preferredLabel,areas.length&&!routes.length?'pin':'repeat')}
   </View>}
   {providerFacts}
   {handle?fleetList:null}
   {truck&&directoryFacts(truck).length>0&&<View style={s.proofList}>{directoryFacts(truck).map(f=><View key={f} style={s.proof}>{icon('shield',14,palette.bluePressed)}<Text style={s.proofText}>{t(f)}</Text></View>)}</View>}
   {!truck&&coverage}
   {!handle&&fleetList}
   {session&&publicProfile&&!provider.example&&!handle&&<DirectoryPublishedContact key={provider.handle} handle={provider.handle}/>}
  </ScrollView>
  {!privateOpen&&actions&&<View style={s.actions}>
   {!truck&&connectHref&&(expanded||paneWidth)?<Text style={s.meta}>{t(actionDescription)}</Text>:null}
   {actions}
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
 signals:{borderWidth:1,borderColor:palette.borderSoft,borderRadius:11,overflow:'hidden'},
 divider:{borderTopWidth:1,borderColor:palette.borderSoft},
 signalRow:{flexDirection:'row',alignItems:'center',gap:8,minHeight:46,paddingHorizontal:11,paddingVertical:7},
 signalLabel:{flex:1,minWidth:0,fontSize:14,lineHeight:19,fontWeight:'700',color:palette.ink},
 selectedRow:{backgroundColor:palette.blueSoft},selectedLabel:{color:palette.bluePressed},
 signalBody:{padding:9,gap:9},noticeLabel:{color:palette.muted,fontSize:13,lineHeight:18},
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
