import React from 'react';
import {tripTimestamp} from './trip-plan';

/** Wake at the saved time on a mounted operator workspace. */
export function useTripTimeReached(time?:string|null){
 const [reached,setReached]=React.useState('');
 React.useEffect(()=>{
  if(!time)return;
  const savedTime=time;
  const deadline=tripTimestamp(time);
  if(!Number.isFinite(deadline))return;
  let timer:ReturnType<typeof setTimeout>;
  function schedule(){
   timer=setTimeout(()=>{
    if(Date.now()>=deadline)setReached(savedTime);
    else schedule();
   },Math.max(0,Math.min(deadline-Date.now(),2_147_483_647)));
  }
  schedule();
  return()=>clearTimeout(timer);
 },[time]);
 return Boolean(time&&reached===time);
}
