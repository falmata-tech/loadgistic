const maxPhotoEdge=1280;
const locationWaitMs=7000;

/** @param {MediaStream|null} stream */
export function stopPhotoCamera(stream){
 stream?.getTracks().forEach(track=>track.stop());
}

/** @param {HTMLVideoElement} video @returns {Promise<File>} */
export function browserCameraPhoto(video){
 const {videoWidth,videoHeight}=video;
 if(videoWidth<1||videoHeight<1||video.readyState<2)throw new Error('CAMERA_FRAME_UNAVAILABLE');
 const scale=Math.min(1,maxPhotoEdge/Math.max(videoWidth,videoHeight));
 const canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(videoWidth*scale));
 canvas.height=Math.max(1,Math.round(videoHeight*scale));
 const context=canvas.getContext('2d',{alpha:false});
 if(!context)throw new Error('CAMERA_FRAME_UNAVAILABLE');
 context.drawImage(video,0,0,canvas.width,canvas.height);
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
  if(!blob||blob.type!=='image/jpeg'||!blob.size)reject(new Error('CAMERA_FRAME_UNAVAILABLE'));
  else resolve(new File([blob],'cargo-space.jpg',{type:'image/jpeg'}));
 },'image/jpeg',0.85));
}

/**
 * @param {number} shutterAt
 * @param {AbortSignal} signal
 * @returns {Promise<{lat:number,lng:number,accuracyMeters:number,observedAt:string}|undefined>}
 */
export function browserCameraLocation(shutterAt,signal){
 if(signal.aborted||!navigator.geolocation)return Promise.resolve(undefined);
 return new Promise(resolve=>{
  const unavailable=()=>finish(undefined);
  const timer=window.setTimeout(unavailable,locationWaitMs);
  function finish(location){
   window.clearTimeout(timer);
   signal.removeEventListener('abort',unavailable);
   resolve(location);
  }
  signal.addEventListener('abort',unavailable,{once:true});
  try{
   navigator.geolocation.getCurrentPosition(({coords,timestamp})=>{
    if(signal.aborted||timestamp<shutterAt-5000||timestamp>Date.now()+2000||!Number.isFinite(timestamp))return unavailable();
    const {latitude:lat,longitude:lng,accuracy:accuracyMeters}=coords;
    if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lng)||Math.abs(lng)>180||!Number.isFinite(accuracyMeters)||accuracyMeters<=0||accuracyMeters>100000)return unavailable();
    finish({lat,lng,accuracyMeters,observedAt:new Date(timestamp).toISOString()});
   },unavailable,{enableHighAccuracy:true,maximumAge:0,timeout:locationWaitMs});
  }catch{unavailable();}
 });
}
