import {locationOutOfDate} from '../../../../src/lib/domain.js';

// The saved position has its own clock. A new capacity update or a change
// of tracking source does not make a previous position current.
export function locationWarning(updatedAt?:string|null,now=Date.now()){
  if(!updatedAt||!Number.isFinite(Date.parse(updatedAt)))return 'Location update unavailable';
  return locationOutOfDate(updatedAt,now)?'Location out of date':null;
}

// Dispatch receives the server's privacy-preserving age bucket, never the
// driver's raw fix time. Keep its age policy in sync with the owner views.
export function dispatchLocationWarning(lastReported?:boolean,age?:string|null){
  if(!lastReported)return null;
  return !age||age==='Location update unavailable'?'Location update unavailable':'Location out of date';
}
