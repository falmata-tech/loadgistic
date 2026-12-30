import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type PropsWithChildren} from 'react';
import {AppState,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {router,type Href} from 'expo-router';
import {createWorkspaceAlerts,workspaceAlertHref,workspaceAlertLabels,type WorkspaceAlert} from '../../../../src/lib/workspace-alerts';
import {useAccount} from './provider';
import * as Storage from './storage';
import {brokerageStorageKey} from './brokerage-alert-access';
import {isChatMessageVisible,blockChatReading} from './chat-visibility';
import {chatAlertSnapshot} from '../../../../src/lib/chat-read-policy.js';
import {chatAlertCopy,chatAlertPresenceSequence,createChatAlertTracker,createContinuityAlertTracker} from '../../../../src/lib/chat-alert-delivery.js';
import type {ChatAlertSnapshot,ChatAlertEvent,ChatAlertItem} from '../../../../src/lib/chat-alert-contract';
import {formatDeviceDate} from '../localization/device-date';
import {useLanguage} from '../localization/provider';
import {AppIcon} from '../components/app-icon';
import {palette} from '../components/ui';
import {browserAlerts} from './browser-alerts';
import {useNativePush,removeNativePushScope} from './native-push';
import {watchNativePushRefresh} from './native-push-refresh';
import type {BrowserAlertDelivery,BrowserAlertStatus} from '../../../../src/lib/browser-alert-delivery.js';
import {handoverAlertSnapshot,mobileProviderUpdateHref,isTrackingApproval,providerUpdateAction,visibilityReminder,handoverAlertCopy,createHandoverAlertTracker,type HandoverAlertSnapshot,type HandoverAlert} from '../../../../src/lib/handover-alerts.js';
type Updates={unreadCount:number;open:()=>void};
const Context=createContext<Updates>({unreadCount:0,open:()=>{}});
const empty:ChatAlertSnapshot={unreadCount:0,waitingCount:0,items:[]};
export function ChatAlertProvider({children}:PropsWithChildren){
 const account=useAccount(),{t,locale}=useLanguage(),memberSession=account.session?.state==='ACTIVE'&&(!['TRANSPORTER','DRIVER'].includes(account.session.user.role)||account.session.user.usernameChosen!==false)?account.session:null,memberId=memberSession?.user.id,request=account.request;
 const allowHandoverAlerts=!!memberSession&&['DRIVER','TRANSPORTER'].includes(memberSession.user.platformRole||memberSession.user.role);
 const identity=memberId||'';
 const selected=memberSession?.user.selectedBusinessWorkspace;
 const taskWorkspace=!memberSession||memberSession.access?.granted===false||['ADMIN','SUPPORT'].includes(memberSession.user.platformRole||memberSession.user.role)
  ?undefined:memberSession.user.role==='CUSTOMER'
  ?selected&&selected.kind!=='RECEIVER'&&selected.permissions.team?selected.id:undefined
  :['DRIVER','TRANSPORTER'].includes(memberSession.user.role)?null:undefined;
 const [taskState,setTaskState]=useState<{identity:string;workspace:string|null;items:WorkspaceAlert[];paused:boolean}|null>(null);
 const currentTasks=taskState?.identity===identity&&taskState.workspace===taskWorkspace?taskState:null;
 const tasks=currentTasks?.items||[];
 const [memberState,setMemberState]=useState({identity:'',feed:empty}),[toastState,setToastState]=useState<{identity:string;value:ChatAlertEvent|null}>({identity:'',value:null}),[offlineState,setOfflineState]=useState({identity:'',value:false}),[open,setOpen]=useState(false);
 const phone=useNativePush({session:memberSession,busy:account.busy,request,guest:null,guestReady:true,locale,onOpen:()=>setOpen(false)});
 const memberFeed=memberState.identity===identity?memberState.feed:empty,toast=toastState.identity===identity?toastState.value:null,offline=!!currentTasks?.paused||offlineState.identity===identity&&offlineState.value;
 const [handoverState,setHandoverState]=useState<{identity:string;feed:HandoverAlertSnapshot}>({identity:'',feed:{unreadCount:0,items:[]}}),[handoverToastState,setHandoverToastState]=useState<{identity:string;value:HandoverAlert|null}>({identity:'',value:null});
 const handoverFeed=allowHandoverAlerts&&handoverState.identity===identity?handoverState.feed:{unreadCount:0,items:[]},handoverToast=allowHandoverAlerts&&handoverToastState.identity===identity?handoverToastState.value:null;
 const delivery=useRef<BrowserAlertDelivery|null>(null),[browserState,setBrowserState]=useState<{identity:string;status:BrowserAlertStatus}>({identity:'',status:'OFF'}),translate=useRef(t);
 const browserStatus=browserState.identity===identity?browserState.status:'OFF';
 useEffect(()=>{translate.current=t;},[t]);
 useEffect(()=>{const adapter=browserAlerts(identity);delivery.current=adapter;let live=true;void adapter.prepare().then(status=>{if(live){setBrowserState({identity,status});if(Platform.OS==='web'&&typeof window!=='undefined')window.dispatchEvent(new Event('loadgistic-chat-refresh'));}});return()=>{live=false;if(delivery.current===adapter)delivery.current=null;void adapter.dispose();};},[identity]);
 async function toggleBrowser(){const adapter=delivery.current;if(!adapter)return;const status=await adapter.toggle();if(delivery.current===adapter)setBrowserState({identity,status});if(Platform.OS==='web'&&typeof window!=='undefined')window.dispatchEvent(new Event('loadgistic-chat-refresh'));}
 const setToast=(value:ChatAlertEvent|null)=>setToastState({identity,value});
 const overlay=useRef({});useEffect(()=>{const source=overlay.current;blockChatReading(source,open);return()=>blockChatReading(source,false);},[open]);
 useEffect(()=>{void Storage.deleteItemAsync(brokerageStorageKey).catch(()=>{});void removeNativePushScope('GUEST');},[]);
 const [savingEmail,setSavingEmail]=useState(false);
 // Late preference and approval writes must not restore a revoked feed.
 const handoverWrites=useRef({email:false,revision:0});
 // Software Support and unloading approval retain their independent authorities.
 useEffect(()=>{
  let disposed=false,running=false,failures=0,timer:ReturnType<typeof setTimeout>|undefined;
  const taskFeed=taskWorkspace===undefined?null:createWorkspaceAlerts({
   actorId:identity,workspaceId:taskWorkspace,client:'expo-web',delivery:()=>delivery.current,
   translate:key=>translate.current(key),request:()=>request('/api/mobile/notifications/tasks'),
   update:state=>setTaskState({identity,workspace:taskWorkspace,...state}),
  });
  const memberTracker=createChatAlertTracker(),handoverTracker=createHandoverAlertTracker();
  const interruptions=createContinuityAlertTracker('expo-web');
  const poll=async()=>{if(!disposed&&delivery.current)setBrowserState(previous=>{const status=delivery.current?.status()||'OFF';return previous.identity===identity&&previous.status===status?previous:{identity,status};});if(disposed||running||(AppState.currentState!=='active'&&!delivery.current?.enabled()))return;running=true;let failed=false;const events:ChatAlertEvent[]=[];
   void taskFeed?.poll(AppState.currentState==='active');
   const member=async()=>{
    if(!memberId)return;
    try{
     const data=chatAlertSnapshot(await request('/api/mobile/chat-alerts?continuity=1'));
     if(disposed)return;
     setMemberState({identity,feed:data});
     void delivery.current?.reconcile('chat',data.items.map(item=>'/support-chat?id='+item.id));
     interruptions.next(data.continuity,delivery.current,translate.current('Tracking interruption under review'));
     events.push(...memberTracker.next(data));
    }catch(error){
     failed=true;
     if(!disposed&&[401,403].includes((error as {status?:number}).status||0)){
      setMemberState({identity,feed:empty});setToastState({identity,value:null});
      memberTracker.reset();interruptions.reset();
      void delivery.current?.reconcile('chat',[]);
      void delivery.current?.reconcile('continuity',[]);
     }
    }
   };
   const handover=async()=>{
    if(!memberId||!allowHandoverAlerts)return;
    const revision=handoverWrites.current.revision;
    try{
     const data=handoverAlertSnapshot(await request('/api/mobile/notifications/handover?capacityReview=1&visibility=1&foreground='+(AppState.currentState==='active'?'1':'0')));
     if(disposed||revision!==handoverWrites.current.revision)return;
     if(!handoverWrites.current.email)setSavingEmail(false);
     setHandoverState({identity,feed:data});
     void delivery.current?.reconcile('handover',data.items.filter(item=>item.unread).map(mobileProviderUpdateHref));
     const changes=handoverTracker.next(data);
     if(changes.length){
      setHandoverToastState({identity,value:changes[changes.length-1]});
      for(const item of changes)void delivery.current?.deliver({
       eventKey:'handover:'+item.approvalKind+':'+item.id+':'+item.approvedAt,
       body:translate.current(handoverAlertCopy(item)),href:mobileProviderUpdateHref(item),
      });
     }
    }catch(error){
     failed=true;
     if(!disposed&&[401,403].includes((error as {status?:number}).status||0)){
      handoverWrites.current={email:false,revision:0};
      setSavingEmail(false);setHandoverState({identity,feed:{unreadCount:0,items:[]}});
      setHandoverToastState({identity,value:null});handoverTracker.reset();
      void delivery.current?.reconcile('handover',[]);
     }
    }
   };
   await Promise.allSettled([member(),handover()]);if(!disposed){const relevant=events.filter(change=>{
    const through=chatAlertPresenceSequence(change);
    return through===null||!isChatMessageVisible(change.item.kind+':'+change.item.id,through);
   });if(relevant.length){setToastState({identity,value:relevant[relevant.length-1]});for(const change of relevant)void delivery.current?.deliver({eventKey:JSON.stringify([change.item.kind,change.item.id,change.event,change.item.assignmentVersion,change.item.incomingSequence,change.item.endedAt]),body:translate.current(chatAlertCopy(change)),href:'/support-chat?id='+change.item.id});}setOfflineState({identity,value:failed});failures=failed?Math.min(failures+1,3):0;timer=setTimeout(poll,Math.min(30000,(AppState.currentState==='active'?5000:15000)*2**failures));}running=false;
  };
  const resume=()=>{clearTimeout(timer);void poll();};const stopPushRefresh=watchNativePushRefresh(resume);void poll();const subscription=AppState.addEventListener('change',state=>{if(state==='active')resume();});if(Platform.OS==='web'&&typeof window!=='undefined')window.addEventListener('loadgistic-chat-refresh',resume);return()=>{disposed=true;taskFeed?.dispose();handoverWrites.current={email:false,revision:0};stopPushRefresh();clearTimeout(timer);subscription.remove();if(Platform.OS==='web'&&typeof window!=='undefined')window.removeEventListener('loadgistic-chat-refresh',resume);};
 },[memberId,request,identity,allowHandoverAlerts,taskWorkspace]);
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToastState({identity,value:null}),10000);return()=>clearTimeout(timer);},[toast,identity]);
 useEffect(()=>{if(!handoverToast)return;const timer=setTimeout(()=>setHandoverToastState({identity,value:null}),10000);return()=>clearTimeout(timer);},[handoverToast,identity]);
 function openHandover(item:HandoverAlert){
  setOpen(false);setHandoverToastState({identity,value:null});
  if(item.approvalKind==='DIRECTORY_BASE'){router.navigate('/profile');return;}
  if(!isTrackingApproval(item)){router.navigate({pathname:'/manage-capacity',params:{vehicleId:item.id}});return;}
  const frame=handoverWrites.current;
  void request('/api/mobile/notifications/handover?capacityReview=1&visibility=1&foreground='+(AppState.currentState==='active'?'1':'0'),
   {id:item.id,approvedAt:item.approvedAt}).then(value=>{
    if(frame!==handoverWrites.current)return;
    const feed=handoverAlertSnapshot(value);
    frame.revision++;setHandoverState({identity,feed});
   }).catch(()=>{if(frame===handoverWrites.current)setOfflineState({identity,value:true});});
  router.navigate({pathname:'/shipment-detail',params:{id:item.id}});
 }
 function openChat(item:ChatAlertItem){setOpen(false);setToast(null);if(item.kind==='SUPPORT')router.navigate({pathname:'/support-chat',params:{id:item.id}});}
 async function toggleEmail(){
  const frame=handoverWrites.current;
  if(frame.email||!allowHandoverAlerts||typeof handoverFeed.reminderEmail!=='boolean')return;
  frame.email=true;setSavingEmail(true);
  try{
   const feed=handoverAlertSnapshot(await request('/api/mobile/notifications/handover?capacityReview=1&visibility=1',{reminderEmail:!handoverFeed.reminderEmail}));
   if(frame!==handoverWrites.current)return;
   frame.revision++;setHandoverState({identity,feed});
  }catch{
   if(frame===handoverWrites.current)setOfflineState({identity,value:true});
  }finally{
   if(frame===handoverWrites.current){frame.email=false;setSavingEmail(false);}
  }
 }
 const items=memberFeed.items,count=tasks.length+memberFeed.unreadCount+handoverFeed.unreadCount+(memberFeed.continuity?.unreadCount||0);
 const showUpdates=useCallback(()=>setOpen(true),[]);
 const context=useMemo(()=>({unreadCount:count,open:showUpdates}),[count,showUpdates]);
 return <Context.Provider value={context}>{children}
  {handoverToast?<View accessibilityLiveRegion="polite" style={styles.toast}><AppIcon name="seen" size={19} color={palette.blue}/><View style={{flex:1,gap:3}}><Text style={styles.toastText}>{t(handoverAlertCopy(handoverToast))}</Text><Pressable accessibilityRole="button" onPress={()=>openHandover(handoverToast)} style={{paddingVertical:7}}><Text style={{color:palette.blue,fontWeight:'700'}}>{t(providerUpdateAction(handoverToast))}</Text></Pressable></View><Pressable accessibilityRole="button" accessibilityLabel={t('Dismiss notification')} onPress={()=>setHandoverToastState({identity,value:null})} style={styles.close}><AppIcon name="close" size={20}/></Pressable></View>:toast&&<View accessibilityLiveRegion="polite" style={styles.toast}><AppIcon name="bell" size={19} color={palette.blue}/><View style={{flex:1,gap:3}}><Text style={styles.toastText}>{t(chatAlertCopy(toast))}</Text><Pressable accessibilityRole="button" onPress={()=>openChat(toast.item)} style={{paddingVertical:7}}><Text style={{color:palette.blue,fontWeight:'700'}}>{t('Open chat')}</Text></Pressable></View><Pressable accessibilityRole="button" accessibilityLabel={t('Dismiss notification')} onPress={()=>setToast(null)} style={styles.close}><AppIcon name="close" size={20}/></Pressable></View>}
  <Modal visible={open} transparent animationType="fade" onRequestClose={()=>setOpen(false)}><View style={styles.backdrop}><Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={()=>setOpen(false)}/><View style={styles.sheet}><View style={styles.heading}><Text style={styles.title}>{t(memberId?'Updates':'Chat updates')}</Text><Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={()=>setOpen(false)} style={styles.close}><AppIcon name="close"/></Pressable></View><Text style={styles.meta}>{t(phone.status==='ON'?'Notifications for your chats and Tracking.':'Alerts while you’re using this app.')}</Text>{Platform.OS==='web'&&browserStatus!=='UNSUPPORTED'&&<><Pressable accessibilityRole="button" accessibilityState={{disabled:browserStatus==='DENIED'}} disabled={browserStatus==='DENIED'} onPress={()=>void toggleBrowser()} style={styles.row}><AppIcon name="bell" color={palette.blue}/><Text style={[styles.toastText,{flex:1}]}>{t(browserStatus==='ON'?'Browser alerts on':browserStatus==='DENIED'?'Browser alerts blocked':'Enable browser alerts')}</Text></Pressable><Text style={styles.meta}>{t(browserStatus==='DENIED'?'Allow notifications in your browser’s site settings.':browserStatus==='UNAVAILABLE'?'Browser alerts unavailable. In-app updates still work.':'Keep Loadgistic open to receive browser alerts.')}</Text></>}{phone.status!=='UNSUPPORTED'&&<><Pressable accessibilityRole="button" accessibilityState={{disabled:phone.status==='BUSY'||(!phone.optedIn&&(!memberId||phone.status==='DENIED'))}} disabled={phone.status==='BUSY'||(!phone.optedIn&&(!memberId||phone.status==='DENIED'))} onPress={()=>void phone.toggle()} style={styles.row}><AppIcon name="bell" color={palette.blue}/><Text style={[styles.toastText,{flex:1}]}>{t(phone.status==='BUSY'?'Connecting phone notifications…':phone.status==='ON'?'Phone notifications on':phone.optedIn?'Turn off phone notifications':phone.status==='DENIED'?'Phone notifications blocked':'Enable phone notifications')}</Text></Pressable>{phone.error
    ? <Text accessibilityRole="alert" style={styles.meta}>{t(phone.error)}</Text>
    : <Text style={styles.meta}>{t(phone.status==='ON'?'Receive chat and Tracking updates even when the app is closed.':phone.status==='DENIED'?'Allow notifications in your phone’s app settings.':(!memberId)?'Sign in to enable phone notifications.':phone.status==='UNAVAILABLE'?'Phone notifications need the latest Android app and a connection.':'Receive chat replies and unloading approval on your phone.')}</Text>}</>}{offline&&<Text accessibilityLiveRegion="polite" style={styles.meta}>{t('Updates paused. Reconnecting…')}</Text>}
   <ScrollView contentContainerStyle={{gap:8,paddingVertical:12}}>{memberFeed.continuity?.items.map(item=>
    <Pressable key={item.caseId} accessibilityRole="button" style={styles.row} onPress={()=>{
     setOpen(false);
     void request('/api/mobile/notifications/tracking-continuity',{caseId:item.caseId,sessionId:item.sessionId}).catch(()=>{});
     router.push({pathname:'/tracking-update',params:{sessionId:item.sessionId}});
    }}><AppIcon name="route" color={palette.blue}/><View style={{flex:1,gap:4}}>
     <Text style={styles.toastText}>{t('Tracking interruption under review')}</Text>
     <Text style={styles.reference}>{item.reference&&`${item.reference} · `}{formatDeviceDate(item.openedAt,locale)}</Text>
     <Text style={styles.meta}>{t('Open Tracking')}</Text></View><Text style={styles.count}>{t('New')}</Text></Pressable>
   )}{tasks.map(task=>{
    const [headline,action]=workspaceAlertLabels(task);
    return <Pressable key={task.kind} accessibilityRole="button" style={styles.row} onPress={()=>{
     setOpen(false);router.push(workspaceAlertHref(task,'expo-web') as Href);
    }}>
     <AppIcon name={task.kind==='PARTNER_REQUEST'?'network':task.kind==='PHOTO_REQUEST'?'camera':'tracking'} color={palette.blue}/>
     <View style={{flex:1,gap:4}}><Text style={styles.toastText}>{t(headline)}</Text><Text style={styles.meta}>{t(action)}</Text></View>
     <AppIcon name="next" size={18} color={palette.blue}/>
    </Pressable>;
   })}{typeof handoverFeed.reminderEmail==='boolean'&&<Pressable accessibilityRole="switch" accessibilityState={{checked:handoverFeed.reminderEmail,disabled:savingEmail}} disabled={savingEmail} onPress={()=>void toggleEmail()} style={styles.row}><AppIcon name="bell" color={palette.blue}/><Text style={[styles.toastText,{flex:1}]}>{t('Email me when shared capacity needs attention while I’m away')}</Text><Text style={styles.meta}>{t(handoverFeed.reminderEmail?'On':'Off')}</Text></Pressable>}{handoverFeed.items.map(item=><Pressable key={item.approvalKind+item.id} accessibilityRole="button" onPress={()=>openHandover(item)} style={styles.row}><AppIcon name={isTrackingApproval(item)?'seen':item.approvalKind==='DIRECTORY_BASE'?'profile':'truck'} color={palette.blue}/><View style={{flex:1,gap:4}}><Text style={styles.toastText}>{t(handoverAlertCopy(item))}</Text>{item.truck?<Text style={styles.reference}>{item.truck}</Text>:isTrackingApproval(item)?<Text style={styles.reference}>#{item.id.slice(0,8).toUpperCase()}</Text>:null}<Text style={styles.meta}>{t(providerUpdateAction(item))}</Text></View>{item.unread&&<Text style={styles.count}>{t(visibilityReminder(item)?'Needs attention':'New')}</Text>}</Pressable>)}{items.length?items.map(item=><Pressable key={item.kind+item.id} accessibilityRole="button" onPress={()=>openChat(item)} style={styles.row}><View style={{flex:1,gap:4}}><Text style={styles.toastText}>{t('Support')}</Text><Text style={styles.reference}>#{item.id.slice(0,8).toUpperCase()}</Text><Text style={styles.meta}>{t(item.status==='CLOSED'?'Resolved':item.endedAt?'Chat ended':item.assigned?'Assigned':'Waiting for an agent')}</Text></View>{item.unreadCount>0&&<Text style={styles.count}>{t('{count} unread',{count:item.unreadCount})}</Text>}</Pressable>):!offline&&memberState.identity===identity&&(taskWorkspace===undefined||currentTasks)&&!tasks.length&&!handoverFeed.items.length&&!memberFeed.continuity?.items.length&&<Text style={styles.meta}>{t(memberId?'No updates yet.':'No chat updates yet.')}</Text>}{!!memberId&&<Pressable accessibilityRole="button" onPress={()=>{setOpen(false);router.navigate('/support');}} style={styles.row}><AppIcon name="help" color={palette.blue}/><Text style={styles.toastText}>{t('Support home')}</Text></Pressable>}</ScrollView>
  </View></View></Modal>
 </Context.Provider>;
}
export function useChatUpdates(){return useContext(Context);}
export function ChatUpdatesButton(){const updates=useChatUpdates(),{t}=useLanguage();return <Pressable accessibilityRole="button" accessibilityLabel={updates.unreadCount?t('Updates · {count} new or waiting',{count:updates.unreadCount}):t('Updates')} onPress={updates.open} style={styles.bell}><AppIcon name="bell" color={palette.blue}/>{updates.unreadCount>0&&<View style={styles.badge}><Text style={styles.badgeText}>{updates.unreadCount>99?'99+':updates.unreadCount}</Text></View>}</Pressable>;}
const styles=StyleSheet.create({bell:{width:44,minHeight:48,alignItems:'center',justifyContent:'center'},badge:{position:'absolute',right:0,top:2,minWidth:19,paddingHorizontal:4,height:19,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:'#ffcb05'},badgeText:{color:palette.ink,fontSize:10,fontWeight:'800'},toast:{position:'absolute',top:65,left:12,right:12,maxWidth:460,alignSelf:'center',backgroundColor:'#fff',borderWidth:1,borderColor:'#cbd5e1',borderRadius:14,padding:14,flexDirection:'row',gap:10,elevation:6,boxShadow:'0 4px 20px rgba(23,44,70,.14)'},toastText:{fontSize:14,lineHeight:20,fontWeight:'700',color:palette.ink},close:{width:44,height:44,alignItems:'center',justifyContent:'center'},backdrop:{flex:1,backgroundColor:'rgba(23,44,70,.18)',alignItems:'center',justifyContent:'center',padding:16},sheet:{width:'100%',maxWidth:440,maxHeight:'75%',backgroundColor:'#fff',padding:18,borderRadius:18},heading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},title:{flex:1,flexShrink:1,minWidth:0,fontSize:22,fontWeight:'700',color:palette.ink},reference:{fontSize:11,color:palette.muted},meta:{fontSize:13,lineHeight:19,color:palette.muted},row:{flexDirection:'row',gap:10,alignItems:'center',borderWidth:1,borderColor:palette.border,borderRadius:12,padding:12,minHeight:52},count:{fontSize:12,color:palette.blue,fontWeight:'700'}});
