import * as Location from 'expo-location';
import {Platform} from 'react-native';
import { capacityLocation, type ApproximateFix } from './privacy';
import {authorizedForegroundCapture} from './foreground-permission';
import {preparePhoneLocation,reconnectPhoneLocation} from './phone-installation';
import {phoneObservation} from './phone-observation';
type ConfirmedPhoneReconnect={vehicleId:string;actorId:string;assertForeground:()=>void;onConnected:()=>void};
export async function captureCapacityLocation(radius: number, requestPermission = true, ready?:()=>void|Promise<void>, reconnect?:ConfirmedPhoneReconnect): Promise<ApproximateFix> {
  return captureLocation(radius,requestPermission,ready,true,reconnect);
}
/** Account-free nearby search reads an area without enrolling a truck phone. */
export async function captureNearbyLocation(radius:number,requestPermission=true):Promise<ApproximateFix>{return captureLocation(radius,requestPermission,undefined,false);}
async function captureLocation(radius:number,requestPermission:boolean,ready:(()=>void|Promise<void>)|undefined,registered:boolean,reconnect?:ConfirmedPhoneReconnect):Promise<ApproximateFix>{
  let phone=registered&&!reconnect?await preparePhoneLocation():null;
  // Replacing a phone must wait for OS consent and a foreground check before registration.
  const onReady=reconnect?async()=>{
    phone=await reconnectPhoneLocation(reconnect.vehicleId,reconnect.actorId,reconnect.assertForeground);
    reconnect.onConnected();
    await ready?.();
  }:ready;
  return authorizedForegroundCapture({read:()=>Location.getForegroundPermissionsAsync(),request:()=>Location.requestForegroundPermissionsAsync(),capture:async()=>{
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    // SDK 57's web adapter spreads navigator options but defaults maximumAge to
    // Infinity. A manual refresh must not silently return an earlier device fix.
    // Expo's Android current-position request uses timeInterval as the maximum cache age.
    const options:Location.LocationOptions&{maximumAge?:number}={
      accuracy:Location.Accuracy.High,
      timeInterval:0,
      ...(Platform.OS==='web'?{maximumAge:0}:{}),
    };
    const result = await Promise.race([
      Location.getCurrentPositionAsync(options),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Your phone could not find a location. Please try again.')), 20000); }),
    ]);
    // Exact coordinates exist only inside this callback; API/drafts receive the obscured fix.
    return {...capacityLocation(result.coords.latitude, result.coords.longitude, result.coords.accuracy, radius),...(phone?{phoneInstallation:phone.proof(result.timestamp,phoneObservation(result.coords))}:{})};
  } finally { if (timer) clearTimeout(timer); }
  }},requestPermission,onReady);
}
