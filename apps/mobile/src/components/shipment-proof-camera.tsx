import {useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Image,Platform,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {readPhotoCaptureId} from '../api/photo-capture';
import {useLanguage} from '../localization/provider';
import {blockChatReading} from '../session/chat-visibility';
import {useAccount} from '../session/provider';
import {CargoPhotoBrowserCamera} from './cargo-photo-browser-camera';
import {requestNativeCameraPermission,takeNativeCameraPhoto} from './native-camera-photo';
import type {SelectedFile} from './private-file';
import {Button,ErrorText,palette} from './ui';

export type ShipmentPhotoProof={id:string;file:SelectedFile};
type Props={shipmentId:string;status:'LOADING'|'UNLOADING';proof:ShipmentPhotoProof|null;onChange:(proof:ShipmentPhotoProof|null)=>void;disabled:boolean};

export function ShipmentProofCamera({shipmentId,status,proof,onChange,disabled}:Props){
 const account=useAccount(),{t}=useLanguage();
 const [browserId,setBrowserId]=useState(''),[error,setError]=useState(''),[opening,setOpening]=useState(false);
 const active=useRef(false),attempt=useRef(0),lock=useRef(false),chatBlocker=useRef({});
 const cancel=useCallback(()=>{attempt.current++;setBrowserId('');},[]);
 useFocusEffect(useCallback(()=>{
  active.current=true;setOpening(lock.current);
  return()=>{active.current=false;cancel();};
 },[cancel]));
 useEffect(()=>{
  if(Platform.OS!=='web')return;
  const subscription=AppState.addEventListener('change',state=>{if(state!=='active')cancel();});
  return()=>subscription.remove();
 },[cancel]);
 useEffect(()=>{const source=chatBlocker.current;blockChatReading(source,!!browserId);return()=>blockChatReading(source,false);},[browserId]);
 const preview=proof?.file.webFile?proof.file.uri:null;
 useEffect(()=>()=>{if(Platform.OS==='web'&&preview)URL.revokeObjectURL(preview);},[preview]);

 async function open(){
  if(lock.current||disabled||browserId)return;
  lock.current=true;setOpening(true);setError('');
  const version=++attempt.current;
  const current=()=>active.current&&version===attempt.current;
  try{
   if(Platform.OS!=='web')await requestNativeCameraPermission();
   if(!current())return;
   const id=readPhotoCaptureId(await account.request('/api/tracking/shipment-proof/capture',{shipmentId,status}));
   if(!current())return;
   if(Platform.OS==='web'){setBrowserId(id);return;}
   const file=await takeNativeCameraPhoto();
   if(file&&current())onChange({id,file});
  }catch(problem){if(current())setError(problem instanceof Error?problem.message:'Could not start the camera. Please try again.');}
  finally{lock.current=false;if(active.current)setOpening(false);}
 }

 function browserCaptured(file:File){
  if(!active.current||!browserId)return;
  onChange({id:browserId,file:{uri:URL.createObjectURL(file),name:file.name,type:file.type,size:file.size,webFile:file}});
  cancel();
 }

 return <View style={{gap:8}} testID="shipment-proof-camera">
  {proof?<>
   <Image accessibilityLabel={t('Selected proof photo')} source={{uri:proof.file.uri}} resizeMode="contain" style={{width:'100%',height:152,borderRadius:10,borderWidth:1,borderColor:palette.border,backgroundColor:palette.canvas}}/>
   <Button secondary message="Retake photo" disabled={disabled} onPress={()=>onChange(null)}/>
  </>:<Button message="Take photo" busy={opening} disabled={disabled||!!browserId} onPress={()=>{void open();}}/>}
  <ErrorText message={error?t(error):''}/>
  {!!browserId&&<CargoPhotoBrowserCamera checkLocation={false} onCapture={browserCaptured} onClose={cancel}/>}
 </View>;
}
