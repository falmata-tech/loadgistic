import {cargoPhotoApiPathAllowed} from '../../../../src/lib/mobile/cargo-space-photo-path.js';
import type {PhotoObservation} from '../location/photo-observation';
import {readPhotoCaptureId as cargoPhotoCaptureId} from './photo-capture.ts';
export {cargoPhotoApiPathAllowed};
export {cargoPhotoCaptureId};

const collection='/api/capacity/cargo-space-photos';
export const cargoPhotoCapturePath=collection+'/capture';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function routeScope(routeId?:string){
 if(routeId!==undefined&&!uuid.test(routeId))throw new Error('Invalid route');
 return routeId?{routeId}:{};
}
export function cargoPhotoCollectionPath(vehicleId:string,routeId?:string){
 if(!uuid.test(vehicleId))throw new Error('Invalid vehicle');
 return collection+'?'+new URLSearchParams({vehicleId,...routeScope(routeId)} as Record<string,string>).toString();
}

export function cargoPhotoReadPath(contentPath:string){
 return `${cargoPhotoRemovePath(contentPath)}?format=base64`;
}

export function cargoPhotoRemovePath(contentPath:string){
 if(!cargoPhotoApiPathAllowed(contentPath,'DELETE'))throw new Error('Invalid photo');
 return contentPath;
}

export function cargoPhotoCaptureScope(vehicleId:string,routeId?:string){
 if(!uuid.test(vehicleId))throw new Error('Invalid vehicle');
 return {vehicleId,...routeScope(routeId)};
}
export function cargoPhotoUploadCommand(vehicleId:string,captureId:string,routeId?:string,location?:PhotoObservation){
 return {...cargoPhotoCaptureScope(vehicleId,routeId),captureId:cargoPhotoCaptureId({captureId}),...(location?{location}:{})};
}
