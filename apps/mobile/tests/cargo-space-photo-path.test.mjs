import test from 'node:test';
import assert from 'node:assert/strict';
import {cargoPhotoApiPathAllowed,cargoPhotoCaptureId,cargoPhotoCapturePath,cargoPhotoCaptureScope,cargoPhotoCollectionPath,cargoPhotoReadPath,cargoPhotoRemovePath,cargoPhotoUploadCommand} from '../src/api/cargo-space-photo-path.ts';

const vehicle='aa3b1729-2761-4ff8-9988-2bb7a46741e1';
const photo='1c3a2187-8a94-4ed4-b13c-a41eb4b9be9b';

test('only the scoped cargo-photo collection and private base64 read are allowed',()=>{
 assert.equal(cargoPhotoCollectionPath(vehicle),`/api/capacity/cargo-space-photos?vehicleId=${vehicle}`);
 assert.equal(cargoPhotoReadPath(`/api/capacity/cargo-space-photos/${photo}`),`/api/capacity/cargo-space-photos/${photo}?format=base64`);
 for(const path of ['/api/capacity/cargo-space-photos',cargoPhotoCollectionPath(vehicle),cargoPhotoReadPath(`/api/capacity/cargo-space-photos/${photo}`)])assert.equal(cargoPhotoApiPathAllowed(path),true,path);
 for(const path of ['/api/capacity/other','/api/capacity/cargo-space-photos?vehicleId=not-a-uuid',`/api/capacity/cargo-space-photos?vehicleId=${vehicle}&vehicleId=${vehicle}`,`/api/capacity/cargo-space-photos/${photo}`,`/api/capacity/cargo-space-photos/${photo}?format=raw`,`/api/capacity/cargo-space-photos/${photo}?format=base64&debug=1`,'/api/capacity/cargo-space-photos/../other'])assert.equal(cargoPhotoApiPathAllowed(path),false,path);
 assert.throws(()=>cargoPhotoCollectionPath('../other'),/Invalid vehicle/);
 assert.throws(()=>cargoPhotoReadPath('/api/other/private-file'),/Invalid photo/);
});

test('only the exact authenticated POST can start a capacity camera capture',()=>{
 assert.equal(cargoPhotoApiPathAllowed(cargoPhotoCapturePath,'POST'),true);
 for(const method of ['GET','DELETE','PUT',undefined])assert.equal(cargoPhotoApiPathAllowed(cargoPhotoCapturePath,method),false);
 for(const suffix of ['?vehicleId='+vehicle,'/','#fragment'])assert.equal(cargoPhotoApiPathAllowed(cargoPhotoCapturePath+suffix,'POST'),false);
 assert.equal(cargoPhotoCaptureId({captureId:photo}),photo);
 assert.throws(()=>cargoPhotoCaptureId({captureId:'gallery'}),/Could not start the camera/);
 const location={lat:9,lng:38,accuracyMeters:12,observedAt:'2026-12-05T14:02:00.000Z'};
 assert.deepEqual(cargoPhotoUploadCommand(vehicle,photo,undefined,location),{vehicleId:vehicle,captureId:photo,location});
 assert.deepEqual(cargoPhotoUploadCommand(vehicle,photo),{vehicleId:vehicle,captureId:photo});
});

test('native removal accepts only the exact authenticated provider photo path',()=>{
 const path=`/api/capacity/cargo-space-photos/${photo}`;
 assert.equal(cargoPhotoRemovePath(path),path);
 assert.equal(cargoPhotoApiPathAllowed(path,'DELETE'),true);
 for(const invalid of [cargoPhotoCollectionPath(vehicle),cargoPhotoReadPath(path),
  `https://loadgistic.com${path}`,`/api/business-workspaces/${vehicle}/capacity/photos/${photo}`,
  `/api/capacity/cargo-space-photos/${photo}/`]){
  assert.equal(cargoPhotoApiPathAllowed(invalid,'DELETE'),false,invalid);
  assert.throws(()=>cargoPhotoRemovePath(invalid),/Invalid photo/);
 }
});

test('route photos carry the selected route through capture and upload',()=>{
 const scoped=cargoPhotoCollectionPath(vehicle,photo);
 assert.equal(cargoPhotoApiPathAllowed(scoped,'GET'),true);
 assert.equal(cargoPhotoApiPathAllowed(scoped+'&routeId='+photo,'GET'),false);
 assert.equal(cargoPhotoApiPathAllowed(scoped+'&workspace=other','GET'),false);
 assert.equal(cargoPhotoApiPathAllowed(scoped.replace(photo,'invalid'),'GET'),false);
 assert.throws(()=>cargoPhotoUploadCommand(vehicle,photo,'not-a-route'),/Invalid route/);
 assert.deepEqual(cargoPhotoCaptureScope(vehicle,photo),{vehicleId:vehicle,routeId:photo});
 assert.deepEqual(cargoPhotoUploadCommand(vehicle,photo,photo),{vehicleId:vehicle,captureId:photo,routeId:photo});
});
