import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {AppState,Platform} from 'react-native';
import {requireOptionalNativeModule} from 'expo';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import {router,type Href} from 'expo-router';
import * as Storage from './storage';
import {apiRequest,ApiError} from '../api/http';
import {nativePushDestination} from '../../../../src/lib/native-push-destination';
import {nativePushRefresh} from './native-push-refresh';
import {nativePushPresentation} from './native-push-presentation';
import type {NativePushInput,NativePushControls,NativePushStatus} from './native-push-types';
import type {DevicePushToken} from 'expo-notifications';
const deviceKey='loadgistic.native.push.device.v1',enabledKey='loadgistic.native.push.enabled.v1',pendingKey='loadgistic.native.push.revocations.v1';
type Device={installationId:string;secret:string};
let writes=Promise.resolve();
function serial<T>(action:()=>Promise<T>):Promise<T>{const next=writes.then(action,action);writes=next.then(()=>undefined,()=>undefined);return next;}
async function device():Promise<Device>{return serial(async()=>{const raw=await Storage.getItemAsync(deviceKey);if(raw){const value=JSON.parse(raw) as Device;if(!/^[0-9a-f-]{36}$/.test(value.installationId)||!/^[a-f0-9]{64}$/.test(value.secret))throw Error('Could not confirm phone alerts.');return value;}
 const value={installationId:Crypto.randomUUID(),secret:Array.from(await Crypto.getRandomBytesAsync(32),byte=>byte.toString(16).padStart(2,'0')).join('')};await Storage.setItemAsync(deviceKey,JSON.stringify(value),{keychainAccessible:Storage.WHEN_UNLOCKED_THIS_DEVICE_ONLY});return value;});}
async function notifications(){if(Platform.OS!=='android'||Constants.expoConfig?.extra?.nativePushConfigured!==true||!requireOptionalNativeModule('ExpoPushTokenManager'))return null;return import('expo-notifications');}
async function remove(scope:'MEMBER'|'GUEST'|'ALL'){
 const raw=await Storage.getItemAsync(deviceKey);if(!raw)return;const value=JSON.parse(raw) as Device;
 await apiRequest('/api/mobile/notifications/devices',{body:{action:'REMOVE',...value,scope}});
}
export async function removeNativePushScope(scope:'MEMBER'|'GUEST'|'ALL'):Promise<void>{
 if(Platform.OS!=='android')return;
 await serial(async()=>{
  const pending=JSON.parse(await Storage.getItemAsync(pendingKey)||'[]') as string[];
  if(!pending.includes(scope))pending.push(scope);
  await Storage.setItemAsync(pendingKey,JSON.stringify(pending));
  try{await remove(scope);await Storage.setItemAsync(pendingKey,JSON.stringify(pending.filter(value=>value!==scope)));}catch{/* Retry before new registration. */}
 });
 const sdk=await notifications();if(!sdk)return;
 try{for(const item of await sdk.getPresentedNotificationsAsync()){
  const kind=item.request.content.data?.kind;
  if(scope==='ALL'||scope==='GUEST'&&kind==='BROKERAGE'||scope==='MEMBER'&&(kind==='SUPPORT'||kind==='HANDOVER'||kind==='CAPACITY'))await sdk.dismissNotificationAsync(item.request.identifier);
 }}catch{/* Scope revocation does not depend on OS tray availability. */}
}
async function clearPending(){await serial(async()=>{
 const pending=JSON.parse(await Storage.getItemAsync(pendingKey)||'[]') as string[];
 for(const scope of pending){if(!['MEMBER','GUEST','ALL'].includes(scope))throw Error('Could not confirm phone alerts.');await remove(scope as 'MEMBER'|'GUEST'|'ALL');}
 await Storage.deleteItemAsync(pendingKey);
});}
async function tokenWithin<T>(operation:Promise<T>):Promise<T>{let timer:ReturnType<typeof setTimeout>|undefined;try{return await Promise.race([operation,new Promise<T>((_resolve,reject)=>{timer=setTimeout(()=>reject(Error('PUSH_TOKEN_TIMEOUT')),15000);})]);}finally{clearTimeout(timer);}}
function deviceTokenKey(token:DevicePushToken){return token.type+':'+(typeof token.data==='string'?token.data:JSON.stringify(token.data));}
export function useNativePush(input:NativePushInput):NativePushControls{
 const latest=useRef(input),epoch=useRef(0),lock=useRef(false),again=useRef(false),pendingTap=useRef<unknown>(null),opening=useRef(false),handled=useRef(new Set<string>()),previousScopes=useRef({member:'',guest:''});
 const mounted=useRef(true),attemptRevision=useRef(0),legacyGuestCleanup=useRef(true),lastDeviceToken=useRef<DevicePushToken|null>(null),pendingDeviceToken=useRef<DevicePushToken|null>(null),expoToken=useRef<{key:string;token:string}|null>(null);
 const [status,setStatus]=useState<NativePushStatus>('OFF'),[optedIn,setOptedIn]=useState(false),[error,setError]=useState(''),[tapRevision,setTapRevision]=useState(0);
 useLayoutEffect(()=>{latest.current=input;},[input]);
 const scope=input.session?.user.id||'';
 const register=useCallback(async function registerNow(ask:boolean):Promise<void>{
  if(!mounted.current)return;
  if(lock.current){again.current=true;return;}lock.current=true;const version=epoch.current,attempt=++attemptRevision.current,member=latest.current.session;let attemptedTokenKey='';
  const currentAttempt=()=>mounted.current&&version===epoch.current&&attempt===attemptRevision.current&&latest.current.session?.user.id===member?.user.id&&latest.current.session?.accessToken===member?.accessToken;
  try{
   // Keep opt-out available offline, even if an earlier removal still needs to reach the server.
   let enabledPreference=await Storage.getItemAsync(enabledKey)==='true';
   if(!currentAttempt())return;
   setOptedIn(enabledPreference);
   await clearPending();const sdk=await notifications();if(!currentAttempt())return;setError('');
   if(ask&&sdk){
    await Storage.setItemAsync(enabledKey,'true');if(!currentAttempt())return;
    enabledPreference=true;setOptedIn(true);
   }
   if(!sdk){setStatus('UNAVAILABLE');return;}
   if(!enabledPreference){setStatus('OFF');return;}
   const current=latest.current;if(current.busy||!current.guestReady)return;
   const scopes={member:current.session?.user.id||'',guest:''};
   if(!scopes.member||previousScopes.current.member&&previousScopes.current.member!==scopes.member)await removeNativePushScope('MEMBER');
   // Retire an old guest binding once, retaining durable failed revocations.
   // A MEMBER renewal must not repeatedly remove an already absent scope.
   if(legacyGuestCleanup.current||previousScopes.current.guest&&previousScopes.current.guest!==scopes.guest){await removeNativePushScope('GUEST');legacyGuestCleanup.current=false;}
   previousScopes.current=scopes;
   if(!current.session){setStatus('OFF');return;}
   setStatus('BUSY');await sdk.setNotificationChannelAsync('loadgistic-updates',{name:'Loadgistic updates',importance:sdk.AndroidImportance.HIGH,lockscreenVisibility:sdk.AndroidNotificationVisibility.PRIVATE});
   let permission=await sdk.getPermissionsAsync();if(ask&&permission.status!=='granted'&&permission.canAskAgain)permission=await sdk.requestPermissionsAsync();
   if(permission.status!=='granted'){await removeNativePushScope('ALL');if(version===epoch.current)setStatus('DENIED');return;}
   if(!currentAttempt())return;
   const projectId=Constants.expoConfig?.extra?.eas?.projectId;
   if(projectId!=='a2d7e0a9-2fe4-4188-804e-40d8c3486ac7')throw Error('Could not confirm phone alerts.');
   const value=await device();
   if(!currentAttempt())return;
   const token=await tokenWithin((async()=>{
    // Android emits a token event even for getDevicePushTokenAsync. Consume
    // the supplied event token and pass it through to Expo instead of fetching
    // it recursively from inside that same listener.
    const fetched=pendingDeviceToken.current||await sdk.getDevicePushTokenAsync();
    if(!currentAttempt())throw Error('PUSH_REGISTRATION_CHANGED');
    const native=pendingDeviceToken.current||fetched;
    attemptedTokenKey=deviceTokenKey(native);lastDeviceToken.current=native;
    if(pendingDeviceToken.current&&deviceTokenKey(pendingDeviceToken.current)===attemptedTokenKey)pendingDeviceToken.current=null;
    if(expoToken.current?.key===attemptedTokenKey)return expoToken.current.token;
    const next=(await sdk.getExpoPushTokenAsync({projectId,devicePushToken:native})).data;
    if(!currentAttempt())throw Error('PUSH_REGISTRATION_CHANGED');
    expoToken.current={key:attemptedTokenKey,token:next};return next;
   })());
   if(!currentAttempt())return;
   if(pendingDeviceToken.current&&deviceTokenKey(pendingDeviceToken.current)!==attemptedTokenKey)return;
   const body={action:'REGISTER',...value,token,locale:current.locale,capacityReview:true};
   const enabled=(value:unknown)=>Boolean(value&&typeof value==='object'&&(value as {ok?:unknown;deliveryEnabled?:unknown}).ok===true&&(value as {deliveryEnabled?:unknown}).deliveryEnabled===true);
   let deliveryReady=true;
   if(current.session)deliveryReady=enabled(await current.request('/api/mobile/notifications/devices',body))&&deliveryReady;
   if(!currentAttempt())return;
   setStatus(deliveryReady?'ON':'UNAVAILABLE');if(!deliveryReady)setError('Phone delivery is being set up. In-app updates still work.');
  }catch{if(currentAttempt()){setStatus('UNAVAILABLE');setError('Phone alerts could not connect. In-app updates still work.');}}
  finally{
   if(attemptRevision.current===attempt)attemptRevision.current++;
   lock.current=false;
   const rotated=!!attemptedTokenKey&&!!pendingDeviceToken.current&&deviceTokenKey(pendingDeviceToken.current)!==attemptedTokenKey;
   if(mounted.current&&(again.current||rotated)){again.current=false;void registerNow(false);}
  }
 },[]);
 useEffect(()=>{
  const advance=()=>{epoch.current++;};advance();const version=epoch.current;
  // Coalesce scope/locale/session commits before updating the external SDK.
  queueMicrotask(()=>{if(epoch.current===version)void register(false);});
  const subscription=AppState.addEventListener('change',state=>{if(state==='active'){void register(false);if(pendingTap.current)setTapRevision(value=>value+1);}});
  return()=>{advance();subscription.remove();};
 },[scope,input.busy,input.guestReady,input.locale,input.session?.accessToken,register]);
 useEffect(()=>{
  mounted.current=true;let disposed=false;const subscriptions:{remove:()=>void}[]=[];
  void notifications().then(sdk=>{if(!sdk||disposed)return;
   sdk.setNotificationHandler({handleNotification:async()=>nativePushPresentation(AppState.currentState)});
   const receive=(value:unknown)=>{pendingTap.current=value;setTapRevision(revision=>revision+1);};
   const readLastTap=()=>{
    const response=sdk.getLastNotificationResponse();
    if(response)receive(response.notification.request.content.data);
   };
   readLastTap();
   subscriptions.push(AppState.addEventListener('change',state=>{if(state==='active')readLastTap();}));
   subscriptions.push(sdk.addNotificationResponseReceivedListener(response=>receive(response.notification.request.content.data)),sdk.addNotificationReceivedListener(()=>nativePushRefresh()),sdk.addPushTokenListener(token=>{
    if(disposed||lastDeviceToken.current&&deviceTokenKey(lastDeviceToken.current)===deviceTokenKey(token))return;
    lastDeviceToken.current=token;pendingDeviceToken.current=token;
    // The active flight will pick up only the newest real rotation afterward.
    if(!lock.current)void register(false);
   }));
  }).catch(()=>setStatus('UNAVAILABLE'));
  return()=>{mounted.current=false;disposed=true;for(const subscription of subscriptions)subscription.remove();};
 },[register]);
 useEffect(()=>{
  if(opening.current||!pendingTap.current||input.busy||!input.guestReady)return;
  const value=pendingTap.current,target=nativePushDestination(value),data=value as {kind?:string;sourceId?:string;eventId?:string};
  if(!target||!data.eventId||handled.current.has(data.eventId)){pendingTap.current=null;return;}
  if(!input.session){router.navigate('/account');return;}
  opening.current=true;const version=epoch.current;let finished=false;
  void (async()=>{try{
   if(data.kind==='CAPACITY'){
    const value=await input.request('/api/mobile/capacity') as {reviews?:{vehicleId:string}[]};
    if(!value.reviews?.some(task=>task.vehicleId===data.sourceId))throw Error('CAPACITY_REVIEW_UNAVAILABLE');
   }else await input.request(data.kind==='SUPPORT'?'/api/mobile/support/'+data.sourceId:'/api/mobile/shipments/'+data.sourceId);
   if(version!==epoch.current)return;
   router.navigate(target as Href);latest.current.onOpen?.();nativePushRefresh();finished=true;
  }catch(error){if(version!==epoch.current)return;
   const temporary=error instanceof ApiError&&(error.status===0||error.status===429||error.status>=500);
   setError(temporary?'Could not open this update. Reconnect and try again.':'This update is no longer available to you.');finished=!temporary;
  }
  finally{
   opening.current=false;
   if(finished){
    handled.current.add(data.eventId!);if(handled.current.size>100)handled.current.delete(handled.current.values().next().value!);
    if(pendingTap.current===value){pendingTap.current=null;const sdk=await notifications();await sdk?.clearLastNotificationResponseAsync().catch(()=>{});}
   }
   if(pendingTap.current&&(pendingTap.current!==value||version!==epoch.current))setTapRevision(revision=>revision+1);
  }})();
 },[tapRevision,input]);
 const toggle=useCallback(async()=>{
  if(lock.current)return;
  if(optedIn){await Storage.setItemAsync(enabledKey,'false');setOptedIn(false);await removeNativePushScope('ALL');const sdk=await notifications();await sdk?.dismissAllNotificationsAsync().catch(()=>{});setStatus('OFF');setError('');}
  else await register(true);
 },[optedIn,register]);
 return {status,optedIn,error,toggle};
}
