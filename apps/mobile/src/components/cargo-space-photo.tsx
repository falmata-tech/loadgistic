import {routeReportTime} from '../../../../src/lib/capacity-space-estimate.js';
import {useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Image,Modal,Platform,Text,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {SafeAreaView} from 'react-native-safe-area-context';
import {cargoPhotoCaptureId,cargoPhotoCapturePath,cargoPhotoCaptureScope,cargoPhotoCollectionPath,cargoPhotoReadPath,cargoPhotoRemovePath,cargoPhotoUploadCommand} from '../api/cargo-space-photo-path';
import {ApiError} from '../api/response';
import {uploadLimit} from '../api/upload';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import {capturePhotoObservation,requestPhotoLocationPermission,type PhotoObservation} from '../location/photo-observation';
import {blockChatReading} from '../session/chat-visibility';
import {useAccount} from '../session/provider';
import {uploadBody,type SelectedFile} from './private-file';
import {Button,Copy,ErrorText,LoadingSpinner,Page,Title,palette} from './ui';
import {WorkspaceSection} from './workspace-section';
import {CargoPhotoBrowserCamera} from './cargo-photo-browser-camera';
import {requestNativeCameraPermission,takeNativeCameraPhoto} from './native-camera-photo';

type Photo={id:string;vehicleId:string;receivedAt:string;contentPath:string;captureVerification?:'NEAR_REPORTED_LOCATION'|'CAMERA_ONLY'|null};
type PhotoRoute={id:string;label:string;starts?:string|null};
type PhotoSummary={currentRoute?:PhotoRoute|null;routes?:(PhotoRoute&{current:boolean;pending:boolean})[];photo:Photo|null;requests:{id:string;workspaceId:string;requestedAt:string}[]};
type Capture={id:string;generation:number};
type Picked={file:SelectedFile;captureId:string;location?:PhotoObservation;actorId:string};
const photoSizeLimit=Math.ceil(uploadLimit/3)*4;
const errorMessage=(error:unknown)=>error instanceof Error?error.message:'Could not save the photo. Please try again.';

export function CargoSpacePhoto({vehicleId,assignedDriverId,expectedRouteId,canRemove=false,inSheet=false,onBusyChange}:{vehicleId:string;assignedDriverId:string;expectedRouteId?:string;canRemove?:boolean;inSheet?:boolean;onBusyChange?:(busy:boolean)=>void}){
 const actorId=useAccount().session?.user.id||'';
 // A different actor, vehicle or assignment must never inherit a picked image.
 const panel=<PhotoScope key={`${actorId}:${vehicleId}:${assignedDriverId}:${expectedRouteId||''}`} vehicleId={vehicleId} assignedDriverId={assignedDriverId} expectedRouteId={expectedRouteId} canRemove={canRemove} onBusyChange={onBusyChange}/>;
 return inSheet?panel:<WorkspaceSection message="Current trip photo" icon="camera">{panel}</WorkspaceSection>;
}

type ScopeProps={vehicleId:string;assignedDriverId:string;canRemove:boolean;expectedRouteId?:string;onBusyChange?:(busy:boolean)=>void};
type PhotoQuery=ReturnType<typeof useAccountQuery<PhotoSummary>>;
function PhotoScope(props:ScopeProps){
 const summary=useAccountQuery<PhotoSummary>(cargoPhotoCollectionPath(props.vehicleId));
 const legacy=summary.data?.currentRoute===undefined;
 const route=legacy?summary.data?.routes?.find(item=>item.current):summary.data?.currentRoute;
 if(summary.loading)return <LoadingSpinner accessibilityLabel="Loading photo"/>;
 if(summary.error)return <><ErrorText message={summary.error}/><Button secondary message="Refresh" onPress={()=>{void summary.reload();}}/></>;
 if(!route||props.expectedRouteId&&route.id!==props.expectedRouteId)return <Copy message="No current route reported."/>;
 if(legacy)return <RoutePhotoPanel key={route.id} {...props} routeId={route.id} onChanged={summary.reload}/>;
 return <PhotoPanel key={route.id} {...props} routeId={route.id} query={summary}/>;
}
function RoutePhotoPanel(props:ScopeProps&{routeId:string;onChanged:()=>Promise<void>}){
 const query=useAccountQuery<PhotoSummary>(cargoPhotoCollectionPath(props.vehicleId,props.routeId));
 return <PhotoPanel {...props} query={query}/>;
}
function PhotoPanel({vehicleId,assignedDriverId,canRemove,onBusyChange,query,onChanged,routeId}:ScopeProps&{query:PhotoQuery;onChanged?:()=>Promise<void>;routeId:string}){
 const {t,locale}=useLanguage(),account=useAccount();
 const actorId=account.session?.user.id||'',canUpload=Boolean(actorId&&actorId===assignedDriverId&&['DRIVER','TRANSPORTER'].includes(account.session?.user.role||''));
 const [picked,setPicked]=useState<Picked|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[imageData,setImageData]=useState<string|null>(null),[opening,setOpening]=useState(false);
 const [notice,setNotice]=useState(''),[browserOpen,setBrowserOpen]=useState(false);
 const locked=useRef(false),generation=useRef(0),captureGeneration=useRef(0),focused=useRef(false),blocker=useRef({});
 const browserCapture=useRef<Capture|null>(null);
 const closeBrowserCamera=useCallback(()=>{captureGeneration.current++;browserCapture.current=null;setBrowserOpen(false);},[]);
 useFocusEffect(useCallback(()=>{focused.current=true;return()=>{
  focused.current=false;generation.current++;captureGeneration.current++;browserCapture.current=null;setBrowserOpen(false);setImageData(null);setPicked(null);
 };},[]));
 useEffect(()=>{
  const listener=AppState.addEventListener('change',state=>{
   if(state==='active')return;
   generation.current++;setImageData(null);setPicked(null);
   // An Android system camera temporarily backgrounds this activity.
   if(Platform.OS==='web')closeBrowserCamera();
  });
  return()=>listener.remove();
 },[closeBrowserCamera]);
 useEffect(()=>{const source=blocker.current;blockChatReading(source,Boolean(imageData)||browserOpen);return()=>blockChatReading(source,false);},[imageData,browserOpen]);
 useEffect(()=>()=>{if(Platform.OS==='web'&&picked?.file.webFile)URL.revokeObjectURL(picked.file.uri);},[picked]);
 const date=(value:string)=>routeReportTime(value,locale)+' EAT';
 const captureActive=(version:number)=>focused.current&&captureGeneration.current===version&&account.session?.user.id===actorId;

 async function choose(){
  if(locked.current||!canUpload)return;
  const version=++captureGeneration.current;
  locked.current=true;setBusy(true);onBusyChange?.(true);setError('');setNotice('');
  try{
   let mayCheckLocation=false;
   if(Platform.OS!=='web'){
    await requestNativeCameraPermission();
    if(!captureActive(version))return;
    mayCheckLocation=await requestPhotoLocationPermission();
   }
   if(!captureActive(version))return;
   const captureId=cargoPhotoCaptureId(await account.request(cargoPhotoCapturePath,cargoPhotoCaptureScope(vehicleId,routeId)));
   if(!captureActive(version))return;
   if(Platform.OS==='web'){
    browserCapture.current={id:captureId,generation:version};setBrowserOpen(true);return;
   }
   const file=await takeNativeCameraPhoto();
   if(!file||!captureActive(version))return;
   const location=mayCheckLocation?await capturePhotoObservation():undefined;
   if(captureActive(version))setPicked({file,captureId,location,actorId});
  }catch(caught){if(captureActive(version))setError(errorMessage(caught));}
  finally{locked.current=false;setBusy(false);onBusyChange?.(false);}
 }

 function browserCaptured(file:File,location?:PhotoObservation){
  const attempt=browserCapture.current;
  if(!attempt||locked.current||!captureActive(attempt.generation))return;
  browserCapture.current=null;setBrowserOpen(false);
  setPicked({file:{uri:URL.createObjectURL(file),name:file.name,type:file.type,size:file.size,webFile:file},captureId:attempt.id,location,actorId});
 }

 async function save(){
  if(locked.current||!picked||!canUpload||picked.actorId!==actorId)return;
  locked.current=true;setBusy(true);onBusyChange?.(true);setError('');setNotice('');
  try{
   const body=uploadBody(cargoPhotoUploadCommand(vehicleId,picked.captureId,routeId,picked.location),picked.file);
   await account.request('/api/capacity/cargo-space-photos',body);
   if(focused.current&&account.session?.user.id===actorId){setPicked(null);setNotice('Photo saved.');await query.reload();await onChanged?.();}
  }catch(caught){if(focused.current){
   if(caught instanceof ApiError&&['CARGO_PHOTO_CAPTURE_REQUIRED','CARGO_PHOTO_CAPTURE_EXPIRED','CARGO_PHOTO_OUTSIDE_LOCATION','CARGO_PHOTO_ROUTE_CHANGED'].includes(caught.code))setPicked(null);
   setError(errorMessage(caught));
  }}
  finally{locked.current=false;setBusy(false);onBusyChange?.(false);}
 }

 async function removePhoto(){
  if(locked.current||!canRemove||!query.data?.photo)return;
  locked.current=true;setBusy(true);onBusyChange?.(true);setError('');setNotice('');
  try{
   await account.request(cargoPhotoRemovePath(query.data.photo.contentPath),undefined,{method:'DELETE'});
   setImageData(null);setNotice('Photo removed.');await query.reload();await onChanged?.();
  }catch{setError('Could not remove the photo. Please try again.');}
  finally{locked.current=false;setBusy(false);onBusyChange?.(false);}
 }

 async function openPhoto(){
  const photo=query.data?.photo;
  if(locked.current||!photo)return;
  locked.current=true;setOpening(true);setError('');const version=++generation.current;
  try{
   const result=await account.request(cargoPhotoReadPath(photo.contentPath)) as {mimeType?:unknown;base64?:unknown};
   if(result.mimeType!=='image/jpeg'||typeof result.base64!=='string'||!result.base64||result.base64.length>photoSizeLimit)throw new Error('This photo cannot be opened.');
   if(focused.current&&generation.current===version&&(Platform.OS==='web'||AppState.currentState==='active'))setImageData(`data:image/jpeg;base64,${result.base64}`);
  }catch(caught){if(focused.current&&generation.current===version)setError(errorMessage(caught));}
  finally{locked.current=false;setOpening(false);}
 }

 const photo=query.data?.photo;
 const verification=photo?.captureVerification==='NEAR_REPORTED_LOCATION'?t('Near reported location'):photo?.captureVerification==='CAMERA_ONLY'?t('Location not checked'):'';
 return <View style={{gap:12}} testID="cargo-space-photo-section">
  {query.loading&&<LoadingSpinner accessibilityLabel={t('Loading photo')}/>}
  <ErrorText message={query.error?t(query.error):''}/>
  {!!query.error&&<Button secondary message="Refresh" onPress={()=>{void query.reload();void onChanged?.();}}/>}
  {query.data?.requests.length?<Copy message="New photo requested"/>:null}
  {!picked&&(photo?<View style={{gap:8}}><Copy>{t('Photo received {date}',{date:date(photo.receivedAt)})}</Copy>{!!verification&&<Copy>{t('Taken in app')} · {verification}</Copy>}<Button secondary message="Open photo" busy={opening} onPress={()=>{void openPhoto();}}/></View>:query.data?<Copy message="No photo yet"/>:null)}
  {canUpload&&!picked&&<><Copy message="If available, we privately check the photo location against the reported area."/><Button message="Take photo" busy={busy} disabled={browserOpen} onPress={()=>{void choose();}}/></>}
  {canUpload&&picked&&<View style={{gap:10}}><Image accessibilityLabel={t('Selected cargo space photo')} source={{uri:picked.file.uri}} resizeMode="contain" style={{width:'100%',height:170,borderRadius:10,borderWidth:1,borderColor:palette.border,backgroundColor:palette.canvas}}/><View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Button message="Save photo" busy={busy} onPress={()=>{void save();}}/></View><View style={{flex:1}}><Button secondary message="Cancel" disabled={busy} onPress={()=>setPicked(null)}/></View></View></View>}
  {canRemove&&query.data?.photo&&!picked&&<Button secondary message="Remove photo" disabled={busy||opening} onPress={()=>{void removePhoto();}}/>}
  {!!notice&&<Text accessibilityLiveRegion="polite" style={{color:palette.muted}}>{t(notice)}</Text>}
  <ErrorText message={error?t(error):''}/>
  {browserOpen&&<CargoPhotoBrowserCamera onCapture={browserCaptured} onClose={closeBrowserCamera}/>}
  <Modal visible={Boolean(imageData)} animationType="slide" onRequestClose={()=>setImageData(null)}><SafeAreaView style={{flex:1}}><Page><Title message="Cargo space photo"/><Button secondary message="Close photo" onPress={()=>setImageData(null)}/>{imageData?<Image accessibilityLabel={t('Cargo space photo')} source={{uri:imageData}} resizeMode="contain" style={{width:'100%',height:520}}/>:null}</Page></SafeAreaView></Modal>
 </View>;
}
