import {formatDeviceDate} from '../localization/device-date';
import {useCallback,useEffect,useRef,useState,type ReactNode} from 'react';
import {KeyboardAvoidingView,Modal,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router,useIsFocused,useLocalSearchParams} from 'expo-router';
import {randomUUID} from 'expo-crypto';
import {useTrackingSession} from '../session/tracking-session-provider';
import {useLanguage} from '../localization/provider';
import {Button,Copy,ErrorText,Field,LoadingSpinner,Page,Title,palette} from '../components/ui';
import {WorkspaceTaskHeader} from '../components/workspace-task';
import {statusLabel} from '../api/tracking';
import {TrackingWorkspace} from '../components/tracking-workspace';
import {TrackingMap} from '../components/tracking-map';
import {Map,Camera} from '../components/map-platform';
import {mapStyle} from '../components/map-style';
import {trackingRefreshAllowed,trackingSessionIsActive,trackingSessionRefreshDelay} from '../../../../src/lib/tracking-refresh-policy.js';
export default function VisitorTracking(){const {linkToken}=useLocalSearchParams<{linkToken?:string}>();return <TrackingLinkAccess linkToken={typeof linkToken==='string'?linkToken:undefined}/>;}
export function TrackingLinkAccess(props:{linkToken?:string;sessionId?:string}){return <TrackingLinkAccessView key={`${props.linkToken||''}:${props.sessionId||''}`} {...props}/>;}
function TrackingLinkAccessView({linkToken,sessionId}:{linkToken?:string;sessionId?:string}){
 const {controller,snapshot}=useTrackingSession(),{t}=useLanguage(),lock=useRef(false);
 const focused=useIsFocused(),entered=useRef(false),openId=useRef<string|null>(null);
 const [id,setId]=useState(''),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const matchingLink=!linkToken||controller.matchesLink(linkToken),view=matchingLink&&snapshot.session&&(!sessionId||snapshot.session.id===sessionId)?snapshot.session:null;
 useEffect(()=>{if(linkToken&&!controller.matchesLink(linkToken))void controller.clear('');},[linkToken,controller]);
 useEffect(()=>{
  if(!focused||!snapshot.foreground){entered.current=false;return;}
  if(entered.current||snapshot.sessionId&&!snapshot.session)return;
  entered.current=true;
  const restored=snapshot.session;
  if(restored&&(!linkToken||controller.matchesLink(linkToken))&&(!sessionId||sessionId===restored.id))void controller.recordReopen(restored.id,randomUUID()).catch(()=>undefined);
 },[controller,focused,linkToken,sessionId,snapshot.foreground,snapshot.sessionId,snapshot.session]);
 async function open(){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{openId.current??=randomUUID();await controller.open(linkToken||id,code,openId.current);openId.current=null;setId('');setCode('');}catch{setError(linkToken?'This Tracking link or code is unavailable. Check both and try again.':'This tracking ID or code is unavailable. Check both and try again.');}finally{lock.current=false;setBusy(false);}}
 if(view)return <TrackingGuestView key={view.id}/>;
 if(matchingLink&&snapshot.sessionId&&!snapshot.foreground)return <TrackingEntrySurface><Copy message="Private access is paused while the app is in the background."/></TrackingEntrySurface>;
 if(matchingLink&&snapshot.sessionId&&snapshot.needsRead)return <TrackingEntrySurface><LoadingSpinner/><Copy message="Checking Tracking access"/><Button secondary message="Refresh updates" onPress={()=>void controller.read(snapshot.sessionId!).catch(()=>setError('Could not refresh Tracking. Please try again.'))}/><ErrorText message={error||snapshot.notice}/></TrackingEntrySurface>;
 return <TrackingEntrySurface actions={<><Button message="Open tracking" busy={busy} onPress={()=>void open()}/>{!linkToken?<Button secondary message="Sign in to view your shipments" onPress={()=>router.push('/account')}/>:null}</>}>
  <Title message="Follow your shipment"/>
  <Copy message={linkToken?'Enter the code you received with this link.':'Enter the tracking ID and code you received.'}/>
  {!!snapshot.notice&&<Copy>{t(snapshot.notice)}</Copy>}
  {!linkToken?<Field message="Tracking ID" value={id} onChangeText={value=>{openId.current=null;setId(value);}} autoCapitalize="none" autoComplete="off" autoCorrect={false} maxLength={2048} editable={!busy}/>:null}
  <Field message="Tracking code" value={code} onChangeText={value=>{openId.current=null;setCode(value.toUpperCase());}} autoCapitalize="characters" autoComplete="off" autoCorrect={false} maxLength={9} placeholder="XXXX-XXXX" editable={!busy} returnKeyType="go" submitBehavior="blurAndSubmit" onSubmitEditing={()=>void open()}/><Copy message={linkToken?'The link and code open this shipment only.':'Tracking access is for one shipment.'}/><ErrorText message={error}/>
 </TrackingEntrySurface>;
}
function TrackingEntrySurface({children,actions}:{children:ReactNode;actions?:ReactNode}){
 const viewport=useRef<View>(null),[keyboardOffset,setKeyboardOffset]=useState(0);
 const measureOffset=useCallback(()=>{viewport.current?.measureInWindow((_x,y)=>{if(Number.isFinite(y))setKeyboardOffset(y);});},[]);
 return <View ref={viewport} collapsable={false} onLayout={measureOffset} testID="tracking-entry-viewport" style={styles.entryViewport}>
  <View style={StyleSheet.absoluteFill}><Map style={styles.map} mapStyle={mapStyle} attribution><Camera initialViewState={{center:[39.5,9],zoom:5}}/></Map></View>
  <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={keyboardOffset} pointerEvents="box-none" testID="tracking-entry-keyboard" style={styles.entry}>
   <View style={styles.form}>
    <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.scrollContent}>{children}</ScrollView>
    {actions?<View testID="tracking-entry-actions" style={styles.actions}>{actions}</View>:null}
   </View>
  </KeyboardAvoidingView>
 </View>;
}
const styles=StyleSheet.create({
 entryViewport:{flex:1,minHeight:0},entry:{flex:1,minHeight:0,padding:14},map:{flex:1},
 scroll:{flexGrow:0,flexShrink:1,minHeight:0},
 scrollContent:{padding:16,gap:12},
 actions:{flexShrink:0,paddingHorizontal:16,paddingBottom:16,gap:12},
 form:{width:'100%',maxWidth:460,maxHeight:'100%',minHeight:0,flexShrink:1,alignSelf:'center',borderWidth:1,borderColor:palette.controlBorder,borderRadius:10,backgroundColor:palette.surface,boxShadow:'0 4px 14px rgba(11,29,58,0.16)'},
});

function TrackingGuestView(){
 const {controller,snapshot}=useTrackingSession(),session=snapshot.session,{t,locale}=useLanguage();
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[timelineOpen,setTimelineOpen]=useState(false),failures=useRef(0),pending=useRef(false);
 const focused=useIsFocused(),wasFocused=useRef(focused),sessionId=session?.id;
 if(timelineOpen&&(!focused||!snapshot.foreground))setTimelineOpen(false);
 const refresh=useCallback(async(quiet=false)=>{
  if(pending.current||!sessionId)return;
  pending.current=true;if(!quiet){setBusy(true);setError('');}
  try{await controller.read(sessionId);failures.current=0;setError('');}
  catch{failures.current=Math.min(2,failures.current+1);setError('Could not refresh Tracking. Please try again.');}
  finally{pending.current=false;if(!quiet)setBusy(false);}
 },[sessionId,controller]);
 useEffect(()=>{
  const returned=focused&&!wasFocused.current;
  wasFocused.current=focused;
  if(returned&&snapshot.foreground)void refresh(true);
 },[focused,snapshot.foreground,refresh]);
 const active=trackingSessionIsActive(session);
 useEffect(()=>{
  let stopped=false,timer:ReturnType<typeof setTimeout>|undefined;
  const allowed=()=>!stopped&&trackingRefreshAllowed({active,visible:focused&&snapshot.foreground,expiresAt:snapshot.expiresAt,now:Date.now()});
  function schedule(){
   if(allowed())timer=setTimeout(async()=>{if(allowed())await refresh(true);schedule();},trackingSessionRefreshDelay(failures.current));
  }
  schedule();return()=>{stopped=true;clearTimeout(timer);};
 },[active,focused,snapshot.foreground,snapshot.expiresAt,refresh]);
 if(!session)return null;
 if(session.state==='PENDING_PROVIDER')return <View style={{flex:1,minHeight:300}}><TrackingMap fill route={session.route}/><View style={{position:'absolute',left:12,right:12,bottom:16,padding:14,borderRadius:12,backgroundColor:'#fff',gap:9}}><Copy>{session.reference}</Copy><Copy message="Waiting for a Transport Provider to connect. No vehicle location is shared yet."/><Copy>{session.cargoSummary}</Copy><ErrorText message={error}/><Button secondary message="Refresh updates" busy={busy} onPress={()=>void refresh()}/><Button secondary message="Close Tracking" onPress={()=>void controller.clear()}/></View></View>;
 const tracking=session.state==='CONNECTED'?session.tracking:null,location=tracking?.trackingMode==='LOCATION_AND_STATUS'?tracking.location:null;
 const events=tracking?.events||[];
 return <><TrackingWorkspace code={session.reference} status={tracking?.status||'CREATED'} route={session.route} location={location?{latitude:location.coordinate[1],longitude:location.coordinate[0],radius:location.radiusKm,area:location.label,updatedAt:location.updatedAt,source:location.source,...location.demo?{demo:true as const}:{}}:null} truck={null} recordedStatuses={events.map(event=>event.status)}>
  <Copy>{session.cargoSummary}</Copy><ErrorText message={error}/><Button secondary message="Refresh updates" busy={busy} onPress={()=>void refresh()}/>
  {events.length>0&&<Button secondary message="Status timeline" onPress={()=>setTimelineOpen(true)}/>}
  <Button secondary message="Close Tracking" onPress={()=>void controller.clear()}/>
 </TrackingWorkspace>{timelineOpen&&focused&&snapshot.foreground&&events.length>0&&<Modal visible animationType="slide" onRequestClose={()=>setTimelineOpen(false)}><SafeAreaView accessibilityViewIsModal style={{flex:1,backgroundColor:palette.canvas}}><Page>
  <WorkspaceTaskHeader title={t('Status timeline')} subtitle={session.reference} backMessage="Back to Tracking" onBack={()=>setTimelineOpen(false)}/>
  {events.map(event=><View key={event.id} style={{gap:4,paddingVertical:8}}><Text style={{fontWeight:'700',color:palette.ink}}>{t(statusLabel(event.status))}</Text><Copy>{formatDeviceDate(event.createdAt,locale)}</Copy>{!!event.note&&<Copy>{event.note}</Copy>}</View>)}
 </Page></SafeAreaView></Modal>}</>;
}
