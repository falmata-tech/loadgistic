import {routeReportTime} from '../../../../src/lib/capacity-space-estimate.js';
import {randomUUID} from 'expo-crypto';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import {PrivateFile} from './private-file';
import {Button,Card,Copy,ErrorText,LoadingSpinner,palette} from './ui';
import {AppIcon} from './app-icon';
import {ApiError} from '../api/response';

type Photo={id:string;vehicleId:string;receivedAt:string;contentPath:string;captureVerification?:'NEAR_REPORTED_LOCATION'|'CAMERA_ONLY'|null};
type BusinessPhotoState={currentRoute?:{id:string}|null;photo:Photo|null;request:{id:string;status:string;requestedAt:string}|null};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function BusinessCargoSpacePhoto({workspaceId,vehicleId,routeId,compact=false,additionalActions}:{workspaceId:string;vehicleId:string;routeId:string;compact?:boolean;additionalActions?:ReactNode}){
 const {t,locale}=useLanguage(),account=useAccount();
 const collection=`/api/business-workspaces/${workspaceId}/capacity/photos?vehicleId=${vehicleId}&routeId=${encodeURIComponent(routeId)}`;
 const query=useAccountQuery<BusinessPhotoState>(collection);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[localPending,setLocalPending]=useState(false);
 const key=useRef<string|null>(null),requested=useRef<{id:string;requestedAt:string}|null>(null),lock=useRef(false);
 const canUseRoute=Boolean(query.data&&(query.data.currentRoute===undefined||query.data.currentRoute?.id===routeId));
 const photo=canUseRoute?query.data?.photo||null:null;
 const pending=localPending||query.data?.request?.status==='PENDING';

 useEffect(()=>{
  if(!localPending)return;
  const acknowledged=Boolean(requested.current&&query.data?.request?.id===requested.current.id);
  const fulfilled=Boolean(requested.current&&photo?.receivedAt&&Date.parse(photo.receivedAt)>=Date.parse(requested.current.requestedAt));
  if(acknowledged||fulfilled){setLocalPending(false);key.current=null;requested.current=null;}
 },[localPending,photo?.receivedAt,query.data?.request?.id,query.data?.request?.status]);

 async function requestPhoto(){
  if(lock.current||pending||!canUseRoute)return;
  lock.current=true;setBusy(true);setError('');
  if(!key.current)key.current=randomUUID();
  try{
   const reply=await account.request(`/api/business-workspaces/${workspaceId}/capacity/photo-requests`,{vehicleId,routeId,idempotencyKey:key.current}) as {id:string;requestedAt:string;status:string};
   requested.current={id:reply.id,requestedAt:reply.requestedAt};setLocalPending(reply.status==='PENDING');
   if(reply.status!=='PENDING'){key.current=null;requested.current=null;}
   await query.reload();
  }catch(caught){setError(caught instanceof ApiError&&caught.status===429?'A new photo was requested recently.':'Could not request a photo. Please try again.');}
  finally{lock.current=false;setBusy(false);}
 }

 function readPhoto(){
  if(!photo||!uuid.test(workspaceId)||!uuid.test(photo.id)||photo.vehicleId!==vehicleId||photo.contentPath!==`/api/business-workspaces/${workspaceId}/capacity/photos/${photo.id}`)throw new Error('This photo cannot be opened.');
  return account.request(`${photo.contentPath}?format=base64`);
 }

 const received=photo?.receivedAt?routeReportTime(photo.receivedAt,locale)+' EAT':'';
 const photoStatus=photo?t('Photo received {date}',{date:received}):canUseRoute?t('No photo yet'):'';
 const verification=photo?.captureVerification==='NEAR_REPORTED_LOCATION'?t('Near reported location'):photo?.captureVerification==='CAMERA_ONLY'?t('Location not checked'):'';
 const contents=<View testID="business-cargo-space-photo" style={compact?styles.compact:styles.standard}>
  <View style={styles.heading}><AppIcon name="camera" size={compact?16:18} color={palette.blue}/><Text accessibilityRole="header" style={[styles.title,compact&&styles.compactTitle]}>{t('Current trip photo')}</Text></View>
  {query.loading&&<LoadingSpinner accessibilityLabel={t('Loading photo')}/>}
  <ErrorText message={query.error?t(query.error):''}/>
  {!!photoStatus&&(compact?<Text style={styles.metadata}>{photoStatus}</Text>:<Copy>{photoStatus}</Copy>)}
  {!!verification&&<Text style={styles.metadata}>{t('Taken in app')} · {verification}</Text>}
  {canUseRoute&&pending&&<Text accessibilityLiveRegion="polite" style={styles.pending}>{t('Photo requested')}</Text>}
  {query.data&&!canUseRoute&&<Copy message="No current route reported."/>}
  {Boolean(additionalActions||query.error||photo||canUseRoute)&&<View style={compact?styles.actionRow:styles.standard}>
   {additionalActions}
   {(!!query.error||canUseRoute&&pending)&&<Button secondary compact={compact} message="Refresh" disabled={query.refreshing} onPress={()=>{void query.reload();}}/>}
   {photo&&<View style={compact&&styles.photoAction}><PrivateFile compact={compact} label={t('Open photo')} title={t('Cargo space photo')} imageLabel={t('Cargo space photo')} closeLabel={t('Close photo')} load={readPhoto}/></View>}
   {canUseRoute&&!pending&&<Button secondary compact={compact} message={photo?'Request new photo':'Request photo'} busy={busy} disabled={query.refreshing} onPress={()=>{void requestPhoto();}}/>}
  </View>}
  <ErrorText message={error?t(error):''}/>
 </View>;
 return compact?contents:<Card>{contents}</Card>;
}

const styles=StyleSheet.create({
 standard:{gap:10},compact:{alignSelf:'stretch',gap:6},heading:{flexDirection:'row',alignItems:'center',gap:6},
 title:{flexShrink:1,fontSize:16,fontWeight:'700',color:palette.ink},compactTitle:{fontSize:14,lineHeight:20},
 metadata:{fontSize:12,lineHeight:16,color:palette.muted},pending:{color:palette.ink,fontWeight:'600'},
 actionRow:{flexDirection:'row',flexWrap:'wrap',alignItems:'flex-start',gap:6},photoAction:{flexShrink:1,maxWidth:'100%'},
});
