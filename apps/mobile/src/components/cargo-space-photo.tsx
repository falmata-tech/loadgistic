import {routeReportTime} from '../../../../src/lib/capacity-space-estimate.js';
import {useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Image,Modal,Platform,Text,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {SafeAreaView} from 'react-native-safe-area-context';
import {cargoPhotoCollectionPath,cargoPhotoReadPath,cargoPhotoRemovePath,cargoPhotoUploadCommand} from '../api/cargo-space-photo-path';
import {uploadLimit} from '../api/upload';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import {blockChatReading} from '../session/chat-visibility';
import {useAccount} from '../session/provider';
import {uploadBody} from './private-file';
import {Button,Copy,ErrorText,LoadingSpinner,Page,Title,palette} from './ui';
import {Choices} from './choices';
import {WorkspaceSection} from './workspace-section';

type Photo={id:string;vehicleId:string;receivedAt:string;cameraCapturedAt?:string|null;source:'CAMERA'|'UPLOAD';contentPath:string};
type PhotoRoute={id:string;label:string;current:boolean;pending:boolean;starts?:string|null};
type PhotoSummary={routes?:PhotoRoute[];photo:Photo|null;requests:{id:string;workspaceId:string;requestedAt:string}[]};
type Picked={asset:ImagePicker.ImagePickerAsset;source:'CAMERA'|'UPLOAD';capturedAt?:string;actorId:string};
const imageTypes=['image/jpeg','image/png','image/webp'];
const photoSizeLimit=Math.ceil(uploadLimit/3)*4;
const errorMessage=(error:unknown)=>error instanceof Error?error.message:'Could not save the photo. Please try again.';

export function CargoSpacePhoto({vehicleId,assignedDriverId,canRemove=false,inSheet=false,onBusyChange}:{vehicleId:string;assignedDriverId:string;canRemove?:boolean;inSheet?:boolean;onBusyChange?:(busy:boolean)=>void}){
 const actorId=useAccount().session?.user.id||'';
 // A different actor, vehicle or assignment must never inherit a picked image.
 const panel=<PhotoScope key={`${actorId}:${vehicleId}:${assignedDriverId}`} vehicleId={vehicleId} assignedDriverId={assignedDriverId} canRemove={canRemove} onBusyChange={onBusyChange}/>;
 return inSheet?panel:<WorkspaceSection message="Cargo space photo" icon="camera">{panel}</WorkspaceSection>;
}

type ScopeProps={vehicleId:string;assignedDriverId:string;canRemove:boolean;onBusyChange?:(busy:boolean)=>void};
type PhotoQuery=ReturnType<typeof useAccountQuery<PhotoSummary>>;
function PhotoScope(props:ScopeProps){
 const summary=useAccountQuery<PhotoSummary>(cargoPhotoCollectionPath(props.vehicleId));
 const {t,locale}=useLanguage();
 const [choice,setChoice]=useState<string|null>(null),[choosing,setChoosing]=useState(false),[busy,setBusy]=useState(false);
 const routes=summary.data?.routes||[];
 const suggested=summary.data?.requests.length?'':routes.find(r=>r.pending)?.id||(summary.data?.photo?'':routes.find(r=>r.current)?.id)||'';
 const selectedId=choice??suggested;
 const route=routes.find(r=>r.id===selectedId);
 const options=routes.map((r,index)=>({id:r.id,label:(r.current?t('Current route'):t('Planned route')+' '+(index+(routes[0]?.current?0:1)))+' · '+r.label+(r.starts?' · '+routeReportTime(r.starts,locale)+' EAT':'')+(r.pending?' · '+t('Photo requested'):'')}));
 const general={id:'',label:t('General vehicle photo')};
 const busyChanged=(value:boolean)=>{if(value)setChoice(selectedId||'');setBusy(value);props.onBusyChange?.(value);};
 return <View style={{gap:10}}>
  {routes.length>0&&<><Copy message="Photo for"/><Button secondary label={options.find(option=>option.id===route?.id)?.label||general.label} disabled={busy} onPress={()=>setChoosing(!choosing)}/>
   {choosing&&<Choices options={[general,...options]} value={route?.id||''} onChange={value=>{setChoice(value);setChoosing(false);}} disabled={busy}/>}</>}
  {route?<RoutePhotoPanel key={route.id} {...props} routeId={route.id} onBusyChange={busyChanged} onChanged={summary.reload}/>:<PhotoPanel key="vehicle" {...props} query={summary} onBusyChange={busyChanged}/>}
 </View>;
}
function RoutePhotoPanel(props:ScopeProps&{routeId:string;onChanged:()=>Promise<void>}){
 const query=useAccountQuery<PhotoSummary>(cargoPhotoCollectionPath(props.vehicleId,props.routeId));
 return <PhotoPanel {...props} query={query}/>;
}
function PhotoPanel({vehicleId,assignedDriverId,canRemove,onBusyChange,query,onChanged,routeId}:ScopeProps&{query:PhotoQuery;onChanged?:()=>Promise<void>;routeId?:string}){
 const {t,locale}=useLanguage(),account=useAccount();
 const actorId=account.session?.user.id||'',canUpload=Boolean(actorId&&actorId===assignedDriverId&&['DRIVER','TRANSPORTER'].includes(account.session?.user.role||''));
 const [picked,setPicked]=useState<Picked|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[imageData,setImageData]=useState<string|null>(null),[opening,setOpening]=useState(false);
 const [notice,setNotice]=useState('');
 const locked=useRef(false),generation=useRef(0),focused=useRef(false),blocker=useRef({});
 useFocusEffect(useCallback(()=>{focused.current=true;return()=>{focused.current=false;generation.current++;setImageData(null);setPicked(null);};},[]));
 useEffect(()=>{const listener=AppState.addEventListener('change',state=>{if(state!=='active'){generation.current++;setImageData(null);}});return()=>listener.remove();},[]);
 useEffect(()=>{const source=blocker.current;blockChatReading(source,Boolean(imageData));return()=>blockChatReading(source,false);},[imageData]);
 const date=(value:string)=>routeReportTime(value,locale)+' EAT';

 async function choose(source:'CAMERA'|'UPLOAD'){
  if(locked.current||!canUpload)return;
  locked.current=true;setBusy(true);setError('');setNotice('');
  try{
   // Web pickers must open directly from the button press to retain user activation.
   if(source==='CAMERA'&&Platform.OS!=='web'){
    const permission=await ImagePicker.requestCameraPermissionsAsync();
    if(!permission.granted)throw new Error('Allow camera access to take a photo.');
   }
   const options:ImagePicker.ImagePickerOptions={mediaTypes:['images'],allowsEditing:false,quality:0.75,exif:false,base64:false};
   const result=source==='CAMERA'?await ImagePicker.launchCameraAsync(options):await ImagePicker.launchImageLibraryAsync(options);
   if(result.canceled)return;
   const asset=result.assets[0];
   if(!asset||asset.type&&asset.type!=='image'||asset.mimeType&&!imageTypes.includes(asset.mimeType)||asset.fileSize&&asset.fileSize>uploadLimit)throw new Error('Choose a JPG, PNG or WebP photo under 4 MB.');
   if(focused.current&&account.session?.user.id===actorId)setPicked({asset,source,actorId,...source==='CAMERA'?{capturedAt:new Date().toISOString()}:{}});
  }catch(caught){if(focused.current)setError(errorMessage(caught));}
  finally{locked.current=false;setBusy(false);}
 }

 async function save(){
  if(locked.current||!picked||!canUpload||picked.actorId!==actorId)return;
  locked.current=true;setBusy(true);onBusyChange?.(true);setError('');setNotice('');
  try{
   const {asset,source,capturedAt}=picked;
   const body=uploadBody(cargoPhotoUploadCommand(vehicleId,source,capturedAt,routeId),{uri:asset.uri,name:asset.fileName||`cargo-space-${Date.now()}.jpg`,type:asset.mimeType||asset.file?.type||'',size:asset.fileSize||asset.file?.size||0,webFile:asset.file});
   await account.request('/api/capacity/cargo-space-photos',body);
   if(focused.current&&account.session?.user.id===actorId){setPicked(null);setNotice('Photo saved.');await query.reload();await onChanged?.();}
  }catch(caught){if(focused.current)setError(errorMessage(caught));}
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

 return <View style={{gap:12}} testID="cargo-space-photo-section">
  {query.loading&&<LoadingSpinner accessibilityLabel={t('Loading photo')}/>}
  <ErrorText message={query.error?t(query.error):''}/>
  {!!query.error&&<Button secondary message="Refresh" onPress={()=>{void query.reload();void onChanged?.();}}/>}
  {query.data?.requests.length?<Copy message="New photo requested"/>:null}
  {!picked&&(query.data?.photo?<View style={{gap:8}}><Copy>{t('Photo received {date}',{date:date(query.data.photo.receivedAt)})}</Copy><Button secondary message="Open photo" busy={opening} onPress={()=>{void openPhoto();}}/></View>:query.data?<Copy message="No photo yet"/>:null)}
  {canUpload&&!picked&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><View style={{flexGrow:1,minWidth:130}}><Button message="Take photo" busy={busy} onPress={()=>{void choose('CAMERA');}}/></View><View style={{flexGrow:1,minWidth:130}}><Button secondary message="Choose photo" disabled={busy} onPress={()=>{void choose('UPLOAD');}}/></View></View>}
  {canUpload&&picked&&<View style={{gap:10}}><Image accessibilityLabel={t('Selected cargo space photo')} source={{uri:picked.asset.uri}} resizeMode="contain" style={{width:'100%',height:170,borderRadius:10,borderWidth:1,borderColor:palette.border,backgroundColor:palette.canvas}}/><View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Button message="Save photo" busy={busy} onPress={()=>{void save();}}/></View><View style={{flex:1}}><Button secondary message="Cancel" disabled={busy} onPress={()=>setPicked(null)}/></View></View></View>}
  {canRemove&&query.data?.photo&&!picked&&<Button secondary message="Remove photo" disabled={busy||opening} onPress={()=>{void removePhoto();}}/>}
  {!!notice&&<Text accessibilityLiveRegion="polite" style={{color:palette.muted}}>{t(notice)}</Text>}
  <ErrorText message={error?t(error):''}/>
  <Modal visible={Boolean(imageData)} animationType="slide" onRequestClose={()=>setImageData(null)}><SafeAreaView style={{flex:1}}><Page><Title message="Cargo space photo"/><Button secondary message="Close photo" onPress={()=>setImageData(null)}/>{imageData?<Image accessibilityLabel={t('Cargo space photo')} source={{uri:imageData}} resizeMode="contain" style={{width:'100%',height:520}}/>:null}</Page></SafeAreaView></Modal>
 </View>;
}
