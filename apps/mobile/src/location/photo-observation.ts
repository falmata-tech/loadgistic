import * as Location from 'expo-location';

export type PhotoObservation={lat:number;lng:number;accuracyMeters:number;observedAt:string};
const timeoutMs=5000;

export async function requestPhotoLocationPermission(){
 try{
  const existing=await Location.getForegroundPermissionsAsync();
  if(existing.granted||!existing.canAskAgain)return existing.granted;
  return (await Location.requestForegroundPermissionsAsync()).granted;
 }catch{return false;}
}

function recentPhotoLocation(latitude:number,longitude:number,accuracy:number|null,timestamp:number){
 const age=Date.now()-timestamp;
 if(!Number.isFinite(timestamp)||age < -5000||age > 30000||
   !Number.isFinite(latitude)||Math.abs(latitude)>90||!Number.isFinite(longitude)||Math.abs(longitude)>180||
   accuracy===null||!Number.isFinite(accuracy)||accuracy<=0||accuracy>100000)return undefined;
 return {lat:latitude,lng:longitude,accuracyMeters:accuracy,observedAt:new Date(timestamp).toISOString()};
}

/** One foreground read. The app holds these coordinates only for this upload. */
export async function capturePhotoObservation():Promise<PhotoObservation|undefined>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  const result=await Promise.race([
   Location.getCurrentPositionAsync({accuracy:Location.Accuracy.High,timeInterval:0}),
   new Promise<undefined>(resolve=>{timer=setTimeout(()=>resolve(undefined),timeoutMs);}),
  ]);
  if(!result||result.mocked)return undefined;
  const {coords,timestamp}=result;
  return recentPhotoLocation(coords.latitude,coords.longitude,coords.accuracy,timestamp);
 }catch{return undefined;}
 finally{clearTimeout(timer);}
}
