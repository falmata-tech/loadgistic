import {useRef,useState} from 'react';
import {Modal,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {trackingActivityViewSchema,type TrackingActivityScope,type TrackingActivityView} from '../../../../src/lib/tracking-sessions/contracts';
import {ApiError} from '../api/response';
import {trackingData} from '../api/tracking-sessions';
import {useAccountQuery} from '../hooks/account-query';
import {formatDeviceDate} from '../localization/device-date';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import {Button,Copy,ErrorText,LoadingSkeleton,palette} from './ui';
import {WorkspaceTaskHeader} from './workspace-task';

const labels:Record<TrackingActivityView['events'][number]['kind'],string>={
 LINK_CREATED:'Customer tracking link created',
 LINK_SHARED:'Customer link sharing started',
 GUEST_OPENED:'Opened by an external party',
 OWNER_OPENED:'Opened by load owner',
 PROVIDER_OPENED:'Opened by transporter',
 DRIVER_OPENED:'Opened by assigned driver',
};

export function TrackingActivityButton({target,reference,recordError=false}:{target:TrackingActivityScope;reference:string;recordError?:boolean}){
 const [open,setOpen]=useState(false);
 const close=()=>setOpen(false);
 const path='sessionId'in target?`/api/tracking/activity?sessionId=${target.sessionId}`:`/api/tracking/activity?shipmentId=${target.shipmentId}`;
 return <>
  <Button compact secondary message="Tracking activity" onPress={()=>setOpen(true)}/>
  {open&&<Modal visible animationType="slide" onRequestClose={close}>
   <TrackingActivityPanel key={path} path={path} reference={reference} close={close} recordError={recordError}/>
  </Modal>}
 </>;
}

function TrackingActivityPanel({path,reference,close,recordError}:{path:string;reference:string;close:()=>void;recordError:boolean}){
 const {t,locale}=useLanguage(),{request}=useAccount();
 const query=useAccountQuery<unknown>(path);
 const pending=useRef(false),[loadingEarlier,setLoadingEarlier]=useState(false);
 const [earlier,setEarlier]=useState<{base:unknown;events:TrackingActivityView['events'];nextCursor:string|null}|null>(null);
 const [earlierError,setEarlierError]=useState<{base:unknown;denied:boolean}|null>(null);
 let latest:TrackingActivityView|null=null;
 try{if(query.data)latest=trackingData(query.data,trackingActivityViewSchema);}catch{}
 const currentEarlier=earlier?.base===query.data?earlier:null;
 const failedEarlier=earlierError?.base===query.data?earlierError:null;
 const events=latest&&!failedEarlier?.denied?[...latest.events,...(currentEarlier?.events??[])]:null;
 const cursor=currentEarlier?currentEarlier.nextCursor:latest?.nextCursor;
 const error=query.error||(failedEarlier||!query.loading&&!latest?'Tracking activity is unavailable. Try again.':'');

 async function loadEarlier(){
  if(!cursor||pending.current||query.refreshing)return;
  pending.current=true;setLoadingEarlier(true);setEarlierError(null);
  const base=query.data;
  try{
   const page=trackingData(await request(`${path}&cursor=${cursor}`),trackingActivityViewSchema);
   const seen=new Set(events?.map(event=>event.id));
   setEarlier({base,events:[...(currentEarlier?.events??[]),...page.events.filter(event=>!seen.has(event.id))],nextCursor:page.nextCursor});
  }catch(problem){
   const denied=problem instanceof ApiError&&[401,403,404,410].includes(problem.status);
   setEarlierError({base,denied});
  }finally{pending.current=false;setLoadingEarlier(false);}
 }
 return <SafeAreaView accessibilityViewIsModal style={styles.sheet}>
  <View style={styles.header}>
   <WorkspaceTaskHeader title={t('Tracking activity')} subtitle={reference} backMessage="Back to Tracking" onBack={close}/>
   <Copy message="Last 90 days"/>
   <View style={styles.refresh}><Button compact secondary message="Refresh activity" busy={query.refreshing} disabled={query.loading||loadingEarlier} onPress={()=>void query.reload()}/></View>
  </View>
  <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
   <ErrorText message={error}/>
   {recordError&&<Copy message="Some tracking activity could not be recorded."/>}
   {query.loading&&!query.data&&<LoadingSkeleton layout="list"/>}
   {events?.length===0&&<Copy message="No recent tracking activity."/>}
   {events?.map(event=><View key={event.id} style={styles.event}>
    <Text style={styles.label}>{t(labels[event.kind])}</Text>
    <Copy>{formatDeviceDate(event.occurredAt,locale)}</Copy>
   </View>)}
   {!!events&&!!cursor&&<Button secondary message="Load earlier activity" busy={loadingEarlier} disabled={query.refreshing} onPress={()=>void loadEarlier()}/>}
  </ScrollView>
 </SafeAreaView>;
}

const styles=StyleSheet.create({
 sheet:{flex:1,backgroundColor:palette.canvas},
 header:{paddingHorizontal:16,paddingBottom:10,gap:10,borderBottomWidth:1,borderBottomColor:palette.border},
 refresh:{alignSelf:'flex-start'},
 scroll:{flex:1},
 content:{paddingHorizontal:16,paddingVertical:14,gap:10},
 event:{backgroundColor:palette.surface,borderWidth:1,borderColor:palette.border,borderRadius:10,padding:12,gap:3},
 label:{fontSize:15,lineHeight:21,fontWeight:'700',color:palette.ink},
});
