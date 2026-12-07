import {useEffect,useRef,useState} from 'react';
import {Modal,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {browserCameraLocation,browserCameraPhoto,stopPhotoCamera} from '../../../../src/lib/cargo-space-photo/browser-capture.js';
import type {PhotoObservation} from '../location/photo-observation';
import {useLanguage} from '../localization/provider';
import {Button,ErrorText,LoadingSpinner,Page,Title,palette} from './ui';
import type {CargoPhotoBrowserCameraProps} from './cargo-photo-browser-camera';

export function CargoPhotoBrowserCamera({onCapture,onClose,checkLocation=true}:CargoPhotoBrowserCameraProps){
 const {t}=useLanguage();
 const video=useRef<HTMLVideoElement>(null),lifecycle=useRef<AbortController|null>(null),stream=useRef<MediaStream|null>(null),taking=useRef(false);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const operation=new AbortController();
  lifecycle.current=operation;
  const view=video.current;
  async function start(){
   if(!navigator.mediaDevices?.getUserMedia||!view)throw Error();
   const opened=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(operation.signal.aborted){stopPhotoCamera(opened);return;}
   stream.current=opened;
   view.srcObject=opened;
   await view.play();
  }
  void start().catch((problem:unknown)=>{if(!operation.signal.aborted){
   stopPhotoCamera(stream.current);stream.current=null;
   setError(problem instanceof Error&&problem.name==='NotAllowedError'?'Allow camera access in your browser to take a photo.':'Could not open the camera. Try again or use the Loadgistic mobile app.');
  }});
  return()=>{operation.abort();stopPhotoCamera(stream.current);stream.current=null;if(view)view.srcObject=null;};
 },[attempt]);

 async function capture(){
  const live=video.current,signal=lifecycle.current?.signal;
  if(!ready||taking.current||!live||!signal||signal.aborted)return;
  taking.current=true;setBusy(true);setError('');
  try{
   const shutterAt=Date.now(),file=browserCameraPhoto(live) as Promise<File>;
   stopPhotoCamera(stream.current);stream.current=null;
   const location=checkLocation?browserCameraLocation(shutterAt,signal) as Promise<PhotoObservation|undefined>:undefined;
   const result=await Promise.all([file,location]);
   if(!signal.aborted)onCapture(...result);
  }catch{if(!signal.aborted)setError('Could not take the photo. Try again.');}
  finally{taking.current=false;if(!signal.aborted)setBusy(false);}
 }

 return <Modal visible animationType="slide" onRequestClose={onClose}>
  <SafeAreaView style={{flex:1}}><Page>
   <Title message={checkLocation?'Cargo space photo':'Shipment photo proof'}/>
   {!ready&&!error&&<LoadingSpinner accessibilityLabel={t('Opening camera…')}/>}
   <video ref={video} muted playsInline autoPlay onCanPlay={()=>setReady(true)} aria-label={t('Live camera preview')} style={{display:'block',width:'100%',maxHeight:'45vh',borderRadius:10,background:palette.ink}}/>
   <ErrorText message={error?t(error):''}/>
   <View style={{gap:8}}>
    {error?<Button message="Try camera again" onPress={()=>{setError('');setReady(false);setAttempt(value=>value+1);}}/>:
     <Button message="Capture photo" busy={busy} disabled={!ready} onPress={()=>{void capture();}}/>}
    <Button secondary message="Cancel" onPress={onClose}/>
   </View>
  </Page></SafeAreaView>
 </Modal>;
}
