import {transporterKindLabel} from '../../../../src/lib/transporter-kind.js';
import {networkVehicleIntent} from '../../../../src/lib/network-return-intent.js';
import {addTransporterToNetworkHref,withNetworkReturn} from '../navigation/network-return';
import {AppLink} from '../components/app-link';
import {ActionLink} from '../components/action-link';
import {profileVehicleNumber} from '../../../../src/lib/vehicle-number.js';
import {useEffect,useState} from 'react';
import {coverPlayerTimeoutMs,coverPosterPath} from '../../../../src/lib/provider-cover-video.js';
import {apiOrigin} from '../api/http';
import {ProfileVehicle} from '../components/profile-vehicle';
import {ProviderFleetMap} from './capacity';
import {ContentSafety} from '../components/content-safety';
import { router,useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ImageBackground, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {WorkspaceTaskHeader} from '../components/workspace-task';
import { usePublicQuery } from '../hooks/public-query';
import type { PublicProvider } from '../api/public-content';
import { Page, Copy, Button, ErrorText, palette, LoadingSkeleton } from '../components/ui';
import { PublicBadges,ExternalButton } from '../components/public-details';
import {PublicCard,PublicCardHeading,PublicCardImage} from '../components/public-card';
import {useAccount} from '../session/provider';
import {useLanguage} from '../localization/provider';
import {CoverVideoPlayer} from '../components/cover-video-player';

function CoverVideo({videoId,poster,wide}:{videoId:string;poster:string;wide:boolean}){
 const {t}=useLanguage();
 const [stage,setStage]=useState<'poster'|'loading'|'ready'|'failed'>('poster');
 const active=stage==='loading'||stage==='ready';
 const start=()=>setStage('loading');
 useEffect(()=>{
  if(stage!=='loading')return;
  const timeout=setTimeout(()=>setStage('failed'),coverPlayerTimeoutMs);
  return ()=>clearTimeout(timeout);
 },[stage]);
 return <View style={[styles.cover,wide&&styles.heroColumn]}>
  {active&&<View style={StyleSheet.absoluteFill}>
   <CoverVideoPlayer videoId={videoId} title={t('Cover video')} loading={stage==='loading'} onResult={setStage}/>
  </View>}
  {stage!=='ready'&&<ImageBackground source={{uri:poster.startsWith('/')?apiOrigin+poster:poster}}
    resizeMode="cover" style={styles.poster}>
   {stage==='poster'&&<Pressable accessibilityRole="button" accessibilityLabel={t('Play cover video')} onPress={start} style={styles.play}>
    <Text style={styles.playIcon}>▶</Text>
   </Pressable>}
   {stage==='loading'&&<View style={[styles.feedback,styles.loading]} accessibilityLiveRegion="polite">
    <ActivityIndicator color="#fff"/><Text style={styles.feedbackText}>{t('Loading video…')}</Text>
   </View>}
   {stage==='failed'&&<View style={styles.feedback}>
    <Text style={styles.feedbackText} accessibilityLiveRegion="polite">{t('Video couldn’t load.')}</Text>
    <View style={styles.coverActions}>
     <Button message="Try again" secondary onPress={start}/>
     <ExternalButton label={t('Watch on YouTube')} url={`https://www.youtube.com/watch?v=${videoId}`} failureMessage={t('Video couldn’t load.')}/>
    </View>
   </View>}
  </ImageBackground>}
 </View>;
}

export default function TransporterScreen(){
 const {handle,truck,vehicle,origin,example}=useLocalSearchParams<{handle:string;truck?:string;vehicle?:string;origin?:string;example?:string}>();
 const report=typeof truck==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(truck)?truck:'';
 return <Profile origin={origin==='directory'||origin==='capacity'||origin==='tracking'?origin:null} truck={vehicle?'':report} vehicle={vehicle?profileVehicleNumber(vehicle):''} vehicleRequested={example!=='1'&&Boolean((vehicle||report)&&!(vehicle&&truck))} key={String(handle)} handle={typeof handle==='string'?handle:''}/>;
}
function Profile({handle,truck,vehicle,vehicleRequested,origin}:{handle:string;truck:string;vehicle:string;vehicleRequested:boolean;origin:'directory'|'capacity'|'tracking'|null}){
 const {t}=useLanguage();
 const {height}=useWindowDimensions();
 const [task,setTask]=useState<''|'ABOUT'|'DOCUMENTS'|'VIDEO'|'CONTACTS'>('');
 const account=useAccount();
 const query=usePublicQuery<PublicProvider>(`/api/mobile/public/providers/${encodeURIComponent(handle)}?view=map`),provider=query.data;
 const poster=provider?.youtubeId?coverPosterPath(provider.youtubeId):null;
 const hasContacts=Boolean(provider&&!provider.exampleAccount&&Object.values(provider.contacts).some(Boolean));
 const labels={ABOUT:'About this transporter',DOCUMENTS:'Account documents',VIDEO:'Cover video',CONTACTS:'Public contact details'};
 const session=account.session;
 const trackingReturn=session?.user.role==='CUSTOMER'?'/business-tracking':session?'/shipments':'/visitor-tracking';
 const intent=vehicleRequested?networkVehicleIntent(handle,vehicle,truck):'';
 const networkHref=provider&&!account.busy?addTransporterToNetworkHref(session,provider.handle,provider.exampleAccount):'';
 const guidance=intent&&!account.busy?<View style={styles.main}><Copy message={session?'This vehicle is no longer available in your workspace.':'Sign in to see vehicles your transport partners share with you.'}/>{session?<>
  {networkHref&&!provider?.exampleAccount?<ActionLink href={networkHref} icon="network" message="Add to Network" push/>:null}
  <AppLink replace href={withNetworkReturn('/workspaces',intent)} message="Switch workspace"/>
 </>:<AppLink replace href={withNetworkReturn('/account?from=capacity',intent)} message="Sign in"/>}</View>:null;
 const privateVehicle=!account.busy&&Boolean(intent)&&vehicleRequested&&!!(vehicle||truck)&&session?.state==='ACTIVE'&&session.user.role==='CUSTOMER'&&session.user.selectedBusinessWorkspace?.permissions.capacity===true;
 const publicProfile=<><ErrorText message={query.error}/>{query.loading&&!provider&&<LoadingSkeleton accessibilityLabel="Loading transporter"/>}{!!query.error&&<Button message="Try again" onPress={()=>{void query.reload();}}/>}
 {provider&&<ContentSafety handle={provider.handle}>
 <PublicCard>
  <View style={styles.main}>
   <View style={styles.identity}>
    <PublicCardImage path={provider.image} label={provider.accountName||provider.name} portrait identity={provider.isCompany?'company':'person'}/>
    <View style={styles.identityText}><Text style={styles.kind}>{t(transporterKindLabel(provider.operatingModel??(provider.isCompany?'FLEET_TRANSPORTER':null)))}</Text><Text accessibilityRole="header" style={styles.title}>{provider.accountName||provider.name}</Text><View style={styles.identityMeta}><Text style={styles.caption}>@{provider.handle}</Text>{provider.exampleAccount&&<Text style={[styles.caption,styles.exampleLabel]}>{t('Example profile')}</Text>}</View>{!!provider.city&&<Text style={styles.caption}>{provider.city}</Text>}</View>
   </View>
   <View style={styles.glance}><Text style={styles.caption}>{t('Reviewed provider documents')}{'\u00a0·\u00a0'}{provider.badges.filter(badge=>badge.reviewed).length}</Text><Text style={styles.rating}>{provider.reviewCount>0?`★ ${provider.averageRating} / 5 · ${provider.reviewCount}`:t(provider.exampleAccount?'No shipment ratings yet.':'No verified shipment reviews yet.')}</Text></View>
   {provider.directoryHistory&&<View style={styles.glance}><Text style={styles.caption}>{t('Connected logistics providers')}{'\u00a0·\u00a0'}{provider.directoryHistory.brokers}</Text><Text style={styles.caption}>{t('Deliveries completed on Loadgistic')}{'\u00a0·\u00a0'}{provider.directoryHistory.deliveries}</Text></View>}
   {!intent&&networkHref?<ActionLink href={networkHref} icon="network" message="Add to Network" push/>:null}
   {hasContacts&&<View style={styles.contacts}>{!!provider.contacts.phone&&<View style={styles.contact}><ExternalButton label={t('Call transporter')} url={`tel:${provider.contacts.phone}`}/></View>}<View style={styles.contact}><Button secondary message="Public contact details" onPress={()=>setTask('CONTACTS')}/></View></View>}
  </View>
 </PublicCard>
 <View testID="profile-fleet-map" style={[styles.map,{height:Math.max(360,Math.min(690,height*.62))}]}><ProviderFleetMap handle={provider.handle}/></View>
 <View style={styles.tasks}><Button compact secondary message="About this transporter" onPress={()=>setTask('ABOUT')}/><Button compact secondary message="Account documents" onPress={()=>setTask('DOCUMENTS')}/>{!!poster&&<Button compact secondary message="Cover video" onPress={()=>setTask('VIDEO')}/>}</View>
 {task&&<Modal visible animationType="slide" onRequestClose={()=>setTask('')}><SafeAreaView accessibilityViewIsModal style={{flex:1,backgroundColor:palette.canvas}}>
  <View style={styles.taskHeading}><WorkspaceTaskHeader title={t(labels[task])} subtitle={`${provider.accountName||provider.name} · @${provider.handle}`} backMessage="Transporter profile" onBack={()=>setTask('')}/></View>
  <ScrollView contentContainerStyle={styles.taskContent} keyboardShouldPersistTaps="handled">
   {task==='ABOUT'&&<>{!!provider.headline&&<Text style={styles.introduction}>{provider.headline}</Text>}{!!provider.about&&<Copy>{provider.about}</Copy>}{!!provider.managerName&&<Copy>{t('Account manager')} · {provider.managerName}</Copy>}<PublicCardHeading message={provider.exampleAccount?'Shipment ratings':'Verified shipment reviews'}/>{provider.reviewCount>0?<><Text style={styles.rating}>★ {provider.averageRating} / 5</Text><Copy>{t(provider.exampleAccount?(provider.reviewCount===1?'Based on 1 shipment rating.':'Based on the latest {count} shipment ratings.'):(provider.reviewCount===1?'Based on 1 verified shipment rating.':'Based on the latest {count} verified shipment ratings.'),{count:provider.reviewCount})}</Copy></>:<Copy message={provider.exampleAccount?'No shipment ratings yet.':'No verified shipment reviews yet.'}/>}</>}
   {task==='DOCUMENTS'&&(provider.badges.length?<PublicBadges items={provider.badges} rows/>:<Copy message="No reviewed account documents yet."/>)}
   {task==='VIDEO'&&!!poster&&<CoverVideo key={provider.youtubeId} videoId={provider.youtubeId} poster={poster} wide={false}/>}
   {task==='CONTACTS'&&hasContacts&&<>{!!provider.contacts.phone&&<ExternalButton label={t('Call transporter')} url={`tel:${provider.contacts.phone}`}/ >}{!!provider.contacts.whatsapp&&<ExternalButton label={t('WhatsApp')} url={`https://wa.me/${provider.contacts.whatsapp.replace(/\D/g,'')}`}/ >}{!!provider.contacts.email&&<ExternalButton label={t('Email transporter')} url={`mailto:${provider.contacts.email}`}/ >}{!!provider.contacts.website&&<ExternalButton label={t('Website')} url={provider.contacts.website}/ >}</>}
  </ScrollView>
 </SafeAreaView></Modal>}
 </ContentSafety>}</>;
 return <Page><View style={styles.workspace}>{origin&&<Button label={t('Back')+' · '+t({directory:'Discover Transporters',capacity:'Dispatch Vehicles',tracking:'Shipment Tracking'}[origin])} secondary onPress={()=>{if(router.canGoBack())router.back();else router.replace({directory:'/?view=directory',capacity:'/?view=private',tracking:trackingReturn}[origin]);}}/>}{privateVehicle?<ProfileVehicle handle={handle.toLowerCase()} id={truck} vehicle={vehicle} unavailable={guidance}>{publicProfile}</ProfileVehicle>:<>{guidance}{publicProfile}</>}
 </View></Page>;
}
const styles=StyleSheet.create({
 workspace:{width:'100%',maxWidth:900,alignSelf:'center',gap:12},
 hero:{gap:12},heroWide:{flexDirection:'row',alignItems:'center'},
 main:{minWidth:0,gap:6},heroColumn:{flex:1},
 identity:{flexDirection:'row',gap:10,alignItems:'center'},
 identityText:{flex:1,minWidth:0,gap:2},
 identityMeta:{flexDirection:'row',flexWrap:'wrap',alignItems:'baseline',columnGap:10,rowGap:2},
 exampleLabel:{fontWeight:'600'},
 kind:{color:palette.blue,fontSize:12,fontWeight:'700'},
 title:{fontSize:22,lineHeight:26,fontWeight:'700',color:palette.ink},
 introduction:{fontSize:14,lineHeight:19,color:palette.ink},
 caption:{fontSize:12,lineHeight:17,color:palette.muted},
 glance:{flexDirection:'row',flexWrap:'wrap',columnGap:12,rowGap:4},tasks:{flexDirection:'row',flexWrap:'wrap',gap:8},taskHeading:{paddingHorizontal:16,paddingBottom:12,borderBottomWidth:1,borderColor:palette.borderSoft},taskContent:{padding:16,paddingBottom:32,gap:14},
 contacts:{flexDirection:'row',flexWrap:'wrap',gap:7},contact:{flexBasis:'45%',flexGrow:1},
 cover:{minWidth:0,aspectRatio:16/9,minHeight:200,borderRadius:10,overflow:'hidden',backgroundColor:palette.ink},
 poster:{...StyleSheet.absoluteFill,alignItems:'center',justifyContent:'center',padding:10},
 play:{width:56,height:56,alignItems:'center',justifyContent:'center',borderRadius:28,backgroundColor:'#132b46'},
 playIcon:{color:'#fff',fontSize:22},
 feedback:{maxWidth:'100%',padding:10,borderRadius:10,backgroundColor:'#132b46',alignItems:'center',gap:7},
 feedbackText:{color:'#fff',fontSize:14,textAlign:'center'},
 coverActions:{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',gap:6},
 loading:{flexDirection:'row'},
 documents:{gap:4,marginTop:8,paddingTop:10,borderTopWidth:1,borderTopColor:palette.borderSoft},
 about:{gap:4,marginBottom:8},
 rating:{fontSize:14,lineHeight:20,fontWeight:'600',color:palette.ink},
 review:{gap:7,paddingVertical:10,borderTopWidth:1,borderTopColor:palette.borderSoft},
 map:{overflow:'hidden',borderRadius:12,borderWidth:1,borderColor:palette.border},
});
