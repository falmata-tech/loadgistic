import test from 'node:test';
import assert from 'node:assert/strict';
import {browserCameraLocation,browserCameraPhoto,stopPhotoCamera} from '../src/lib/cargo-space-photo/browser-capture.js';

function mockGlobal(context,key,value){
 const previous=Object.getOwnPropertyDescriptor(globalThis,key);
 Object.defineProperty(globalThis,key,{configurable:true,value});
 context.after(()=>{
  if(previous)Object.defineProperty(globalThis,key,previous);
  else delete globalThis[key];
 });
}

test('web capacity capture encodes a bounded JPEG from the live video frame',async context=>{
 const video={videoWidth:2560,videoHeight:1440,readyState:2};
 let drawn;
 const canvas={width:0,height:0,getContext:()=>({drawImage:(...values)=>{drawn=values;}}),
  toBlob(complete,mime){assert.equal(mime,'image/jpeg');complete(new Blob(['camera pixels'],{type:mime}));}};
 mockGlobal(context,'document',{createElement(tag){assert.equal(tag,'canvas');return canvas;}});
 assert.throws(()=>browserCameraPhoto({...video,readyState:1}),/CAMERA_FRAME_UNAVAILABLE/);
 const photo=await browserCameraPhoto(video);
 assert.deepEqual(drawn,[video,0,0,1280,720]);
 assert.equal(photo.name,'cargo-space.jpg');
 assert.equal(photo.type,'image/jpeg');
 assert.equal(await photo.text(),'camera pixels');
});

test('a private device fix is requested once, with cached positions disabled and stale fixes rejected',async context=>{
 const now=Date.now(),coords={latitude:9.01,longitude:38.7,accuracy:17};
 let timestamp=now,options;
 mockGlobal(context,'window',{setTimeout,clearTimeout});
 mockGlobal(context,'navigator',{geolocation:{getCurrentPosition(success,_error,requestedOptions){
  options=requestedOptions;success({coords,timestamp});
 }}});
 const controller=new AbortController();
 assert.deepEqual(await browserCameraLocation(now,controller.signal),{
  lat:9.01,lng:38.7,accuracyMeters:17,observedAt:new Date(now).toISOString()
 });
 assert.equal(options.maximumAge,0);
 timestamp=now-6000;
 assert.equal(await browserCameraLocation(now,controller.signal),undefined);
 coords.accuracy=0;timestamp=now;
 assert.equal(await browserCameraLocation(now,controller.signal),undefined);
 coords.accuracy=100001;
 assert.equal(await browserCameraLocation(now,controller.signal),undefined);
});

test('canceling a capture stops all camera tracks and ignores a late location',async context=>{
 const stopped=[];
 stopPhotoCamera({getTracks:()=>[1,2].map(id=>({stop:()=>stopped.push(id)}))});
 assert.deepEqual(stopped,[1,2]);
 let lateFix;
 mockGlobal(context,'window',{setTimeout,clearTimeout});
 mockGlobal(context,'navigator',{geolocation:{getCurrentPosition(success){lateFix=success;}}});
 const controller=new AbortController(),now=Date.now();
 const location=browserCameraLocation(now,controller.signal);
 controller.abort();
 lateFix({coords:{latitude:9,longitude:38,accuracy:5},timestamp:now});
 assert.equal(await location,undefined);
});
