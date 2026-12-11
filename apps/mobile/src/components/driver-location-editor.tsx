import {localizedSavedUpdate} from '../../../../src/lib/i18n/update-label.js';
import {useRef,useState} from 'react';
import { AppState, Platform, Pressable, Text, View } from 'react-native';
import {AppIcon} from './app-icon';
import { Button, Card, Copy, ErrorText, palette, LoadingSpinner } from './ui';
import {useLanguage} from '../localization/provider';
import {useAccountQuery} from '../hooks/account-query';
import {useAccount} from '../session/provider';
import {privacyRadii} from '../location/privacy';
import {captureCapacityLocation} from '../location/capture';
import type {CapacityTruck} from '../api/capacity';
import {ApiError} from '../api/response';
import {parseDriverLocationSelection,type DriverLocationSelection,type LocationSource} from '../../../../src/lib/telematics-workspace';
import {locationSourceKind} from '../../../../src/lib/location-source.js';

type Selection=DriverLocationSelection;

export function DriverLocationEditor({truck,onSaved,onBusy}:{truck:CapacityTruck;onSaved:()=>void;onBusy?:(busy:boolean)=>void}){
 const {t}=useLanguage();
 const {data,error,loading,reload}=useAccountQuery<unknown>(`/api/mobile/capacity/manual-location?vehicleId=${encodeURIComponent(truck.id)}`);
 let selection:Selection|null=null,invalid='';
 if(data!=null)try{selection=parseDriverLocationSelection(data,truck.id);}catch{invalid=t('Location details changed. Close and reopen this editor.');}
 return <View style={{gap:14,minHeight:280}}>
  {loading&&<LoadingSpinner accessibilityLabel={t('Loading location settings')}/>}
  <ErrorText message={error?t(error):invalid}/>
  {!!(error||invalid)&&<Button secondary message="Refresh" onPress={()=>{void reload();}}/>}
  {selection&&<LocationForm key={`${selection.vehicleId}:${selection.revision}`} truck={truck} selection={selection} onSaved={onSaved} onBusy={onBusy} reload={reload}/>}
 </View>;
}

function LocationForm({truck,selection,onSaved,onBusy,reload}:{truck:CapacityTruck;selection:Selection;onSaved:()=>void;onBusy?:(busy:boolean)=>void;reload:()=>Promise<void>}){
 const {t}=useLanguage(),account=useAccount();
 const [source,setSource]=useState<LocationSource>(selection.source),[radius,setRadius]=useState(privacyRadii.includes(selection.precisionKm)?selection.precisionKm:10);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[sourceSaved,setSourceSaved]=useState(false);
 const [reconnectPrompt,setReconnectPrompt]=useState<{actorId:string;vehicleId:string}|null>(null),saving=useRef(false);
 const canPhone=selection.canSetPhoneLocation&&selection.canChangeLocationSource;
 const actorId=account.session?.user.id;
 const canReconnect=canPhone&&reconnectPrompt?.actorId===actorId&&reconnectPrompt?.vehicleId===truck.id;
 const sourceName=(value:LocationSource)=>t(value==='GPS'?'GPS device':value==='MOBILE'?'Driver’s phone':'Choose GPS or Phone');
 async function save(reconnect=false){
  if(saving.current)return;
  if(source==='MOBILE'&&!canPhone)return setError(t('This vehicle is no longer assigned to you.'));
  if(source!=='MOBILE')return;
  if(reconnect&&(!canReconnect||!actorId||Platform.OS==='web'))return;
  saving.current=true;setBusy(true);onBusy?.(true);setError('');
  let connectedDuringSave=false,selectedDuringSave=false,reporting=false;
  const requireForeground=()=>{
   if(AppState.currentState!=='active')throw new Error(t('Location sharing paused. Return to this screen and try again.'));
  };
  try{
   // Permission comes first. The report must be observed after the saved source change.
   const fix=await captureCapacityLocation(radius,true,async()=>{
    requireForeground();
    if(!sourceSaved){
     await account.request('/api/mobile/fleet/devices',{action:'SOURCE',input:{vehicleId:truck.id,source,expectedRevision:selection.revision,precisionKm:radius}});
     selectedDuringSave=true;
     setSourceSaved(true);
    }
    requireForeground();
   },reconnect&&actorId?{vehicleId:truck.id,actorId,assertForeground:requireForeground,onConnected:()=>{connectedDuringSave=true;}}:undefined);
   requireForeground();
   reporting=true;
   await account.request('/api/mobile/capacity',{action:'LOCATION',vehicleId:truck.id,...fix});
   onSaved();
  }catch(error){
   if(!reconnect&&actorId&&Platform.OS!=='web'&&!selectedDuringSave&&!reporting&&error instanceof ApiError&&error.status===409&&
      (error.code==='PHONE_LOCATION_SUPERSEDED'||error.code==='PHONE_LOCATION_IN_USE'))setReconnectPrompt({actorId,vehicleId:truck.id});
   else if(connectedDuringSave)setError(t('Phone connected, but the location was not shared. Refresh and try again.'));
   else setError(selectedDuringSave||reporting?t('Phone source saved, but the location was not shared. Try again.'):error instanceof Error?t(error.message):t('Could not update location. Try again.'));
  }
  finally{if(reconnect)setReconnectPrompt(null);saving.current=false;setBusy(false);onBusy?.(false);}
 }
 if(canReconnect)return <Card>
  <Text accessibilityRole="header" style={{fontSize:16,fontWeight:'700',color:palette.ink}}>{t('Connect this phone?')}</Text>
  <Copy message="If another phone is connected, it will stop sending this vehicle’s location. Check active shipments in Tracking after connecting."/>
  <Button message="Connect this phone" busy={busy} onPress={()=>{void save(true);}}/>
  <Button secondary message="Cancel" disabled={busy} onPress={()=>setReconnectPrompt(null)}/>
 </Card>;
 return <View style={{gap:14}}>
  <View style={{padding:12,borderRadius:12,backgroundColor:palette.canvas,gap:3}}><Text style={{fontSize:12,color:palette.muted}}>{t('Capacity map location')}</Text><Text style={{fontSize:16,fontWeight:'700',color:palette.ink}}>{sourceName(selection.source)}</Text>{selection.source!==null&&locationSourceKind(truck.publishedLocationSource)&&!!truck.location?.updatedAt&&<Text style={{fontSize:12,color:palette.muted}}>{localizedSavedUpdate(truck.location.updatedAt,t,'location')}</Text>}</View>
  <Text style={{fontSize:15,fontWeight:'700',color:palette.ink}}>{t('Location source')}</Text>
  {canPhone&&<SourceChoice label={t('Driver’s phone')} detail={t('Phone location updates while Home is open.')} icon="phone" selected={source==='MOBILE'} disabled={busy} onPress={()=>{if(sourceSaved)setError(t('Refresh location settings before changing the source.'));else setSource('MOBILE');}}/>}
  {canPhone&&<><Text style={{fontSize:14,fontWeight:'700',color:palette.ink}}>{t('Shared location accuracy')}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{privacyRadii.map(value=><Pressable key={value} accessibilityRole="radio" accessibilityLabel={`${value} km`} accessibilityState={{checked:radius===value,disabled:busy||sourceSaved}} aria-checked={radius===value} aria-disabled={busy||sourceSaved} disabled={busy||sourceSaved} onPress={()=>setRadius(value)} style={{minWidth:56,minHeight:44,borderRadius:10,borderWidth:1,borderColor:radius===value?palette.blue:palette.border,backgroundColor:radius===value?'#eaf1ff':'#fff',alignItems:'center',justifyContent:'center'}}><Text style={{color:palette.ink,fontWeight:radius===value?'700':'500'}}>{value} km</Text></Pressable>)}</View></>}
  <Copy message="Capacity shows an approximate area. Active shipment Tracking and the provider’s GPS can continue separately."/>
  <ErrorText message={error}/>{!!error&&<Button secondary message="Refresh location settings" disabled={busy} onPress={()=>{void reload();}}/>}
  {canPhone&&<Button message="Use phone location" busy={busy} disabled={source!=='MOBILE'} onPress={()=>{void save();}}/>}
 </View>;
}

function SourceChoice({label,detail,icon,selected,disabled,onPress}:{label:string;detail:string;icon:'phone';selected:boolean;disabled:boolean;onPress:()=>void}){
 return <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{checked:selected,disabled}} aria-checked={selected} aria-disabled={disabled} disabled={disabled} onPress={onPress} style={{minHeight:68,padding:12,borderWidth:1.5,borderColor:selected?palette.blue:palette.border,borderRadius:12,backgroundColor:selected?palette.blueSoft:'#fff',flexDirection:'row',alignItems:'center',gap:12}}><AppIcon name={icon} size={20} color={selected?palette.blue:palette.muted}/><View style={{flex:1,gap:3}}><Text style={{fontSize:15,fontWeight:'700',color:palette.ink}}>{label}</Text><Text style={{fontSize:12,lineHeight:17,color:palette.muted}}>{detail}</Text></View></Pressable>;
}
