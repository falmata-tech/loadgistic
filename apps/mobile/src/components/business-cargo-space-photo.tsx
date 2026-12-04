import {routeReportTime} from '../../../../src/lib/capacity-space-estimate.js';
import {randomUUID} from 'expo-crypto';
import {useEffect,useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import {PrivateFile} from './private-file';
import {Button,Card,Copy,ErrorText,LoadingSpinner,palette} from './ui';
import {AppIcon} from './app-icon';
import {ApiError} from '../api/response';

type Photo={id:string;vehicleId:string;receivedAt:string;contentPath:string};
type BusinessPhotoState={photo:Photo|null;request:{id:string;status:string;requestedAt:string}|null};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function BusinessCargoSpacePhoto({workspaceId,vehicleId,routeId,compact=false,showHeading=true}:{workspaceId:string;vehicleId:string;routeId?:string;compact?:boolean;showHeading?:boolean}){
 const {t,locale}=useLanguage(),account=useAccount();
 const collection=`/api/business-workspaces/${workspaceId}/capacity/photos?vehicleId=${vehicleId}${routeId?'&routeId='+encodeURIComponent(routeId):''}`;
 const query=useAccountQuery<BusinessPhotoState>(collection);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[localPending,setLocalPending]=useState(false);
 const key=useRef<string|null>(null),requested=useRef<{id:string;requestedAt:string}|null>(null),lock=useRef(false);
 const photo=query.data?.photo||null;
 const pending=localPending||query.data?.request?.status==='PENDING';

 useEffect(()=>{
  if(!localPending)return;
  const acknowledged=Boolean(requested.current&&query.data?.request?.id===requested.current.id);
  const fulfilled=Boolean(requested.current&&photo?.receivedAt&&Date.parse(photo.receivedAt)>=Date.parse(requested.current.requestedAt));
  if(acknowledged||fulfilled){setLocalPending(false);key.current=null;requested.current=null;}
 },[localPending,photo?.receivedAt,query.data?.request?.id,query.data?.request?.status]);

 async function requestPhoto(){
  if(lock.current||pending||!query.data)return;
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
 const contents=<View testID="business-cargo-space-photo" style={{gap:compact?6:10}}>
  {showHeading&&<View style={{flexDirection:'row',alignItems:'center',gap:8}}><AppIcon name="camera" size={18} color={palette.blue}/><Text accessibilityRole="header" style={{fontSize:16,fontWeight:'700',color:palette.ink}}>{t(routeId?'Route photo':'General vehicle photo')}</Text></View>}
  {query.loading&&<LoadingSpinner accessibilityLabel={t('Loading photo')}/>}
  <ErrorText message={query.error?t(query.error):''}/>
  {!!query.error&&<Button secondary message="Refresh" onPress={()=>{void query.reload();}}/>}
  {photo?<View style={{gap:8}}><Copy>{t('Photo received {date}',{date:received})}</Copy><PrivateFile label={t('Open photo')} title={t('Cargo space photo')} imageLabel={t('Cargo space photo')} closeLabel={t('Close photo')} load={readPhoto}/></View>:query.data?<Copy message="No photo yet"/>:null}
  {query.data&&(pending?<><Text accessibilityLiveRegion="polite" style={{color:palette.ink,fontWeight:'600'}}>{t('Photo requested')}</Text><Button secondary message="Refresh" disabled={query.refreshing} onPress={()=>{void query.reload();}}/></>:<Button secondary message={photo?'Request new photo':'Request photo'} busy={busy} disabled={query.refreshing} onPress={()=>{void requestPhoto();}}/>)}
  <ErrorText message={error?t(error):''}/>
 </View>;
 return compact?<View style={{borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,padding:10}}>{contents}</View>:<Card>{contents}</Card>;
}
