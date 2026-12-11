import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import {Platform} from 'react-native';
import {obscureCoordinate} from '../../../../src/lib/location-privacy';
import {apiOrigin} from '../api/http';
import {backgroundLocationDue,freshBackgroundFix,trackingLeases,type TrackingLease} from './background-state';
import {backgroundConsentKey,backgroundDisclosureVersion} from './background-consent';
import {createLocationServiceLifecycle} from './service-lifecycle';
import {locationInstallationIdentity} from './phone-installation';
import {randomUUID} from 'expo-crypto';
import {phoneObservation} from './phone-observation';
export const taskName='loadgistic.shipment-location.v1';
// Android can deliver a fix just before the upload cooldown ends. Sample more
// often than the cooldown, without also buffering fixes in the native task.
// A server-throttled fix must remain due for that next normal sample; treating
// its HTTP200 as a saved attempt would consume another full ten minutes.
const androidSampling={timeInterval:120000,deferredUpdatesInterval:0};
const defaultSampling={timeInterval:600000,deferredUpdatesInterval:600000};
const serviceLifecycle=createLocationServiceLifecycle({
 available:TaskManager.isAvailableAsync,
 registered:()=>Location.hasStartedLocationUpdatesAsync(taskName),
 start:copy=>Location.startLocationUpdatesAsync(taskName,{
  ...(Platform.OS==='android'?androidSampling:defaultSampling),
  // Balanced may rely on Wi-Fi/cell; Android must also request GPS-capable
  // fixes where those signals are unavailable. Privacy still applies on upload.
  accuracy:Platform.OS==='android'?Location.Accuracy.High:Location.Accuracy.Balanced,
  distanceInterval:0,
  pausesUpdatesAutomatically:false,
  showsBackgroundLocationIndicator:true,
  foregroundService:{notificationTitle:copy.title,notificationBody:copy.body,notificationColor:'#155eef',killServiceOnDestroy:false},
 }),
 stop:()=>Location.stopLocationUpdatesAsync(taskName),
});
const leaseKey='loadgistic.shipment.location.leases.v1';
let storageFlight:Promise<unknown>=Promise.resolve();
let epoch=0;
function serial<T>(work:()=>Promise<T>):Promise<T>{const next=storageFlight.then(work,work);storageFlight=next.catch(()=>undefined);return next;}
const write=(leases:TrackingLease[])=>SecureStore.setItemAsync(leaseKey,JSON.stringify(leases),{keychainAccessible:SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY});
export const readTrackingLeases=()=>serial(async()=>{const raw=await SecureStore.getItemAsync(leaseKey);try{return trackingLeases(raw?JSON.parse(raw):[]);}catch{return[];}});
export function replaceTrackingLeases(leases:TrackingLease[]){epoch++;return serial(()=>write(leases));}
export async function deviceTrackingId(){return (await locationInstallationIdentity()).installationId;}
async function send(token:string,body:unknown){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);try{
 const response=await fetch(`${apiOrigin}/api/mobile/tracking-device`,{method:'POST',credentials:'omit',redirect:'error',signal:controller.signal,headers:{Accept:'application/json','Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify(body)});
 const data:unknown=response.ok?await response.json():null;
 return {status:response.status,ok:response.ok,data};
 }finally{clearTimeout(timer);}}
export async function revokeTrackingLease(lease:TrackingLease){await send(lease.token,{action:'STOP'}).catch(()=>undefined);}
export async function stopBackgroundTracking(){epoch++;
 await serviceLifecycle.stop();
 const leases=await readTrackingLeases();
 try{await replaceTrackingLeases([]);}finally{await Promise.all(leases.map(revokeTrackingLease));}
}
export async function startBackgroundTracking(copy:{title:string;body:string}){
 await serviceLifecycle.ensure(copy);
}
// Imported from the application entry, so Android/iOS can run without mounting a screen.
TaskManager.defineTask<{locations:Location.LocationObject[]}>(taskName,async({data,error})=>{
 if(error||!Array.isArray(data?.locations))return;
 const fix=[...data.locations].sort((a,b)=>b.timestamp-a.timestamp)[0];if(!fix||!freshBackgroundFix({...fix.coords,timestamp:fix.timestamp}))return;
 const version=epoch,leases=await readTrackingLeases();
 if(!leases.length){if(await Location.hasStartedLocationUpdatesAsync(taskName))await Location.stopLocationUpdatesAsync(taskName);return;}
 const next:TrackingLease[]=[];
 for(const lease of leases){if(version!==epoch)return;
  if(await SecureStore.getItemAsync(backgroundConsentKey(lease.actorId))!==backgroundDisclosureVersion){await revokeTrackingLease(lease);continue;}
  if(!backgroundLocationDue(lease)){next.push(lease);continue;}
  const now=Date.now(),point=obscureCoordinate(fix.coords.latitude,fix.coords.longitude,lease.radius);
  try{const response=await send(lease.token,{latitude:point.lat,longitude:point.lng,radius:lease.radius,observedAt:fix.timestamp,reportId:randomUUID(),...phoneObservation(fix.coords)});
   if([401,403,404].includes(response.status))continue;
   const result=response.data&&typeof response.data==='object'&&!Array.isArray(response.data)?response.data as Record<string,unknown>:null;
   const accepted=response.ok&&result?.recorded===true;
   const throttled=response.ok&&result?.recorded===false&&result.reason==='THROTTLED';
   // The server records after the request starts. Start a successful cooldown
   // only after its acknowledgement; an early authoritative throttle can retry
   // on the next existing OS sample. Unknown failures keep the bounded backoff.
   next.push({...lease,lastAttempt:throttled?lease.lastAttempt:accepted?Date.now():now,
    expiresAt:accepted||throttled?new Date(Math.min(now+86400000,Date.parse(lease.absoluteExpiresAt))).toISOString():lease.expiresAt});
  }catch{next.push({...lease,lastAttempt:now});}
 }
 if(version===epoch)await serial(async()=>{if(version===epoch)await write(next);});
 if(!next.length&&version===epoch&&await Location.hasStartedLocationUpdatesAsync(taskName))await Location.stopLocationUpdatesAsync(taskName);
});
